// Course review (TODO B2b, Dojo side): the task steps of lessons you have finished become spaced-review items in the shared SM-2 scheduler (BoardSense.sched, game id 'crs').
// Item = { id: 'crs:<course>/<lesson>/<step index>', fen, ok [uci], why, lesson, course, step, from }. A task step is a lesson step with ok[]; info, quiz, explore and drill steps are skipped.
// Which lessons are finished: store 'chstudy' .lessons { '<course>/<lesson>': 1 } (written by play-chess-study.js).
// CourseReview (pure part runs in node; self-check tools/course-review-test.js): tasks(course, done), check(item, uci).
// In the app also: all(), sync() (puts new items into the scheduler, due at once), dueCount(), card() (html entry for the Courses page), open(host, back) (the drill, returns a cleanup).
(function (root) {
  const GAME = 'crs', C = () => root.Chess;
  /* position of a step: m = SAN moves from the start, else f. null if a move is illegal */
  const fenOf = s => {
    if (!s.m) return s.f || null;
    const p = new (C().Pos)().setFen(C().START);
    for (const t of String(s.m).split(' ')) { if (!t) continue; const m = p.fromSan(t); if (!m) return null; p.make(m); }
    return p.fen();
  };
  /* review items for the task steps of the lessons in `done` (keys '<course id>/<lesson id>') */
  const tasks = (course, done) => {
    const out = [];
    ((course && course.lessons) || []).forEach(l => {
      if (!done || !done[course.id + '/' + l.id]) return;
      (l.steps || []).forEach((s, i) => {
        if (!Array.isArray(s.ok) || !s.ok.length) return;
        const fen = fenOf(s); if (!fen) return;
        out.push({ id: 'crs:' + course.id + '/' + l.id + '/' + i, fen, ok: s.ok.slice(), why: s.why || '', lesson: l.id, course: course.id, step: i, from: (course.title || course.id) + ' / ' + (l.title || l.id) });
      });
    });
    return out;
  };
  const check = (it, uci) => !!(it && uci && Array.isArray(it.ok) && it.ok.includes(uci));
  /* puzzle set of a course: all its drill positions, whether or not the lessons are finished (practice, no grades kept) */
  const set = course => { const d = {}; ((course && course.lessons) || []).forEach(l => { d[course.id + '/' + l.id] = 1; }); return tasks(course, d); };
  const sets = courses => (courses || []).filter(Boolean).map(c => ({ id: c.id, title: c.title || c.id, items: set(c) })).filter(x => x.items.length);
  /* L1/L2: recommended courses by level, the player's queue (ids in order), and a course as a Puzzles set (PuzzleSets.addSet shape) */
  const REC = { beginner: ['basics', 'tactics', 'mates'], rules: ['basics', 'tactics', 'mates'], intermediate: ['tactics', 'openings', 'middle'], advanced: ['endgames', 'middle', 'openings'] };
  const recommended = (courses, level, queue) => (REC[level] || REC.beginner).filter(id => (courses || []).some(c => c && c.id === id) && !(queue || []).includes(id));
  const setId = course => 'course-' + course.id;
  const pset = course => { const id = setId(course), items = set(course).map(x => ({ itemId: 'ps:' + id + ':' + x.lesson + '/' + x.step, data: { set: id, fen: x.fen, ok: x.ok, line: [], title: course.title + ' · ' + x.from.split(' / ')[1] } })); return { set: { id, name: course.title + ' course drills', src: 'course', n: items.length }, items }; };
  const R = root.CourseReview = { GAME, tasks, check, set, sets, recommended, setId, pset };
  if (typeof document === 'undefined' || !root.ChessApp) return;

  /* ---------- scheduler feed + drill (browser) ---------- */
  const A = root.ChessApp, BS = root.BoardSense, DEF = { roundMax: 10, nextMs: 700 };   // tasks in one round; delay before the next one after a right answer
  const K = BS && BS.addConfig ? BS.addConfig('courseReview', DEF) : DEF;
  const sched = () => BS && BS.sched;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const plain = s => String(s || '').replace(/<[^>]*>/g, '');
  const doneMap = () => { try { return (A.store.get('chstudy', {}) || {}).lessons || {}; } catch (e) { return {}; } };
  R.all = () => { const d = doneMap(); return [].concat(...(root.CHESS_COURSES || []).map(c => tasks(c, d))); };
  R.sets = () => sets(root.CHESS_COURSES);
  R.hasSets = () => R.sets().length > 0;
  /* queue: store 'chplan' { q: [course ids], auto: 1 }. Add puts the course's drills into Puzzles (PuzzleSets) too; beginners get the first recommended course queued once. */
  const plan = () => { let p = null; try { p = A.store.get('chplan', null); } catch (e) { } return { q: (p && Array.isArray(p.q)) ? p.q : [], auto: !!(p && p.auto) }; };
  const putPlan = p => { try { A.store.set('chplan', p); } catch (e) { } };
  const course = id => (root.CHESS_COURSES || []).find(c => c.id === id);
  const level = () => { try { const l = A.store.get('startlevel', null); return (l && (l.pick || (l.result && l.result.level))) || 'beginner'; } catch (e) { return 'beginner'; } };
  const answered = () => { try { const l = A.store.get('startlevel', null); return (l && (l.pick || (l.result && l.result.level))) || null; } catch (e) { return null; } };   // null until the 'Where do you stand?' popup is answered
  const ensureSet = id => { const c = course(id); try { const PS = root.PuzzleSets; if (c && PS && PS.addSet && PS.load && BS && BS.sched && !PS.load().sets.some(x => x.id === setId(c))) PS.addSet(pset(c)); } catch (e) { } };   // retried by sync() if Puzzles was not ready
  R.queue = () => plan().q;
  R.add = id => { const c = course(id), p = plan(); if (!c || p.q.includes(id)) return false; p.q.push(id); putPlan(p); ensureSet(id); return true; };
  R.remove = id => { const p = plan(); p.q = p.q.filter(x => x !== id); putPlan(p); try { const PS = root.PuzzleSets; if (PS && PS.load) { const st = PS.load(); st.sets = st.sets.filter(x => x.id !== setId({ id })); st.on = (st.on || []).filter(x => x !== setId({ id })); PS.save(st); } } catch (e) { } };
  R.up = id => { const p = plan(), i = p.q.indexOf(id); if (i > 0) { p.q.splice(i - 1, 0, p.q.splice(i, 1)[0]); putPlan(p); } };
  R.autoQueue = () => { const p = plan(), l = answered(); if (p.auto || !l) return; p.auto = true; putPlan(p); if (/^(beginner|rules)$/.test(l)) R.add('basics'); };   // waits for the level answer; runs on load and on each card()
  /* feed the other modes once a course has drills: a ModeTools tool (Staircase steps and Career prep read it; Classroom asks hasSets) */
  const reg = () => {
    const MT = root.ModeTools; if (!MT || !R.hasSets()) return;
    if (!MT.get('coursedrill')) MT.list.push({ id: 'coursedrill', name: 'Course drills', tab: 'courses', src: [] });
    const S = BS && BS.config && BS.config.staircase;
    if (S && !S.mix.some(m => m.tool === 'coursedrill')) { S.mix.push({ tool: 'coursedrill', n: 5, text: 'Drill {n} course positions' }); (S.unlock[3] = S.unlock[3] || []).push('coursedrill'); S.toolSkills.coursedrill = { study: 1 }; }
  };
  R.sync = () => { const S = sched(); let n = 0; if (!S) return 0; R.queue().forEach(ensureSet); R.all().forEach(it => { if (!S.get(it.id)) { S.add(GAME, it.id, it); n++; } }); return n; };
  R.dueCount = () => { const S = sched(); if (!S) return 0; R.sync(); return S.dueCount(GAME); };
  R.card = () => {
    R.autoQueue(); const cs = root.CHESS_COURSES || [], q = R.queue(), title = id => esc((course(id) || {}).title || id), b = (op, id, txt) => '<button class="ib" data-crs="' + op + ':' + esc(id) + '" style="min-height:44px;min-width:44px">' + txt + '</button>';
    const rec = recommended(cs, level(), q).slice(0, 3);
    const rc = rec.length ? '<div class="card" style="margin-bottom:12px"><b>Recommended for you</b>' + rec.map(id => { const c = course(id); return '<div class="row" style="gap:8px;margin-top:8px;align-items:center"><div style="flex:1"><b>' + esc(c.title) + '</b><div class="small mute">' + esc(c.level) + ' &middot; ' + c.lessons.length + ' lessons</div></div>' + b('add', id, 'Add') + '</div>'; }).join('') + '</div>' : '';
    const qc = q.length ? '<div class="card" style="margin-bottom:12px"><b>Your course queue</b><div class="small mute">Added courses bring their drills into Puzzles.</div>' + q.map((id, i) => '<div class="row" style="gap:6px;margin-top:6px;align-items:center"><span style="flex:1">' + (i + 1) + '. ' + (i === 0 ? '<b>' + title(id) + '</b> (next)' : title(id)) + '</span>' + (i ? b('up', id, 'Up') : '') + b('rm', id, 'Remove') + '</div>').join('') + '</div>' : '';
    if (!R.all().length) return rc + qc; const n = R.dueCount();
    return rc + qc + '<div class="card" data-crs="" style="cursor:pointer;margin-bottom:12px"><b>Review course tasks</b><div class="small mute">' + (n ? '<b>' + n + ' due now.</b> ' : '') + 'The task moves from lessons you finished, back again on a spaced schedule.</div></div>';
  };
  /* the course puzzle sets: the Courses page shows them after All courses */
  R.setsCard = () => { const ps = R.sets().map(x => '<button class="ib" data-crs="' + esc(x.id) + '" style="margin:2px">' + esc(x.title) + ' (' + x.items.length + ')</button>').join(''); return ps ? '<div class="card" style="margin-top:12px"><b>Course puzzle sets</b><div class="small mute">Drill positions of a whole course, any time.</div>' + ps + '</div>' : ''; };
  /* a lesson just finished (the XP event) or the page opened: feed the scheduler */
  const later = () => { try { R.sync(); reg(); R.autoQueue(); } catch (e) { } };
  try { if (A.bus && A.bus.on) A.bus.on('prog:xp', e => { if (e && /^ls:/.test(e.itemId || '')) later(); }); } catch (e) { }
  if (root.addEventListener) root.addEventListener('load', later);

  R.open = (host, back, setId) => {
    const mm = /^(add|rm|up):(.+)$/.exec(setId || ''); if (mm) { R[{ add: 'add', rm: 'remove', up: 'up' }[mm[1]]](mm[2]); back(); return () => { }; }   // queue buttons share the data-crs click of the Courses page
    const Board = root.ChessUI && root.ChessUI.Board, S = sched(), Ch = C(); let board = null, timer = 0, dead = false, round = [], n = 0, good = 0, t0 = 0, tried = false, extra = false, tStart = 0;
    const q = id => host.querySelector('#' + id), kill = () => { clearTimeout(timer); if (board) { try { board.destroy(); } catch (e) { } board = null; } };
    const head = '<div class="row" style="margin-bottom:8px"><button class="ib" id="crb">&larr; Courses</button><b style="flex:1;margin-left:6px">Review course tasks</b></div>';
    const san = (fen, u) => { const p = new Ch.Pos().setFen(fen), m = p.fromUci(u); return m ? p.san(m) : u; };
    const all = setId ? (R.sets().find(x => x.id === setId) || { items: [] }).items : R.all(), byId = {}; all.forEach(i => { byId[i.id] = i; }); if (!setId) R.sync();
    host.onclick = e => { if (e.target.closest('#crb')) { kill(); back(); } };
    if (!Board || !all.length) { host.innerHTML = head + '<p class="small mute">Nothing to review yet. Finish a lesson that has a task step (you play the move yourself) and it shows up here.</p>'; return () => { dead = true; kill(); }; }
    const start = () => {   // one round: what is due (oldest first), else extra practice
      kill(); n = 0; good = 0; tStart = Date.now(); round = S ? S.due(GAME, K.roundMax).map(x => byId[x.itemId]).filter(Boolean) : [];
      extra = !!setId || !round.length; if (extra) round = all.slice().sort(() => Math.random() - .5).slice(0, K.roundMax);   // extra practice: grades not kept
      host.innerHTML = head + '<div class="acw"><div id="crd"></div><div class="acside"><div class="acmsg" id="crm"></div><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px" id="crc"></div></div></div>';
      board = new Board(q('crd')); next();
    };
    const grade = (it, g) => { try { if (root.ModeTools && root.ModeTools.get('coursedrill')) root.ModeTools._use('coursedrill'); } catch (e) { } if (S && !extra) S.record(it.id, g); };
    const next = () => {
      if (dead) return;
      if (n >= round.length) { board.who = 0; q('crm').className = 'acmsg ok'; q('crm').innerHTML = '&#9989; <b>Round done: ' + good + ' of ' + round.length + ' right first time.</b>' + (root.PuzzleScore && round.length ? '<div>Score: <b>' + root.PuzzleScore.show({ right: good, total: round.length, avgMs: (Date.now() - tStart) / round.length }) + '</b></div>' : '') + (extra ? '<div class="small mute">Extra practice, grades not kept.</div>' : ''); q('crc').innerHTML = '<button class="pri" id="crr">Again</button>'; q('crr').onclick = start; return; }
      const it = round[n], pos = new Ch.Pos().setFen(it.fen); tried = false;
      board.set(it.fen, { who: pos.side, flipped: pos.side < 0 }); t0 = Date.now();
      q('crm').className = 'acmsg'; q('crm').innerHTML = '<span class="small mute">' + (n + 1) + ' of ' + round.length + ' &middot; ' + esc(it.from) + (extra ? ' &middot; extra practice' : '') + '</span><br><b>' + (pos.side > 0 ? 'White' : 'Black') + ' to move.</b> Find the move.';
      q('crc').innerHTML = '<button class="ib" id="crh">Show me</button>';
      const miss = () => {
        tried = true; board.who = 0; board.marks = {}; it.ok.forEach(u => { board.marks[Ch.sqIndex(u.slice(0, 2))] = 'hint'; board.marks[Ch.sqIndex(u.slice(2, 4))] = 'hint'; }); board.draw(); grade(it, 'again');
        q('crm').className = 'acmsg no'; q('crm').innerHTML = '&#10060; The move is <b>' + esc(it.ok.map(u => san(it.fen, u)).join(' or ')) + '</b>.' + (it.why ? '<div class="small" style="margin-top:4px">' + esc(plain(it.why)) + '</div>' : '');
        q('crc').innerHTML = '<button class="pri" id="crn">Next</button>'; q('crn').onclick = () => { n++; next(); };
      };
      q('crh').onclick = miss;
      board.onmove = mv => {
        if (tried) return; const u = board.pos.uci(mv);
        if (!check(it, u)) { board.shake(); board.sel = -1; board.targets = []; board.draw(); return miss(); }
        tried = true; board.play(mv); board.who = 0; good++; grade(it, S ? S.gradeOf(true, Date.now() - t0, GAME) : 'good');
        q('crm').className = 'acmsg ok'; q('crm').innerHTML = '&#9989; <b>' + esc(san(it.fen, u)) + '</b>' + (it.why ? '<div class="small" style="margin-top:4px">' + esc(plain(it.why)) + '</div>' : ''); q('crc').innerHTML = '';
        timer = setTimeout(() => { n++; next(); }, K.nextMs);
      };
    };
    start();
    return () => { dead = true; kill(); };
  };
})(typeof window !== 'undefined' ? window : globalThis);
