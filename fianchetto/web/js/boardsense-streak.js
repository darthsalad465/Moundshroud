// Board Sense P4 card streak: the only real streak. +1 on the first cardComplete of each local day; freezes cover missed days. Store 'bs-streak'. Numbers: BoardSense.config.streak. (BoardSense.streak() is the old play-days count, untouched.)
(function (root) {
  const BS = root.BoardSense; if (!BS) throw new Error('boardsense.js must load before boardsense-streak.js');
  const C = BS.addConfig('streak', {
    freezeEvery: 7, maxFreezes: 2,          // earn one freeze each time the streak reaches a multiple of this; hold at most this many
    goals: [7, 14, 30], goal: 7,            // choices for the streak goal; the default
    milestones: [7, 30, 100, 365],          // streak lengths that fire bs:streakMilestone
    historyCap: 800                         // dates kept for the calendar
  });
  const KEY = 'bs-streak', mem = {}, A = () => root.ChessApp;
  const load = () => { const d = A() && A().store ? A().store.get(KEY, null) : (mem[KEY] ? JSON.parse(mem[KEY]) : null); return d && Array.isArray(d.history) ? d : { count: 0, best: 0, freezes: 0, goal: C.goal, last: null, history: [], frozen: [] }; };
  const save = d => { if (A() && A().store) A().store.set(KEY, d); else mem[KEY] = JSON.stringify(d); };
  const emit = (n, d) => { try { A() && A().bus && A().bus.emit(n, d); } catch (e) { } };
  const key = t => t == null ? BS.dayKey(BS._clock.now()) : typeof t === 'string' ? t : BS.dayKey(+t);   // 'YYYY-MM-DD', Date or ms -> local day
  const next = k => { const [y, m, d] = k.split('-').map(Number); return BS.dayKey(new Date(y, m - 1, d + 1).getTime()); };   // calendar step, so DST days are never 23 / 25 h gaps
  const cap = (a, n) => { if (a.length > n) a.splice(0, a.length - n); };
  const view = d => ({ count: d.count, best: d.best, freezes: d.freezes, goal: d.goal, last: d.last, history: d.history.slice(), frozen: d.frozen.slice() });
  /* apply the days missed between the last card and today (today itself is not missed yet): one freeze per day, else reset to 0 (best kept) */
  const settle = (d, today) => {
    if (!d.last || d.last >= today) return;
    for (let k = next(d.last); k < today; k = next(k)) {
      if (d.count > 0 && d.freezes > 0) { d.freezes--; d.frozen.push(k); d.last = k; }
      else { d.count = 0; d.last = k; }
    }
    cap(d.frozen, C.historyCap);
  };
  const catchUp = today => { const d = load(); settle(d, key(today)); save(d); return view(d); };
  const onCardComplete = date => {
    const d = load(), k = key(date);
    if (d.last && d.last >= k && d.history.includes(k)) return { count: d.count, best: d.best };   // already counted today (or a clock going backwards)
    settle(d, k); d.count++; d.last = k; d.history.push(k); cap(d.history, C.historyCap);
    if (d.count > d.best) d.best = d.count;
    if (d.count % C.freezeEvery === 0 && d.freezes < C.maxFreezes) d.freezes++;
    const out = { count: d.count, best: d.best };
    if (C.milestones.includes(d.count)) { out.milestone = d.count; emit('bs:streakMilestone', { days: d.count }); }
    save(d); return out;
  };
  const setGoal = g => { if (!C.goals.includes(g)) throw new Error('goal must be one of ' + C.goals.join(', ')); const d = load(); d.goal = g; save(d); return g; };
  /* this week Mon-Sun for the streak's day dots: [{ key, label, state: done | frozen | missed | today | future }] (pure; s = state()) */
  const week = (s, today) => {
    today = key(today); const [y, m, d] = today.split('-').map(Number), t0 = new Date(y, m - 1, d), mon = d - ((t0.getDay() + 6) % 7), H = new Set(s.history || []), F = new Set(s.frozen || []);
    return 'MTWTFSS'.split('').map((label, i) => { const k = BS.dayKey(new Date(y, m - 1, mon + i).getTime()); return { key: k, label, state: H.has(k) ? 'done' : F.has(k) ? 'frozen' : k === today ? 'today' : k > today ? 'future' : 'missed' }; });
  };
  BS.cardStreak = { onCardComplete, catchUp, setGoal, week, state: () => view(load()) };
})(typeof window !== 'undefined' ? window : globalThis);
