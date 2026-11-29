// Classroom mode (Batch 3): weekly lesson plan, homework ticked by real play, a teacher with a six-week story. Progress in ChessApp.store 'classroom'.
// ClassroomLogic is pure (no DOM) so tools/classroom-test.js can run it. Needs ChessMode (app-mode.js); BoardSense is optional.
(() => {
  const root = typeof window !== 'undefined' ? window : globalThis, KEY = 'classroom';
  const K = { openTries: 2, roundsOpen: 3, courses: 1, puzzles: 3, smart: 1, rush: 1, openEnd: 2, roundsEnd: 2, roundsVision: 5, challenge: 1, bots: 1, online: 1, review: 1, reading: 1 };
  try { if (root.BoardSense && root.BoardSense.addConfig) Object.assign(K, root.BoardSense.addConfig('classroom', K)); } catch (e) { }
  // tab = the old tab-tick fallback (no ModeTools); tool = the real tool counted with ModeTools
  const LESSONS = [
    { id: 'openings', name: 'Openings', tab: 'openings', tasks: [{ id: 'o1', text: 'Use Openings ' + K.openTries + ' times', tool: 'openings', n: K.openTries, tab: 'openings' }, { id: 'o2', text: 'Finish ' + K.roundsOpen + ' Board Sense rounds', tool: 'boardsense', n: K.roundsOpen }, { id: 'o3', text: 'Finish ' + K.courses + ' course lesson', tool: 'courses', n: K.courses }] },
    { id: 'tactics', name: 'Tactics', tab: 'puzzles', tasks: [{ id: 't1', text: 'Solve ' + K.puzzles + ' puzzles', tool: 'puzzles', n: K.puzzles, tab: 'puzzles' }, { id: 't2', text: 'Do ' + K.smart + ' Smart puzzles round', tool: 'smart', n: K.smart }, { id: 't3', text: 'Play ' + K.rush + ' Puzzle rush', tool: 'rush', n: K.rush }] },
    { id: 'endgames', name: 'Endgames', tab: 'endgames', tasks: [{ id: 'e1', text: 'Use Endgames ' + K.openEnd + ' times', tool: 'endgames', n: K.openEnd, tab: 'endgames' }, { id: 'e2', text: 'Finish ' + K.roundsEnd + ' Board Sense rounds', tool: 'boardsense', n: K.roundsEnd }] },
    { id: 'vision', name: 'Board vision', tab: 'boardsense', tasks: [{ id: 'v1', text: 'Finish ' + K.roundsVision + ' Board Sense rounds', tool: 'boardsense', n: K.roundsVision, tab: 'boardsense' }, { id: 'v2', text: 'Play ' + K.challenge + ' challenge', tool: 'challenges', n: K.challenge }] },
    { id: 'play', name: 'Play a game', tab: 'play', tasks: [{ id: 'p1', text: 'Play ' + K.bots + ' bot game', tool: 'bots', n: K.bots, tab: 'play' }, { id: 'p2', text: 'Play ' + K.online + ' online game', tool: 'online', n: K.online }, { id: 'p3', text: 'Review ' + K.review + ' game', tool: 'review', n: K.review }] }
  ];
  // weekly reading: due with the last lesson (Play), counted since the week started
  const READING = { id: 'reading', text: 'Read ' + K.reading + ' library book this week', tool: 'books', n: K.reading };
  const INTRO = 'Welcome, new pupil. I am Miss Quill. This old school lost its chess club, and you are going to help me bring it back. Come in, sit down.';
  const STORY = [
    ['Week 1. The chess room is dusty, but the clock still ticks.', 'Good. The first shelf is clear. Under it I found a key.', 'Tactics done. The key fits a drawer full of old score sheets.', 'Endgames done. Even a lone king can win a day, you showed it.', 'Your eyes are sharp now. You spotted a name on the wall: Headmaster Rook.', 'First week done. The club has one member, and it is you.'],
    ['Week 2. Word is out. A shy boy named Pip asks to watch you.', 'Pip likes your openings. He copies your first moves.', 'Pip found a trick in the puzzle. He is trying not to smile.', 'Endgame day. Pip holds a draw against Miss Quill. She is pleased.', 'Pip can close his eyes and see the board. Maybe you taught him.', 'Two members now. Pip brings a cracked wooden king as a gift.'],
    ['Week 3. The school bell rings wrong, and nobody knows why.', 'The bell tower has a chessboard carved on the wall. Odd.', 'A knight fork, carved in stone. Someone left a message there.', 'Kings and pawns in the dust. The message is about a hidden room.', 'You counted squares in your head. The room is behind the third file.', 'You open the hidden room. The bell stops ringing wrong.'],
    ['Week 4. The hidden room holds a trophy case, empty but one.', 'The last trophy is for "the quiet attacker". Pip reads it twice.', 'Tactics day. The trophy glows when a fork is found.', 'Endgame day. Miss Quill says the quiet ones usually win these.', 'Board vision day. You see where the trophy was taken from.', 'The trophy sits in the case again. Now the town school hears of you.'],
    ['Week 5. A rival school sends a letter: a match, next month.', 'Their opening is bold. Study yours well.', 'Their coach loves tactics. So you will be better at them.', 'Their team is weak in endings. Miss Quill grins.', 'Your vision beats their speed. Pip is sure of it now.', 'The team is picked: you, Pip, and a girl named Ada from the choir.'],
    ['Final week. Match day is close. The whole school is nervous.', 'Opening day. Ada gets her first real gambit. She loves it.', 'Tactics day. Everyone cheers when Pip finds the winning shot.', 'Endgame day. The old Headmaster Rook turns up to watch.', 'Board vision day. Rook says he played blindfold once, too.', 'The club is back. Miss Quill hangs your name on the wall. Class dismissed.']
  ];
  const dayKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  // with ModeTools, homework = real tool use since the lesson (or week, for reading) started; without it, the old tab/round ticks
  const MT = () => root.ModeTools || null;
  const fresh = () => ({ week: 1, done: {}, intro: 0, day: '', hw: {}, start: 0, wstart: 0, wrap: 0 });
  const timetable = d => ({ days: LESSONS.map(l => l.id), today: d.getDay() >= 1 && d.getDay() <= 5 ? LESSONS[d.getDay() - 1].id : null });
  // today's lesson if not done, else the first one not done yet (so a missed day never blocks the week)
  const current = (s, d) => { const t = timetable(d).today; return LESSONS.find(l => l.id === t && !s.done[l.id]) || LESSONS.find(l => !s.done[l.id]) || null; };
  const taskDone = (s, d, t) => {
    if (MT() && t.tool) { const since = t.id === READING.id ? s.wstart : s.start; return !!since && MT().count(t.tool, since) >= (t.n || 1); }
    return s.day === dayKey(d) && (s.hw[t.id] || 0) >= (t.n || 1);
  };
  // a course with drills adds one task to the Openings lesson (CourseReview.hasSets); nothing extra with no course loaded
  const DRILL = { id: 'o4', text: 'Drill 5 course positions', tool: 'coursedrill', n: 5, tab: 'courses' };
  const baseTasks = l => l.id === 'openings' && MT() && MT().get('coursedrill') && root.CourseReview && root.CourseReview.hasSets && root.CourseReview.hasSets() ? l.tasks.concat([DRILL]) : l.tasks;
  // a mode may swap one task of one lesson for a prep lesson: s.prep = { lesson, task (id), text, why, ref } (theme-school.js sets it for the week's rival). The task keeps its id, tool and count and goes first; only with ModeTools.
  const tasksOf = (l, s) => { const t = baseTasks(l), p = s && s.prep, i = p && MT() && p.lesson === l.id ? t.findIndex(x => x.id === p.task) : -1; return i < 0 ? t : [Object.assign({}, t[i], { text: p.text, prep: p.ref, why: p.why })].concat(t.filter((x, k) => k !== i)); };
  // what must be done to hand in lesson l: its tasks, plus the weekly reading on the last lesson (with ModeTools)
  const dueTasks = (l, s) => l ? tasksOf(l, s).concat(MT() && l === LESSONS[LESSONS.length - 1] ? [READING] : []) : [];
  const hwDone = (s, d) => { const l = current(s, d); return !!l && dueTasks(l, s).every(t => taskDone(s, d, t)); };
  const nextTask = (s, d) => dueTasks(current(s, d), s).find(t => !taskDone(s, d, t)) || null;   // the first task still open, null when none (or no lesson)
  const lessonNo = s => LESSONS.filter(l => s.done[l.id]).length + 1;   // "lesson N of 5" for the lesson on the board
  const note = (s, d, ev) => {
    if (MT()) return;
    if (s.day !== dayKey(d)) { s.day = dayKey(d); s.hw = {}; }
    const l = current(s, d); if (!l) return;
    l.tasks.forEach(t => { if (ev.tab && t.tab === ev.tab) s.hw[t.id] = t.n || 1; else if (ev.round && t.n) s.hw[t.id] = (s.hw[t.id] || 0) + 1; });
  };
  const finish = (s, d) => {
    if (!hwDone(s, d)) return false;
    s.done[current(s, d).id] = 1; s.hw = {}; s.start = Date.now();
    if (LESSONS.every(l => s.done[l.id])) { s.week++; s.done = {}; s.wrap = 1; s.wstart = Date.now(); s.prep = null; }
    return true;
  };
  // wrap: the week's 5th line is shown once after the rollover, before the next opening line
  const story = s => !s.intro ? INTRO : s.wrap ? STORY[Math.min(s.week - 1, STORY.length) - 1][5] : STORY[Math.min(s.week, STORY.length) - 1][Object.keys(s.done).length];
  // "Start here": a start level picked once, saved in store 'startlevel' as { pick, at, result }. A pick shows only when its file is loaded.
  const SKEY = 'startlevel', HELLO = 'Before we start, tell me where you stand. Be honest: this one is not graded.';
  const PICKS = [
    { id: 'beginner', name: 'Beginner', desc: 'Lessons from scratch.', line: 'From the very first square, then. Every master once set up the board wrong.' },
    { id: 'rules', name: 'Know the rules', desc: 'A short placement.', line: 'You know how the pieces move. Now let us see how well you use them.' },
    { id: 'intermediate', name: 'Intermediate', desc: 'Straight to the weekly lessons and Board Sense.', line: 'Straight to class, then. Take the seat by the window.' },
    { id: 'advanced', name: 'Advanced', desc: 'Sit the instructor test.', line: 'Confident, are we? Sit my test and we shall see.' }
  ];
  const placeGame = bs => { try { const g = bs && bs.place && bs.list().find(x => bs.place.eligible(x.id)); return g ? g.id : null; } catch (e) { return null; } };
  const picks = env => PICKS.filter(p => p.id === 'beginner' ? !!env.StartLessons : p.id === 'rules' ? !!placeGame(env.BoardSense) : p.id === 'advanced' ? !!env.StartInstructor : true);
  const getStart = st => { try { const v = st.get(SKEY, null); return v && PICKS.some(p => p.id === v.pick) ? v : null; } catch (e) { return null; } };
  const setStart = (st, pick, result) => { const v = pick ? { pick, at: Date.now(), result: result || null } : null; try { st.set(SKEY, v); } catch (e) { } return v; };
  // the instructor's level, if lower than advanced and on offer here, is the pick to suggest
  const suggest = (res, av) => { const l = String(res && res.level || '').toLowerCase(), p = l && av.find(x => x.id === l || x.name.toLowerCase() === l); return p && p.id !== 'advanced' ? p.id : null; };
  root.ClassroomLogic = { dueTasks, nextTask, lessonNo, tasksOf, LESSONS, INTRO, STORY, READING, dayKey, fresh, timetable, current, taskDone, hwDone, note, finish, story, K, PICKS, HELLO, placeGame, picks, getStart, setStart, suggest };

  // ---- screen ----
  const A = () => root.ChessApp, load = () => { try { return Object.assign(fresh(), A().store.get(KEY, null) || {}); } catch (e) { return fresh(); } };
  const save = s => { try { A().store.set(KEY, s); } catch (e) { } };
  let redraw = null;
  const tick = ev => { const s = load(); note(s, new Date(), ev); save(s); if (redraw) redraw(); };
  const listen = () => { try { const b = A().bus; if (b && b.on) b.on('bs:roundEnd', () => tick({ round: 1 })); else root.addEventListener('load', listen, { once: true }); } catch (e) { } };
  const CSS = 'html[data-mode=classroom] .cr{background:#26382f;color:#e8efe6;border:8px solid #7a5a36;border-radius:8px;padding:14px 16px;font-family:"Segoe Print","Comic Sans MS",cursive;box-shadow:inset 0 0 40px #0006}' +
    '.cr h3{margin:0 0 6px;font-weight:400;letter-spacing:1px;border-bottom:2px dashed #e8efe655}.cr .crsay{background:#f4ecd0;color:#3a2f1c;border-radius:10px;padding:8px 12px;margin:8px 0}' +
    '.cr .crt{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:8px 0}.cr .crt div{border:1px solid #e8efe655;border-radius:6px;padding:6px;text-align:center;font-size:.9em}' +
    '.cr .crt .now{background:#f4ecd0;color:#3a2f1c;font-weight:700}.cr .crt .ok{text-decoration:line-through;opacity:.6}' +
    '.cr ul{list-style:none;padding:0;margin:6px 0}.cr li{padding:4px 0;background:repeating-linear-gradient(transparent 0 26px,#7fb3d533 26px 27px)}.cr li.ok{opacity:.65;text-decoration:line-through}' +
    '.cr button{font:inherit;background:#f4ecd0;color:#3a2f1c;border:0;border-radius:6px;padding:3px 10px;margin-left:6px;cursor:pointer}.cr button:disabled{opacity:.4;cursor:default}.cr a{color:#f4ecd0}';
  const esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const ways = (host, ctx) => {
    if (!document.getElementById('crcss')) { const st = document.createElement('style'); st.id = 'crcss'; st.textContent = CSS; document.head.appendChild(st); }
    const M = MT();
    const draw = () => {
      const s = load(), d = new Date(), tt = timetable(d), cur = current(s, d), ok = cur && hwDone(s, d);
      const fix = !s.start || !s.wstart;   // a lesson or week starts the first time it is shown
      if (!s.start) s.start = Date.now(); if (!s.wstart) s.wstart = Date.now();
      const have = t => M ? M.count(t.tool, t.id === READING.id ? s.wstart : s.start) : (s.day === dayKey(d) ? (s.hw[t.id] || 0) : 0);
      const TK = root.ThemeKit, nt = cur && !ok ? nextTask(s, d) : null, n = lessonNo(s);   // the shared What / Where / Why line, when the kit is loaded
      const nx = !TK || !cur ? '' : ok ? TK.nextHtml({ what: 'Hand in your ' + cur.name + ' homework', where: 'the button below', why: 'Lesson ' + n + ' of ' + LESSONS.length + (n >= LESSONS.length ? ' ends the week and starts the next' : ' counts toward the week') }) : nt ? TK.nextHtml({ what: nt.text, where: 'Lesson ' + n + ' of ' + LESSONS.length + ': ' + cur.name, why: 'Hand in all ' + LESSONS.length + ' lessons to finish the week', go: true }) : '';
      if (nx && TK.css) TK.css();
      const row = t => '<li class="' + (taskDone(s, d, t) ? 'ok' : '') + '">' + (taskDone(s, d, t) ? '[x] ' : '[ ] ') + esc(t.text) + '<button data-t="' + (t.tab || 'boardsense') + '" data-tool="' + (t.tool || '') + '">Go</button>' + (t.n ? ' (' + Math.min(have(t), t.n) + '/' + t.n + ')' : '') + '</li>';
      host.querySelector('.crw').innerHTML = '<div class="cr"><h3>Week ' + Math.min(s.week, STORY.length) + ' - Miss Quill\'s class</h3>' +
        '<div class="crsay">' + esc(story(s)) + '</div>' + nx +
        '<div class="crt">' + LESSONS.map(l => '<div class="' + (s.done[l.id] ? 'ok ' : '') + (cur && cur.id === l.id ? 'now' : '') + '">' + l.name + (tt.today === l.id ? '<br><small>today</small>' : '') + '</div>').join('') + '</div>' +
        (cur ? '<h3>Homework: ' + cur.name + '</h3><ul>' + tasksOf(cur, s).concat(M ? [READING] : []).map(row).join('') + '</ul>' +
          '<button data-fin="1"' + (ok ? '' : ' disabled') + '>Hand in homework</button>' + (ok || !TK ? '' : ' <small>' + TK.lockText('Hand in homework', 'finish every task above') + '</small>') : '<p>All lessons done this week.</p>') + '</div>';
      if (fix || s.wrap) { s.wrap = 0; save(s); }   // the wrap line shows once, then the next opening line
    };
    redraw = draw;
    const off = M ? M.onUse(() => draw()) : null;   // a tool use from anywhere ticks the homework
    // ---- Start here ----
    let stop = null;   // cleanup of a running start lesson, trial or test
    const end = () => { if (typeof stop === 'function') { try { stop(); } catch (e) { } } stop = null; };
    const sh = () => host.querySelector('.crs'), say = t => '<div class="crsay">' + esc(t) + '</div>';
    const drawStart = msg => {
      end();
      try {
        const st = getStart(A().store), av = picks(root), p = st && PICKS.find(x => x.id === st.pick), r = st && st.result;
        let h = '<h3>Start here</h3>';
        if (!p) h += say(HELLO) + av.map(x => '<p><button data-sl="pick" data-p="' + x.id + '">' + esc(x.name) + '</button> ' + esc(x.desc) + '</p>').join('');
        else {
          h += say(p.line) + '<p>Your level: <b>' + esc(p.name) + '</b> <a href="#" data-sl="change">Change level</a></p>';
          if (msg) h += '<p>' + esc(msg) + '</p>';
          if (av.indexOf(p) < 0) h += '<p>This part is not available here yet.</p>';
          else if (p.id === 'beginner') {
            const SL = root.StartLessons, pr = SL.progress() || {}, nx = SL.next(), ls = SL.list() || [], ni = ls.findIndex(l => l.id === nx);
            // shortcut: a lesson counts as done when it sits before next() in list(); fine while lessons run in order
            h += '<p>Lessons done: ' + (pr.done || 0) + ' / ' + (pr.total || ls.length) + '</p><ul>' + ls.map((l, i) => '<li class="' + (nx == null || i < ni ? 'ok' : '') + '">' + esc(l.name) + '</li>').join('') + '</ul>' +
              (nx != null ? '<button data-sl="cont">Continue</button>' : '<p>All start lessons done. The weekly lessons below carry on.</p>');
          } else if (p.id === 'rules') h += r ? '<p>Entrance trial ' + (r.skipped ? 'skipped' : 'done: level ' + esc(r.level)) + '. The weekly lessons below carry on.</p>' : '<button data-sl="trial">Start the entrance trial</button>';
          else if (p.id === 'intermediate') h += '<button data-sl="bs">Open Board Sense</button>';
          else if (!r) h += '<button data-sl="test">Take the test</button>';
          else { const sg = suggest(r, av), q = sg && PICKS.find(x => x.id === sg); h += '<p>Test result: ' + esc(r.level) + (r.rating != null ? ' (rating ' + esc(r.rating) + ')' : '') + '.</p>' + (q ? '<p>I would start you at ' + esc(q.name) + '. <button data-sl="pick" data-p="' + q.id + '">Accept</button></p>' : ''); }
        }
        sh().innerHTML = '<div class="cr">' + h + '</div>';
      } catch (e) { sh().innerHTML = ''; }   // a broken start file hides the section, the weekly plan stays
    };
    const mount = fn => { end(); const el = sh(); el.innerHTML = '<div></div>'; try { stop = fn(el.firstChild); } catch (e) { drawStart('That part could not start.'); } };
    const startClick = e => {
      const b = e.target.closest('[data-sl]'); if (!b) return; e.preventDefault();
      const k = b.dataset.sl, st = A().store, BS = root.BoardSense;
      if (k === 'pick') { setStart(st, b.dataset.p, null); drawStart(); }
      else if (k === 'change') { setStart(st, null); drawStart(); }
      else if (k === 'cont') mount(el => root.StartLessons.open(root.StartLessons.next(), el, () => drawStart()));
      else if (k === 'trial') { const id = placeGame(BS); mount(el => BS.place.run(id, el, { retake: true }, () => { setStart(st, 'rules', Object.assign({ game: id }, BS.place.status(id) || { skipped: true })); drawStart(); })); }
      else if (k === 'bs') { if (M) M.open('boardsense', ctx); else ctx.show('boardsense'); }
      else if (k === 'test') mount(el => root.StartInstructor.open(el, res => { setStart(st, 'advanced', res); drawStart(); }));
    };
    host.onclick = e => {
      if (e.target.closest('.crs')) return startClick(e);   // clicks inside a start lesson or trial are theirs
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if ('tkGo' in b.dataset) { const tk = nextTask(load(), new Date()); if (tk && M && tk.tool) M.open(tk.tool, ctx); else if (tk) { tick({ tab: tk.tab }); ctx.show(tk.tab || 'boardsense'); } return; }   // the Next line's Go: the first open task
      if (b.dataset.fin) { const s = load(); if (finish(s, new Date())) save(s); draw(); }
      else if (M && b.dataset.tool) M.open(b.dataset.tool, ctx);
      else { tick({ tab: b.dataset.t }); ctx.show(b.dataset.t); }
    };
    host.innerHTML = '<div class="crs"></div><div class="crw"></div>';
    drawStart(); draw();
    const s = load(); if (!s.intro) { s.intro = 1; save(s); }   // the intro shows once; the next draw gives the week line
    return () => { end(); if (off) off(); redraw = null; host.onclick = null; };
  };
  if (root.ChessMode) { root.ChessMode.register({ id: 'classroom', name: 'Classroom', label: 'School', desc: 'Lessons and homework, like a chess school.', ways }); listen(); }
})();
