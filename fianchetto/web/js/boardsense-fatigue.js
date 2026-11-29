// Board Sense B8 fatigue check: compares the last rounds of a session with the first, counts play minutes per local day. Pure check + a small store ('bs-fatigue'). Numbers: BoardSense.config.fatigue.
(function (root) {
  const BS = root.BoardSense; if (!BS) throw new Error('boardsense.js must load before boardsense-fatigue.js');
  const C = BS.addConfig('fatigue', {
    minRounds: 20, window: 10,        // needs this many rounds in the session; size of the first / last group compared
    accDrop: 15, timeRise: 0.4,       // success down this many points, or median time up this share (0.4 = 40%)
    minutes: 45, cardShare: 0.7, logCap: 200   // play minutes in a day before the prompt; share of the card that counts it as done; log length
  });
  const KEY = 'bs-fatigue', mem = {}, A = () => root.ChessApp;
  const load = () => { const d = A() && A().store ? A().store.get(KEY, null) : (mem[KEY] ? JSON.parse(mem[KEY]) : null); return d && d.days && Array.isArray(d.log) ? d : { days: {}, log: [] }; };
  const save = d => { if (A() && A().store) A().store.set(KEY, d); else mem[KEY] = JSON.stringify(d); };
  const key = t => t == null ? BS.dayKey(BS._clock.now()) : typeof t === 'string' ? t : BS.dayKey(+t);   // 'YYYY-MM-DD', Date or ms
  const med = a => { const s = a.map(r => +r.ms || 0).sort((x, y) => x - y), n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const prompt = { text: "Your accuracy is dropping. Stopping here locks in today's progress.", choices: ['finish', 'stop'] };
  /* rounds [{ ok, ms }] of one session -> { tired, reason: 'accuracy'|'time'|null, drop (points, + = worse), slow (share, + = slower) } */
  const check = rounds => {
    if (!Array.isArray(rounds) || rounds.length < C.minRounds) return { tired: false, reason: null, drop: 0, slow: 0 };
    const w = C.window, a = rounds.slice(0, w), b = rounds.slice(-w), n = r => r.filter(x => x.ok).length;
    const drop = Math.round((n(a) - n(b)) * 1e4 / w) / 100, m0 = med(a), slow = m0 > 0 ? Math.round((med(b) / m0 - 1) * 1e6) / 1e6 : 0;
    const reason = drop >= C.accDrop ? 'accuracy' : slow >= C.timeRise ? 'time' : null;
    return { tired: !!reason, reason, drop, slow };
  };
  const dailyMinutes = date => { const d = load().days[key(date)]; return d ? d.ms / 60000 : 0; };
  const addMinutes = (ms, date) => { if (!(ms > 0)) return; const d = load(), k = key(date), o = d.days[k] || (d.days[k] = { ms: 0, asked: false }); o.ms += ms; save(d); };
  /* true once per local day, when the day's play reaches the limit */
  const check45 = date => { const d = load(), k = key(date), o = d.days[k]; if (!o || o.asked || o.ms / 60000 < C.minutes) return false; o.asked = true; save(d); return true; };
  const logChoice = (kind, choice) => { if (!prompt.choices.includes(choice)) throw new Error('choice must be finish or stop'); const d = load(); d.log.push({ ts: BS._clock.now(), kind: String(kind), choice }); if (d.log.length > C.logCap) d.log.splice(0, d.log.length - C.logCap); save(d); };
  const cardCounts = (done, total) => total > 0 && done / total >= C.cardShare - 1e-9;
  BS.fatigue = { check, dailyMinutes, addMinutes, check45, logChoice, cardCounts, prompt };
})(typeof window !== 'undefined' ? window : globalThis);
