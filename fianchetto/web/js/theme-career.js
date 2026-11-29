// Career, a special theme (docs/THEMES.md): the whole UI is a chess career game. Sets window.CareerLogic (pure, no DOM; self-check tools/career-logic-test.js)
// and registers ChessMode 'career' (the screens, drawn from mount(root, ctx); art in theme-career-art.js).
// Core loop: a 48-week season calendar of events (entry rating rules, fees, prizes). Event games are real bot games (ctx.playBot) near the event's strength; the career Elo moves only with those results.
// Between events you train with the app's real tools (ModeTools use -> prep stats opening/calc/endgame/nerves). Prep gives an edge in the next event (more time, opponent preview, a hint), never a result.
// Norms and titles (CM, FM, IM, GM) come from event performance; Candidates and the title match come from qualification. Save: store key 'career-save' (v2). Old careers (ls 'chcareers' / 'chcareer_<id>') are read, never changed.
(function (root) {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), R0 = Math.round, R1 = x => Math.round(x * 10) / 10;
  const mulberry = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const pickR = (rng, a) => a[Math.floor(rng() * a.length)];
  const WEEKS = 48, KEEP_MAIL = 60, KEEP_PRESS = 30, KEEP_HIST = 240;

  /* ---------------- content ---------------- */
  const ERA = {   // champions are fictional on purpose
    romantic: { n: 'The Romantic Era', year: 1858, cur: '£', paper: 'The Chess Courier', fame: 'readers', champ: { n: 'Lord Ashcombe', r: 2550 }, coach: 'Mr. Aldous Pym', rival: ['Edmund Hale', 'Percival Wren'] },
    golden: { n: 'The Golden Age', year: 1921, cur: '$', paper: 'The Evening Gazette', fame: 'listeners', champ: { n: 'Count Valdemar', r: 2750 }, coach: 'Mrs. Irena Volkova', rival: ['Lazlo Barta', 'Henri Duval'] },
    cold: { n: 'The Cold War Era', year: 1972, cur: '$', paper: 'Sports Weekly', fame: 'viewers', champ: { n: 'Arkady Vostrov', r: 2780 }, coach: 'Coach Dmitri Orlov', rival: ['Viktor Lund', 'Andrei Petrenko'] },
    modern: { n: 'The Computer Age', year: 2005, cur: '$', paper: 'The Chess Digest', fame: 'followers', champ: { n: 'Viktor Kozlov', r: 2830 }, coach: 'Coach Marlow', rival: ['Dev Mehta', 'Sofia Brandt'] },
    stream: { n: 'The Streaming Era', year: 2023, cur: '$', paper: 'ChessWire', fame: 'subscribers', champ: { n: 'Elena Marquez', r: 2860 }, coach: 'Coach Marlow', rival: ['Kai Nakamura', 'Zoe Whitfield'] }
  };
  // events: min/max = rating range that may enter; fld = opponent rating range (the event's strength); prize = 1st/2nd/3rd; slots = per season
  const EVENTS = {
    local: { id: 'local', n: 'Local Open', min: 0, max: 1300, rounds: 4, fld: [350, 950], fee: 0, trip: 0, prize: [40, 20, 10], tc: '600+0', weeks: 1, fame: 3, slots: 4, venue: 'hall' },
    city: { id: 'city', n: 'City Open', min: 1000, max: 1750, rounds: 5, fld: [800, 1500], fee: 20, trip: 10, prize: [200, 100, 50], tc: '900+5', weeks: 1, fame: 6, slots: 3, venue: 'club' },
    regional: { id: 'regional', n: 'Regional Championship', min: 1400, max: 2050, rounds: 7, fld: [1200, 1900], fee: 60, trip: 40, prize: [800, 400, 200], tc: '900+10', weeks: 2, fame: 14, slots: 2, venue: 'regional' },
    national: { id: 'national', n: 'National Championship', min: 1800, max: 2500, rounds: 9, fld: [1800, 2450], fee: 150, trip: 120, prize: [5000, 2500, 1200], tc: '1800+0', weeks: 2, fame: 40, slots: 1, venue: 'national' },
    international: { id: 'international', n: 'International Open', min: 2100, max: 2700, rounds: 9, fld: [2100, 2600], fee: 250, trip: 400, prize: [9000, 5000, 2500], tc: '1800+0', weeks: 2, fame: 60, slots: 2, venue: 'international' },
    invitational: { id: 'invitational', n: 'Super Invitational', min: 2400, max: 3000, invite: true, rounds: 9, fld: [2500, 2780], fee: 0, trip: 0, prize: [60000, 30000, 15000], tc: '1800+20', weeks: 3, fame: 200, slots: 1, venue: 'invitational' },
    candidates: { id: 'candidates', n: 'Candidates Tournament', min: 2000, max: 3200, qual: 'cand', rounds: 9, fld: [2650, 2800], fee: 0, trip: 0, prize: [100000, 50000, 25000], tc: '1800+20', weeks: 3, fame: 400, slots: 0, venue: 'candidates' },
    title: { id: 'title', n: 'World Championship Match', min: 2000, max: 3200, qual: 'title', rounds: 12, fld: [0, 0], fee: 0, trip: 0, prize: [500000, 120000, 0], tc: '1800+20', weeks: 3, fame: 2000, slots: 0, venue: 'title' }
  };
  const CITIES = ['Springfield', 'Riverton', 'Oakdale', 'Westport', 'Lakeview', 'Harbor City', 'Ashford', 'Millbrook', 'Northgate', 'Sunnyvale', 'Rosewood', 'Grandview', 'Port Alder', 'Kingsmere', 'Stonebridge'];
  const TITLES = [   // a norm = performance >= perf over >= rounds games with average opponent >= avg; a title needs rating, peak and norms
    { id: 'CM', n: 'Candidate Master', rating: 2200, norms: 1, perf: 2300, rounds: 7, avg: 2000 },
    { id: 'FM', n: 'FIDE Master', rating: 2300, norms: 2, perf: 2400, rounds: 7, avg: 2150 },
    { id: 'IM', n: 'International Master', rating: 2400, norms: 3, perf: 2500, rounds: 9, avg: 2250 },
    { id: 'GM', n: 'Grandmaster', rating: 2500, norms: 3, perf: 2600, rounds: 9, avg: 2400 }];
  const RANKS = [[0, 'Beginner'], [800, 'Club player'], [1200, 'Tournament player'], [1600, 'Advanced player'], [2000, 'Expert']];
  const TRAIN = {   // each real tool use feeds these prep stats (weights); BOOST is the gain at weight 1 with an empty stat
    puzzles: { calc: 1 }, smart: { calc: 1 }, rush: { calc: .5, nerves: .5 }, bots: { nerves: 1 }, online: { nerves: 1 }, boardsense: { calc: .5, nerves: .5 },
    challenges: { calc: .5, endgame: .5 }, books: { opening: .5, endgame: .5 }, courses: { opening: .5, endgame: .5 }, coursedrill: { calc: .5, opening: .5 }, openings: { opening: 1 }, endgames: { endgame: 1 }, review: { opening: .34, calc: .33, endgame: .33 } };
  const STATS = [['opening', 'Opening prep', 'openings'], ['calc', 'Calculation', 'puzzles'], ['endgame', 'Endgame', 'endgames'], ['nerves', 'Nerves', 'bots']];
  const BOOST = 4, ROUND_DECAY = .985, EVENT_SPEND = .7;
  const STYLES = {   // opponent styles: manner for the bot, and a hint (real chess advice) for opening prep tier 2+
    aggressive: { manner: 'cocky', hint: 'Attacks early and sacrifices. Keep your king safe, trade the queens and punish loose pieces.' },
    solid: { manner: 'quiet', hint: 'Rarely errs in quiet positions. Look for a sharp, unbalanced middlegame and avoid early draws.' },
    tactical: { manner: 'chatty', hint: 'Loves open positions and tactics. Close the position and play for small, long-term edges.' },
    endgame: { manner: 'quiet', hint: 'Strong in endgames. Try to win in the middlegame; do not drift into a long ending.' },
    timetrouble: { manner: 'nervous', hint: 'Often short of time. Keep the position complicated and move quickly in the opening.' },
    theorist: { manner: 'friendly', hint: 'Knows the opening book deeply. Leave known theory early with a sound sideline.' } };
  const FIRST = ['Marcus', 'Elena', 'Tomas', 'Priya', 'Jonas', 'Lucia', 'Omar', 'Hana', 'Ivan', 'Mei', 'Noah', 'Sara', 'Felix', 'Ana', 'Leo', 'Zara', 'Mateo', 'Ingrid', 'Kofi', 'Aiko'];
  const LAST = ['Stone', 'Reyes', 'Novak', 'Chen', 'Kowal', 'Silva', 'Ito', 'Berg', 'Dahl', 'Rossi', 'Haas', 'Okafor', 'Varga', 'Lindqvist', 'Moreau', 'Haddad'];
  const SPONSORS = [{ n: 'Blue Bishop Café', pay: 60, r: 800, f: 0 }, { n: 'PawnPay Wallet', pay: 160, r: 1200, f: 10 }, { n: 'KnightBook Laptops', pay: 500, r: 1600, f: 20 }, { n: 'Rook & Co. Watches', pay: 1500, r: 1900, f: 35 }, { n: "Queen's Gambit Energy", pay: 6000, r: 2200, f: 50 }, { n: 'World Chess Partners', pay: 20000, r: 2450, f: 65 }, { n: 'Grand Meridian Hotels', pay: 60000, r: 2650, f: 80 }];

  /* ---------------- rating ---------------- */
  const expect = (a, b) => 1 / (1 + Math.pow(10, (b - a) / 400));
  const kFactor = S => S.age < 18 || S.rating < 1800 ? 40 : S.rating < 2400 ? 20 : 10;
  const rankLabel = S => { const t = S.titles.length ? TITLES.find(x => x.id === S.titles[S.titles.length - 1].id) : null; if (S.champion) return 'World Champion'; if (t) return t.n; let l = RANKS[0][1]; RANKS.forEach(r => { if (S.rating >= r[0]) l = r[1]; }); return l; };
  const titleId = S => S.titles.length ? S.titles[S.titles.length - 1].id : '';
  const hasTitle = (S, id) => S.titles.some(t => t.id === id);
  const tIndex = id => TITLES.findIndex(t => t.id === id);
  const normsFor = (S, id) => S.norms.filter(n => tIndex(n.id) >= tIndex(id)).length;

  /* ---------------- career creation, save, old careers ---------------- */
  const blankSeason = S => ({ r0: S.rating, w: 0, d: 0, l: 0, events: 0, prize: 0, best: null, norms: 0, titles: [], trained: {} });
  const newCareer = o => {
    o = o || {}; const era = ERA[o.era] ? o.era : 'modern', E = ERA[era], seed = (o.seed != null ? o.seed : Date.now()) >>> 0, rng = mulberry(seed ^ 0x5bd1e995), now = o.now || Date.now();
    const S = { v: 2, id: 'k' + seed.toString(36), name: String(o.name || 'Alex').slice(0, 24), flag: o.flag || '', era, seed, look: o.look || { skin: 1, hair: '#4a3020', style: 'short', shirt: '#2f6f5f' },
      age: 10, season: 1, week: 1, rating: 600, peak: 600, rec: { w: 0, d: 0, l: 0, events: 0, wins: 0, podiums: 0, earn: 0 }, money: 100, fame: 0,
      prep: { opening: 0, calc: 0, endgame: 0, nerves: 0 }, bankT: now, train: {}, titles: [], norms: [], trophies: [], press: [], inbox: [], mailKeys: {}, hist: [{ r: 600, s: 1, w: 1 }], seasons: [],
      q: { cand: false, title: false }, champion: null, cal: [], carry: [], sponsors: [], offered: {}, t: null, pendingReview: null, nextId: 1,
      coach: { n: E.coach, female: /^(Mrs|Ms|Miss)\./.test(E.coach) }, rival: { n: pickR(rng, E.rival), r: 650, w: 0, l: 0, look: { skin: R0(rng() * 4), style: pickR(rng, ['side', 'crop', 'long']), hair: pickR(rng, ['#1d1b22', '#2a1a14', '#a83a2a']) } },
      opts: { pace: 1 }, legacy: null };
    S.ss = blankSeason(S); buildCalendar(S);
    addMail(S, { key: 'welcome', who: 'coach', from: S.coach.n, subj: 'Welcome to your first season', body: 'I will be in your corner. Here is how it works: pick events from the calendar, and before each one, train with the real tools (puzzles, openings, endgames, bot games). Every bit of preparation gives you a small edge at the board, but the games are yours to play. Start with a Local Open. Your Home screen always shows your next goal.', act: { type: 'view', v: 'cal', label: 'Open the calendar' } });
    return S;
  };
  const load = st => { try { const s = st.get('career-save', null); return s && s.v === 2 ? s : null; } catch (e) { return null; } };
  const save = (st, S) => { try { st.set('career-save', S); return true; } catch (e) { return false; } };
  const oldCareers = st => {   // read only: the Chess hub career (chess-career.js) keeps its own saves
    const out = []; try { const ix = st.get('chcareers', null); const list = ix && ix.list || []; list.forEach(c => { const o = st.get('chcareer_' + c.id, null); if (o && o.v === 1) { o.id = o.id || c.id; out.push(o); } }); const single = st.get('chcareer', null); if (single && single.v === 1 && !out.length) out.push(single); } catch (e) { }
    return out;
  };
  const migrate = (old, o) => {
    o = o || {}; const era = ERA[old.era] ? old.era : 'modern', S = newCareer({ name: old.name, era, flag: old.flag || '', seed: hash('old:' + (old.id || old.name)), now: o.now });
    S.age = Math.max(10, old.age || 10); S.rating = R0(old.rating || 600); S.peak = R0(Math.max(old.peak || 0, S.rating)); S.money = R0(old.money != null ? old.money : 100); S.fame = clamp(R0(Math.log10((old.fans || 0) + 1) * 20), 0, 100);
    if (old.coach && old.coach.n) { S.coach.n = old.coach.n; S.coach.female = /^(Mrs|Ms|Miss)\./.test(old.coach.n); } if (old.rival && old.rival.n) { S.rival.n = old.rival.n; S.rival.r = R0(old.rival.r || 700); }
    const rc = old.rec || {}; S.rec = { w: rc.w || 0, d: rc.d || 0, l: rc.l || 0, events: rc.events || 0, wins: rc.wins || 0, podiums: rc.wins || 0, earn: R0(rc.earn || 0) };
    const hof = (old.hof || []).join(' | ').toLowerCase(); let top = -1; TITLES.forEach((t, i) => { if (hof.includes(t.n.toLowerCase()) || (old.peak >= t.rating && old.rating >= t.rating)) top = i; });
    for (let i = 0; i <= top; i++) { S.titles.push({ id: TITLES[i].id, season: 0, legacy: true }); for (let k = 0; k < TITLES[i].norms; k++) S.norms.push({ id: TITLES[i].id, legacy: true }); }
    const f = old.flags || {}; if (f.champion) { S.champion = { season: 0, legacy: true }; S.q.title = false; } else { S.q.cand = !!f.candInvite; S.q.title = !!f.cand; }
    if (rc.wins) S.trophies.push({ kind: 'gold', name: 'Event wins from your old career', sub: rc.wins + ' wins', season: 0, legacy: true });
    if (S.champion) S.trophies.push({ kind: 'world', name: 'World Champion (old career)', sub: '', season: 0, legacy: true });
    S.hist = [{ r: S.rating, s: 1, w: 1 }]; S.legacy = { id: old.id || '', week: old.week || 0 }; S.carry = []; S.ss = blankSeason(S); buildCalendar(S); if (S.q.cand) { S.cal = S.cal.filter(e => e.type !== 'candidates'); addEvent(S, 'candidates', 3); } if (S.q.title) { S.cal = S.cal.filter(e => e.type !== 'title'); addEvent(S, 'title', 3); }
    S.inbox = []; S.mailKeys = {}; addMail(S, { key: 'welcome', who: 'coach', from: S.coach.n, subj: 'Your career carries over', body: 'Your old career is here: rating ' + S.rating + (top >= 0 ? ', ' + TITLES[top].n : '') + '. Prep stats start from zero. They are earned by real training before each event.' });
    return S;
  };

  /* ---------------- mail and press ---------------- */
  function addMail(S, m) {
    if (m.key) { if (S.mailKeys[m.key]) return null; S.mailKeys[m.key] = 1; }
    const x = Object.assign({ id: 'm' + (S.nextId++), week: S.week, season: S.season, read: false }, m); S.inbox.unshift(x); if (S.inbox.length > KEEP_MAIL) S.inbox.length = KEEP_MAIL; return x;
  }
  const unread = S => S.inbox.filter(m => !m.read).length;
  const headline = (S, kind, d) => {
    d = d || {}; const E = ERA[S.era], n = S.name, T = {
      win: [n + ' wins the ' + d.ev, 'First place with ' + d.score + ', ahead of ' + (d.second || 'the field') + '. Prize: ' + E.cur + d.prize + '.'],
      podium: [n + ' takes place ' + d.place + ' at the ' + d.ev, d.score + ' points and ' + E.cur + d.prize + ' in prize money.'],
      upset: [n + ' stuns a ' + d.opp + '-rated opponent', 'A win against a much stronger player at the ' + d.ev + '.'],
      norm: [n + ' scores a ' + d.title + ' norm', 'A performance of ' + d.perf + ' at the ' + d.ev + '.'],
      title: [n + ' is now a ' + d.titleName, 'The ' + d.title + ' title is official.'],
      qualify: [n + ' qualifies for the ' + d.next, 'A top finish opens the way to the next stage.'],
      champion: [n.toUpperCase() + ' IS WORLD CHAMPION', 'Beating ' + d.opp + ' ' + d.score + ' in the title match.'],
      lostmatch: [n + ' falls short in the title match', d.opp + ' keeps the crown, ' + d.score + '.'],
      collapse: [n + ' struggles at the ' + d.ev, 'Only ' + d.score + '. The rating takes a hit.'],
      field: [d.winner + ' wins the ' + d.ev, 'On ' + d.wscore + ' points. ' + n + ' finished ' + d.place + (d.place === 1 ? 'st' : d.place === 2 ? 'nd' : d.place === 3 ? 'rd' : 'th') + ' with ' + d.score + '.'],
      streak: [n + ' wins ' + d.k + ' in a row', 'A long run of wins at the ' + d.ev + ' has the club talking.'],
      unbeaten: [n + ' goes unbeaten at the ' + d.ev, d.score + ' without a single loss.'],
      comeback: [n + ' bounces back at the ' + d.ev, 'After a loss in the opening rounds, ' + d.score + ' the rest of the way.'],
      rival: [n + ' and ' + S.rival.n + ': the rivalry heats up', d.text || ''] };
    const t = T[kind] || T.podium, h = { k: kind, h: t[0], s: t[1], season: S.season, week: S.week, year: ERA[S.era].year + S.season - 1 }; S.press.unshift(h); if (S.press.length > KEEP_PRESS) S.press.length = KEEP_PRESS; return h;
  };

  /* ---------------- calendar ---------------- */
  function addEvent(S, type, notBefore) {
    const E = EVENTS[type], from = Math.max(2, S.week + (notBefore || 2)); const busy = w => S.cal.some(e => e.status !== 'passed' && w < e.week + e.weeks + 1 && e.week < w + E.weeks + 1);
    for (let w = from; w + E.weeks - 1 <= WEEKS - 1; w++) if (!busy(w)) { const ev = mkEvent(S, type, w, S.cal.length); S.cal.push(ev); S.cal.sort((a, b) => a.week - b.week); return ev; }
    // no free window: the federation's event takes the dates; open (not entered) events in the way are dropped
    const hard = w => S.cal.some(e => (e.status === 'entered' || e.status === 'done') && w < e.week + e.weeks + 1 && e.week < w + E.weeks + 1);
    for (let w = Math.max(from, S.week + 1); w + E.weeks - 1 <= WEEKS - 1; w++) if (!hard(w)) { S.cal = S.cal.filter(e => !(e.status === 'open' && w < e.week + e.weeks + 1 && e.week < w + E.weeks + 1)); const ev = mkEvent(S, type, w, S.cal.length); S.cal.push(ev); S.cal.sort((a, b) => a.week - b.week); return ev; }
    S.carry.push(type); return null;
  }
  function mkEvent(S, type, week, i) { const E = EVENTS[type], rng = mulberry(hash(S.seed + ':ev:' + S.season + ':' + type + ':' + i)), city = type === 'national' || type === 'candidates' || type === 'title' ? '' : pickR(rng, CITIES); return { id: S.season + ':' + type + ':' + week, type, name: type === 'local' ? city + ' Local Open' : type === 'city' ? city + ' City Open' : type === 'regional' ? city + ' Regional Championship' : type === 'international' ? city + ' International' : type === 'invitational' ? city + ' Super Invitational' : E.n, city, week, weeks: E.weeks, status: 'open', result: null }; }
  function buildCalendar(S) {
    const rng = mulberry(hash(S.seed + ':cal:' + S.season)); S.cal = []; const order = ['invitational', 'national', 'international', 'regional', 'city', 'local'], list = [];
    S.carry.splice(0).forEach(t => list.push(t)); if (S.q.cand && !list.includes('candidates') && !S.carry.includes('candidates')) list.push('candidates'); if (S.q.title && !list.includes('title')) list.push('title');
    order.forEach(t => { for (let i = 0; i < EVENTS[t].slots; i++) list.push(t); });
    const busy = (w, E) => S.cal.some(e => w < e.week + e.weeks + 1 && e.week < w + E.weeks + 1);
    if (S.season === 1 && S.rating < 1000 && list.includes('local')) { list.splice(list.indexOf('local'), 1); S.cal.push(mkEvent(S, 'local', 3, 99)); }   // a first event early, so a new player can start
    list.forEach((t, i) => { const E = EVENTS[t]; for (let k = 0; k < 120; k++) { const w = 2 + Math.floor(rng() * (WEEKS - 3 - E.weeks)); if (!busy(w, E)) { S.cal.push(mkEvent(S, t, w, i)); return; } } });
    S.cal.sort((a, b) => a.week - b.week); return S.cal;
  }
  const evOf = (S, id) => S.cal.find(e => e.id === id) || null;
  const nextEntered = S => S.cal.filter(e => e.status === 'entered').sort((a, b) => a.week - b.week)[0] || null;
  const nextOpen = S => S.cal.filter(e => e.status === 'open' && e.week >= S.week).sort((a, b) => a.week - b.week)[0] || null;
  const fee = (S, ev) => EVENTS[ev.type].fee + EVENTS[ev.type].trip;
  // locks: what the player must do to open an event type. `how` has no end stop. lockSent is the same wording as ThemeKit.lockText (the screens draw that one from name + how; the test compares the two)
  const RULES = { cand: 'finish in the top 3 at a National, International or Super Invitational, with rating 2550+ and the IM or GM title' };
  const lockSent = (name, how) => { if (!how) throw new Error('lock without how: ' + name); return name + ' is locked. To open it: ' + how + '.'; };
  function lockInfo(S, type) {
    const E = EVENTS[type]; if (!E) return null;
    if (E.qual === 'cand' && !S.q.cand) return { short: 'qualify first', how: RULES.cand + ' (you have rating ' + R0(S.rating) + ' and ' + (titleId(S) ? 'the ' + titleId(S) + ' title' : 'no title') + ')' };
    if (E.qual === 'title' && !S.q.title) return { short: 'win the Candidates', how: 'win the Candidates Tournament. Only its winner plays the world champion' };
    const parts = [], tips = []; if (S.rating < E.min) { parts.push('rating ' + E.min + ' (you have ' + R0(S.rating) + ')'); tips.push('Win games in smaller events to raise your rating'); } if (E.invite && S.fame < 25) { parts.push('fame 25 (you have ' + R0(S.fame) + ')'); tips.push('Invitations come with fame, and top 3 finishes raise it'); }
    return parts.length ? { short: parts.map(p => p.replace(/ \(.*$/, '')).join(', '), how: 'reach ' + parts.join(' and ') + '. ' + tips.join('. ') } : null;
  }
  function canEnter(S, ev) {
    const no = (why, short, x) => Object.assign({ ok: false, why, short }, x);   // short = a few words for tables
    if (!ev) return no('No such event.', 'none'); const E = EVENTS[ev.type]; if (ev.status !== 'open') return no(ev.status === 'entered' ? 'Already entered.' : 'This event is closed.', ev.status === 'entered' ? 'entered' : 'closed');
    if (ev.week < S.week) return no('This event already started.', 'started');
    if (S.t && !S.t.done) return no('Finish your current event first.', 'event running');
    const lk = lockInfo(S, ev.type); if (lk) { const name = ev.name || E.n; return no(lockSent(name, lk.how), lk.short, { name, how: lk.how }); }
    if (S.rating > E.max) return no('Too strong for this event (rating limit ' + E.max + '). Look for a bigger event.', 'too strong');
    if (S.money < fee(S, ev)) return no('Cannot afford the entry and travel (' + ERA[S.era].cur + fee(S, ev) + ', you have ' + ERA[S.era].cur + R0(S.money) + '). Win prize money in a cheaper event first.', 'low money');
    const clash = S.cal.find(e => e.status === 'entered' && e.id !== ev.id && ev.week < e.week + e.weeks && e.week < ev.week + ev.weeks); if (clash) return no('Clashes with ' + clash.name + '.', 'clash');
    return { ok: true, why: '' };
  }
  function enter(S, id) { const ev = evOf(S, id), c = canEnter(S, ev); if (!c.ok) return c; S.money -= fee(S, ev); ev.status = 'entered'; return { ok: true, why: 'Entered ' + ev.name + (fee(S, ev) ? ' (paid ' + ERA[S.era].cur + fee(S, ev) + ')' : '') + '.' }; }
  function withdraw(S, id) { const ev = evOf(S, id); if (!ev || ev.status !== 'entered') return { ok: false, why: 'Not entered.' }; if (S.t && !S.t.done && S.t.evId === id) return { ok: false, why: 'Use Withdraw inside the event.' }; ev.status = 'open'; S.money += EVENTS[ev.type].trip; return { ok: true, why: 'Withdrew from ' + ev.name + '. Entry fee kept, travel refunded.' }; }

  /* ---------------- preparation from real tool use ---------------- */
  // uses = { toolId: n } (new ModeTools uses since the last bank). Returns the stat gains.
  function bank(S, uses, now) {
    const gain = { opening: 0, calc: 0, endgame: 0, nerves: 0 };
    Object.keys(uses || {}).forEach(tool => { const n = uses[tool] | 0, w = TRAIN[tool]; if (!w || n <= 0) return; S.train[tool] = (S.train[tool] || 0) + n; if (S.ss) S.ss.trained[tool] = (S.ss.trained[tool] || 0) + n; for (let i = 0; i < n; i++) Object.keys(w).forEach(st => { const g = w[st] * BOOST * (1 - S.prep[st] / 100); S.prep[st] = Math.min(100, S.prep[st] + g); gain[st] += g; }); });
    Object.keys(gain).forEach(k => { gain[k] = R1(gain[k]); S.prep[k] = R1(S.prep[k]); }); S.bankT = (now || Date.now()) + 1; return gain;
  }
  const tier = v => v >= 75 ? 3 : v >= 50 ? 2 : v >= 25 ? 1 : 0;
  const perks = S => { const p = S.prep, t = { opening: tier(p.opening), calc: tier(p.calc), endgame: tier(p.endgame), nerves: tier(p.nerves) }; return { tiers: t, time: 30 * t.calc, inc: t.endgame, preview: t.opening >= 3 ? 9 : t.opening >= 1 ? 2 : 0, hint: t.opening >= 2, tiltSec: t.nerves >= 2 ? 0 : t.nerves === 1 ? 30 : 60, bigGame: t.nerves >= 3 ? 20 : 0 }; };
  const perkText = S => { const k = perks(S), a = []; if (k.time) a.push('+' + k.time + 's thinking time'); if (k.inc) a.push('+' + k.inc + 's per move'); if (k.preview) a.push('opponent preview (' + (k.preview > 8 ? 'all rounds' : 'next 2 rounds') + ')'); if (k.hint) a.push('opening hint for each opponent'); if (k.bigGame) a.push('+' + k.bigGame + 's in big games'); a.push(k.tiltSec ? 'after a loss you lose ' + k.tiltSec + 's (tilt)' : 'no tilt after a loss'); return a; };
  const weakest = S => STATS.map(s => s[0]).sort((a, b) => S.prep[a] - S.prep[b])[0];
  const spend = S => { Object.keys(S.prep).forEach(k => { S.prep[k] = R1(S.prep[k] * EVENT_SPEND); }); };

  /* ---------------- events: pairings and games ---------------- */
  function startEvent(S, id) {
    const ev = evOf(S, id); if (!ev || ev.status !== 'entered') return null; if (S.t && !S.t.done) return S.t; const E = EVENTS[ev.type], rng = mulberry(hash(S.seed + ':t:' + id));
    const lo = E.fld[0], hi = E.fld[1], k = ev.type === 'title' ? 0 : 7, field = [];
    for (let i = 0; i < k; i++) { const r = R0(lo + (hi - lo) * (.15 + .8 * rng())), res = []; for (let j = 0; j < E.rounds + 4; j++) { const e = expect(r, (lo + hi) / 2), d = .3 * (1 - Math.abs(e - .5) * 1.4), x = rng(); res.push(x < e - d / 2 ? 1 : x < e + d / 2 ? .5 : 0); } field.push({ n: pickR(rng, FIRST) + ' ' + pickR(rng, LAST), r, res, style: pickR(rng, Object.keys(STYLES)) }); }
    const champ = ERA[S.era].champ;
    S.t = { evId: id, type: ev.type, name: ev.name, n: E.rounds, r: 0, score: 0, res: [], field, perks: perks(S), start: S.rating, startWeek: S.week, color0: rng() < .5 ? 1 : -1, cur: null, inGame: false, tilt: false, rivalAt: ev.type === 'local' || ev.type === 'title' ? -1 : 1 + Math.floor(rng() * Math.min(3, E.rounds - 1)), done: null, champ: ev.type === 'title' ? { n: champ.n, r: champ.r } : null };
    S.ss.events++; return S.t;
  }
  /* ---------- opponent types (Nov 2, docs/bots/OPPONENTS.md): every opponent has a type from its rating band. Opponents (opponents.js) is optional: without it nothing here shows ---------- */
  const OPP = () => root.Opponents && root.Opponents.get && root.Opponents.forRating ? root.Opponents : null;
  const TIER_REP = [400, 900, 1500, 2300], tierOf = r => [600, 1200, 1800].filter(x => r >= x).length;   // bands 150-600, 600-1200, 1200-1800, 1800+
  // one person keeps one type while their rating stays in the same band (same name, same type: a rematch is the same player; the rival grows into a new type only when he climbs a band)
  function typeFor(S, o) {
    const O = OPP(); if (!O) return ''; const tr = tierOf(o.rival ? S.rival.r : o.r), pool = O.forRating(TIER_REP[tr]).filter(t => t.id !== 'plain'); if (!pool.length) return '';
    return pool[hash(S.seed + ':ty:' + (o.rival ? 'rival' : o.champ ? 'champ' : o.n) + ':' + tr) % pool.length].id;
  }
  const botSide = human => human > 0 ? 'b' : 'w';
  const seenKey = (S, o) => o.type ? 'career:' + S.id + ':' + (o.rival ? 'rival' : o.champ ? 'champ' : 'field') + ':' + o.type : '';   // the rival and the champion are people you meet again; a field player counts as "a player of this type"
  const playsOf = (type, side) => { const O = OPP(), t = O && O.get(type); if (!t) return ''; const top = a => a.slice().sort((x, y) => y.w - x.w)[0], l = top(t.book[side]) || top(t.book[side === 'w' ? 'b' : 'w']); return l ? l.name : 'anything'; };   // the main opening it plays on its side
  const article = l => /^the /i.test(l) ? l.toLowerCase() : (/^[aeiou]/i.test(l) ? 'an ' : 'a ') + l;
  const prepText = r => r.label + (/^(course|opening|endgame|start)$/.test(r.kind) ? ' lesson' : '');
  // what the lobby may say about an opponent. met = Opponents.seen(key), passed in by the screens so this stays pure. weak is '' until met
  function oppInfo(S, o, human, met) {
    const O = OPP(), t = O && o && o.type ? O.get(o.type) : null; if (!t) return null; const side = botSide(human), pg = O.preGame(t, side, o.n);
    return { type: t.id, label: t.label, plays: playsOf(t.id, side), hint: pg.hint, prep: pg.prep[0] || null, threat: O.fill(t.threatText, o.n), key: seenKey(S, o), met: !!met, weak: met ? O.fill(t.weakText, o.n) : '' };
  }
  // the coach's line after a game (Opponents.after). res 'W' | 'D' | 'L'. first = the weak spot was not known before this game
  function scout(S, o, res, first) {
    const O = OPP(); if (!O || !O.after || !o || !o.type) return null;
    const a = O.after(o.type, { result: res === 'W' ? 'win' : res === 'D' ? 'draw' : 'loss', firstGame: !!first, name: o.n }), lost = res === 'L', ls = lost ? [] : a.lessons;   // Leif, Nov 2: never push a lesson right after a loss (no lesson, no button); only a quiet pointer
    return { reveal: a.reveal, report: a.report, lessons: ls, text: (first ? 'Scouting report: ' : 'Remember: ') + a.report + (lost ? ' The lessons for this style are in its scouting report, if you want them.' : ls.length ? ' Lesson to try: ' + ls.map(prepText).join(', or ') + '.' : '') };
  }
  // the next round for the Goals card: 'Next round: Marcus Stone, a London robot. Prep: London System lesson.' ('' with no running event or no type)
  function nextRoundLine(S) {
    const T = S.t; if (!T || T.done || T.r >= T.n) return ''; const o = T.cur || pairing(S, T.r), i = oppInfo(S, o, T.color0 * (T.r % 2 ? -1 : 1), false); if (!i) return '';
    return '. Next round: ' + o.n + ', ' + article(i.label) + '.' + (i.prep && !T.tilt ? ' Prep: ' + prepText(i.prep) + '.' : '');   // T.tilt = you lost the last game: no lesson in the Next line right after a loss (Leif, Nov 2)
  }
  function pairing(S, r) {
    const o = pairWho(S, r), ty = typeFor(S, o); if (ty) { o.type = ty; const ks = OPP().get(ty).knobs.style; if (ks) o.style = ks; }   // a type with a style (aggressive / solid) overrides the random one, so the manner and the table agree
    return o;
  }
  function pairWho(S, r) {
    const T = S.t, E = EVENTS[T.type], rng = mulberry(hash(S.seed + ':p:' + T.evId + ':' + r));
    if (T.champ) return { n: T.champ.n, r: T.champ.r, style: 'solid', champ: true };
    const lo = E.fld[0], hi = E.fld[1], mid = (lo + hi) / 2, spread = (hi - lo) / 5;
    if (r === T.rivalAt) return { n: S.rival.n, r: clamp(R0(S.rival.r), lo, hi + 120), style: 'aggressive', rival: true };
    const pull = (T.score - r * .5) * 40, g = (rng() + rng() + rng() - 1.5) * 2;   // Swiss feel: doing well means stronger opponents
    return { n: pickR(rng, FIRST) + ' ' + pickR(rng, LAST), r: clamp(R0(mid + g * spread + pull), lo, hi), style: pickR(rng, Object.keys(STYLES)) };
  }
  const bigGame = (S, T, opp) => T.r >= T.n - 2 || opp.rival || opp.champ || opp.r >= S.rating + 100;
  function gameSetup(S) {
    const T = S.t, E = EVENTS[T.type]; if (!T.cur) T.cur = pairing(S, T.r); const opp = T.cur, p = T.perks, parts = E.tc.split('+'), base0 = +parts[0], inc0 = +parts[1] || 0, pace = S.opts && S.opts.pace || 1;
    let base = R0(base0 * pace) + p.time + (bigGame(S, T, opp) ? p.bigGame : 0) - (T.tilt ? p.tiltSec : 0), inc = inc0 + p.inc; base = Math.max(60, base);
    return { opp, tc: base + '+' + inc, base, inc, human: (T.color0 * (T.r % 2 ? -1 : 1)), round: T.r + 1, n: T.n, big: bigGame(S, T, opp), tilt: T.tilt && p.tiltSec > 0 };
  }
  const preview = S => { const T = S.t; if (!T) return []; const out = [], p = T.perks.preview; for (let i = T.r + 1; i < T.n && i <= T.r + p; i++) { const o = pairing(S, i); const w = oppInfo(S, o, T.color0 * (i % 2 ? -1 : 1), false); out.push({ round: i + 1, n: o.n, r: o.r, style: o.style, rival: !!o.rival, type: o.type || '', label: w ? w.label : '', plays: w ? w.plays : '' }); } return out; };
  function recordGame(S, res, now) {
    const T = S.t; if (!T || T.done) return null; res = res === 'W' || res === 'D' ? res : 'L'; const o = T.cur || pairing(S, T.r), sc = res === 'W' ? 1 : res === 'D' ? .5 : 0, d = R0(kFactor(S) * (sc - expect(S.rating, o.r)));
    S.rating = Math.max(100, S.rating + d); S.peak = Math.max(S.peak, S.rating); S.rec[res.toLowerCase()]++; S.ss[res.toLowerCase()]++;
    T.score += sc; T.res.push({ o: o.n, r: o.r, res, d, style: o.style, type: o.type || '', rival: !!o.rival, champ: !!o.champ }); T.r++; T.cur = null; T.inGame = false; T.tilt = res === 'L';
    S.hist.push({ r: S.rating, s: S.season, w: S.week }); if (S.hist.length > KEEP_HIST) S.hist.splice(1, S.hist.length - KEEP_HIST);
    let upset = null; if (res === 'W' && o.r >= S.rating - d + 200) upset = o.r;
    if (o.rival) { if (res === 'W') { S.rival.l++; S.rival.r = Math.max(600, S.rival.r + 6); } else { if (res === 'L') S.rival.w++; S.rival.r += res === 'L' ? 20 : 8; } }
    let over = T.r >= T.n; if (T.champ) { const opp = T.r - T.score; if (T.score > T.n / 2 || opp > T.n / 2) over = true; else if (T.r >= T.n && T.score === T.r / 2 && T.n < 16) { T.n++; over = false; } }
    return { delta: d, over, upset, rival: o.rival ? res : '', opp: o };
  }
  function standings(S) {
    const T = S.t; if (!T) return []; const k = T.r, rows = T.field.map(f => ({ n: f.n, r: f.r, score: f.res.slice(0, k).reduce((a, b) => a + b, 0) })); rows.push({ n: S.name, r: R0(S.rating), score: T.score, you: true });
    rows.sort((a, b) => b.score - a.score || b.r - a.r); rows.forEach((x, i) => { x.place = i + 1; }); return rows;
  }
  const perfRating = T => { const rs = T.res.map(x => x.r), avg = rs.reduce((a, b) => a + b, 0) / Math.max(1, rs.length); return { avg: R0(avg), perf: R0(avg + (T.score / Math.max(1, T.res.length) - .5) * 800) }; };
  function finishEvent(S) {
    const T = S.t; if (!T || T.done) return T && T.done; const ev = evOf(S, T.evId), E = EVENTS[T.type], pr = perfRating(T);
    let place = 1, prize = 0, second = '', summary;
    if (T.champ) {
      const won = T.score > T.res.length / 2; place = won ? 1 : 2; prize = won ? E.prize[0] : E.prize[1]; second = T.champ.n;
      if (won) { S.champion = { season: S.season, year: ERA[S.era].year + S.season - 1 }; S.q.title = false; S.q.cand = false; } else { S.q.title = false; S.q.cand = false; }
    } else { const st = standings(S); place = st.find(x => x.you).place; second = (st.find(x => !x.you && x.place === (place === 1 ? 2 : 1)) || {}).n; prize = place <= 3 ? E.prize[place - 1] : place <= 6 ? R0(E.prize[2] * .3) : 0; }
    const fameRaw = R0(E.fame * (place === 1 ? 2.5 : place <= 3 ? 1.6 : 1) * (T.score / Math.max(1, T.res.length) + .4) / 4), fame0 = S.fame; S.money += prize; S.fame = clamp(S.fame + fameRaw, 0, 100); const fameGain = R0(S.fame - fame0); S.rec.events++; S.rec.earn += prize; S.ss.prize += prize; if (place === 1) S.rec.wins++; if (place <= 3) S.rec.podiums++;
    const earned = [], normed = []; const newTitles = [];
    if (!T.champ) { for (let i = TITLES.length - 1; i >= 0; i--) { const t = TITLES[i]; if (T.res.length >= t.rounds && pr.perf >= t.perf && pr.avg >= t.avg) { S.norms.push({ id: t.id, ev: ev.name, perf: pr.perf, season: S.season }); normed.push(t.id); S.ss.norms++; break; } } }
    summary = { evId: ev.id, name: ev.name, type: T.type, place, score: T.score, n: T.res.length, perf: pr.perf, avgOpp: pr.avg, prize, fame: fameGain, d: R0(S.rating - T.start), norm: normed[0] || '', champion: !!(T.champ && place === 1), second: second || '' };
    const sp = summary.score + '/' + summary.n; const hl = [];
    if (summary.champion) hl.push(headline(S, 'champion', { opp: T.champ.n, score: sp }));
    else if (T.champ) hl.push(headline(S, 'lostmatch', { opp: T.champ.n, score: sp }));
    else if (place === 1) hl.push(headline(S, 'win', { ev: ev.name, score: sp, second, prize }));
    else if (place <= 3) hl.push(headline(S, 'podium', { ev: ev.name, place, score: sp, prize }));
    else if (T.score / T.n < .3 && T.n >= 4) hl.push(headline(S, 'collapse', { ev: ev.name, score: sp }));
    if (!T.champ && place > 1) { const st2 = standings(S), wn = st2.find(x => x.place === 1 && !x.you); if (wn) hl.push(headline(S, 'field', { winner: wn.n, ev: ev.name, wscore: wn.pts != null ? wn.pts : wn.score, place, score: sp })); }
    if (!T.champ) { let run = 0, best = 0; T.res.forEach(x => { run = x.res === 'W' ? run + 1 : 0; best = Math.max(best, run); }); const losses = T.res.filter(x => x.res === 'L').length;
      if (best >= 5) hl.push(headline(S, 'streak', { k: best, ev: ev.name })); else if (losses === 0 && T.res.length >= 4 && place > 1) hl.push(headline(S, 'unbeaten', { ev: ev.name, score: sp }));
      else if (T.res.length >= 5 && T.res[0].res === 'L' && T.res.slice(1).filter(x => x.res === 'W').length >= T.res.length - 2) hl.push(headline(S, 'comeback', { ev: ev.name, score: T.score - 0 + ' from ' + (T.res.length - 1) })); }
    if (normed[0]) hl.push(headline(S, 'norm', { title: normed[0], perf: pr.perf, ev: ev.name }));
    const up = T.res.filter(x => x.res === 'W').sort((a, b) => b.r - a.r)[0]; if (up && up.r >= T.start + 200) hl.push(headline(S, 'upset', { opp: up.r, ev: ev.name }));
    // trophies
    if (place <= 3 || summary.champion) S.trophies.push({ kind: summary.champion ? 'world' : ['gold', 'silver', 'bronze'][place - 1], name: ev.name, sub: sp + ' · place ' + place, season: S.season });
    if (normed[0]) S.trophies.push({ kind: 'norm', name: normed[0] + ' norm', sub: ev.name + ', performance ' + pr.perf, season: S.season });
    // qualification
    if (!T.champ && T.type === 'candidates') { if (place === 1) { S.q.title = true; S.q.cand = false; headline(S, 'qualify', { next: 'World Championship Match' }); addEvent(S, 'title', 3); addMail(S, { key: 'qt' + S.season, who: 'fed', from: 'World Chess Federation', subj: 'You are the challenger', body: 'You won the Candidates Tournament. The title match against ' + ERA[S.era].champ.n + ' is on the calendar.' }); } else { S.q.cand = false; } }
    else if (!T.champ && ['invitational', 'international', 'national'].includes(T.type) && place <= 3 && S.rating >= 2550 && (hasTitle(S, 'IM') || hasTitle(S, 'GM')) && !S.q.cand && !S.q.title) { S.q.cand = true; headline(S, 'qualify', { next: 'Candidates Tournament' }); const ce = addEvent(S, 'candidates', 3); addMail(S, { key: 'qc' + S.season, who: 'fed', from: 'World Chess Federation', subj: 'Candidates Tournament: you qualified', body: 'Your result earns a place in the Candidates Tournament. The winner plays the world champion.' + (ce ? '' : ' It will be held early next season.') }); }
    spend(S); S.ss.best = !S.ss.best || place < S.ss.best.place || (place === S.ss.best.place && T.score > S.ss.best.score) ? { name: ev.name, place, score: T.score, n: T.res.length } : S.ss.best;
    ev.status = 'done'; ev.result = { place, score: T.score, n: T.res.length, perf: pr.perf, prize }; T.done = summary; T.headlines = hl.map(h => h.h);
    newTitles.push.apply(newTitles, checkTitles(S)); summary.titles = newTitles.map(t => t.id);
    S.press.filter(h => h.k === 'title' && h.season === S.season && h.week === S.week && summary.titles.some(id => h.h.indexOf(TITLES.find(x => x.id === id).n) > 0)).forEach(h => { if (T.headlines.indexOf(h.h) < 0) T.headlines.push(h.h); });
    debrief(S, summary); return summary;
  }
  function checkTitles(S) {
    const out = []; TITLES.forEach(t => { if (!hasTitle(S, t.id) && S.peak >= t.rating && S.rating >= t.rating - 50 && normsFor(S, t.id) >= t.norms) { S.titles.push({ id: t.id, season: S.season, week: S.week }); S.trophies.push({ kind: 'title', name: t.n, sub: 'Title awarded', season: S.season }); S.ss.titles.push(t.id); headline(S, 'title', { title: t.id, titleName: t.n }); addMail(S, { key: 'title:' + t.id, who: 'fed', from: 'World Chess Federation', subj: 'Title confirmed: ' + t.n, body: 'Congratulations. Your rating and your norms meet the requirements. You are now a ' + t.n + '.' }); out.push(t); } });
    return out;
  }
  function debrief(S, s) {
    const good = s.place <= 3, ratio = s.score / s.n; let body;
    if (s.champion) body = 'World champion. I have no more advice, only pride.';
    else if (good) body = 'Place ' + s.place + ', ' + s.score + ' from ' + s.n + '. ' + (s.norm ? 'And a ' + s.norm + ' norm! ' : '') + 'Well played. Now rest a little, then train ' + weakestName(S) + '.';
    else if (ratio < .35) body = 'A hard event. Look at your losses, not at the table. Open game review and find where each game turned. Then ' + weakestName(S) + ' needs work.';
    else body = 'A fair result, ' + s.score + ' from ' + s.n + '. ' + (s.d >= 0 ? 'The rating went up by ' + s.d + '.' : 'The rating dropped by ' + (-s.d) + ', but that is part of it.') + ' Train ' + weakestName(S) + ' before the next one.';
    addMail(S, { who: 'coach', from: S.coach.n, subj: 'Debrief: ' + s.name, body, act: { type: 'view', v: 'train', label: 'Go to training' } });
    if (S.t && S.t.res.some(x => x.rival)) { const w = S.t.res.filter(x => x.rival)[0]; addMail(S, { who: 'rival', from: S.rival.n, subj: w.res === 'W' ? 'Lucky, this time' : w.res === 'L' ? 'Nice try' : 'Not bad', body: w.res === 'W' ? 'You got the better of me. Do not get used to it. I will see you at the next one.' : w.res === 'L' ? 'Better luck next time. I will be keeping the points.' : 'A draw. I expected more from you.' }); }
  }
  const weakestName = S => STATS.find(s => s[0] === weakest(S))[1].toLowerCase();
  function withdrawEvent(S) { const T = S.t; if (!T || T.done) return null; while (T.r < T.n && !T.champ) { T.res.push({ o: '(withdrawn)', r: 0, res: 'L', d: 0, forfeit: true }); T.r++; } return finishWithdrawn(S); }
  function finishWithdrawn(S) { const T = S.t, ev = evOf(S, T.evId); const st = standings(S); T.done = { evId: ev.id, name: ev.name, type: T.type, place: st.find(x => x.you).place, score: T.score, n: T.res.length, perf: 0, avgOpp: 0, prize: 0, fame: 0, d: R0(S.rating - T.start), norm: '', champion: false, second: '', withdrawn: true, titles: [] }; ev.status = 'done'; ev.result = { withdrawn: true }; spend(S); return T.done; }

  /* ---------------- time ---------------- */
  const TIPLINES = {   // real chess advice, three wordings per prep stat (the coach does not repeat himself)
    opening: [['Your opening prep is thin', 'Pick one reply to 1.e4 and one to 1.d4 and learn the first eight moves and the ideas behind them. Ten minutes in Openings is enough to start.'], ['Know your first ten moves', 'Players below master level lose most games in the middlegame, but a bad opening gives them the worst version of it. Read one chapter or run one course lesson.'], ['A repertoire beats a memory', 'Do not memorise lines you do not understand. Learn the plan: where the pieces go, which pawn breaks matter. The Openings and Books tools both help.']],
    calc: [['Your calculation is rusty', 'Solve a few puzzles every day. Look at every check, capture and threat before you move. Puzzles and Smart tactics feed this directly.'], ['Train your eyes, not your luck', 'A tactic you saw in training is a tactic you will see at the board. Work through a short puzzle set and say the whole line before you move.'], ['Slow down on the hard move', 'When the position gets sharp, count the forcing moves first. A puzzle session before the event keeps that habit sharp.']],
    endgame: [['Your endgames need work', 'Many games are decided in the ending. Learn the basic wins: king and pawn, rook endings, the opposition. The Endgames tool has all of them.'], ['Do not drift into endings blind', 'If you cannot tell a won ending from a drawn one, you will trade into the wrong ones. A few minutes of Endgames each day closes that gap.'], ['Technique wins points', 'You will reach better positions that you cannot finish. Practise converting a clear advantage; the Courses and Books tools have good ending chapters.']],
    nerves: [['Play more real games', 'Nerves come from not playing enough. Play a few bot games at the time control of your next event. You will stop noticing the clock.'], ['Pressure is a skill', 'The first time you play a big game, your hands shake. Bot games and Rush are the cheapest way to get used to that feeling.'], ['After a loss, reset', 'Tilt costs more rating than any one blunder. Practise playing another game right after a loss. Bot games are made for it.']] };
  function coachTip(S) {
    const w = weakest(S), name = STATS.find(s => s[0] === w)[1]; if (S.prep[w] >= 25) return; void name;
    const tool = STATS.find(s => s[0] === w)[2], k = 'tip:' + w + ':' + S.season + ':' + Math.floor(S.week / 12), L2 = TIPLINES[w], t = L2[hash(S.seed + k) % L2.length];
    addMail(S, { key: k, who: 'coach', from: S.coach.n, subj: t[0], body: t[1], act: { type: 'tool', id: tool, label: 'Train now' } });
  }
  // flavor mail: letters from fans, club, family, the paper, the rival, organizers and a bit of chess history. Each kind at most once per 9 weeks; none gives money, rating or prep
  const FACTS = [[1851, 'The first international chess tournament was played in London in 1851. It was a knockout, and a single lost match sent a player home.'], [1895, 'Hastings 1895 is remembered as one of the strongest tournaments of its century. Many of the top players of the day took part.'], [1970, 'In 1970 FIDE adopted the Elo rating system, the same maths your career rating uses.'], [1997, 'In 1997 a computer, Deep Blue, beat the reigning world champion in a match for the first time.'], [1883, 'The first chess clocks for tournaments came in the 1880s. Before that, a slow player could simply take all day.'], [1924, 'FIDE was founded in 1924 in Paris. It still runs the titles you are working towards.']];
  const cyc = (i, a) => a[i % a.length];   // flavor mail cycles through its wordings, so the same letter never comes twice in a row
  const FLAVOR = [
    { k: 'fan', who: 'fan', ok: S => S.fame >= 6 && S.rec.events > 0, make: (S, r, i) => { const E = ERA[S.era], n = pickR(r, FIRST) + ' ' + pickR(r, LAST), b = S.ss && S.ss.best; return { from: n, subj: cyc(i, ['A letter from a fan', 'Thank you for the games', 'We watched your last event']), body: 'I am one of your ' + E.fame + ' and I just wanted to say thank you. ' + (b ? 'Your place ' + b.place + ' at the ' + b.name + ' was great to follow. ' : '') + 'Please keep playing like that. My little brother has started learning chess because of you.' }; } },
    { k: 'club', who: 'club', ok: S => S.rating < 1700, make: (S, r, i) => { const c = pickR(r, CITIES); return { from: c + ' Chess Club', subj: cyc(i, ['Club night on Friday', 'Come and play casual games', 'Our spring rapid evening']), body: 'The ' + c + ' Chess Club meets on Fridays. Bring a board and your last scoresheet: someone will go over it with you and then play a few quick games. No entry fee.', act: { type: 'tool', id: 'bots', label: 'Warm up with bot games' } }; } },
    { k: 'family', who: 'family', ok: S => S.age < 20, make: (S, r, i) => { const who = cyc(i, ['Mum', 'Dad', 'Grandma', 'Your sister']); return { from: who, subj: cyc(i, ['Proud of you', 'Do not forget to eat', 'Good luck this week']), body: 'We saw you are at ' + Math.round(S.rating) + ' now. ' + cyc(i, ['Remember that it is only a game and you are allowed to have fun.', 'Sleep before the event, and eat a real breakfast.', 'Whatever happens at the board, dinner is at seven.']) }; } },
    { k: 'press', who: 'press', ok: S => S.fame >= 20, make: (S, r, i) => ({ from: ERA[S.era].paper, subj: cyc(i, ['Interview request', 'A few questions for our readers', 'Profile: ' + S.name]), body: 'We would like a short profile of you for the sports pages. We will keep it to your games, your training and your goals. A reporter will come to the next event you play.' }) },
    { k: 'rival', who: 'rival', ok: S => S.rec.events >= 1 && S.rival && S.rival.n, make: (S, r, i) => { const up = S.rating >= S.rival.r; return { from: S.rival.n, subj: up ? cyc(i, ['You are catching me', 'Do not get comfortable']) : cyc(i, ['Still behind me?', 'I saw your last result']), body: up ? 'You have passed me on the list. Enjoy the view while it lasts. I am rated ' + Math.round(S.rival.r) + ' and I am not slowing down.' : 'I am rated ' + Math.round(S.rival.r) + ' and you are at ' + Math.round(S.rating) + '. Come and close the gap if you can. I will be at the next big one.' }; } },
    { k: 'organizer', who: 'organizer', ok: S => !!S.cal.find(e => e.status === 'open' && e.week > S.week && e.week <= S.week + 6 && e.type !== 'invitational' && canEnter(S, e).ok), make: (S, r, i) => { const e = S.cal.filter(x => x.status === 'open' && x.week > S.week && x.week <= S.week + 6 && x.type !== 'invitational' && canEnter(S, x).ok)[0]; return { from: (e.city || 'The federation') + ' organizers', subj: 'Entries open: ' + e.name, body: 'Entries are open for the ' + e.name + ' in ' + when(e.week) + '. It is a ' + EVENTS[e.type].rounds + '-round event. Spaces are limited.', act: { type: 'event', ev: e.id, label: 'See the event' } }; } },
    { k: 'history', who: 'coach', ok: S => FACTS.some(f => f[0] <= ERA[S.era].year + S.season + 1), make: (S, r, i) => { const L2 = FACTS.filter(f => f[0] <= ERA[S.era].year + S.season + 1); return { from: S.coach.n, subj: 'A bit of chess history', body: cyc(i, L2)[1] + ' Something to think about on the train home.' }; } }];
  const when = w => ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Math.min(11, Math.floor((w - 1) / 4))] + ' week ' + ((w - 1) % 4 + 1);
  function flavorMail(S) {
    if (S.week % 3 !== 1) return; const bucket = Math.floor(S.week / 9), rng = mulberry(hash(S.seed + ':fl:' + S.season + ':' + S.week));
    const ok = FLAVOR.filter(f => !S.mailKeys['fl:' + f.k + ':' + S.season + ':' + bucket] && f.ok(S)); if (!ok.length || rng() < .2) return;
    const f = pickR(rng, ok), cnt = Object.keys(S.mailKeys).filter(x => x.indexOf('fl:' + f.k + ':') === 0).length, m = f.make(S, rng, cnt); addMail(S, Object.assign({ key: 'fl:' + f.k + ':' + S.season + ':' + bucket, who: f.who }, m));
  }
  function weekTick(S) {
    S.week++; Object.keys(S.prep).forEach(k => { S.prep[k] = R1(S.prep[k] * ROUND_DECAY); });
    S.cal.forEach(e => { if (e.status === 'open' && e.week < S.week) e.status = 'passed'; if (e.status === 'entered' && e.week + e.weeks <= S.week && !(S.t && S.t.evId === e.id)) { e.status = 'passed'; addMail(S, { who: 'coach', from: S.coach.n, subj: 'You missed ' + e.name, body: 'You were entered but never sat down at the board. The fee is gone.' }); } });
    const inv = S.cal.find(e => e.type === 'invitational' && e.status === 'open' && e.week > S.week); if (inv && S.rating >= EVENTS.invitational.min && S.fame >= 25) addMail(S, { key: 'inv:' + inv.id, who: 'organizer', from: inv.city + ' Chess Club', subj: 'Invitation: ' + inv.name, body: 'We would be honoured to have you at the ' + inv.name + ' (week ' + inv.week + '). Travel and entry are on us.', act: { type: 'enter', ev: inv.id, label: 'Accept invitation' } });
    if (S.week % 6 === 0) { const sp = SPONSORS.find(s => S.rating >= s.r && S.fame >= s.f && !S.sponsors.some(x => x.n === s.n) && !S.offered[s.n]); if (sp) { S.offered[sp.n] = 1; addMail(S, { who: 'sponsor', from: sp.n, subj: 'Sponsorship offer', body: sp.n + ' offers ' + ERA[S.era].cur + sp.pay.toLocaleString() + ' per season for 3 seasons to carry their name, paid at the end of each season. Sign now and a quarter, ' + ERA[S.era].cur + R0(sp.pay / 4).toLocaleString() + ', comes at once.', act: { type: 'sponsor', n: sp.n, label: 'Accept the deal' } }); } }
    if (S.week % 4 === 0) coachTip(S);
    flavorMail(S);
    const nx = nextEntered(S); if (nx && nx.week === S.week + 1) addMail(S, { key: 'rem:' + nx.id, who: 'coach', from: S.coach.n, subj: 'Next week: ' + nx.name, body: 'Your event starts next week. Prep now counts. You can see what it gives you on the Train screen.', act: { type: 'view', v: 'train', label: 'Open training' } });
    if (S.week > WEEKS) closeSeason(S);
  }
  // advance: to the next entered event (stops there), or one week. Never skips past an entered event.
  function advance(S, weeks) {
    if (S.t && !S.t.done) return { stop: 'event' }; if (S.pendingReview) return { stop: 'review' };
    const ne = nextEntered(S); if (ne && ne.week <= S.week) return { stop: 'event', ev: ne };
    const target = ne ? ne.week : S.week + Math.max(1, weeks || 1), startW = S.week; let guard = 0;
    while (S.week < target && !S.pendingReview && guard++ < 60) weekTick(S);
    return { weeks: S.week - startW, stop: S.pendingReview ? 'review' : (nextEntered(S) && nextEntered(S).week <= S.week ? 'event' : 'done') };
  }
  const advanceTo = (S, week) => { const n = nextEntered(S); const t = n && n.week < week ? n.week : week; if (t <= S.week) return advance(S, 1); return advance(S, t - S.week); };
  function endEventTime(S) { const T = S.t, ev = evOf(S, T.evId); let guard = 0; while (S.week < ev.week + ev.weeks && !S.pendingReview && guard++ < 10) weekTick(S); S.t = null; }
  function closeSeason(S) {
    const rating = R0(S.rating), ss = S.ss, rng = mulberry(hash(S.seed + ':end:' + S.season)), d = rating - R0(ss.r0), E = ERA[S.era];
    S.sponsors.forEach(s => { S.money += s.pay; }); const income = S.sponsors.reduce((a, s) => a + s.pay, 0);
    const rv = { season: S.season, year: E.year + S.season - 1, age: S.age, r0: R0(ss.r0), r1: rating, d, w: ss.w, dr: ss.d, l: ss.l, events: ss.events, prize: ss.prize, income, best: ss.best, norms: ss.norms, titles: ss.titles.slice(), trained: Object.assign({}, ss.trained), money: S.money, fame: S.fame,
      grade: d >= 120 ? 'Breakthrough' : d >= 40 ? 'Strong' : d >= -20 ? 'Steady' : 'Tough', coach: d >= 120 ? 'This was your year. Keep the same habits.' : d >= 40 ? 'Solid progress. Do more preparation before the big events.' : d >= -20 ? 'A steady year. Next year, train more between events.' : 'A hard year, and it happens. Review your losses and rebuild.' };
    S.seasons.push(rv); S.pendingReview = rv; S.season++; S.age++; S.week = 1; S.rival.r = Math.min(2700, S.rival.r + R0(40 + rng() * 100)); S.sponsors.forEach(s => s.left--); S.sponsors = S.sponsors.filter(s => s.left > 0);
    Object.keys(S.prep).forEach(k => { S.prep[k] = R1(S.prep[k] * .9); }); S.offered = {}; S.ss = blankSeason(S); buildCalendar(S);
    if (S.money < 100) { S.money += 150; addMail(S, { who: 'fed', from: 'Youth Chess Fund', subj: 'A small grant', body: 'The fund sends ' + E.cur + '150 to help you keep entering events.' }); }
    addMail(S, { who: 'coach', from: S.coach.n, subj: 'A new season begins', body: 'A new calendar is ready. ' + rv.coach, act: { type: 'view', v: 'cal', label: 'See the calendar' } });
    return rv;
  }
  function acceptSponsor(S, name) { const sp = SPONSORS.find(s => s.n === name); if (!sp || S.sponsors.some(x => x.n === name)) return { ok: false, why: 'Not available.' }; S.sponsors.push({ n: sp.n, pay: sp.pay, left: 3 }); S.money += R0(sp.pay / 4); return { ok: true, why: 'Deal signed: ' + sp.n + ' pays ' + ERA[S.era].cur + sp.pay + ' each season for 3 seasons (and ' + ERA[S.era].cur + R0(sp.pay / 4) + ' now).' }; }

  /* ---------------- clarity: norms per event, training levels, sponsors, goals (pure; Home, Train and Career draw them) ---------------- */
  // shortcut: a strong score pulls the opponents up by about 80 (pairing's Swiss pull), so this is a guide only; the norm check in finishEvent is exact. Upgrade if pairing changes.
  const normsAt = type => { const E = EVENTS[type]; if (!E || !E.fld[1]) return []; const reach = (E.fld[0] + E.fld[1]) / 2 + 80; return TITLES.filter(t => E.rounds >= t.rounds && reach >= t.avg).map(t => t.id); };
  const fameFor = type => R0(EVENTS[type].fame * 2.5 * 1.4 / 4);   // fame for a clean win (finishEvent: fame x 2.5 for 1st x (score share + .4) / 4)
  const LEVELS = {   // what the levels at prep 25 / 50 / 75 give (the same as perks(); the test compares them)
    opening: ['Preview of your next 2 opponents', 'An opening hint for each opponent', 'Preview of every round'], calc: ['+30s thinking time', '+60s thinking time in total', '+90s thinking time in total'],
    endgame: ['+1s per move', '+2s per move', '+3s per move'], nerves: ['Tilt after a loss shrinks (60s to 30s)', 'No tilt after a loss', '+20s in big games'] };
  const usesTo = (v, w, target) => { let n = 0; while (v < target - 1e-9 && n < 999) { v += w * BOOST * (1 - v / 100); n++; } return n; };   // uses of the stat's main tool (weight w) to get from v to target
  function levelInfo(S, stat) {
    const v = S.prep[stat], t = tier(v), tool = STATS.find(s => s[0] === stat)[2], w = TRAIN[tool][stat];
    const levels = [25, 50, 75].map((at, i) => ({ at, text: LEVELS[stat][i], got: t > i, uses: t > i ? 0 : usesTo(v, w, at) })); return { v, tier: t, tool, levels, next: levels.find(l => !l.got) || null };
  }
  function sponsorInfo(S) {
    const open = SPONSORS.filter(s => !S.sponsors.some(x => x.n === s.n)), ok = s => S.rating >= s.r && S.fame >= s.f, nx = open.find(s => !ok(s));
    return { active: S.sponsors.map(s => ({ n: s.n, pay: s.pay, left: s.left })), eligible: open.filter(ok), next: nx ? { n: nx.n, pay: nx.pay, how: 'reach ' + [S.rating < nx.r && 'rating ' + nx.r + ' (you have ' + R0(S.rating) + ')', S.fame < nx.f && 'fame ' + nx.f + ' (you have ' + R0(S.fame) + ')'].filter(Boolean).join(' and ') } : null };
  }
  const TIERS = ['city', 'regional', 'national', 'international', 'invitational'];   // events that open with rating, in order
  const bestOpen = S => S.cal.filter(e => e.status === 'open' && e.week >= S.week && canEnter(S, e).ok).sort((a, b) => a.week - b.week)[0] || null;
  // goals(S): the aims you can work on now, nearest first. Each: { id, key (sort: the rating it needs, or how soon), what, where, why, go (button label), act { a: 'enter'|'pick'|'go', id?, v? }, cur?, target?, from? }
  function goals(S) {
    const out = [], c = ERA[S.era].cur, r = R0(S.rating), ev = bestOpen(S), E = EVENTS, marks = [0].concat(TIERS.map(t => E[t].min), TITLES.map(t => t.rating), [2550]);
    const grow = (id, key, g) => out.push(Object.assign({ id, key }, g)), fromOf = target => Math.max.apply(null, marks.filter(m => m < target));
    const goEv = e => e ? { act: { a: 'pick', id: e.id }, go: 'See ' + e.name } : { act: { a: 'go', v: 'train' }, go: 'Go to training' };
    const calEv = pred => S.cal.filter(e => (e.status === 'open' || e.status === 'entered') && e.week >= S.week && pred(e)).sort((a, b) => a.week - b.week)[0] || null, evAt = e => e.name + ', ' + when(e.week);
    const run = S.t && !S.t.done ? S.t : null, ne = nextEntered(S);   // an event running or entered: the Go button leads there before it suggests another one
    const goNext = run ? { act: { a: 'venue' }, go: 'Resume ' + run.name } : ne ? (ne.week <= S.week ? { act: { a: 'venue' }, go: 'Play ' + ne.name } : { act: { a: 'go', v: 'train' }, go: 'Prepare for ' + ne.name }) : goEv(ev);
    const canNow = run ? 'Your event is running: ' + run.name + ', round ' + (run.r + 1) + ' of ' + run.n + nextRoundLine(S) : ne ? 'You are entered in ' + evAt(ne) + (ne.week <= S.week ? '. It is event week' : '. Train for it first') : ev ? 'Next you can enter: ' + evAt(ev) : 'No event you can enter right now. Train, then check the calendar';
    if (S.q.title && !S.champion) { const m = calEv(e => e.type === 'title'); grow('match', -3, Object.assign({ what: 'Win the World Championship Match against ' + ERA[S.era].champ.n + ' (rated ' + ERA[S.era].champ.r + ')', where: m ? 'Calendar: ' + evAt(m) : 'It will be held early next season', why: 'Win it and you are World Champion.' }, goEv(m))); }
    if (S.q.cand) { const m = calEv(e => e.type === 'candidates'); grow('cand', -3, Object.assign({ what: 'Win the Candidates Tournament', where: m ? 'Calendar: ' + evAt(m) : 'It will be held early next season', why: 'The winner plays the world champion for the title.' }, goEv(m))); }
    if (!S.rec.events && S.rating < E.city.min && (run || ne || ev)) { const f = ev ? fee(S, ev) : 0, why = 'Your games here set your career rating. Prizes and fame start here too.'; grow('first', -2, run || ne ? Object.assign({ what: (run ? 'Finish your first event: ' : 'Play your first event: ') + (run || ne).name, where: canNow, why }, goNext) : { what: 'Play your first event: ' + ev.name, where: 'Calendar: ' + when(ev.week) + ', ' + (f ? c + f : 'free'), why, act: { a: 'enter', id: ev.id }, go: 'Enter' + (f ? ' (' + c + f + ')' : '') }); }
    const ti = TIERS.findIndex(t => E[t].min > S.rating);
    if (ti >= 0 && !S.champion) { const t = TIERS[ti], X = E[t]; grow('tier:' + t, X.min, Object.assign({ what: 'Reach rating ' + X.min + ' to enter the ' + X.n + ' (' + r + '/' + X.min + ')', where: canNow, why: X.n + ': ' + X.rounds + ' rounds, ' + c + X.prize[0].toLocaleString() + ' for first place, up to +' + fameFor(t) + ' fame.' + (X.invite ? ' It also needs fame 25 (you have ' + R0(S.fame) + ').' : ''), cur: r, target: X.min, from: fromOf(X.min) }, goNext)); }
    const need = TITLES.find(t => !hasTitle(S, t.id));
    if (need) {
      const nrm = normsFor(S, need.id), plural = need.norms > 1 ? 's' : '';
      if (S.peak < need.rating || S.rating < need.rating - 50) grow('title:' + need.id + ':rating', need.rating, Object.assign({ what: 'Reach rating ' + need.rating + ' for the ' + need.id + ' title (' + r + '/' + need.rating + ')', where: canNow, why: 'The ' + need.n + ' title also needs ' + need.norms + ' norm' + plural + ' (you have ' + nrm + '). Titles are your rank and the road to the world title.', cur: r, target: need.rating, from: fromOf(need.rating) }, goNext));
      else if (nrm < need.norms) { const ne = calEv(e => normsAt(e.type).includes(need.id) && !lockInfo(S, e.type)); grow('title:' + need.id + ':norm', r, Object.assign({ what: 'Score a ' + need.id + ' norm (' + nrm + '/' + need.norms + ')', where: ne ? 'Play ' + evAt(ne) : 'No event on the calendar can give it right now. Nationals and bigger can', why: 'A norm is a performance of ' + need.perf + '+ over ' + need.rounds + '+ games against opponents averaging ' + need.avg + '+. ' + need.norms + ' norm' + plural + ' plus rating ' + need.rating + ' earn the ' + need.n + ' title.', cur: nrm, target: need.norms, from: 0 }, goEv(ne))); }
    }
    if (r >= E.invitational.min && S.fame < 25) { const fe = calEv(e => ['national', 'international'].includes(e.type) && !lockInfo(S, e.type)); grow('fame', r, Object.assign({ what: 'Reach fame 25 to get invitations to the Super Invitational (' + R0(S.fame) + '/25)', where: fe ? 'Finish top 3 at ' + evAt(fe) : 'Finish top 3 at a National or International', why: 'Fame also brings sponsors. Top 3 finishes raise it.', cur: R0(S.fame), target: 25, from: 0 }, goEv(fe))); }
    if (!S.q.cand && !S.q.title && !S.champion && (hasTitle(S, 'IM') || hasTitle(S, 'GM'))) {
      const big = calEv(e => ['national', 'international', 'invitational'].includes(e.type) && !lockInfo(S, e.type)), low = r < 2550;
      grow('qual', low ? 2550 : r, Object.assign({ what: low ? 'Reach rating 2550 to qualify for the Candidates (' + r + '/2550)' : 'Finish top 3 at a National, International or Super Invitational to qualify for the Candidates', where: big ? 'Play ' + evAt(big) : 'No big event you can enter on the calendar right now', why: 'The Candidates winner plays the world champion. The rule: ' + RULES.cand + '.' }, low ? { cur: r, target: 2550, from: fromOf(2550) } : {}, goEv(big)));
    }
    if (S.champion) { const t = Math.max(2800, Math.ceil((r + 1) / 50) * 50); grow('record', 9000, Object.assign({ what: 'Keep climbing: reach rating ' + t + ' (' + r + '/' + t + ')', where: canNow, why: 'You are World Champion. There are no more titles to win, so push your own record.', cur: r, target: t, from: t - 100 }, goNext)); }
    return out.map((g, i) => [g, i]).sort((a, b) => a[0].key - b[0].key || a[1] - b[1]).map(x => x[0]);
  }
  const nextGoal = S => goals(S)[0] || null;

  /* ---------------- coach and rival lines (dialogue) ---------------- */
  function coachSay(S, ctxName) {
    const h = hash(S.seed + ':say:' + S.week + ':' + S.rec.w + S.rec.l + (ctxName || '')), pick = a => a[h % a.length], T = S.t, w = STATS.find(s => s[0] === weakest(S))[1].toLowerCase(), ne = nextEntered(S);
    if (T && T.done) return { expr: T.done.place <= 3 ? 'happy' : T.done.score / T.done.n < .4 ? 'worried' : 'neutral', text: pick(T.done.place <= 3 ? ['That is what the work is for. Well played.', 'You earned that result.'] : ['One result is not a career. Learn from it.', 'We will look at the games together.']) };
    if (T && ctxName === 'game') return { expr: 'thinking', text: pick(['Take your time. Think before each move.', 'Check every check, capture and threat.', 'Stay calm. The clock is a tool, not an enemy.']) };
    if (T && T.res.length) { const last = T.res[T.res.length - 1]; return { expr: last.res === 'W' ? 'happy' : last.res === 'D' ? 'neutral' : 'worried', text: last.res === 'W' ? pick(['Good. Keep that rhythm.', 'That is how it is done.']) : last.res === 'D' ? pick(['A fair point. Next round.', 'Take the draw, move on.']) : pick(['Shake it off. One game at a time.', 'It stings. Breathe. New round, new board.']) }; }
    if (ne) return { expr: S.prep[weakest(S)] < 25 ? 'thinking' : 'happy', text: S.prep[weakest(S)] < 25 ? 'The ' + ne.name + ' is coming. Your ' + w + ' is weak. A few minutes of training would help.' : 'You look prepared for the ' + ne.name + '. Good.' };
    if (S.rec.w + S.rec.d + S.rec.l === 0) return { expr: 'happy', text: 'Ready for the first one? Pick an event on the calendar. A Local Open is a good start.' };
    const g = nextGoal(S); return { expr: 'neutral', text: pick(['Enter an event, then train for it.', 'Your weakest area is ' + w + '. Work on it.', g ? 'Your next goal: ' + g.what + '.' : 'Check the calendar. Something suits you.']) };
  }
  function rivalSay(S, kind) { const h = hash(S.seed + ':rv:' + S.week + kind), pick = a => a[h % a.length]; return kind === 'win' ? { expr: 'angry', text: pick(['Enjoy it. It will not happen twice.', 'A lucky game.']) } : kind === 'loss' ? { expr: 'smug', text: pick(['Better luck next time.', 'That was never in doubt.']) } : kind === 'draw' ? { expr: 'neutral', text: 'A draw. We both know I was better.' } : { expr: 'smug', text: pick(['Same table again? Fine.', 'I have been looking forward to this.', 'Do not expect any favours.']) }; }

  root.CareerLogic = { ERA, EVENTS, TITLES, TRAIN, STATS, STYLES, SPONSORS, RANKS, WEEKS, CITIES, mulberry, hash, expect, kFactor, rankLabel, titleId, hasTitle, normsFor, newCareer, load, save, oldCareers, migrate, addMail, unread, headline, buildCalendar, addEvent, evOf, nextEntered, nextOpen, canEnter, enter, withdraw, bank, perks, perkText, weakest, startEvent, pairing, gameSetup, preview, recordGame, standings, perfRating, finishEvent, checkTitles, withdrawEvent, advance, advanceTo, endEventTime, weekTick, closeSeason, acceptSponsor, coachSay, rivalSay, fee, RULES, LEVELS, lockInfo, normsAt, fameFor, levelInfo, sponsorInfo, goals, nextGoal, typeFor, oppInfo, scout, nextRoundLine, seenKey, playsOf, prepText };
})(typeof window !== 'undefined' ? window : globalThis);

/* =====================================================================================================================
   THE SCREENS. mount(root, ctx) draws everything; the shell has hidden the normal app and keeps only the round Settings button (#look-fab).
   ===================================================================================================================== */
(function (root) {
  'use strict';
  const L = root.CareerLogic, M = root.ChessMode; if (!L || !M || !M.register) return;
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const when = w => MONTHS[Math.min(11, Math.floor((w - 1) / 4))] + ' W' + ((w - 1) % 4 + 1);
  const TNAME = { local: 'Local', city: 'City', regional: 'Regional', national: 'National', international: 'International', invitational: 'Invitational', candidates: 'Candidates', title: 'Title match' };
  // the game screen says "You (app rating)": rewrite the player's name and rating to the career ones (text only, so nothing else in the game screen changes)
  function relabel(host, name, rating) {
    if (!host || typeof MutationObserver === 'undefined') return () => { };
    const fix = () => {
      const bar = host.querySelector('#obot'); if (bar) { const b = bar.querySelector('b'), sp = bar.querySelector('span.small'); if (b && /^(\S+ )?You$/.test(b.textContent)) b.textContent = b.textContent.replace(/You$/, name); if (sp && /^\(\d+\)$/.test(sp.textContent.trim()) && sp.textContent.trim() !== '(' + rating + ')') sp.textContent = '(' + rating + ')'; }
      const w = document.createTreeWalker(host, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const v = n.nodeValue; if (/^You \(\d+\)$/.test(v.trim())) n.nodeValue = name + ' (' + rating + ')'; }
    };
    let busy = false; const mo = new MutationObserver(() => { if (busy) return; busy = true; try { fix(); } finally { setTimeout(() => { busy = false; }, 0); } });
    mo.observe(host, { childList: true, subtree: true, characterData: true }); fix();
    return () => { mo.disconnect(); };
  }
  const TOOLNAME = id => { const t = root.ModeTools && root.ModeTools.get(id); return t ? t.name : id; };
  const STAT_NOTE = { opening: 'Opening prep shows you your next opponents and, higher up, a hint for each one.', calc: 'Calculation adds thinking time on the clock.', endgame: 'Endgame skill adds seconds to every move.', nerves: 'Nerves remove the tilt after a loss and help in big games.' };
  const STAT_TOOLS = { opening: ['openings', 'books', 'courses', 'review'], calc: ['puzzles', 'smart', 'rush', 'boardsense', 'challenges'], endgame: ['endgames', 'books', 'courses', 'review'], nerves: ['bots', 'online', 'rush', 'boardsense'] };

  // the Career palette: given to the shell (register vars) and set on #mf-root so every app tool inside the world takes it
  const VARS = { bg: '#0b1220', panel: '#121b2d', panel2: '#18243a', line: '#26364f', text: '#e9eef7', mute: '#8e9cb7', acc: '#f2b84b', onacc: '#1a1405', sqL: '#e6dfcb', sqD: '#6f86a8' };
  const VCSS = Object.keys(VARS).map(k => '--' + k + ':' + VARS[k]).join(';');

  const CSS = `
html[data-mode=career] #mf-root{${VCSS}}
html[data-mode=career]{--bg:#0b1220;--panel:#121b2d;--panel2:#18243a;--line:#26364f;--text:#e9eef7;--mute:#8e9cb7;--acc:#f2b84b;--acc2:#4fd1c5;--ok:#5ee6a8;--bad:#ff6b81;--warn:#ffc266;--fab-bg:#f2b84b;--fab-bd:#fff3c8;--fab-fg:#1a1405;--fab-b:16px;--fab-r:16px;font-family:"Segoe UI",system-ui,-apple-system,sans-serif}
html[data-mode=career] #look-fab{color:#1a1405;box-shadow:0 4px 14px rgba(0,0,0,.5);top:10px;bottom:auto}   /* top right, where the top bar keeps room for it: never over cards or the phone tab bar */
html[data-mode=career] .mf-root{background:radial-gradient(1200px 500px at 80% -10%,rgba(242,184,75,.10),transparent 60%),radial-gradient(900px 500px at -10% 110%,rgba(79,209,197,.08),transparent 60%),var(--bg)}
html[data-mode=career] .cr{min-height:100%;display:flex;flex-direction:column;color:var(--text)}
html[data-mode=career] .cr h1,html[data-mode=career] .cr h2,html[data-mode=career] .cr h3{font-family:"Segoe UI Semibold","Arial Narrow",system-ui,sans-serif;text-transform:uppercase;letter-spacing:.06em;margin:0}
html[data-mode=career] .cr-top{display:flex;align-items:center;gap:14px;padding:10px 70px 10px 16px;background:linear-gradient(90deg,#0a0f1a,#16213a);border-bottom:2px solid var(--acc);flex-wrap:wrap;position:sticky;top:0;z-index:20}
html[data-mode=career] .cr-brand{display:flex;align-items:center;gap:10px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--acc)}
html[data-mode=career] .cr-brand .cr-ic{width:26px;height:26px}
html[data-mode=career] .cr-brand small{display:block;font-size:11px;letter-spacing:.08em;color:var(--mute);font-weight:600}
html[data-mode=career] .cr-chips{display:flex;gap:8px;margin-left:auto;flex-wrap:wrap}
html[data-mode=career] .cr-chip{display:flex;align-items:center;gap:6px;padding:4px 12px;background:#0e1626;border:1px solid var(--line);border-radius:4px;font-weight:700;font-size:14px;clip-path:polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%)}
html[data-mode=career] .cr-chip span{display:flex;flex-direction:column;line-height:1.15}html[data-mode=career] .cr-chip small{color:var(--mute);font-weight:600;font-size:10px;text-transform:uppercase;letter-spacing:.08em}
html[data-mode=career] .cr-chip .cr-ic{width:16px;height:16px;color:var(--acc)}
html[data-mode=career] .cr-chip b.up{color:var(--ok)}html[data-mode=career] .cr-chip b.dn{color:var(--bad)}
html[data-mode=career] .cr-body{display:flex;flex:1;min-height:0}
html[data-mode=career] .cr-nav{display:flex;flex-direction:column;gap:4px;width:168px;padding:12px 8px;background:#0a101c;border-right:1px solid var(--line);flex:none}
html[data-mode=career] .cr-nav button{display:flex;align-items:center;gap:10px;padding:10px 12px;border:0;border-left:3px solid transparent;background:transparent;color:var(--mute);font:inherit;font-weight:700;letter-spacing:.04em;text-transform:uppercase;font-size:13px;cursor:pointer;text-align:left;position:relative}
html[data-mode=career] .cr-nav button:hover{background:#121b2d;color:var(--text)}
html[data-mode=career] .cr-nav button.on{background:linear-gradient(90deg,rgba(242,184,75,.18),transparent);border-left-color:var(--acc);color:var(--acc)}
html[data-mode=career] .cr-nav .cr-ic{width:20px;height:20px;flex:none}
html[data-mode=career] .cr-nav i.n{margin-left:auto;background:var(--bad);color:#fff;font-style:normal;font-size:11px;min-width:18px;height:18px;border-radius:9px;display:grid;place-items:center;padding:0 4px}
html[data-mode=career] .cr-main{flex:1;min-width:0;padding:16px 18px 80px;max-width:1280px}
html[data-mode=career] .cr-grid{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:14px}
html[data-mode=career] .cr-col{display:flex;flex-direction:column;gap:14px;min-width:0}
html[data-mode=career] .cr-card{background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px solid var(--line);border-top:3px solid var(--acc);padding:14px 16px;position:relative;min-width:0}
html[data-mode=career] .cr-card>h3,html[data-mode=career] .cr-h{font-size:12px;color:var(--acc);margin:0 0 10px;display:flex;align-items:center;gap:8px}
html[data-mode=career] .cr-card.alt{border-top-color:var(--acc2)}html[data-mode=career] .cr-card.alt>h3{color:var(--acc2)}
html[data-mode=career] .cr-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:9px 18px;border:0;background:var(--acc);color:#1a1405;font:inherit;font-weight:800;letter-spacing:.06em;text-transform:uppercase;font-size:13px;cursor:pointer;clip-path:polygon(10px 0,100% 0,calc(100% - 10px) 100%,0 100%)}
html[data-mode=career] .cr-btn.main{flex:1 1 100%;padding:12px 22px;font-size:14px;text-align:center;line-height:1.25}html[data-mode=career] .cr-glance{display:flex;flex-direction:column;padding:4px 16px}html[data-mode=career] .cr-glance button{display:grid;grid-template-columns:86px 1fr;gap:10px;align-items:baseline;text-align:left;padding:9px 0;border:0;border-bottom:1px solid var(--line);background:transparent;color:var(--text);font:inherit;font-size:13px;cursor:pointer}html[data-mode=career] .cr-glance button:last-child{border:0}html[data-mode=career] .cr-glance button:hover span{color:var(--acc)}html[data-mode=career] .cr-glance small{font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:var(--mute);font-weight:700}html[data-mode=career] .cr-glance b{color:var(--acc)}html[data-mode=career] .cr-glance i{font-style:normal;font-weight:800}html[data-mode=career] .cr-glance i.up{color:var(--ok)}html[data-mode=career] .cr-glance i.dn{color:var(--bad)}
html[data-mode=career] .cr-btn:hover{filter:brightness(1.1)}html[data-mode=career] .cr-btn:disabled{opacity:.45;cursor:default;filter:none}
html[data-mode=career] .cr-btn.ghost{background:#1c2a44;color:var(--text);border:0}html[data-mode=career] .cr-btn.sm{padding:5px 12px;font-size:11px}html[data-mode=career] .cr-btn.teal{background:var(--acc2)}html[data-mode=career] .cr-btn.red{background:var(--bad);color:#fff}
html[data-mode=career] .cr-mute{color:var(--mute)}html[data-mode=career] .cr-small{font-size:12px}
html[data-mode=career] .cr-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
html[data-mode=career] .cr-next{display:grid;grid-template-columns:1fr;overflow:hidden;padding:0}
html[data-mode=career] .cr-next .cr-venue{display:block;width:100%;height:150px}
html[data-mode=career] .cr-next .in{padding:12px 16px 14px}
html[data-mode=career] .cr-big{font-size:22px;font-weight:800;line-height:1.15}
html[data-mode=career] .cr-tag{display:inline-block;padding:2px 8px;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.08em;background:var(--tc,#556);color:#fff;border-radius:2px}
html[data-mode=career] .t-local{--tc:#4f9d62}html[data-mode=career] .t-city{--tc:#3f9a8a}html[data-mode=career] .t-regional{--tc:#4a78c0}html[data-mode=career] .t-national{--tc:#9a4aa8}html[data-mode=career] .t-international{--tc:#c79a2a}html[data-mode=career] .t-invitational{--tc:#d9742a}html[data-mode=career] .t-candidates{--tc:#c24a6a}html[data-mode=career] .t-title{--tc:#e0b02a}
html[data-mode=career] .cr-say{display:flex;gap:12px;align-items:flex-start}
html[data-mode=career] .cr-say .cr-portrait{flex:none;width:92px;height:auto;border:2px solid var(--line);border-radius:12px}
html[data-mode=career] .cr-bubble{position:relative;background:#f4efe0;color:#1c1a14;padding:10px 14px;border-radius:10px;font-size:14px;line-height:1.4;flex:1}
html[data-mode=career] .cr-bubble:before{content:"";position:absolute;left:-8px;top:18px;border:8px solid transparent;border-left:0;border-right-color:#f4efe0}
html[data-mode=career] .cr-bubble b.who{display:block;font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:#7a6a3a;margin-bottom:2px}
html[data-mode=career] .cr-bar{height:10px;background:#0b1220;border:1px solid var(--line);position:relative;overflow:hidden}html[data-mode=career] .cr-bar i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,var(--acc2),var(--acc))}
html[data-mode=career] .cr-bar u{position:absolute;top:0;bottom:0;width:1px;background:#ffffff55}
html[data-mode=career] .cr-stat{display:grid;grid-template-columns:96px 1fr 52px;gap:10px;align-items:center;margin:6px 0;font-size:13px}
html[data-mode=career] .cr-stat b{font-size:12px;text-transform:uppercase;letter-spacing:.05em}
html[data-mode=career] .cr-mini{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}html[data-mode=career] .cr-mini b{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.05em;margin-bottom:3px}
html[data-mode=career] .cr-perks{margin:8px 0 0;padding:0;list-style:none;font-size:13px;display:grid;gap:3px}html[data-mode=career] .cr-perks li:before{content:"▸ ";color:var(--acc)}
html[data-mode=career] .cr-player{display:flex;gap:14px;align-items:center}
html[data-mode=career] .cr-player .cr-portrait{width:96px;height:auto;border:2px solid var(--acc);border-radius:12px}
html[data-mode=career] .cr-rating{font-size:40px;font-weight:900;line-height:1;color:var(--acc)}
html[data-mode=career] .cr-rank{font-weight:800;text-transform:uppercase;letter-spacing:.08em;font-size:12px;color:var(--acc2)}
html[data-mode=career] .cr-graph{width:100%;height:auto;display:block}
html[data-mode=career] .cr-paper{background:#efe8d3;color:#1c1a14;padding:12px 16px 14px;border:1px solid #bdb08a;box-shadow:3px 3px 0 rgba(0,0,0,.35);font-family:Georgia,"Times New Roman",serif}
html[data-mode=career] .cr-paper .mast{text-align:center;font-size:22px;font-weight:700;border-bottom:3px double #1c1a14;padding-bottom:4px;margin-bottom:6px;letter-spacing:.04em;font-variant:small-caps}
html[data-mode=career] .cr-paper .dl{display:flex;justify-content:space-between;font-size:10px;text-transform:uppercase;letter-spacing:.08em;border-bottom:1px solid #1c1a14;margin-bottom:8px;padding-bottom:2px}
html[data-mode=career] .cr-paper h2{font-family:Georgia,serif;text-transform:none;letter-spacing:0;font-size:24px;line-height:1.1;margin:0 0 6px}
html[data-mode=career] .cr-paper h2{color:#1c1a14}html[data-mode=career] .cr-tr span{display:block}
html[data-mode=career] .cr-paper p{margin:0;font-size:14px;line-height:1.4}
html[data-mode=career] .cr-paper.sm h2{font-size:17px}
html[data-mode=career] .cr-front{display:grid;grid-template-columns:1.6fr 1fr;gap:14px;margin-top:6px}
html[data-mode=career] .cr-front .fplead h2{font-size:30px;line-height:1.05;margin:2px 0 8px}html[data-mode=career] .cr-front .fplead p{font-size:15px}
html[data-mode=career] .cr-front figure{margin:0 0 10px;float:left;margin-right:12px;width:132px;font-size:11px;font-style:italic;line-height:1.25}html[data-mode=career] .cr-front figure svg{width:132px;height:auto;display:block;border:1px solid #1c1a14;filter:grayscale(.9) contrast(1.05)}
html[data-mode=career] .cr-front .fpside{border-left:1px solid #1c1a14;padding-left:12px}html[data-mode=career] .cr-front .fpside h4{margin:0 0 2px;font-size:15px;line-height:1.15;font-family:Georgia,serif;color:#1c1a14}html[data-mode=career] .cr-front .fpside .it{padding:7px 0;border-bottom:1px dotted #8a7f5e}html[data-mode=career] .cr-front .fpside .it:last-child{border:0}html[data-mode=career] .cr-front .fpside p{font-size:12.5px;color:#3a3628}
html[data-mode=career] .cr-front .fpbox{border:1px solid #1c1a14;padding:6px 8px;margin-top:10px;font-size:12.5px;line-height:1.4}html[data-mode=career] .cr-front .fpbox b{font-variant:small-caps;letter-spacing:.06em;display:block;border-bottom:1px solid #1c1a14;margin-bottom:3px}
html[data-mode=career] .cr-paper .fine{margin-top:10px;border-top:1px solid #1c1a14;padding-top:4px;font-size:10px;text-transform:uppercase;letter-spacing:.08em;text-align:center;color:#5a5238}
html[data-mode=career] .cr-mail{display:grid;grid-template-columns:minmax(220px,320px) 1fr;gap:14px}
html[data-mode=career] .cr-list{display:flex;flex-direction:column;border:1px solid var(--line);background:var(--panel);max-height:70vh;overflow:auto}
html[data-mode=career] .cr-li{display:block;text-align:left;width:100%;padding:10px 12px;border:0;border-bottom:1px solid var(--line);border-left:3px solid transparent;background:transparent;color:var(--text);font:inherit;cursor:pointer}
html[data-mode=career] .cr-li:hover{background:#18243a}html[data-mode=career] .cr-li.on{background:#1d2c48;border-left-color:var(--acc)}
html[data-mode=career] .cr-li b{display:block;font-size:13px}html[data-mode=career] .cr-li.new b{color:var(--acc)}html[data-mode=career] .cr-li small{color:var(--mute);font-size:11px}
html[data-mode=career] .cr-letter{background:#f4efe0;color:#1c1a14;padding:18px 20px;border-radius:4px;min-height:200px}
html[data-mode=career] .cr-letter h3{color:#1c1a14;text-transform:none;letter-spacing:0;font-size:19px;margin:6px 0 10px}
html[data-mode=career] .cr-letter p{white-space:pre-wrap;line-height:1.5;margin:0 0 14px}
html[data-mode=career] .cr-letter .from{display:flex;gap:10px;align-items:center;font-size:12px;color:#5a5240}
html[data-mode=career] .cr-letter .cr-portrait{width:44px;height:auto;border-radius:50%}
html[data-mode=career] .cr-ava{width:44px;height:44px;border-radius:50%;background:#2a3a55;color:#fff;display:grid;place-items:center;font-weight:800}
html[data-mode=career] .cr-months{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
html[data-mode=career] .cr-mo{background:var(--panel);border:1px solid var(--line);padding:6px 8px;min-height:92px}
html[data-mode=career] .cr-mo h4{margin:0 0 4px;font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:var(--mute)}
html[data-mode=career] .cr-mo.now{border-color:var(--acc);box-shadow:0 0 0 1px var(--acc) inset}
html[data-mode=career] .cr-wk{display:grid;grid-template-columns:repeat(4,1fr);gap:2px;margin-bottom:4px}html[data-mode=career] .cr-wk i{height:5px;background:#22314a}html[data-mode=career] .cr-wk i.p{background:#3a4b69}html[data-mode=career] .cr-wk i.c{background:var(--acc)}
html[data-mode=career] .cr-chipev{display:block;width:100%;text-align:left;margin:3px 0;padding:3px 6px;border:0;border-left:4px solid var(--tc,#556);background:#0e1626;color:var(--text);font:inherit;font-size:11px;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
html[data-mode=career] .cr-chipev.entered{background:var(--tc);color:#fff}html[data-mode=career] .cr-chipev.passed,html[data-mode=career] .cr-chipev.done{opacity:.45}html[data-mode=career] .cr-chipev.sel{outline:2px solid var(--acc)}
html[data-mode=career] table.cr-t{width:100%;border-collapse:collapse;font-size:13px}html[data-mode=career] table.cr-t th{font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:var(--mute);text-align:left;padding:4px 6px;border-bottom:1px solid var(--line)}
html[data-mode=career] table.cr-t td{padding:6px;border-bottom:1px solid #1c2940;vertical-align:middle}html[data-mode=career] table.cr-t tr.you td{background:rgba(242,184,75,.14);font-weight:700}html[data-mode=career] table.cr-t tr.sel td{background:#1d2c48}
html[data-mode=career] .cr-track{display:flex;gap:0;align-items:stretch;overflow:auto;padding-bottom:6px}
html[data-mode=career] .cr-step{flex:1;min-width:128px;padding:10px 10px 12px;background:var(--panel);border:1px solid var(--line);margin-right:-1px;clip-path:polygon(0 0,calc(100% - 14px) 0,100% 50%,calc(100% - 14px) 100%,0 100%,14px 50%);padding-left:22px;padding-right:20px;text-align:center}
html[data-mode=career] .cr-step b{display:block;font-size:20px}html[data-mode=career] .cr-step.got{background:linear-gradient(180deg,#3a2f12,#2a2210);color:var(--acc)}html[data-mode=career] .cr-step.next{background:#17304a;color:var(--acc2)}
html[data-mode=career] .cr-pips{display:flex;gap:4px;justify-content:center;margin-top:4px}html[data-mode=career] .cr-pips i{width:12px;height:12px;border-radius:50%;border:2px solid var(--line)}html[data-mode=career] .cr-pips i.f{background:var(--acc2);border-color:var(--acc2)}
html[data-mode=career] .cr-shelf{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:6px;padding:10px 6px 0;border-bottom:10px solid #4a3622;background:linear-gradient(180deg,#0f1626,#18120c)}
html[data-mode=career] .cr-tr{text-align:center;padding:6px 4px;font-size:11px}html[data-mode=career] .cr-tr .cr-trophy{width:64px;height:72px;display:block;margin:0 auto 4px}html[data-mode=career] .cr-tr b{display:block;font-size:12px}html[data-mode=career] .cr-tr span{color:var(--mute)}
html[data-mode=career] .cr-tools{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
html[data-mode=career] .cr-tool{background:var(--panel);border:1px solid var(--line);padding:10px;display:flex;flex-direction:column;gap:6px}html[data-mode=career] .cr-tool b{font-size:13px}html[data-mode=career] .cr-tool small{color:var(--mute);font-size:11px;flex:1}
html[data-mode=career] .cr-toolbar{display:flex;gap:10px;align-items:center;padding:8px 12px;margin:0 0 12px;background:var(--panel);border:1px solid var(--line);border-left:4px solid var(--acc);flex-wrap:wrap}
html[data-mode=career] .cr-toolhost{min-height:300px}
html[data-mode=career] .cr-venuehead{position:relative;overflow:hidden;border:1px solid var(--line);border-top:3px solid var(--tc,var(--acc))}
html[data-mode=career] .cr-venuehead .cr-venue{display:block;width:100%;height:230px}
html[data-mode=career] .cr-venuehead .ov{position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,12,22,.1),rgba(8,12,22,.85));display:flex;align-items:flex-end;justify-content:space-between;padding:12px 16px;gap:12px}
html[data-mode=career] .cr-venuehead .ov .cr-portrait{width:78px;height:auto;border:2px solid #fff;border-radius:10px;background:#000}
html[data-mode=career] .cr-pipsr{display:flex;gap:4px;flex-wrap:wrap}html[data-mode=career] .cr-pipsr i{min-width:26px;height:26px;display:grid;place-items:center;font-style:normal;font-size:11px;font-weight:800;background:#16233a;border:1px solid var(--line)}
html[data-mode=career] .cr-pipsr i.W{background:var(--ok);color:#06240f}html[data-mode=career] .cr-pipsr i.D{background:#9aa6bd;color:#111}html[data-mode=career] .cr-pipsr i.L{background:var(--bad);color:#fff}html[data-mode=career] .cr-pipsr i.cur{border-color:var(--acc);color:var(--acc)}
html[data-mode=career] .cr-vs{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:center;text-align:center}html[data-mode=career] .cr-vs .vs{font-size:26px;font-weight:900;color:var(--acc)}
html[data-mode=career] .cr-vs .cr-portrait{width:84px;height:auto;border:2px solid var(--line);border-radius:12px}
html[data-mode=career] .cr-play{display:flex;flex-direction:column;gap:10px}
html[data-mode=career] .cr-gamebar{display:flex;gap:10px;align-items:center;padding:6px 12px;background:#0a101c;border-bottom:1px solid var(--line);flex-wrap:wrap}
html[data-mode=career] .cr-playing .cr-nav{display:none}html[data-mode=career] .cr-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:60;background:#f4efe0;color:#1c1a14;padding:10px 18px;font-weight:700;border-left:5px solid var(--acc);box-shadow:0 6px 20px rgba(0,0,0,.5);max-width:90vw}
html[data-mode=career] .cr-ceremony{text-align:center;padding:18px}html[data-mode=career] .cr-ceremony .cr-trophy{width:120px;height:135px}
html[data-mode=career] .cr-start{max-width:860px;margin:0 auto}
html[data-mode=career] .cr-eras{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px}
html[data-mode=career] .cr-era{display:block;text-align:left;padding:10px;background:var(--panel);border:2px solid var(--line);color:var(--text);font:inherit;cursor:pointer}html[data-mode=career] .cr-era.on{border-color:var(--acc);background:#1d2c48}
html[data-mode=career] .cr-swatch{width:26px;height:26px;border-radius:50%;border:2px solid var(--line);cursor:pointer;padding:0}html[data-mode=career] .cr-swatch.on{border-color:#fff;box-shadow:0 0 0 2px var(--acc)}
html[data-mode=career] .cr input[type=text],html[data-mode=career] .cr select{background:#0b1220;color:var(--text);border:1px solid var(--line);padding:8px 10px;font:inherit}
html[data-mode=career] .cr-rev{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin:12px 0}html[data-mode=career] .cr-rev div{background:#0e1626;border:1px solid var(--line);padding:8px;text-align:center}html[data-mode=career] .cr-rev b{display:block;font-size:22px;color:var(--acc)}html[data-mode=career] .cr-rev span{font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:var(--mute)}
/* the goal card (ThemeKit.nextHtml) and the level lists */
html[data-mode=career] .cr-goalcard{border-top-color:var(--acc2)}
html[data-mode=career] .tk-goal{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;color:var(--text);font-size:15px;line-height:1.4}
html[data-mode=career] .tk-gw{flex:1 1 240px;min-width:0;font-weight:700}html[data-mode=career] .tk-gw b{color:var(--acc2);text-transform:uppercase;font-size:11px;letter-spacing:.08em;margin-right:4px}
html[data-mode=career] .tk-gp{color:var(--mute);font-weight:400;font-size:13px}html[data-mode=career] .tk-gy{flex-basis:100%;order:3;font-size:13px;color:var(--mute)}
html[data-mode=career] .tk-gb{display:inline-flex;padding:9px 18px;border:0;background:var(--acc);color:#1a1405;font:inherit;font-weight:800;letter-spacing:.06em;text-transform:uppercase;font-size:13px;cursor:pointer;clip-path:polygon(10px 0,100% 0,calc(100% - 10px) 100%,0 100%)}html[data-mode=career] .tk-gb:hover{filter:brightness(1.1)}
html[data-mode=career] .cr-lv{list-style:none;margin:6px 0 8px;padding:0;font-size:12.5px;display:grid;gap:3px}html[data-mode=career] .cr-lv li{display:flex;gap:8px;flex-wrap:wrap;align-items:baseline;color:var(--mute)}html[data-mode=career] .cr-lv li b{min-width:22px;color:var(--acc)}html[data-mode=career] .cr-lv li span{margin-left:auto;font-size:11px}html[data-mode=career] .cr-lv li.got{color:var(--ok)}html[data-mode=career] .cr-lv li.nx{color:var(--text)}
html[data-mode=career] .cr-goals{list-style:none;margin:0;padding:0;display:grid;gap:12px}html[data-mode=career] .cr-goals li{display:grid;gap:3px;justify-items:start;padding-bottom:10px;border-bottom:1px solid var(--line)}html[data-mode=career] .cr-goals li:last-child{border:0;padding-bottom:0}
/* the real tools, restyled to the career look */
html[data-mode=career] .cr-toolhost .card,html[data-mode=career] .cr-play .card{background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px solid var(--line);border-top:3px solid var(--acc2);border-radius:0;box-shadow:none}
html[data-mode=career] .cr-toolhost button.pri,html[data-mode=career] .cr-play button.pri{background:var(--acc);color:#1a1405;font-weight:800;text-transform:uppercase;letter-spacing:.05em;border:0;border-radius:0;clip-path:polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%)}
html[data-mode=career] .cr-toolhost .ib,html[data-mode=career] .cr-play .ib{background:#1c2a44;border:1px solid var(--line);color:var(--text);border-radius:0}
html[data-mode=career] .cr-toolhost .ib.on,html[data-mode=career] .cr-play .ib.on{background:var(--acc);color:#1a1405}
@media(max-width:860px){
 html[data-mode=career] .cr-body{flex-direction:column}
 html[data-mode=career] .cr-nav{flex-direction:row;width:auto;overflow-x:auto;padding:4px;border-right:0;border-bottom:1px solid var(--line);position:sticky;top:0;z-index:15}
 html[data-mode=career] .cr-front{grid-template-columns:1fr}html[data-mode=career] .cr-front .fpside{border-left:0;padding-left:0;border-top:1px solid #1c1a14;padding-top:8px}
 html[data-mode=career] .cr-nav button{padding:8px 10px;font-size:11px;border-left:0;border-bottom:3px solid transparent;flex:none}html[data-mode=career] .cr-nav button.on{border-bottom-color:var(--acc);background:transparent}html[data-mode=career] .cr-nav button span{display:none}html[data-mode=career] .cr-nav button.on span{display:inline}
 html[data-mode=career] .cr-grid,html[data-mode=career] .cr-mail{grid-template-columns:1fr}
 html[data-mode=career] .cr-top{padding:8px 64px 8px 10px;position:static}html[data-mode=career] .cr-chips{margin-left:0}
 html[data-mode=career] .cr-main{padding:10px 10px 80px}html[data-mode=career] .cr-months{grid-template-columns:repeat(2,minmax(0,1fr))}
 html[data-mode=career] .cr-mini{grid-template-columns:repeat(2,1fr)}html[data-mode=career] .cr-venuehead .cr-venue{height:190px}
 html[data-mode=career] .cr-rating{font-size:32px}html[data-mode=career] .cr-stat{grid-template-columns:78px 1fr 44px}
 html[data-mode=career] .cr-venuehead .ov .cr-portrait{width:56px}
 html[data-mode=career] .cr-play .ckw,html[data-mode=career] .cr-toolhost .ckw{flex-direction:column;align-items:stretch;gap:8px}html[data-mode=career] .cr-play .ckp,html[data-mode=career] .cr-toolhost .ckp{width:auto}html[data-mode=career] .cr-play .acw,html[data-mode=career] .cr-toolhost .acw{flex-wrap:wrap}
}
@media(max-width:600px){
 html[data-mode=career]{--fab-s:36px;--fab-r:10px}html[data-mode=career] #look-fab{top:8px}html[data-mode=career] .cr>.cr-body:first-child .cr-start{padding-top:44px}
 html[data-mode=career] .cr-top{gap:6px;padding:6px 62px 6px 10px}html[data-mode=career] .cr-brand small{font-size:10px;line-height:1.2}html[data-mode=career] .cr-brand .cr-ic{width:22px;height:22px}
 html[data-mode=career] .cr-chips{width:100%;gap:5px;flex-wrap:nowrap}html[data-mode=career] .cr-chip{flex:1 1 0;min-width:0;padding:3px 8px;font-size:13px;gap:5px;clip-path:none;border-radius:6px}html[data-mode=career] .cr-chip small{display:none}html[data-mode=career] .cr-chip b.up,html[data-mode=career] .cr-chip b.dn{font-size:11px}
 html[data-mode=career] .cr-nav{position:fixed;left:0;right:0;bottom:0;top:auto;z-index:25;justify-content:space-around;gap:0;padding:2px 2px calc(2px + env(safe-area-inset-bottom));background:#0a101c;border-top:2px solid var(--acc);border-bottom:0;overflow:visible}
 html[data-mode=career] .cr-nav button{flex:1 1 0;min-width:0;flex-direction:column;gap:2px;padding:6px 0 4px;border-bottom:0;border-top:3px solid transparent;font-size:9px;letter-spacing:0;justify-content:center;align-items:center}
 html[data-mode=career] .cr-nav button span,html[data-mode=career] .cr-nav button.on span{display:block}html[data-mode=career] .cr-nav button.on{border-top-color:var(--acc);border-bottom:0;background:rgba(242,184,75,.12)}
 html[data-mode=career] .cr-nav .cr-ic{width:20px;height:20px}html[data-mode=career] .cr-nav i.n{position:absolute;top:0;right:6px;margin:0;min-width:15px;height:15px;font-size:9px}
 html[data-mode=career] .cr-playing .cr-nav{display:none}html[data-mode=career] .cr-nav .lv{font-size:0}html[data-mode=career] .cr-nav .lv:after{content:'Leave';font-size:9px}
}`;

  /* ---------------- the theme ---------------- */
  function mount(rootEl, ctx) {
    const Art = root.CareerArt, store = ctx.store || (root.ChessApp && root.ChessApp.store), MT = ctx.tools || root.ModeTools, bus = ctx.bus || (root.ChessApp && root.ChessApp.bus);
    let S = L.load(store), view = 'home', vstate = null, selMail = null, selEv = null, lastRes = null, draft = null, toolStop = null, toolHost = null, toolId = null, jumpTab = null, playing = false, dead = false, toastT = null, flash = '';
    const cur = () => L.ERA[S.era].cur, money = n => (n < 0 ? '-' : '') + cur() + Math.abs(Math.round(n)).toLocaleString(), persist = () => { if (S) L.save(store, S); };
    const coachLook = () => Object.assign({}, S.coach.female ? Art.LOOKS.coachF : Art.LOOKS.coach), rivalLook = () => Object.assign({}, Art.LOOKS.rival, S.rival.look || {}), meLook = () => Object.assign({}, Art.LOOKS.me, S.look || {});
    const face = (look, expr, size, o) => Art.portrait(look, expr, Object.assign({ size }, o || {}));
    const toast = m => { let t = rootEl.querySelector('.cr-toast'); if (!t) { t = document.createElement('div'); t.className = 'cr-toast'; rootEl.appendChild(t); } t.textContent = m; t.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => { t.style.display = 'none'; }, 3200); };
    const lockHtml = (name, how) => root.ThemeKit && root.ThemeKit.lockText ? root.ThemeKit.lockText(name, how) : esc(name + ' is locked. To open it: ' + how + '.');   // a lock always says how (ThemeKit.lockText throws without it)
    const lvText = stat => { const li = L.levelInfo(S, stat), x = li.next; return x ? 'Next level at ' + x.at + ': ' + x.text + ' (about ' + x.uses + ' more use' + (x.uses === 1 ? '' : 's') + ' of ' + TOOLNAME(li.tool) + ').' : 'All levels reached.'; };
    const stopTool = () => { if (toolStop) { try { toolStop(); } catch (e) { console.error(e); } } else if (toolHost && ctx.stop) { try { ctx.stop(toolHost); } catch (e) { } } toolStop = null; toolHost = null; toolId = null; jumpTab = null; };

    /* real training: new ModeTools uses since the last bank feed the prep stats (not during an event game) */
    const bankNow = () => { if (!S || !MT || playing) return null; const uses = {}; let any = false; Object.keys(L.TRAIN).forEach(id => { const n = MT.count(id, S.bankT); if (n > 0) { uses[id] = n; any = true; } }); if (!any) return null; const t0 = L.perks(S).tiers, g = L.bank(S, uses, Date.now()); persist(); gainToast(g, t0); return g; };
    const gainToast = (g, t0) => { const t1 = L.perks(S).tiers, up = L.STATS.find(s => t1[s[0]] > t0[s[0]]); if (up) toast('Level up: ' + up[1] + ' level ' + t1[up[0]] + '. ' + L.LEVELS[up[0]][t1[up[0]] - 1] + '.'); else { const a = L.STATS.filter(s => g[s[0]] > 0).map(s => '+' + g[s[0]] + ' ' + s[1]); if (a.length) toast(a.join(', ')); } };
    const off = MT && MT.onUse ? MT.onUse(() => { if (dead || !S || playing) return; bankNow(); liveUpdate(); }) : null;
    const liveUpdate = () => { const p = rootEl.querySelector('#cr-prep'); if (p) p.innerHTML = prepHtml(); const c = rootEl.querySelector('.cr-chips'); if (c) c.innerHTML = chips(); };

    /* ---------- pieces ---------- */
    const chips = () => { const d = S.ss ? Math.round(S.rating - S.ss.r0) : 0; return '<div class="cr-chip" title="Rating change this season">' + Art.icon('chart') + '<span><small>Rating</small><b>' + Math.round(S.rating) + '</b></span>' + (d ? '<b class="' + (d > 0 ? 'up' : 'dn') + '">' + (d > 0 ? '+' : '') + d + '</b>' : '') + '</div><div class="cr-chip" title="Money pays the entry and travel for events. You win it in prizes and sponsor deals.">' + Art.icon('coin') + '<span><small>Money</small><b>' + money(S.money) + '</b></span></div><div class="cr-chip" title="Fame opens invitations (Super Invitational: 25) and sponsors. Top 3 finishes raise it.">' + Art.icon('star') + '<span><small>Fame</small><b>' + Math.round(S.fame) + '</b></span></div>'; };
    const top = () => '<div class="cr-top"><div class="cr-brand">' + Art.icon('trophy') + '<div>Career<small>' + esc(S.name) + ' · Season ' + S.season + ' · ' + (L.ERA[S.era].year + S.season - 1) + ' · ' + when(S.week) + ' · age ' + S.age + '</small></div></div><div class="cr-chips">' + chips() + '</div></div>';
    const NAV = [['home', 'Home', 'home'], ['cal', 'Calendar', 'cal'], ['inbox', 'Inbox', 'mail'], ['train', 'Train', 'train'], ['career', 'Career', 'chart'], ['press', 'Press', 'trophy'], ['card', 'Player', 'card']];
    const nav = () => '<nav class="cr-nav">' + NAV.map(n => '<button data-a="go" data-v="' + n[0] + '" class="' + (view === n[0] ? 'on' : '') + '">' + Art.icon(n[2]) + '<span>' + n[1] + '</span>' + (n[0] === 'inbox' && L.unread(S) ? '<i class="n">' + L.unread(S) + '</i>' : '') + '</button>').join('') + '<button data-a="leave" style="margin-top:auto" title="Leave world">' + Art.icon('pin') + '<span class="lv">Leave world</span></button></nav>';
    const prepHtml = () => toolId ? '<div class="cr-mini">' + L.STATS.map(s => '<div><b>' + s[1] + ' ' + Math.round(S.prep[s[0]]) + '</b><div class="cr-bar"><i style="width:' + S.prep[s[0]] + '%"></i><u style="left:25%"></u><u style="left:50%"></u><u style="left:75%"></u></div></div>').join('') + '</div><div class="cr-small cr-mute" style="margin-top:6px">Edge now: ' + esc(L.perkText(S).join(' · ')) + '</div><div class="cr-small" style="margin-top:6px">' + (Object.keys(L.TRAIN[toolId] || {}).map(st => '<b>' + L.STATS.find(x => x[0] === st)[1] + '</b> ' + Math.round(S.prep[st]) + '/100. ' + esc(lvText(st))).join('<br>') || 'This tool gives no prep.') + '</div>' : '<div class="cr-stat" style="grid-template-columns:1fr"><span class="cr-mute cr-small">Prep from your real training. Events spend 30% of it, and it fades a little each week.</span></div>' + L.STATS.map(s => { const v = S.prep[s[0]], t = L.perks(S).tiers[s[0]]; return '<div class="cr-stat"><b>' + s[1] + '</b><div class="cr-bar"><i style="width:' + v + '%"></i><u style="left:25%"></u><u style="left:50%"></u><u style="left:75%"></u></div><span>' + Math.round(v) + (t ? ' · T' + t : '') + '</span></div>'; }).join('') + '<ul class="cr-perks">' + L.perkText(S).map(p => '<li>' + esc(p) + '</li>').join('') + '</ul>';
    const bubble = (look, expr, who, text, size) => '<div class="cr-say">' + face(look, expr, size || 92) + '<div class="cr-bubble"><b class="who">' + esc(who) + '</b>' + esc(text) + '</div></div>';
    const coachBubble = (name) => { const s = L.coachSay(S, name); return bubble(coachLook(), s.expr, S.coach.n, s.text); };
    const lessonAttr = ref => 'data-kind="' + esc(ref.kind) + '" data-id="' + esc(ref.id) + '" data-label="' + esc(ref.label) + '"' + (ref.course ? ' data-course="' + esc(ref.course) + '"' : '');   // Opponents.open reads these back (ACT.lesson)
    // the coach's line after a game (CareerLogic.scout = Opponents.after): the weak spot and the lesson that fits. The game screen has its own scouting card; this is the Career line around it
    const scoutHtml = r => !r || !r.scout ? '' : '<div style="margin-top:10px">' + bubble(coachLook(), 'thinking', S.coach.n, r.scout.text) + (r.scout.lessons.length ? '<div class="cr-row" style="margin-top:8px">' + r.scout.lessons.map(x => '<button class="cr-btn sm ghost" data-a="lesson" ' + lessonAttr(x) + '>Open: ' + esc(x.label) + '</button>').join('') + '</div>' : '') + '</div>';
    const paper = (h, sm) => '<div class="cr-paper' + (sm ? ' sm' : '') + '"><div class="mast">' + esc(L.ERA[S.era].paper) + '</div><div class="dl"><span>Season ' + h.season + '</span><span>' + h.year + '</span><span>Week ' + h.week + '</span></div><h2>' + esc(h.h) + '</h2><p>' + esc(h.s) + '</p></div>';
    const evTag = ev => '<span class="cr-tag t-' + ev.type + '">' + TNAME[ev.type] + '</span>';
    const graphHtml = (w, h) => Art.graph(S.hist, { w, h, marks: L.TITLES.map(t => [t.rating, t.id]) }) + (S.hist.length < 2 ? '<div class="cr-small cr-mute" style="text-align:center">Your rating line starts with your first game.</div>' : '');
    const lastFace = () => (lastRes && lastRes.res === 'W') ? 'happy' : (lastRes && lastRes.res === 'L') ? 'worried' : 'neutral';

    /* ---------- screens ---------- */
    // the next goal with numbers: ThemeKit.nextHtml (what / where / why / Go), a progress bar toward the number, and the one after it
    function goalCard() {
      const gl = L.goals(S), g = gl[0]; if (!g) return ''; const TK = root.ThemeKit, pct = g.target > g.from ? Math.max(0, Math.min(100, Math.round((g.cur - g.from) / (g.target - g.from) * 100))) : -1;
      return '<div class="cr-card cr-goalcard"><h3>Your goal</h3>' + (TK && TK.nextHtml ? TK.nextHtml({ what: g.what, where: g.where, why: g.why, go: g.go }).replace('data-tk-go', 'data-tk-go data-a="goal" data-i="0"') : '<div class="tk-goal"><div class="tk-gw">' + esc(g.what) + '</div></div>') + (pct >= 0 ? '<div class="cr-bar" style="margin-top:8px" title="' + g.cur + ' of ' + g.target + '"><i style="width:' + pct + '%"></i></div>' : '') + (gl[1] ? '<div class="cr-small cr-mute" style="margin-top:8px">After that: ' + esc(gl[1].what) + '</div>' : '') + '</div>';
    }
    function vHome() {
      const ne = L.nextEntered(S), no = S.cal.filter(e => e.status === 'open' && e.week >= S.week).sort((a, b) => (L.canEnter(S, b).ok - L.canEnter(S, a).ok) || ((L.canEnter(S, a).short === 'too strong') - (L.canEnter(S, b).short === 'too strong')) || a.week - b.week)[0] || null, ev = S.t && !S.t.done ? L.evOf(S, S.t.evId) : ne || no, E = ev && L.EVENTS[ev.type];
      let cta = '', info = '';
      const wkTxt = e => { const n = Math.max(0, e.week - S.week); return n ? 'in ' + n + ' week' + (n === 1 ? '' : 's') : 'this week'; }, main = (a, txt, x) => '<button class="cr-btn main" data-a="' + a + '"' + (x || '') + '>' + esc(txt) + '</button>', next = (e, act) => 'Next: ' + e.name + ' · ' + wkTxt(e) + ' · ' + act;   // one primary button: the next step of the calendar
      if (S.t && !S.t.done) { cta = main('venue', 'Resume ' + S.t.name + ' · round ' + (S.t.r + 1) + ' of ' + S.t.n); info = esc('Your event is in progress.'); }
      else if (ne) { if (ne.week <= S.week) { cta = main('venue', next(ne, 'Play')); info = esc('It is event week.'); } else { cta = main('go', next(ne, 'Prepare'), ' data-v="train"') + ' <button class="cr-btn ghost sm" data-a="toev">Skip to the event</button>'; info = esc('You are entered. Train now: prep gives you time, a preview or a hint.'); } }
      else if (no) { const c = L.canEnter(S, no); cta = (c.ok ? main('enter', next(no, 'Enter' + (L.fee(S, no) ? ' (' + money(L.fee(S, no)) + ')' : '')), ' data-id="' + no.id + '"') + ' <button class="cr-btn ghost sm" data-a="pick" data-id="' + no.id + '">Details</button>' : main('pick', next(no, c.how ? 'Locked, see how to open it' : 'Not open yet (' + c.short + ')'), ' data-id="' + no.id + '"')) + ' <button class="cr-btn ghost sm" data-a="week">Skip a week</button>'; info = c.ok ? esc('You can enter this one.') : c.how ? lockHtml(c.name, c.how) : esc(c.why); }
      else cta = main('week', 'Next week');
      const nextCard = ev ? '<div class="cr-card cr-next" style="--tc:inherit">' + Art.venue(E.venue, { label: ev.name }) + '<div class="in"><div class="cr-row">' + evTag(ev) + '<span class="cr-mute cr-small">' + when(ev.week) + (ev.weeks > 1 ? ' · ' + ev.weeks + ' weeks' : '') + '</span></div><div class="cr-big">' + esc(ev.name) + '</div><div class="cr-small cr-mute" style="margin:2px 0 10px">' + info + ' Prize ' + money(E.prize[0]) + ' · ' + E.rounds + ' rounds · ' + E.tc.replace('+', ' min+').replace(/^(\d+)/, (m, a) => a / 60 + '') + 's</div><div class="cr-row">' + cta + '</div></div></div>' : '<div class="cr-card"><h3>Next up</h3>No events left this season.<div class="cr-row" style="margin-top:8px"><button class="cr-btn" data-a="week">Next week</button></div></div>';
      const h = S.press[0], hs = S.hist, tr = Math.round(S.rating - hs[Math.max(0, hs.length - 6)].r), sd = S.ss ? Math.round(S.rating - S.ss.r0) : 0, sg = n => (n > 0 ? '+' : '') + n, un = L.unread(S), wk = L.weakest(S), wv = Math.round(S.prep[wk]), wn = L.STATS.find(x => x[0] === wk)[1];
      const glance = '<div class="cr-card cr-glance"><button data-a="go" data-v="career"><small>Rating</small><span><b>' + Math.round(S.rating) + '</b> · last 5 games <i class="' + (tr > 0 ? 'up' : tr < 0 ? 'dn' : '') + '">' + (tr > 0 ? '▲ ' : tr < 0 ? '▼ ' : '') + sg(tr) + '</i> · this season ' + sg(sd) + '</span></button>' +
        '<button data-a="go" data-v="inbox"><small>Mail</small><span>' + (un ? '<b>' + un + ' unread</b>: ' + esc(S.inbox.find(m => !m.read).subj) : 'No unread mail') + '</span></button>' +
        '<button data-a="tool" data-id="' + STAT_TOOLS[wk][0] + '"><small>Train next</small><span>' + (wv >= 75 ? 'Your prep is strong. Keep it up with any tool.' : '<b>' + wn + '</b> is lowest (' + wv + '/100). ' + esc(lvText(wk)) + ' Open ' + esc(TOOLNAME(STAT_TOOLS[wk][0])) + '.') + '</span></button></div>';
      return '<div class="cr-grid"><div class="cr-col">' + goalCard() + nextCard + glance + '<div class="cr-card alt"><h3>Coach\'s corner</h3>' + coachBubble() + '<div class="cr-row" style="margin-top:10px"><button class="cr-btn sm ghost" data-a="go" data-v="train">Train now</button></div></div></div>' +
        '<div class="cr-col"><div class="cr-card"><h3>Rating</h3>' + graphHtml(480, 170) + '</div><div class="cr-card alt"><h3>Preparation</h3><div id="cr-prep">' + prepHtml() + '</div></div>' + (h ? '<div><div class="cr-h" style="color:var(--acc)">Latest headline</div>' + paper(h) + '</div>' : '') + '</div></div>';
    }

    const normsText = type => { const nt = L.normsAt(type), E = L.EVENTS[type]; return nt.length ? 'possible: ' + nt.join(', ') + ' (a norm needs a strong score against strong opponents)' : E.fld[1] ? 'none: ' + (E.rounds < 7 ? 'a norm needs 7 or more games' : 'the opponents are too weak') : 'none'; };
    function chipsOfMonth(m) { const out = []; S.cal.forEach(e => { if (Math.floor((e.week - 1) / 4) === m) out.push(e); }); return out; }
    function vCal() {
      const sel = selEv ? L.evOf(S, selEv) : null, mo = Math.floor((S.week - 1) / 4);
      const months = MONTHS.map((n, m) => '<div class="cr-mo' + (m === mo ? ' now' : '') + '"><h4>' + n + '</h4><div class="cr-wk">' + [0, 1, 2, 3].map(k => { const w = m * 4 + k + 1; return '<i class="' + (w === S.week ? 'c' : w < S.week ? 'p' : '') + '"></i>'; }).join('') + '</div>' + chipsOfMonth(m).map(e => '<button class="cr-chipev t-' + e.type + ' ' + e.status + (selEv === e.id ? ' sel' : '') + '" data-a="pick" data-id="' + e.id + '" title="' + esc(e.name) + '">W' + ((e.week - 1) % 4 + 1) + ' ' + esc(e.name) + '</button>').join('') + '</div>').join('');
      const rows = S.cal.map(e => { const E = L.EVENTS[e.type], c = L.canEnter(S, e); return '<tr class="' + (selEv === e.id ? 'sel' : '') + '"><td>' + when(e.week) + '</td><td>' + evTag(e) + ' ' + esc(e.name) + '</td><td>' + (E.min ? E.min + '+' : 'any') + (E.max < 3000 ? ' to ' + E.max : '') + '</td><td>' + (E.fee + E.trip ? money(E.fee + E.trip) : 'free') + '</td><td>' + money(E.prize[0]) + '</td><td>' + (e.status === 'entered' ? 'Entered' : e.status === 'done' ? 'Played' : e.status === 'passed' ? 'Missed' : c.ok ? 'Open' : 'Locked: ' + esc(c.short)) + '</td><td><button class="cr-btn sm ghost" data-a="pick" data-id="' + e.id + '">Details</button></td></tr>'; }).join('');
      let det = '<div class="cr-card"><h3>Event</h3><span class="cr-mute">Pick an event to see its rules.</span></div>';
      if (sel) { const E = L.EVENTS[sel.type], c = L.canEnter(S, sel); det = '<div class="cr-card cr-next t-' + sel.type + '" style="--tc:var(--tc)">' + Art.venue(E.venue, { label: sel.name }) + '<div class="in"><div class="cr-row">' + evTag(sel) + '<span class="cr-mute cr-small">' + when(sel.week) + ' · ' + sel.weeks + ' week(s)</span></div><div class="cr-big">' + esc(sel.name) + '</div><table class="cr-t" style="margin:8px 0"><tr><td>Entry rating</td><td>' + (E.min ? E.min + '+' : 'anyone') + (E.max < 3000 ? ', up to ' + E.max : '') + (E.invite ? ', by invitation (fame 25+)' : '') + (E.qual ? ', qualification only: ' + (E.qual === 'cand' ? L.RULES.cand : 'win the Candidates Tournament') : '') + '</td></tr><tr><td>Opponents</td><td>' + (E.fld[1] ? E.fld[0] + ' to ' + E.fld[1] : 'the world champion, ' + L.ERA[S.era].champ.r) + '</td></tr><tr><td>Games</td><td>' + E.rounds + ' at ' + E.tc + '</td></tr><tr><td>Cost</td><td>' + (E.fee + E.trip ? money(E.fee) + ' entry + ' + money(E.trip) + ' travel' : 'free') + '</td></tr><tr><td>Prizes</td><td>' + E.prize.filter(Boolean).map((p, i) => ['1st', '2nd', '3rd'][i] + ' ' + money(p)).join(' · ') + '</td></tr><tr><td>Fame</td><td>up to +' + L.fameFor(sel.type) + ' for a win</td></tr><tr><td>Norms</td><td>' + normsText(sel.type) + '</td></tr></table>' +
        (sel.status === 'entered' ? '<div class="cr-row"><span class="cr-tag" style="--tc:#4f9d62">Entered</span>' + (sel.week <= S.week ? '<button class="cr-btn" data-a="venue">Go to the venue</button>' : '<button class="cr-btn ghost" data-a="toev">Advance to this event</button><button class="cr-btn sm red" data-a="wd" data-id="' + sel.id + '">Withdraw</button>') + '</div>' : sel.status === 'open' ? '<div class="cr-row">' + (c.ok ? '<button class="cr-btn" data-a="enter" data-id="' + sel.id + '">Enter (' + (E.fee + E.trip ? money(E.fee + E.trip) : 'free') + ')</button>' : '<span class="cr-small" style="color:var(--warn)">' + (c.how ? lockHtml(c.name, c.how) : esc(c.why)) + '</span>') + '</div>' : '<span class="cr-mute">' + (sel.status === 'done' && sel.result ? (sel.result.withdrawn ? 'You withdrew.' : 'Place ' + sel.result.place + ', ' + sel.result.score + '/' + sel.result.n) : 'This event has passed.') + '</span>') + '</div></div>'; }
      return '<div class="cr-row" style="margin-bottom:12px"><h2>Season ' + S.season + ' calendar</h2><span class="cr-mute cr-small">Week ' + S.week + ' of ' + L.WEEKS + '</span><span style="flex:1"></span><button class="cr-btn sm ghost" data-a="week">Next week</button><button class="cr-btn sm" data-a="toev">To next event</button></div><div class="cr-grid"><div class="cr-col"><div class="cr-months">' + months + '</div></div><div class="cr-col">' + det + '</div></div><div class="cr-card" style="margin-top:14px;overflow:auto"><h3>All events</h3><table class="cr-t"><tr><th>When</th><th>Event</th><th>Rating</th><th>Cost</th><th>1st prize</th><th>Status</th><th></th></tr>' + rows + '</table></div>';
    }

    function vInbox() {
      const m = S.inbox.find(x => x.id === selMail) || S.inbox[0]; if (m && !m.read) { m.read = true; persist(); }
      const list = S.inbox.map(x => '<button class="cr-li ' + (x.read ? '' : 'new') + (m && x.id === m.id ? ' on' : '') + '" data-a="mail" data-id="' + x.id + '"><b>' + esc(x.subj) + '</b><small>' + esc(x.from) + ' · season ' + x.season + ' wk ' + x.week + '</small></button>').join('');
      const ava = x => ['fan', 'family', 'press'].includes(x.who) ? face(Art.lookFromSeed(x.from), x.who === 'press' ? 'thinking' : 'happy', 44, { bg: '#2a3a55' }) : x.who === 'coach' ? face(coachLook(), 'neutral', 44, { bg: '#2a3a55' }) : x.who === 'rival' ? face(rivalLook(), 'smug', 44, { bg: '#2a3a55' }) : '<div class="cr-ava">' + esc(String(x.from || '?')[0]) + '</div>';
      const body = m ? '<div class="cr-letter"><div class="from">' + ava(m) + '<span><b>' + esc(m.from) + '</b><br>Season ' + m.season + ', week ' + m.week + '</span></div><h3>' + esc(m.subj) + '</h3><p>' + esc(m.body) + '</p>' + (m.act ? '<button class="cr-btn" data-a="act" data-id="' + m.id + '">' + esc(m.act.label || 'Open') + '</button>' : '') + '</div>' : '<div class="cr-letter">No mail yet.</div>';
      return '<h2 style="margin-bottom:12px">Inbox</h2><div class="cr-mail"><div class="cr-list">' + list + '</div>' + body + '</div>';
    }

    const lvHtml = stat => { const li = L.levelInfo(S, stat); return '<ul class="cr-lv">' + li.levels.map(l => '<li class="' + (l.got ? 'got' : l === li.next ? 'nx' : '') + '"><b>' + l.at + '</b> ' + esc(l.text) + '<span>' + (l.got ? 'reached' : 'about ' + l.uses + ' more use' + (l.uses === 1 ? '' : 's') + ' of ' + esc(TOOLNAME(li.tool))) + '</span></li>').join('') + '</ul>'; };
    function vTrain() {
      if (toolId) return '<div class="cr-toolbar"><button class="cr-btn sm ghost" data-a="closetool">&larr; Back to training</button><b>' + esc(TOOLNAME(toolId)) + '</b><span class="cr-mute cr-small">Every real answer, game or lesson here feeds your prep.</span></div><div class="cr-card alt" style="margin-bottom:12px"><div id="cr-prep">' + prepHtml() + '</div></div><div class="cr-toolhost" id="cr-toolhost"></div>';
      const ne = L.nextEntered(S), cards = L.STATS.map(s => { const v = S.prep[s[0]]; return '<div class="cr-card alt"><h3>' + s[1] + ' <span class="cr-mute">' + Math.round(v) + '/100</span></h3><div class="cr-bar"><i style="width:' + v + '%"></i><u style="left:25%"></u><u style="left:50%"></u><u style="left:75%"></u></div><p class="cr-small cr-mute" style="margin:8px 0 4px">' + esc(STAT_NOTE[s[0]]) + '</p>' + lvHtml(s[0]) + '<div class="cr-row">' + STAT_TOOLS[s[0]].map(t => '<button class="cr-btn sm ghost" data-a="tool" data-id="' + t + '">' + esc(TOOLNAME(t)) + '</button>').join('') + '</div></div>'; }).join('');
      const log = Object.keys(S.train).map(t => '<tr><td>' + esc(TOOLNAME(t)) + '</td><td>' + S.train[t] + '</td><td>' + (S.ss.trained[t] || 0) + '</td></tr>').join('');
      return '<div class="cr-row" style="margin-bottom:12px"><h2>Training</h2><span class="cr-mute cr-small">' + (ne ? 'Next event: ' + esc(ne.name) + ' in ' + Math.max(0, ne.week - S.week) + ' week(s)' : 'Enter an event to train for it') + '</span></div><div class="cr-grid"><div class="cr-col"><div class="cr-card"><h3>Your edge at the next event</h3><div id="cr-prep">' + prepHtml() + '</div><p class="cr-small cr-mute">An edge is time, a preview or a hint. You still have to win the game. One use is one solved puzzle, one finished game or one lesson. The edge is fixed when an event starts, so train before you enter.</p></div><div class="cr-card"><h3>Training log</h3>' + (log ? '<table class="cr-t"><tr><th>Tool</th><th>All time</th><th>This season</th></tr>' + log + '</table>' : '<span class="cr-mute">Nothing yet. Open a tool and do some real work.</span>') + '</div></div><div class="cr-col">' + cards + '</div></div>' +
        '<div class="cr-card" style="margin-top:14px"><h3>Every tool</h3><div class="cr-tools">' + (MT ? MT.list.map(t => '<div class="cr-tool"><b>' + esc(t.name) + '</b><small>' + (L.TRAIN[t.id] ? Object.keys(L.TRAIN[t.id]).map(k => L.STATS.find(s => s[0] === k)[1]).join(' + ') : 'No prep') + '</small><button class="cr-btn sm" data-a="tool" data-id="' + t.id + '">Open</button></div>').join('') : '') + '</div></div>';
    }

    function trackStep(t) {
      const got = L.hasTitle(S, t.id), nrm = L.normsFor(S, t.id), prev = L.TITLES[L.TITLES.indexOf(t) - 1], next = !got && (!prev || L.hasTitle(S, prev.id));
      return '<div class="cr-step ' + (got ? 'got' : next ? 'next' : '') + '"><b>' + t.id + '</b><div class="cr-small">' + t.n + '</div><div class="cr-small cr-mute">rating ' + t.rating + '</div><div class="cr-pips">' + Array.from({ length: t.norms }, (_, i) => '<i class="' + (i < nrm || got ? 'f' : '') + '"></i>').join('') + '</div><div class="cr-small cr-mute">' + (got ? 'Title earned' : nrm + '/' + t.norms + ' norms') + '</div></div>';
    }
    function vCareer() {
      const need = L.TITLES.find(t => !L.hasTitle(S, t.id)), seasons = S.seasons.slice().reverse().map(r => '<tr><td>' + r.year + '</td><td>' + r.r0 + ' &rarr; ' + r.r1 + ' (' + (r.d >= 0 ? '+' : '') + r.d + ')</td><td>' + r.w + '-' + r.dr + '-' + r.l + '</td><td>' + r.events + '</td><td>' + money(r.prize) + '</td><td>' + esc(r.grade) + '</td></tr>').join('');
      const tail = '<div class="cr-step ' + (S.q.cand || S.q.title ? 'next' : '') + '"><b>CAND</b><div class="cr-small">Candidates</div><div class="cr-small cr-mute">' + (S.q.title ? 'Won it' : S.q.cand ? 'Qualified' : 'Top 3 at a big event') + '</div></div><div class="cr-step ' + (S.champion ? 'got' : S.q.title ? 'next' : '') + '"><b>WCH</b><div class="cr-small">World Champion</div><div class="cr-small cr-mute">' + (S.champion ? 'Champion' : S.q.title ? 'Title match' : 'Win the Candidates') + '</div></div>';
      const normSrc = t => { const src = Object.keys(L.EVENTS).filter(k => !L.EVENTS[k].qual && L.normsAt(k).includes(t.id)).map(k => L.EVENTS[k].n); return src.length ? 'This norm can come from: ' + src.join(', ') + '. The Details of each event say which norms it can give.' : 'No event can give this norm.'; };
      const candLock = !S.q.cand && !S.q.title && !S.champion ? '<p class="cr-small" style="margin:8px 0 0;color:var(--warn)">' + lockHtml('Candidates Tournament', L.lockInfo(S, 'candidates').how) + '</p>' : '';
      const gl = L.goals(S).slice(0, 4), goalsLadder = '<div class="cr-grid" style="margin-top:14px"><div class="cr-card"><h3>Goals</h3>' + (gl.length ? '<ul class="cr-goals">' + gl.map((g, i) => '<li><b>' + esc(g.what) + '</b><span class="cr-small cr-mute">' + esc(g.why) + '</span><button class="cr-btn sm ghost" data-a="goal" data-i="' + i + '">' + esc(g.go) + '</button></li>').join('') + '</ul>' : '<span class="cr-mute">No open goals.</span>') + '</div>' +
        '<div class="cr-card alt"><h3>Event ladder</h3><table class="cr-t">' + Object.keys(L.EVENTS).map(t => { const X = L.EVENTS[t], lk = L.lockInfo(S, t); return '<tr><td><span class="cr-tag t-' + t + '">' + TNAME[t] + '</span></td><td>' + (lk ? lockHtml(X.n, lk.how) : S.rating > X.max ? esc('Too strong for you now (rating limit ' + X.max + '). Move up to a bigger event.') : esc('Open to you: rating ' + (X.min ? X.min + (X.max < 3000 ? ' to ' + X.max : '+') : 'up to ' + X.max) + ', first prize ' + money(X.prize[0]) + '.')) + '</td></tr>'; }).join('') + '</table></div></div>';
      const si = L.sponsorInfo(S), moneyCard = '<div class="cr-card" style="margin-top:14px"><h3>Money, fame and sponsors</h3><ul class="cr-perks"><li><b>Money</b> pays the entry and travel for events. You earn it from prizes and sponsors. You have ' + money(S.money) + '.</li><li><b>Fame</b> opens invitations (the Super Invitational needs 25) and sponsors. Top 3 finishes raise it. You have ' + Math.round(S.fame) + '.</li><li><b>Sponsors</b> pay once a season for 3 seasons, and a quarter of it when you sign. Their offers arrive by mail every 6 weeks once you have the rating and fame.</li></ul>' +
        (si.active.length ? '<table class="cr-t" style="margin-top:8px"><tr><th>Your sponsors</th><th>Pays each season</th><th>Payments left</th></tr>' + si.active.map(x => '<tr><td>' + esc(x.n) + '</td><td>' + money(x.pay) + '</td><td>' + x.left + '</td></tr>').join('') + '</table>' : '<p class="cr-small cr-mute" style="margin:8px 0 0">No sponsor yet.</p>') + (si.eligible.length ? '<p class="cr-small" style="margin:8px 0 0">An offer from ' + esc(si.eligible[0].n) + ' can arrive any week now. Check your Inbox.</p>' : '') + (si.next ? '<p class="cr-small" style="margin:8px 0 0">' + lockHtml(si.next.n + ' (' + money(si.next.pay) + ' a season)', si.next.how) + '</p>' : '') + '</div>';
      return '<h2 style="margin-bottom:12px">Career</h2><div class="cr-card"><h3>Title track</h3><div class="cr-track">' + L.TITLES.map(trackStep).join('') + tail + '</div>' + (need ? '<p class="cr-small cr-mute" style="margin:8px 0 0">Next: <b>' + need.n + '</b>. You need a rating of ' + need.rating + ' (peak ' + Math.round(S.peak) + '), and ' + need.norms + ' norm(s): a performance of ' + need.perf + '+ over ' + need.rounds + '+ games against opponents averaging ' + need.avg + '+. ' + normSrc(need) + '</p>' : '') + candLock + '</div>' + goalsLadder +
        '<div class="cr-grid" style="margin-top:14px"><div class="cr-card"><h3>Rating history</h3>' + graphHtml(560, 220) + '</div><div class="cr-card alt"><h3>Record</h3><table class="cr-t"><tr><td>Games</td><td>' + S.rec.w + ' wins · ' + S.rec.d + ' draws · ' + S.rec.l + ' losses</td></tr><tr><td>Events</td><td>' + S.rec.events + ' played · ' + S.rec.wins + ' won · ' + S.rec.podiums + ' podiums</td></tr><tr><td>Prize money</td><td>' + money(S.rec.earn) + '</td></tr><tr><td>Peak rating</td><td>' + Math.round(S.peak) + '</td></tr><tr><td>Norms</td><td>' + S.norms.length + '</td></tr><tr><td>Rival</td><td>' + esc(S.rival.n) + ' (' + Math.round(S.rival.r) + '), you ' + S.rival.l + ' – ' + S.rival.w + '</td></tr></table></div></div>' +
        moneyCard + '<div class="cr-card" style="margin-top:14px;overflow:auto"><h3>Seasons</h3>' + (seasons ? '<table class="cr-t"><tr><th>Year</th><th>Rating</th><th>W-D-L</th><th>Events</th><th>Prizes</th><th>Verdict</th></tr>' + seasons + '</table>' : '<span class="cr-mute">Your first year review comes at the end of week ' + L.WEEKS + '.</span>') + '</div>';
    }

    function frontPage() {
      const hs = S.press, E = L.ERA[S.era]; if (!hs.length) return '<div class="cr-card">No headlines yet. Place well in an event and the paper will notice.</div>';
      const lead = hs[0], rest = hs.slice(1, 6), rv = S.rival, rec = S.rec, cap = lead.k === 'win' || lead.k === 'champion' || lead.k === 'title' ? 'The new ' + (lead.k === 'title' ? 'title holder' : 'winner') + ', ' + S.name : lead.k === 'collapse' || lead.k === 'lostmatch' ? S.name + ' after a hard week' : S.name + ' at the board';
      const look = lead.k === 'collapse' || lead.k === 'lostmatch' ? 'worried' : ['win', 'champion', 'title', 'norm', 'upset', 'streak', 'unbeaten', 'comeback'].includes(lead.k) ? 'happy' : 'thinking';
      const box = '<div class="fpbox"><b>Season ' + S.season + ' at a glance</b>Rating ' + Math.round(S.rating) + ' (' + (S.ss && Math.round(S.rating - S.ss.r0) >= 0 ? '+' : '') + (S.ss ? Math.round(S.rating - S.ss.r0) : 0) + ')<br>Events ' + (S.ss ? S.ss.events : 0) + ', wins ' + rec.wins + ', podiums ' + rec.podiums + '<br>' + esc(rv.n) + ' ' + Math.round(rv.r) + ', head to head ' + rv.l + '-' + rv.w + '</div>';
      return '<div class="cr-paper"><div class="mast">' + esc(E.paper) + '</div><div class="dl"><span>Season ' + lead.season + '</span><span>' + lead.year + '</span><span>Week ' + lead.week + '</span></div><div class="cr-front"><div class="fplead"><figure>' + face(meLook(), look, 132, { bg: '#d8d0b4' }) + '<figcaption>' + esc(cap) + '</figcaption></figure><h2>' + esc(lead.h) + '</h2><p>' + esc(lead.s) + '</p></div><div class="fpside">' + (rest.length ? rest.map(h => '<div class="it"><h4>' + esc(h.h) + '</h4><p>' + esc(h.s) + '</p></div>').join('') : '<div class="it"><p>More news when you play more events.</p></div>') + box + '</div></div><div class="fine">Fame ' + Math.round(S.fame) + ' &middot; ' + esc(E.paper) + ' &middot; season ' + S.season + '</div></div>';
    }
    function vPress() {
      const tr = S.trophies.slice().reverse();
      return '<h2 style="margin-bottom:12px">Press</h2>' + frontPage() + '<h2 style="margin:20px 0 10px">Trophy cabinet</h2><div class="cr-shelf">' + (tr.length ? tr.map(t => '<div class="cr-tr">' + Art.trophy(t.kind) + '<b>' + esc(t.name) + '</b><span>' + esc(t.sub || '') + '</span><span>' + (t.season ? 'Season ' + t.season : 'Old career') + '</span></div>').join('') : '<div class="cr-mute" style="padding:20px">The cabinet is empty. Finish in the top three of an event.</div>') + '</div>';
    }

    function vCard() {
      const hasOld = L.oldCareers(store).length > 0;
      return '<h2 style="margin-bottom:12px">Player card</h2><div class="cr-grid"><div class="cr-card" style="text-align:center">' + face(meLook(), lastFace(), 190) + '<div class="cr-big">' + esc(S.name) + ' ' + esc(S.flag || '') + '</div><div class="cr-rank">' + esc(L.rankLabel(S)) + '</div><div class="cr-rating">' + Math.round(S.rating) + '</div><div class="cr-small cr-mute">peak ' + Math.round(S.peak) + ' · age ' + S.age + ' · ' + esc(L.ERA[S.era].n) + '</div></div>' +
        '<div class="cr-col"><div class="cr-card alt"><h3>Your people</h3>' + bubble(coachLook(), 'neutral', 'Coach', S.coach.n + ' is in your corner.', 70) + '<div style="height:10px"></div>' + bubble(rivalLook(), 'smug', 'Rival', S.rival.n + ', rated ' + Math.round(S.rival.r) + '. Head to head: you ' + S.rival.l + ', them ' + S.rival.w + '.', 70) + '</div>' +
        '<div class="cr-card"><h3>Settings</h3><div class="cr-row"><label>Clock speed <select data-a="pace"><option value="1"' + (S.opts.pace === 1 ? ' selected' : '') + '>Normal clocks</option><option value="0.5"' + (S.opts.pace === 0.5 ? ' selected' : '') + '>Quick (half the time)</option></select></label></div><div class="cr-row" style="margin-top:10px">' + (hasOld ? '<button class="cr-btn sm ghost" data-a="oldcareers">Bring in an old career</button>' : '') + '<button class="cr-btn sm ghost" data-a="classic">Open the classic Career screen</button><button class="cr-btn sm red" data-a="restart">Start a new career</button></div></div></div></div>';
    }

    /* ---------- the venue: an event, round by round ---------- */
    function podiumHtml(d) {
      const kind = d.champion ? 'world' : d.place === 1 ? 'gold' : d.place === 2 ? 'silver' : d.place === 3 ? 'bronze' : 'cert';
      return '<div class="cr-card cr-ceremony">' + Art.trophy(kind) + '<h2>' + (d.withdrawn ? 'Withdrawn' : d.champion ? 'World Champion' : d.place === 1 ? 'Winner' : 'Place ' + d.place) + '</h2><div class="cr-big">' + esc(d.name) + '</div><div class="cr-mute" style="margin:6px 0">Score ' + d.score + ' from ' + d.n + (d.perf ? ' · performance ' + d.perf : '') + ' · rating ' + (d.d >= 0 ? '+' : '') + d.d + '</div><div class="cr-row" style="justify-content:center"><span class="cr-chip"><span><small>Prize</small><b>' + money(d.prize) + '</b></span></span><span class="cr-chip"><span><small>Fame</small><b>+' + d.fame + '</b></span></span>' + (d.norm ? '<span class="cr-chip"><span><small>Norm</small><b>' + d.norm + '</b></span></span>' : '') + (d.titles && d.titles.length ? '<span class="cr-chip"><span><small>New title</small><b>' + d.titles.join(', ') + '</b></span></span>' : '') + '</div></div>';
    }
    function standingsHtml(sel) {
      return '<table class="cr-t"><tr><th>#</th><th>Player</th><th>Rating</th><th>Pts</th></tr>' + L.standings(S).map(x => '<tr class="' + (x.you ? 'you' : '') + '"><td>' + x.place + '</td><td>' + esc(x.n) + '</td><td>' + x.r + '</td><td>' + x.score + '</td></tr>').join('') + '</table>';
    }
    function vVenue() {
      const T = S.t, ev = T ? L.evOf(S, T.evId) : null;
      if (!T) { const ne = L.nextEntered(S); if (!ne || ne.week > S.week) { view = 'home'; return vHome(); } L.startEvent(S, ne.id); persist(); return vVenue(); }
      const E = L.EVENTS[T.type], head = '<div class="cr-venuehead t-' + T.type + '">' + Art.venue(E.venue, { label: T.name }) + '<div class="ov"><div><span class="cr-tag" style="--tc:var(--tc)">' + TNAME[T.type] + '</span><h2 style="margin-top:4px">' + esc(T.name) + '</h2><div class="cr-small" style="color:#cfd8ea">' + (T.done ? 'Finished' : 'Round ' + Math.min(T.r + 1, T.n) + ' of ' + T.n) + ' · ' + E.tc + '</div></div><div>' + face(coachLook(), T.done ? (T.done.place <= 3 ? 'happy' : 'neutral') : L.coachSay(S, 'game').expr, 78) + '</div></div></div>';
      const pips = '<div class="cr-pipsr">' + Array.from({ length: T.n }, (_, i) => '<i class="' + (T.res[i] ? T.res[i].res : i === T.r && !T.done ? 'cur' : '') + '">' + (T.res[i] ? T.res[i].res : i + 1) + '</i>').join('') + '</div>';
      if (T.done) {
        const d = T.done, hl = (T.headlines || []).map(h => '<li>' + esc(h) + '</li>').join('');
        return head + '<div class="cr-grid" style="margin-top:14px"><div class="cr-col">' + podiumHtml(d) + (hl ? '<div class="cr-card"><h3>In the papers</h3><ul class="cr-perks">' + hl + '</ul></div>' : '') + '</div><div class="cr-col"><div class="cr-card alt"><h3>Coach</h3>' + coachBubble() + scoutHtml(lastRes) + '</div>' + (T.champ ? '' : '<div class="cr-card"><h3>Final table</h3>' + standingsHtml() + '</div>') + '<div class="cr-card"><h3>Your games</h3>' + pips + '</div><button class="cr-btn" data-a="finish">Continue</button></div></div>';
      }
      if (vstate === 'result' && lastRes) {
        const r = lastRes, rv = r.opp.rival ? L.rivalSay(S, r.res === 'W' ? 'win' : r.res === 'L' ? 'loss' : 'draw') : null;
        return head + '<div class="cr-grid" style="margin-top:14px"><div class="cr-col"><div class="cr-card"><h3>Round ' + T.r + ' result</h3><div class="cr-big" style="color:' + (r.res === 'W' ? 'var(--ok)' : r.res === 'L' ? 'var(--bad)' : 'var(--text)') + '">' + (r.res === 'W' ? 'You won' : r.res === 'D' ? 'Draw' : 'You lost') + '</div><div class="cr-mute" style="margin:4px 0 10px">against ' + esc(r.opp.n) + ' (' + r.opp.r + ') · rating ' + (r.delta >= 0 ? '+' : '') + r.delta + ' &rarr; ' + Math.round(S.rating) + (r.upset ? ' · upset!' : '') + '</div>' + pips + '</div>' + (rv ? '<div class="cr-card">' + bubble(rivalLook(), rv.expr, S.rival.n, rv.text) + '</div>' : '') + '<div class="cr-card alt">' + coachBubble() + scoutHtml(r) + '</div></div><div class="cr-col"><div class="cr-card"><h3>Table</h3>' + standingsHtml() + '</div><button class="cr-btn" data-a="next">Next round</button></div></div>';
      }
      // lobby: the pairing for this round
      const g = L.gameSetup(S), o = g.opp, ex = Math.round(L.expect(S.rating, o.r) * 100), prev = L.preview(S), p = T.perks, rv = o.rival ? L.rivalSay(S, 'pre') : null;
      const style = L.STYLES[o.style] || {}, key = L.seenKey(S, o), oi = L.oppInfo(S, o, g.human, key && root.Opponents && root.Opponents.seen(key));   // oi: the opponent's type (null without opponents.js)
      const hint = p.hint ? '<p class="cr-small" style="margin:8px 0 0"><b>Opening prep:</b> ' + esc(oi ? oi.threat : style.hint || '') + '</p>' : p.preview ? '<p class="cr-small cr-mute" style="margin:8px 0 0">' + lockHtml('Opening hint', 'train Opening prep to 50 before an event starts (Openings, Books or Courses in Train)') + '</p>' : '';
      const typed = !oi ? '' : '<p class="cr-small" style="margin:8px 0 0"><b>Plays:</b> ' + esc(oi.plays) + '.' + (oi.prep ? ' <button class="cr-btn sm ghost" data-a="lesson" ' + lessonAttr(oi.prep) + '>Prep: ' + esc(L.prepText(oi.prep)) + '</button>' : '') + '</p>' +   // meet and prepare: the opening, and the lesson that fits it
        '<p class="cr-small' + (oi.met ? '' : ' cr-mute') + '" style="margin:8px 0 0">' + (oi.met ? '<b>Weak spot:</b> ' + esc(oi.weak) : lockHtml('Weak spot', 'play ' + o.n + ' once. The coach reports it after the game' + (o.rival || o.champ ? '' : ', and it then shows for every opponent of this type'))) + '</p>';
      return head + '<div class="cr-grid" style="margin-top:14px"><div class="cr-col"><div class="cr-card"><h3>Round ' + g.round + ' of ' + g.n + (g.big ? ' · big game' : '') + '</h3><div class="cr-vs"><div>' + face(meLook(), 'neutral', 84) + '<div><b>' + esc(S.name) + '</b></div><div class="cr-mute cr-small">' + Math.round(S.rating) + '</div></div><div class="vs">VS</div><div>' + face(o.rival ? rivalLook() : o.champ ? { skin: 0, hair: '#c9c9d4', style: 'side', shirt: '#6a1f2a', accent: '#f2c04a', tie: true } : Art.lookFromSeed(o.n), o.rival ? 'smug' : 'neutral', 84) + '<div><b>' + esc(o.n) + '</b>' + (o.rival ? ' (rival)' : '') + '</div><div class="cr-mute cr-small">' + o.r + ' · ' + esc(oi ? oi.label : o.style) + (o.rival && Math.round(S.rival.r) !== o.r ? '<br>usually ' + Math.round(S.rival.r) + ', set to this field' : '') + '</div></div></div>' +
        '<p class="cr-small cr-mute" style="margin:10px 0 4px">You play ' + (g.human > 0 ? 'white' : 'black') + '. Clock: ' + Math.floor(g.base / 60) + ':' + String(g.base % 60).padStart(2, '0') + ' + ' + g.inc + 's.' + (g.tilt ? ' Tilt: you lost the last game and start with less time.' : '') + ' Expected score about ' + ex + '%.</p>' + typed + hint + '<div class="cr-row" style="margin-top:12px"><button class="cr-btn" data-a="play">Play round ' + g.round + '</button><button class="cr-btn sm red" data-a="wdnow">Withdraw</button></div>' + pips + '</div>' + (rv ? '<div class="cr-card">' + bubble(rivalLook(), rv.expr, S.rival.n, rv.text) + '</div>' : '') + '<div class="cr-card alt">' + coachBubble('game') + '</div></div><div class="cr-col"><div class="cr-card"><h3>Table</h3>' + standingsHtml() + '</div>' + (prev.length ? '<div class="cr-card alt"><h3>Opponent preview</h3><table class="cr-t"><tr><th>Rd</th><th>Opponent</th><th>Rating</th><th>' + (prev[0].label ? 'Plays' : 'Style') + '</th></tr>' + prev.map(x => '<tr><td>' + x.round + '</td><td>' + esc(x.n) + (x.rival ? ' (rival)' : '') + '</td><td>' + x.r + '</td><td>' + esc(x.label ? x.label + ' · ' + x.plays : x.style) + '</td></tr>').join('') + '</table></div>' : '<div class="cr-card"><h3>Opponent preview</h3><span class="cr-small">' + lockHtml('Opponent preview', 'train Opening prep to 25 before an event starts (you have ' + Math.round(S.prep.opening) + '). Openings, Books or Courses in Train feed it, and 50 adds a hint for each opponent') + '</span></div>') + '</div></div>';
    }

    async function playRound() {
      if (playing) return; bankNow(); const g = L.gameSetup(S), T = S.t, o = g.opp; T.inGame = true; persist(); playing = true;
      rootEl.querySelector('.cr').classList.add('cr-playing'); const main = rootEl.querySelector('.cr-main');
      main.innerHTML = '<div class="cr-gamebar"><b>' + esc(T.name) + '</b><span class="cr-mute cr-small">Round ' + g.round + ' of ' + g.n + ' · ' + esc(o.n) + ' (' + o.r + ')</span></div><div class="cr-play" id="cr-gamehost"></div>';
      const host = main.querySelector('#cr-gamehost'), st = L.STYLES[o.style] || {};
      const opts = { name: o.n, rating: o.r, tc: g.tc, color: g.human > 0 ? 'white' : 'black', flag: o.rival ? '😤' : '🏆', country: T.name, manner: st.manner || 'friendly', label: T.name + ', round ' + g.round, cont: g.round >= g.n ? 'Finish' : 'Continue', type: o.type };   // type: the bot plays its opening and slips where its type does (ThemeKit.playBot passes it on)
      const unlabel = relabel(host, S.name, Math.round(S.rating));   // ThemeKit.playBot does not forward the player's name and rating: fix the labels as the game draws them
      let res = null; try { res = await (ctx.playBot ? ctx.playBot(host, opts) : root.ThemeKit ? root.ThemeKit.playBot(host, opts) : Promise.resolve(null)); } catch (e) { console.error(e); }
      unlabel(); if (dead) return; playing = false; S.bankT = Date.now() + 1;   // the bot game itself is not training
      rootEl.querySelector('.cr').classList.remove('cr-playing');
      const code = res === 'win' ? 'W' : res === 'draw' ? 'D' : 'L', r = L.recordGame(S, code); r.res = code; lastRes = r;
      if (res == null) toast('The game was left unfinished and counts as a loss.');
      else { const O = root.Opponents, key = L.seenKey(S, o); if (O && key) { r.scout = L.scout(S, o, code, !O.seen(key)); O.markSeen(key); } }   // met now: the weak spot shows in the lobby from here on
      if (r.over) { L.finishEvent(S); vstate = 'done'; } else vstate = 'result'; persist(); paint();
    }

    function vReview() {
      const r = S.pendingReview; if (!r) { view = 'home'; return vHome(); }
      const cv = Object.keys(r.trained).reduce((a, k) => a + r.trained[k], 0);
      return '<div class="cr-start"><div class="cr-card"><h3>Year in review · ' + r.year + '</h3><h2 style="font-size:28px;margin:4px 0">' + esc(r.grade) + ' year</h2><div class="cr-rev"><div><b>' + r.r0 + ' &rarr; ' + r.r1 + '</b><span>Rating (' + (r.d >= 0 ? '+' : '') + r.d + ')</span></div><div><b>' + r.w + '-' + r.dr + '-' + r.l + '</b><span>W-D-L</span></div><div><b>' + r.events + '</b><span>Events</span></div><div><b>' + money(r.prize + r.income) + '</b><span>Earned</span></div><div><b>' + cv + '</b><span>Training uses</span></div><div><b>' + r.norms + '</b><span>Norms</span></div></div>' +
        (r.best ? '<p>Best result: <b>' + esc(r.best.name) + '</b>, place ' + r.best.place + ' (' + r.best.score + '/' + r.best.n + ').</p>' : '<p>You did not play an event this year.</p>') + (r.titles.length ? '<p>Titles earned: <b>' + r.titles.join(', ') + '</b>.</p>' : '') + (r.income ? '<p>Your sponsors paid ' + money(r.income) + ' this year.</p>' : '') + '<div style="margin:10px 0 14px">' + graphHtml(560, 150) + '</div>' + bubble(coachLook(), r.d >= 40 ? 'happy' : r.d < -20 ? 'worried' : 'neutral', S.coach.n, r.coach) + '<div class="cr-row" style="margin-top:14px"><button class="cr-btn" data-a="newseason">Start season ' + S.season + '</button></div></div></div>';
    }

    function vStart() {
      if (!draft) draft = { name: 'Alex', era: 'modern', look: Object.assign({}, Art.LOOKS.me), flag: '' };
      const old = L.oldCareers(store), swatch = (key, vals) => vals.map(v => '<button class="cr-swatch ' + (draft.look[key] === v ? 'on' : '') + '" data-a="look" data-k="' + key + '" data-v="' + v + '" style="background:' + (key === 'skin' ? Art.SKINS[v] : v) + '" aria-label="' + key + '"></button>').join('');
      return '<div class="cr-start"><div class="cr-card"><h3>New career</h3><h2 style="font-size:26px;margin-bottom:6px">Start as a kid. Become a champion.</h2><p class="cr-mute">Play events on a season calendar, train with the real tools of this app, earn norms and titles. Your career rating moves only with the games you really play. The goal: reach the top and win the World Championship. Your Home screen always shows the next goal.</p><div class="cr-row" style="align-items:flex-start;gap:20px"><div id="cr-pv">' + face(draft.look, 'happy', 130) + '</div><div style="flex:1;min-width:240px"><label class="cr-small cr-mute">Name</label><br><input type="text" id="cr-name" maxlength="24" value="' + esc(draft.name) + '" style="width:100%;margin:4px 0 10px"><div class="cr-small cr-mute">Look</div><div class="cr-row" style="margin:4px 0">' + swatch('skin', [0, 1, 2, 3, 4]) + '</div><div class="cr-row" style="margin:4px 0">' + swatch('hair', ['#1d1b22', '#4a3020', '#8a5a2b', '#c9a24a', '#a83a2a', '#d9d6d0']) + '</div><div class="cr-row" style="margin:4px 0">' + ['short', 'long', 'curly', 'bun', 'crop', 'side'].map(s => '<button class="cr-btn sm ' + (draft.look.style === s ? '' : 'ghost') + '" data-a="look" data-k="style" data-v="' + s + '">' + s + '</button>').join('') + '</div><div class="cr-row" style="margin:4px 0">' + swatch('shirt', ['#2f6f5f', '#2f5d8a', '#7a4f6d', '#a05a2c', '#4b4f9a', '#3a3f4a']) + '</div></div></div>' +
        '<div class="cr-small cr-mute" style="margin:14px 0 6px">Choose your era (it changes names, money and look, not the rules)</div><div class="cr-eras">' + Object.keys(L.ERA).map(k => '<button class="cr-era ' + (draft.era === k ? 'on' : '') + '" data-a="era" data-k="' + k + '"><b>' + esc(L.ERA[k].n) + '</b><br><span class="cr-small cr-mute">' + L.ERA[k].year + ' · ' + esc(L.ERA[k].coach) + '</span></button>').join('') + '</div><div class="cr-row" style="margin-top:16px"><button class="cr-btn" data-a="begin">Begin the career</button>' + (S ? '<button class="cr-btn ghost" data-a="go" data-v="home">Cancel</button>' : '') + '</div></div>' +
        (old.length ? '<div class="cr-card alt" style="margin-top:14px"><h3>Your old careers</h3><p class="cr-small cr-mute">These come from the old Career screen. They carry over with their rating, titles, rival and record. The old save is not changed.</p>' + old.map((o, i) => '<div class="cr-row" style="margin:6px 0"><b>' + esc(o.name) + '</b><span class="cr-mute cr-small">' + esc((L.ERA[o.era] || L.ERA.modern).n) + ' · rating ' + Math.round(o.rating) + ' · age ' + o.age + '</span><span style="flex:1"></span><button class="cr-btn sm teal" data-a="import" data-i="' + i + '">Continue this career</button></div>').join('') + '</div>' : '') + '</div>';
    }

    /* ---------- paint, wiring ---------- */
    function paint() {
      if (dead) return; stopToolIfLeft();
      if (!S) { rootEl.innerHTML = '<div class="cr">' + '<div class="cr-body"><main class="cr-main" style="margin:auto">' + vStart() + '</main></div></div>'; return; }
      if (S.pendingReview && view !== 'venue') view = 'review';
      let body;
      switch (view) { case 'cal': body = vCal(); break; case 'inbox': body = vInbox(); break; case 'train': body = vTrain(); break; case 'career': body = vCareer(); break; case 'press': body = vPress(); break; case 'card': body = vCard(); break; case 'venue': body = vVenue(); break; case 'review': body = vReview(); break; case 'start': body = vStart(); break; default: view = 'home'; body = vHome(); }
      const bare = view === 'review' || view === 'start';
      rootEl.innerHTML = '<div class="cr">' + top() + '<div class="cr-body">' + (bare ? '' : nav()) + '<main class="cr-main">' + body + '</main></div></div>';
      if (view === 'train' && toolId) mountTool();
      if (rootEl.scrollTo) rootEl.scrollTo(0, 0); else rootEl.scrollTop = 0;
      const sel = rootEl.querySelector('.cr-li.on'); if (sel && sel.scrollIntoView) { try { sel.scrollIntoView({ block: 'nearest' }); } catch (e) { } }
    }
    function stopToolIfLeft() { if (toolId && view !== 'train') stopTool(); else if (toolId && !rootEl.querySelector('#cr-toolhost') && false) stopTool(); }
    function mountTool() {
      const h = rootEl.querySelector('#cr-toolhost'); if (!h) return; toolHost = h; if (jumpTab === toolId) { jumpTab = null; return; }   // a jump: the shell draws the tool into this host
      const r = ctx.open ? ctx.open(toolId, h) : (MT && MT.open(toolId, { show: t => { toolStop = ctx.renderTool ? ctx.renderTool(t, h) : null; } }));
      if (r === false) { toast('That tool is not available here.'); toolId = null; toolHost = null; return; } if (typeof r === 'function') toolStop = r;
    }
    function go(v) { if (playing) return; if (v !== 'train') { bankNow(); } stopTool(); view = v; if (v !== 'venue') vstate = vstate === 'done' ? null : vstate; paint(); }
    function doAdvance(r) { if (r.stop === 'review') { view = 'review'; } else if (r.stop === 'event') { toast('Event week. Go to the venue.'); } paint(); persist(); }

    const ACT = {
      go: d => go(d.v), leave: () => { ctx.leave(); },
      lesson: d => { const O = root.Opponents; if (O && O.open) O.open({ kind: d.kind, id: d.id, label: d.label, course: d.course }, { toast }); },   // the jump lands in the Train frame (ctx.onShow); it toasts where to find the lesson when it cannot open it
      goal: d => { const g = L.goals(S)[+d.i || 0]; if (g && g.act && ACT[g.act.a]) ACT[g.act.a](g.act); },
      week: () => { bankNow(); const r = L.advance(S, 1); persist(); doAdvance(r); },
      toev: () => { bankNow(); const t = L.nextEntered(S) || L.nextOpen(S); const r = t ? L.advanceTo(S, Math.max(t.week, S.week + 1)) : L.advance(S, 1); persist(); doAdvance(r); },
      pick: d => { selEv = d.id; view = 'cal'; paint(); },
      enter: d => { const r = L.enter(S, d.id); persist(); toast(r.why); paint(); },
      wd: d => { const r = L.withdraw(S, d.id); persist(); toast(r.why); paint(); },
      mail: d => { selMail = d.id; view = view === 'home' ? 'inbox' : view; paint(); },
      act: d => { const m = S.inbox.find(x => x.id === d.id); if (!m || !m.act) return; const a = m.act; if (a.type === 'view') { go(a.v); } else if (a.type === 'enter') { const r = L.enter(S, a.ev); persist(); toast(r.why); selEv = a.ev; go('cal'); } else if (a.type === 'tool') { ACT.tool({ id: a.id }); } else if (a.type === 'event') { selEv = a.ev; go('cal'); } else if (a.type === 'sponsor') { const r = L.acceptSponsor(S, a.n); persist(); toast(r.why); m.act = null; paint(); } },
      tool: d => { stopTool(); toolId = d.id; view = 'train'; paint(); },
      closetool: () => { stopTool(); bankNow(); paint(); },
      venue: () => { bankNow(); view = 'venue'; vstate = S.t && S.t.inGame ? null : vstate; paint(); },
      play: () => playRound(), next: () => { vstate = null; paint(); },
      wdnow: () => { if (!confirm('Withdraw from ' + S.t.name + '? The rest of your games count as losses for the table, but your rating stays as it is.')) return; L.withdrawEvent(S); vstate = 'done'; persist(); paint(); },
      finish: () => { L.endEventTime(S); vstate = null; lastRes = null; view = S.pendingReview ? 'review' : 'home'; persist(); paint(); },
      newseason: () => { S.pendingReview = null; persist(); view = 'home'; paint(); },
      era: d => { draft.era = d.k; draft.name = (rootEl.querySelector('#cr-name') || {}).value || draft.name; paint(); },
      look: d => { draft.name = (rootEl.querySelector('#cr-name') || {}).value || draft.name; draft.look[d.k] = d.k === 'skin' ? +d.v : d.v; paint(); },
      begin: () => { const nm = ((rootEl.querySelector('#cr-name') || {}).value || draft.name || 'Alex').trim() || 'Alex'; S = L.newCareer({ name: nm, era: draft.era, look: draft.look, seed: Date.now() }); persist(); draft = null; view = 'home'; paint(); },
      import: d => { const o = L.oldCareers(store)[+d.i]; if (!o) return; S = L.migrate(o); S.look = Object.assign({}, Art.LOOKS.me); persist(); draft = null; view = 'home'; toast('Your old career is here: ' + S.name + ', ' + Math.round(S.rating) + '.'); paint(); },
      oldcareers: () => { view = 'start'; draft = null; paint(); },
      restart: () => { if (!confirm('Start a new career? Your current one is kept in the save only until you begin.')) return; draft = null; const keep = S; S = null; store.set('career-archive', (store.get('career-archive', []) || []).concat([{ name: keep.name, rating: Math.round(keep.rating), peak: Math.round(keep.peak), titles: keep.titles.map(t => t.id), season: keep.season, t: Date.now() }]).slice(-10)); store.remove && store.remove('career-save'); paint(); },
      classic: () => { stopTool(); toolId = 'classic'; view = 'classic'; const m = rootEl.querySelector('.cr-main'); m.innerHTML = '<div class="cr-toolbar"><button class="cr-btn sm ghost" data-a="go" data-v="card">&larr; Back</button><b>Classic Career screen</b><span class="cr-mute cr-small">The older life-sim career, kept as it was. It keeps its own saves.</span></div><div class="cr-toolhost" id="cr-toolhost"></div>'; const r = ctx.renderTool('career', m.querySelector('#cr-toolhost')); if (typeof r === 'function') toolStop = r; }
    };
    rootEl.onclick = e => { const b = e.target.closest('[data-a]'); if (!b || b.tagName === 'SELECT') return; const f = ACT[b.dataset.a]; if (f) { try { f(b.dataset, b); } catch (err) { console.error(err); toast('Something went wrong: ' + err.message); } } };
    rootEl.onchange = e => { const b = e.target.closest('[data-a="pace"]'); if (b) { S.opts.pace = +b.value; persist(); toast('Clock speed saved.'); } };
    rootEl.oninput = e => { if (e.target.id === 'cr-name' && draft) draft.name = e.target.value; };

    /* ---------- start: a game left half-finished (page closed) counts as a loss; mail and a fresh calendar are already in the save ---------- */
    if (S) {
      if (S.t && S.t.inGame && !S.t.done) { const r = L.recordGame(S, 'L'); if (r && r.over) L.finishEvent(S); S.bankT = Date.now() + 1; persist(); flash = 'A game was left unfinished and counted as a loss.'; }
      else bankNow();
      if (S.t && S.t.done) { view = 'venue'; vstate = 'done'; } else if (S.t && !S.t.done) view = 'venue';
    } else view = 'start';
    // a jump (ChessUI.show, Library, game review...) lands in the open tool area; from any other screen it opens the Train screen's tool frame (with its Back button) so it looks like Career. Not during a game.
    if (ctx.onShow) ctx.onShow(t => { if (toolHost && toolHost.isConnected) return toolHost; if (playing) return false; if (!S) return null; stopTool(); toolId = jumpTab = t; view = 'train'; paint(); return toolHost || false; });
    if (ctx.onHome) ctx.onHome(() => { go('home'); });
    paint(); if (flash) toast(flash);
    return () => { dead = true; playing = false; if (off) off(); stopTool(); rootEl.onclick = rootEl.onchange = rootEl.oninput = null; rootEl.innerHTML = ''; };
  }

  M.register({ id: 'career', name: 'Career', label: 'Career', icon: '🏆', special: 1, colors: ['#0b1220', '#18243a', '#f2b84b'], vars: VARS, desc: 'Live a chess career: a season calendar of events, a coach and a rival, training with the real tools, norms, titles and the world championship.', css: CSS, mount });
})(typeof window !== 'undefined' ? window : globalThis);
