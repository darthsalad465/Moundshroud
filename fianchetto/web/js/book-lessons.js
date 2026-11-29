// Lessons from a book: turns the chapters of a book that the reader has already understood (text, diagrams read as positions, move lines that play
// through) into a Courses-style course. One lesson per chapter. Saved on this device and added to Academy > Courses.
(() => {
  const KEY = 'booklessons', esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const S = () => window.ChessApp && ChessApp.store;
  const load = () => { try { return (S() && S().get(KEY, {})) || {}; } catch (e) { return {}; } };
  const save = o => { try { S().set(KEY, o); return true; } catch (e) { return false; } };

  /* B = the reader's blocks, res = compile result, figs = { picture file: fen } */
  function build(book, B, res, figs, opts) {
    const lessons = []; let cur = null, nFig = 0, nLine = 0, nQuiz = 0, buf = '', bufF = null, seen = new Set();
    const open = title => { cur = { id: 'l' + (lessons.length + 1), title: title || 'Part ' + (lessons.length + 1), steps: [] }; lessons.push(cur); };
    const flush = () => { if (buf.trim() || bufF) { cur.steps.push(Object.assign({ t: buf.trim() ? '<p style="margin:0">' + buf.trim() + '</p>' : 'Here is the position.' }, bufF ? { f: bufF, ex: 1 } : {})); } buf = ''; bufF = null; };
    const size = l => l.steps.length;
    B.forEach((b, bi) => {
      if (b.kind === 'head') {
        const t = (b.text || '').replace(/\s+/g, ' ').trim(); if (t.length < 3) return;
        if (!cur || size(cur) >= 5) { if (cur) flush(); open(t.length > 70 ? t.slice(0, 67) + '…' : t); } return;
      }
      if (!cur) open(book.title);
      if (b.kind === 'fig') {
        const f = figs[b.src], c = res.ctxs && res.ctxs.find(x => x.fig === b.src && x.of == null && x.kind === 'fig');
        const sc = c && c.puzzle && (c.main && c.main.moves && c.main.moves.length ? c : res.ctxs.find(x => x.of === c.id && x.main && x.main.moves && x.main.moves.length));   // the line: the diagram's own, or its solution's (printed elsewhere)
        if (f && sc) {   // a puzzle: a quiz step (the reader's lessons view asks for the move; Courses shows the board)
          flush(); const fen = sc.main.fens && sc.main.fens[0] || f, side = fen.split(' ')[1] === 'b' ? 'Black' : 'White';
          cur.steps.push({ t: '<p style="margin:0"><b>Puzzle.</b> ' + side + ' to move: find the best move.</p>', f: fen, ex: 1, quiz: { ok: [sc.main.moves[0].uci], san: sc.main.moves[0].san, line: sc.main.moves.map(m => m.uci), fig: c.fig, sol: c.sol ? c.sol.bi : null } }); nQuiz++; return;
        }
        if (f) { if (bufF) flush(); bufF = f; nFig++; } return;
      }
      if (b.kind === 'para' || b.kind === 'table') {
        const t = (b.text || '').replace(/\{\d+\}|\[Illustration[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim(); if (b.kind === 'para' && t.length > 2) { if (buf.length + t.length > 650) flush(); buf += (buf ? '</p><p style="margin:.6em 0 0">' : '') + esc(t); }
        const rb = res.blocks[bi];
        if (rb && rb.textPos && opts && opts.added) rb.textPos.forEach(tp => { flush(); cur.steps.push({ t: '<p style="margin:0"><i>Added board, not in the book:</i> the position the author wrote out above' + (tp.partial ? ' (only the pieces named)' : '') + '.</p>', f: tp.fen, ex: 1 }); });
        if (rb) rb.runs.forEach(run => {
          if (!run.ok || !run.moves || run.moves.length < 3 || run.moves.length > 60 || !run.fens || !run.fens[0]) return;
          const key = run.fens[0] + run.moves.map(m => m.uci).join(''); if (seen.has(key)) return; seen.add(key);
          flush(); cur.steps.push({ t: 'Step through this line from the book.', f: run.fens[0], line: run.moves.map(m => m.uci), san: run.moves.map(m => m.san), notes: {} }); nLine++;
        });
        if (cur && size(cur) >= 24) { flush(); open((cur.title.replace(/ \(part \d+\)$/, '')) + ' (part ' + (lessons.filter(l => l.title.startsWith(cur.title.replace(/ \(part \d+\)$/, ''))).length + 1) + ')'); }
      }
    });
    if (cur) flush();
    const good = lessons.filter(l => l.steps.some(s => s.f || s.line));   // chapters with no board and no move line (introductions, indexes) make no lesson
    return { id: 'book-' + book.id, icon: '📘', title: book.title, level: 'From your library', blurb: 'Lessons made from the chapters of this book: its text, its diagrams as boards you can move on, and its move lines to step through. ' + nFig + ' diagrams, ' + nLine + ' move lines' + (nQuiz ? ', ' + nQuiz + ' puzzles as quizzes' : '') + '.', lessons: good, fromBook: book.id, quizzes: nQuiz };
  }
  function register(c) { const L = (window.CHESS_COURSES = window.CHESS_COURSES || []); const i = L.findIndex(x => x.id === c.id); if (i >= 0) L[i] = c; else L.push(c); }
  function make(book, B, res, figs, opts) {
    const c = build(book, B, res, figs, opts); if (!c.lessons.length) return { ok: false, msg: 'Nothing to make lessons from yet. Run "Scan diagrams" first so the diagrams become positions.' };
    const all = load(); all[book.id] = c; const stored = save(all); register(c); return { ok: true, stored, lessons: c.lessons.length, course: c };
  }
  const all = load(); Object.keys(all).forEach(k => { try { register(all[k]); } catch (e) { } });   // saved ones come back in Courses on the next start
  window.BookLessons = { make, build, load };
})();
