// My bots: players saved from Engine Lab > Matches ("Save as bot"), played from Play bots > My bots.
// A Fianchetto-bot preset plays locally (no server needed); engine / Ollama / Claude presets play through the server (/api/match/move, lib/matchlab.js)
// and are hidden when it is off. Export / Import = one text line to share by hand; Upload shows only when a community server answers (none yet).
(() => {
  const A = () => window.ChessApp, KEY = 'mybots', ICON = { bot: { icon: '🎭', av: 'av-pawn' }, engine: { icon: '⚙️', av: 'av-rook' }, ai: { icon: '🧠', av: 'av-queen' }, claude: { icon: '✨', av: 'av-king' } };   // saved icon text; av = the drawn picture shown for it
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const list = () => { const l = A() ? A().store.get(KEY, []) : []; return Array.isArray(l) ? l : []; };
  const save = l => A().store.set(KEY, l);
  /* a spec is the match runner's player line "name:key=value,..." (tools/engine-match.js) */
  const keys = spec => { const o = {}; String(spec).slice(String(spec).indexOf(':') + 1).split(',').forEach(kv => { const i = kv.indexOf('='); if (i > 0) o[kv.slice(0, i)] = kv.slice(i + 1); }); return o; };
  const kindOf = spec => { const k = keys(spec); return k.bot ? 'bot' : k.claude ? 'claude' : k.ai ? 'ai' : 'engine'; };
  /* Opponent-style keys of a 'bot' spec (docs/bots/OPPONENTS.md; values never hold commas): type=<Opponents id> plays like that style (its opening, weak spot, trick), opening=<Opponents id | none> uses that style's book instead,
     bookp=0-100 how often it keeps to its opening line (default the style's, else 80), weak=none|op|mid|end its weak phase, shape=<Structures id> the pawn structure it leans to. */
  const STYLE_KEYS = ['type', 'opening', 'bookp', 'weak', 'shape'], PHASE = { op: 'openings', mid: 'middlegames', end: 'endgames' };
  const pawnAt = (fen, sq) => { let f = 0; for (const c of fen.split(' ')[0].split('/')[8 - sq[1]]) { if (c >= '1' && c <= '8') f += +c; else if (f++ === 'abcdefgh'.indexOf(sq[0])) return c; } };   // the piece letter standing on a square of a FEN
  /* keys -> the type object Chess.typeMove / typeStyle read, or null when the spec has none of the five keys. Pure: a copy of Opponents.get(type) (or an empty type) with the keys laid over it; an unknown id is ignored.
     O, S = the Opponents / Structures tables (default the page's; no Structures = no shape). A shape's squares are split by colour from the structure's key pawns (Structures.hl) and the pawn that stands there in its example position. */
  const shapeFor = (id, S) => { const st = S && S.get(id), ex = st && st.positions.find(p => !p.owner || p.owner === st.owner); if (!ex) return null; const sh = { w: [], b: [] }; S.hl(st.id).forEach(q => { const c = pawnAt(ex.fen, q); if (c === 'P') sh.w.push(q); else if (c === 'p') sh.b.push(q); }); return sh.w.length + sh.b.length ? sh : null; };
  const typeFrom = (k, O = window.Opponents, S = window.Structures) => {
    if (k.cfg) { let c; try { c = typeof k.cfg === 'string' ? fromWire(k.cfg) : normCfg(k.cfg); } catch (e) { c = normCfg(null); } return cfgType(c, O, S); }   // a Bot builder bot: the cfg replaces the style keys (a bad one plays as a blank bot)
    if (!STYLE_KEYS.some(x => k[x] !== undefined)) return null;
    const t = O && O.get(k.type), ty = Object.assign({ book: { w: [], b: [] } }, t), kn = ty.knobs = Object.assign({}, t && t.knobs), noBook = () => { ty.book = { w: [], b: [] }; ty.trick = undefined; };
    const op = k.opening === 'none' ? {} : O && O.get(k.opening); if (op) { ty.book = op.book || { w: [], b: [] }; ty.trick = op.trick; }   // the opening comes with its trick
    if (k.bookp !== undefined && +k.bookp >= 0) { const p = Math.min(100, +k.bookp) / 100; if (p) kn.bookP = p; else noBook(); }   // 0 = never: no book at all, else the engine's book bonus would still pull it back
    if (k.weak === 'none') delete kn.phase; else if (PHASE[k.weak]) kn.phase = { op: k.weak === 'op' ? 3 : 0, mid: k.weak === 'mid' ? 3 : .5, end: k.weak === 'end' ? 3 : .5 };   // op 0 = no slips in the opening, as in opponents.js
    const sh = shapeFor(k.shape, S); if (sh) kn.shape = sh;
    return ty;
  };
  /* ---------- Bot builder: the full settings of a built bot ("cfg", kept on the saved entry; the spec stays short) ----------
     cfg = { from: Opponents id | '', rating, up (his rating, play stronger by: level = rating + up), phase {op,mid,end}, sit {open,closed,sharp,quiet}, eg {p,n,b,ocb,r,q,mixed} (slip multipliers 0-3, 1 = normal for the rating; the engine knobs of the same names),
             slip {hang,geo,struct,king,backrank,greed,trade,notrade,attack,queen} (0 = no lean, 1-3 = how much the mistakes lean that way), book {w:[{name,san:[..]}], b:[..]}, bookP 0-100, structs [Structures id] (their key squares are merged into the one engine shape) }.
     newCfg(id) prefills from an Opponents type; normCfg cuts anything (import, store) down to safe values; cfgType(cfg) = the type object for Chess.typeMove / typeStyle (a style's own play style / bl / complex / copy / clock come along, its scripted trick does not: the lines are the opening);
     toWire / fromWire = the cfg as plain letters (no names) for a spec line, so server matches (tools/engine-match.js cfg=) play the same bot; specOf(entry) = spec + wire. */
  /* cfg v2 = { v: 2, from, rating (the BASE: the rating the brain plays at), up, trait { id: rating points, 0 = normal }, slip, book, bookP, structs, engine, scale, humanTime, speed } (docs: BRAIN.trait in chess-engine.js; the old phase / sit / eg / skill / strength / weakness
     multipliers of a saved v1 cfg are converted to points on every read, normCfg). The rating shown is the TRUE one: trueOf(cfg) = the plain-curve rating with the same mistake rate; baseFor(true, trait) solves the base for a typed rating. */
  const GROUPS = {
    phase: [['op', 'Opening'], ['mid', 'Middlegame'], ['end', 'Endgame']],
    sit: [['open', 'Open positions'], ['closed', 'Closed positions'], ['sharp', 'Sharp positions'], ['quiet', 'Quiet positions']],
    eg: [['p', 'Pawn endings'], ['n', 'Knight endings'], ['b', 'Bishop endings'], ['ocb', 'Opposite-coloured bishop endings'], ['r', 'Rook endings'], ['q', 'Queen endings'], ['mixed', 'Mixed endings']],
    slip: [['hang', 'Hangs pieces'], ['geo', 'Misses forks and pins'], ['struct', 'Ignores pawn structure'], ['king', 'Weak king safety'], ['backrank', 'Back-rank blind spots'], ['greed', 'Greedy'], ['trade', 'Likes trades'], ['notrade', 'Avoids trades'], ['attack', 'Over-attacks'], ['queen', 'Brings the queen out early']] };
  /* Bot labs: skill ratios (cfg.skill, 0-4, 1 = the bot's normal mistake rate at its rating, 2 = twice as many) and one strength / one weakness from SKILLS (cfg.strength / cfg.weakness: that ratio x Chess.BRAIN.labs.strong / .weak). They play through style.skill in Chess.brain, on every engine. 'forced' has no slider: only a weakness / strength sets it. */
  const SKILLS = [['open', 'Openings', 'the first moves'], ['tact', 'Tactics', 'seeing a win of material or a combination'], ['calc', 'Complicated positions', 'many captures and checks, close lines'], ['end', 'Endgames', 'few pieces left'], ['def', 'Defending pieces', 'keeping its pieces guarded'], ['time', 'Time trouble', 'when its clock runs low'], ['forced', 'Long forced lines', 'a small slip after a run of captures and checks']];
  const SLIDERS = SKILLS.filter(x => x[0] !== 'forced');
  /* cfg.strength / cfg.weakness hold several skills as a comma list ('end,calc'); a skill is never both */
  const swHas = (s, k) => (',' + (s || '') + ',').includes(',' + k + ','), swList = (v, not) => String(v || '').split(',').filter((k, i, a) => SKILLS.some(x => x[0] === k) && a.indexOf(k) === i && !swHas(not, k)).join(',');
  const DEFAULT = { phase: { op: 0, mid: 1, end: 1 }, sit: 1, eg: 1, slip: 0 };   // op 0 = sound opening moves, as in opponents.js
  const num = (v, d, lo, hi, step) => v == null || v === '' || !isFinite(+v) ? d : Math.min(hi, Math.max(lo, Math.round(+v / step) * step));
  const SAN = /^(O-O(-O)?|\*|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?)[+#]?$/, ID = /^[\w-]{1,30}$/, MAXLINES = 12, MAXPLY = 60;
  const normLine = l => { const san = l && Array.isArray(l.san) && l.san.length && l.san.length <= MAXPLY && l.san.every(t => typeof t === 'string' && SAN.test(t)) ? l.san.slice() : null; return san ? { name: String(l.name || '').slice(0, 60), san } : null; };
  const SCALES = () => (window.Chess && Chess.RATING && Chess.RATING.cols) || ['rapid'];
  const SCALE_NAME = { rapid: 'chess.com rapid', 'lichess-rapid': 'Lichess rapid', 'lichess-classical': 'Lichess classical', classical: 'FIDE classical', blitz: 'chess.com blitz', bullet: 'chess.com bullet' };
  /* the bot builder's Engine choices: what EngineHub lists here, then the ones that are not, saying why (disabled) */
  let engList = null; const engOpts = sel => {
    const L = engList || [{ id: 'builtin', name: 'Built-in engine', kind: 'builtin' }], srv = !!(A() && A().env && A().env.caps && A().env.caps.server), on = [['auto', 'Auto (best available)']].concat(L.map(e => [e.id, e.name])), off = [];
    if (!L.some(e => e.id === 'sf-wasm')) off.push(['sf-wasm', 'Stockfish in the browser: not downloaded (node tools/get-browser-stockfish.js)']);
    if (!L.some(e => e.kind === 'uci')) off.push(['-', srv ? 'Installed engines: none in engines/' : 'Installed engines: need the Fianchetto program running']);
    if (!on.concat(off).some(x => x[0] === sel)) off.push([sel, sel + ': not here now, plays on Auto']);
    return on.map(([v, n]) => '<option value="' + esc(v) + '"' + (v === sel ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + off.map(([v, n]) => '<option disabled value="' + esc(v) + '"' + (v === sel ? ' selected' : '') + '>' + esc(n) + '</option>').join('');
  };
  /* the trait list (ids = Object.keys(Chess.BRAIN.trait.share), a test checks it): [id, name, hint, group]. To add one: a row here, a position test in Chess.TRAIT_IN, a share in BRAIN.trait.share. group: main | more | pos | eg | kind | style */
  const TRAITS = [['op', 'Openings', 'the first moves', 'main'], ['mid', 'Middlegames', 'most of the game', 'main'], ['end', 'Endgames', 'few pieces left', 'main'], ['tact', 'Tactics', 'seeing a win of material or a combination', 'main'], ['calc', 'Complicated positions', 'many captures and checks, close lines', 'main'], ['pressure', 'Under pressure', 'threats and sharp moves in a row: weaker cracks sooner', 'main'],
    ['quiet', 'Positional play', 'quiet positions, no tactics on the board', 'main'], ['atk', 'Attacking', 'its pieces aimed at your king', 'main'], ['kdef', 'Defending', 'its own king under pressure', 'main'], ['def', 'Defending pieces', 'keeping its pieces guarded', 'main'], ['win', 'Converting a win', 'when it is ahead', 'main'], ['lose', 'Fighting back', 'when it is behind', 'main'],
    ['forced', 'Long forced lines', 'a small slip after a run of captures and checks', 'more'], ['time', 'Time use', 'weaker: spends its clock early for better opening and middlegame play, so it can get short and flag; stronger: fast and safe', 'more'], ['openpos', 'Open positions', 'few pawns, open centre', 'pos'], ['closed', 'Closed positions', 'locked pawns', 'pos'],
    ...GROUPS.eg.map(([k, l]) => ['eg_' + k, l, 'only in that kind of ending', 'eg']), ['t_fork', 'Forks', 'seeing a fork', 'kind'], ['t_pin', 'Pins and skewers', 'seeing a pin or a skewer', 'kind'], ['t_mate', 'Mates', 'seeing a checkmate', 'kind'], ['t_disc', 'Discovered attacks', 'seeing a discovered attack', 'kind'], ['t_defender', 'Removing a defender', 'taking a piece that guards another', 'kind'], ['t_quiet', 'Quiet winning moves', 'a quiet move that wins', 'kind'],
    ['fight', 'Fighting spirit', 'style, not strength (0 rating points): down resigns sooner and takes draws, up plays on and declines them', 'style']];   // style: changes no move (BRAIN.resign / draw), so it is left out of the zones and the true rating (share 0)
  const TB = () => (window.Chess && window.Chess.BRAIN && window.Chess.BRAIN.trait) || { step: 50, min: -1000, max: 1000, perDouble: 300, warm: 300, hot: 600, spreadWarm: 600, spreadHot: 1000, lo: 25, hi: 3199 };
  const EQ = () => TB().eq || { max: 600, tmax: 500, moves: 40 }, tOf = c => c.eq && c.eq.pts ? Object.assign({}, c.trait, { eq: c.eq }) : c.trait;   // tOf = the traits plus "Plays to the score" for the true rating
  /* an old ratio (x2 = twice the mistakes) in rating points: x1 = 0, x2 = -300, x.5 = +300, x0 = the top (a doubled ratio = BRAIN.trait.perDouble points) */
  const ptsOf = m => { const t = TB(); return m === 1 ? 0 : !(m > 0) ? t.max : Math.min(t.max, Math.max(t.min, Math.round(-t.perDouble * Math.log2(m) / t.step) * t.step)) || 0; };
  const oldOf = c => { const grp = g => { const s = c[g] && typeof c[g] === 'object' ? c[g] : {}, o = {}; GROUPS[g].forEach(([k]) => { o[k] = num(s[k], g === 'phase' ? DEFAULT.phase[k] : DEFAULT[g], 0, 3, .5); }); return o; }, s = c.skill && typeof c.skill === 'object' ? c.skill : {}, sk = {};
    SLIDERS.forEach(([k]) => { sk[k] = num(s[k], 1, 0, 4, .25); }); return { phase: grp('phase'), sit: grp('sit'), eg: grp('eg'), skill: sk, strength: swList(c.strength), weakness: swList(c.weakness, swList(c.strength)) }; };
  /* a v1 cfg (phase / sit / eg / skill / strength / weakness) -> trait points, each cut to the dial; op: phase.op 0 (the old "sound openings") is 0 */
  const toTraits = c => {
    const o = oldOf(c && typeof c === 'object' ? c : {}), L = (window.Chess && window.Chess.BRAIN && window.Chess.BRAIN.labs) || {}, t = TB(), sw = k => (swHas(o.weakness, k) ? L.weak || 1 : 1) * (swHas(o.strength, k) ? L.strong || 1 : 1), sk = k => ptsOf(o.skill[k] * sw(k)), r = {};
    r.op = (o.phase.op === 0 ? 0 : ptsOf(o.phase.op)) + sk('open'); r.mid = ptsOf(o.phase.mid); r.end = ptsOf(o.phase.end) + sk('end'); r.calc = ptsOf(o.sit.sharp) + sk('calc'); r.openpos = ptsOf(o.sit.open); r.closed = ptsOf(o.sit.closed); r.quiet = ptsOf(o.sit.quiet);
    GROUPS.eg.forEach(([k]) => { r['eg_' + k] = ptsOf(o.eg[k]); }); ['tact', 'def', 'time'].forEach(k => { r[k] = sk(k); }); r.forced = ptsOf(sw('forced'));
    Object.keys(r).forEach(k => { r[k] = Math.min(t.max, Math.max(t.min, r[k])); }); return r;
  };
  const normCfg = c => {
    c = c && typeof c === 'object' ? c : {}; const old = c.v !== 2 && ['phase', 'sit', 'eg', 'skill', 'strength', 'weakness'].some(k => c[k] !== undefined), tb = TB(), tr = old ? toTraits(c) : c.trait && typeof c.trait === 'object' ? c.trait : {};
    const bl = old && c.from && window.Opponents && window.Opponents.get(c.from), mr = bl && bl.knobs && bl.knobs.bl > 0 ? bl.knobs.bl : 1;   // an old style's mistakes ratio (bl) is folded once into the base, so the saved bot keeps its strength: bl .6 = +221
    const bk = c.book && typeof c.book === 'object' ? c.book : {}, lines = a => (Array.isArray(a) ? a : []).map(normLine).filter(Boolean).slice(0, MAXLINES), rt = num(c.rating, 1200, 25, 3000, 1);
    return { v: 2, from: typeof c.from === 'string' && ID.test(c.from) ? c.from : '', rating: mr === 1 ? rt : num(rt - tb.perDouble * Math.log2(mr), 1200, 25, 3000, 1), up: num(c.up, 0, 0, 600, 1), trait: Object.fromEntries(TRAITS.map(([k]) => [k, num(tr[k], 0, tb.min, tb.max, tb.step)])),
      slip: (() => { const s = c.slip && typeof c.slip === 'object' ? c.slip : {}, o = {}; GROUPS.slip.forEach(([k]) => { o[k] = num(s[k], DEFAULT.slip, 0, 3, .5); }); return o; })(), book: { w: lines(bk.w), b: lines(bk.b) },
      eq: (() => { const q = c.eq && typeof c.eq === 'object' ? c.eq : {}, E = EQ(); return { pts: num(q.pts, 0, 0, E.max, tb.step), moves: num(q.moves, E.moves, 0, 200, 1), target: num(q.target, 0, -E.tmax, E.tmax, 50), trade: num(q.trade, 0, 0, 3, .5) }; })(),   // "Plays to the score" (Chess.BRAIN.trait.eq): pts 0 = off; target in cp from the player's view
      bookP: num(c.bookP, 80, 0, 100, 1), structs: (Array.isArray(c.structs) ? c.structs : []).filter(x => typeof x === 'string' && ID.test(x)).slice(0, 3),
      engine: typeof c.engine === 'string' && ID.test(c.engine) ? c.engine : 'auto', scale: SCALES().includes(c.scale) ? c.scale : 'rapid', humanTime: ['on', 'off'].includes(c.humanTime) ? c.humanTime : 'auto', speed: ['fast', 'slow'].includes(c.speed) ? c.speed : 'normal' };   // humanTime: 'auto' (on with a clock) | 'on' | 'off', speed: fast | normal | slow (BotMove.waitFor, Chess.BRAIN.clock); engine: 'auto' | 'builtin' | 'sf-wasm' | a server engine id (EngineHub); scale: the scale his rating is on (Chess.RATING), played on chess.com rapid
  };
  const levelOf = c => { c = normCfg(c); const r = c.rating + c.up, C = window.Chess; return Math.min(3199, Math.max(25, Math.round(c.scale !== 'rapid' && C && C.rating ? C.rating(r, c.scale, 'rapid') : r))); };   // below Chess.PERSONA.noHandicap, so the style always applies
  /* ---------- the true rating (BRAIN.trait): what a bot with these traits plays like overall, on chess.com rapid ----------
     A rate match on the human reference (BRAIN.trait.ref, H = errors of 100 cp or more per move): mix(b, x) = sum over phases of share(b) x H_phase(x) = how often a plain player of rating x errs with this bot's mix of phases.
     The traited bot errs mix(b, b) + sum over traits of share(b) x (H_t(traitE(b, d)) - H_t(b)) (H_t: op / mid / end their phase, eg_* the endgame, the rest the mix; a strength on the built-in engine x its cut, as in Chess.errGateW);
     true = the x with mix(b, x) = that (bisection), plus on the built-in engine the extra search depth a strength gets (share x plies x BRAIN.eng.builtin.deep.elo). First order: parts add, overlap is ignored (end -200 and eg_r -200 count as two -200s).
     Exact with no traits, monotone in the base and in every trait; floor / ceiling when the rate is past what 25 / 3199 errs. */
  const CH = () => window.Chess, shareOf = (id, e) => { const v = CH().BRAIN.trait.share[id]; return Array.isArray(v) ? CH().lerp(v, e) : v || 0; };
  /* the engine a bot will really use: 'builtin' (no EngineHub, the built-in one picked, Stockfish off / low power) or 'sf' (BRAIN.eng row) */
  const engKind = c => { const H = window.EngineHub, SF = window.ChessSF, id = normCfg(c).engine; try { return H && H.resolve && !(id === 'auto' && SF && (!SF.use() || SF.lowPower())) && H.resolve(id) !== 'builtin' ? 'sf' : 'builtin'; } catch (e) { return 'builtin'; } };
  const PHS = ['op', 'mid', 'end'], REFC = { op: 2, mid: 5, end: 8 }, hOf = (ph, x) => { const R = CH().BRAIN.trait.ref, j = REFC[ph]; return CH().lerp(R.map(r => [r[0], r[j] + r[j + 1]]), x); }, mixOf = (b, x) => PHS.reduce((a, p) => a + shareOf(p, b) * hOf(p, x), 0);
  const trueRaw = (b, T, kind) => {
    const C = CH(), t = TB(); if (!C || !C.traitE || !C.BRAIN.trait.ref || !(b <= t.hi)) return { v: b, flag: '' }; const bi = kind === 'builtin', cut = bi ? C.lerp(C.BRAIN.eng.builtin.cut, b) : 1, g = C.BRAIN.eng.builtin.deep, S = PHS.reduce((a, p) => a + shareOf(p, b), 0) || 1;
    const cv = (id, x) => PHS.includes(id) ? hOf(id, x) : /^eg_/.test(id) ? hOf('end', x) : mixOf(b, x) / S; let mu = mixOf(b, b), up = 0;
    // the rows from the brain's list (Chess.traitParts, BRAIN.acts price): [[shift, share]] a trait; 'time' = better in moves 1-30 and its points once low (the one effect the brain keeps under clockLow), a strength none
    for (const id in T || {}) for (const [d, s] of C.traitParts(id, +T[id], b)) { if (!s || !d) continue; const dl = cv(id, C.traitE(b, d)) - cv(id, b); mu += d < 0 ? s * dl : s * cut * dl; if (bi && d > 0) up += s * Math.min(g.max, Math.floor(d / g.per)) * (g.elo || 0); }
    /* T.eq ("Plays to the score"): per standing bin of BRAIN.trait.stand (its share at b, times the part of the game its window covers), the shift eqShift gives at the bin's centre (E.centers) against the target, counted as a trait of that many points on the mix;
       a target in the player's favour puts more bins above it, so the bot counts as weaker (it plays below its level on purpose); a bin behind its aim also gets eq.deep's extra plies (built-in engine, or from sfFrom up), counted like a strength's */
    const q = T && T.eq, qp = q ? Math.min(C.BRAIN.trait.eq.max, Math.max(0, +q.pts || 0)) : 0; if (qp) { const E = C.BRAIN.trait.eq, cov = +q.moves ? Math.min(1, Math.max(0, +q.moves - E.fade / 2) / E.len) : 1, tg = Math.max(-E.tmax, Math.min(E.tmax, +q.target || 0));
      E.centers.forEach((c0, i) => { const x = c0 + tg, d = qp * (x >= E.dead ? -Math.min(1, (x - E.dead) / E.span) : x <= -E.dead ? Math.min(1, (-E.dead - x) / E.span) : 0); if (!d) return; const s = C.lerp(t.stand.map(r => [r[0], r[i + 1]]), b) * cov, dl = cv('eq', C.traitE(b, d)) - cv('eq', b); mu += d < 0 ? s * dl : s * cut * dl; if (d > 0 && (bi || b >= E.deep.sfFrom)) up += s * Math.min(E.deep.max, Math.floor(d / E.deep.per)) * (g.elo || 0); }); }
    let lo = t.lo, hi = t.hi, flag = ''; if (mu > mixOf(b, lo)) { hi = lo; flag = 'floor'; } else if (mu < mixOf(b, hi)) { lo = hi; flag = 'ceiling'; } else for (let i = 0; i < 40; i++) { const x = (lo + hi) / 2; if (mixOf(b, x) > mu) lo = x; else hi = x; }
    const v = (lo + hi) / 2 + up; return v > t.hi ? { v: t.hi, flag: 'ceiling' } : { v, flag };
  };
  const trueInfo = (b, T, kind) => { const r = trueRaw(b, T, kind); return { v: Math.round(r.v), flag: r.flag }; };
  /* trueOf(base, trait, kind?) or trueOf(cfg) -> the rating people see (chess.com rapid); kind 'sf' | 'builtin' (default builtin; for a cfg: the engine it will really use) */
  const trueOf = (b, T, kind) => b && typeof b === 'object' ? trueInfo(levelOf(b), tOf(normCfg(b)), engKind(b)).v : trueInfo(b, T, kind || 'builtin').v;
  /* baseFor(true, trait, kind) -> { base, true, reach: '' | 'low' | 'high' }: the base that plays at that true rating (bisection; the top is hi, 3199: 3200 is no handicap, the traits would be ignored) */
  const baseFor = (T, d, kind) => {
    const t = TB(), ok = { base: T, true: T, reach: '' }; if (!CH() || !CH().traitE) return ok; kind = kind || 'builtin'; let lo = t.lo, hi = t.hi, reach = '';
    if (trueInfo(lo, d, kind).v > T) { hi = lo; reach = 'low'; } else if (trueInfo(hi, d, kind).v < T) { lo = hi; reach = 'high'; } else for (let i = 0; i < 40; i++) { const x = (lo + hi) / 2; if (trueRaw(x, d, kind).v < T) lo = x; else hi = x; }
    const base = Math.round((lo + hi) / 2); return { base, true: trueInfo(base, d, kind).v, reach };
  };
  /* a typed (true) rating on cfg.scale -> the cfg with that base solved under its traits: { cfg, reach, got } (got = the true rating it can reach, on the cfg's scale) */
  const setTrue = (cfg, v) => {
    const c = normCfg(cfg), C = CH(), rp = x => c.scale !== 'rapid' && C.rating ? C.rating(x, c.scale, 'rapid') : x, back = x => Math.round(c.scale !== 'rapid' && C.rating ? C.rating(x, 'rapid', c.scale) : x), r = baseFor(rp(+v), tOf(c), engKind(c)), b = back(r.base);
    c.rating = Math.min(3000, Math.max(25, b)); c.up = Math.min(600, Math.max(0, b - 3000)); return { cfg: normCfg(c), reach: r.reach, got: back(r.true) };
  };
  /* zones by |points| (warm / hot limits, BRAIN.trait), by the spread of the whole bot and by the clamp of the part (base + points below lo or at 3200): marks and plain words, never colour alone */
  const ZONE = { normal: '', warm: 'Pushing it', hot: 'Too far: play gets messy' }, RANK = { normal: 0, warm: 1, hot: 2 }, sg = n => (n > 0 ? '+' : '') + n;
  const zone1 = (d, b) => { const t = TB(), e = b + d; return !d ? 'normal' : Math.abs(d) > t.hot || e < t.lo || e >= 3200 ? 'hot' : Math.abs(d) > t.warm ? 'warm' : 'normal'; };
  const zoneOf = cfg => {
    const c = normCfg(cfg), t = TB(), b = levelOf(c), tr = {}, ds = []; let bot = 'normal', why = ''; const up = (z, w) => { if (RANK[z] > RANK[bot]) { bot = z; why = w; } };
    TRAITS.forEach(([k, n, , g]) => { const d = c.trait[k]; if (!d || g === 'style') return; ds.push(d); const z = tr[k] = zone1(d, b); up(z, n + ' ' + sg(d) + (b + d < t.lo || b + d >= 3200 ? ' hits the end of the scale' : ' is ' + (z === 'warm' ? 'pushing it' : 'too far'))); });
    const sp = Math.max(0, ...ds) - Math.min(0, ...ds); if (sp > t.spreadHot) up('hot', 'Traits are ' + sp + ' points apart'); else if (sp > t.spreadWarm) up('warm', 'Traits are ' + sp + ' points apart');
    if (c.eq.pts) { const z = tr.eq = zone1(-c.eq.pts, b); up(z, 'Plays to the score ' + c.eq.pts + (b - c.eq.pts < t.lo ? ' hits the end of the scale' : ' is ' + (z === 'warm' ? 'pushing it' : 'too far'))); }
    if ((ds.length || c.eq.pts) && trueInfo(b, tOf(c), engKind(c)).flag) up('hot', 'Cannot reach this rating with these traits'); return { bot, why, traits: tr };
  };
  /* the whole bot's fix in one click: the furthest trait back a step at a time (to the zone limit first) until the bot's zone drops, whatever the cause (one trait, the spread, a rating it cannot reach) */
  const pullBack = cfg => { const c = normCfg(cfg), t = TB(), z0 = RANK[zoneOf(c).bot], lim = z0 === 2 ? t.hot : t.warm;
    for (let i = 0; i < 2000 && z0 && RANK[zoneOf(c).bot] >= z0; i++) { const k = Object.keys(c.trait).filter(x => c.trait[x]).sort((x, y) => Math.abs(c.trait[y]) - Math.abs(c.trait[x]))[0]; if (!k) break; const d = c.trait[k]; let n = Math.sign(d) * Math.min(Math.abs(d), lim); if (n === d) n -= Math.sign(d) * t.step; c.trait[k] = n; }
    return c; };
  /* "Strong: Tactics +150. Weak: Endgames -200." (n = most per side; none = all), most extreme first */
  const traitText = (cfg, n, part) => {   // part: 'kind' = only the tactic-kind traits (blind spots), 'other' = all but those (Opponents' partial report hides blind spots longer)
    const c = normCfg(cfg), L = TRAITS.filter(x => x[3] !== 'style' && (part === 'kind' ? x[3] === 'kind' : part === 'other' ? x[3] !== 'kind' : true)).map(([k, nm, , g]) => [nm + (g === 'kind' && c.trait[k] <= -TB().warm ? ' (a blind spot: misses them and walks into them)' : ''), c.trait[k]]).filter(x => x[1]), fs = c.trait.fight ? 'Style: fighting spirit ' + sg(c.trait.fight) + '.' : '', cut = a => (n ? a.slice(0, n) : a).map(x => x[0] + ' ' + sg(x[1])).join(', '), hi = L.filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]), lo = L.filter(x => x[1] < 0).sort((a, b) => a[1] - b[1]);
    return [hi.length ? 'Strong: ' + cut(hi) + '.' : '', fs, lo.length ? 'Weak: ' + cut(lo) + '.' : '', c.eq.pts ? 'Plays to the score.' : ''].filter(Boolean).join(' ');
  };
  /* "Plays to the score" in plain words: "plays to the score (+-150): aims for you a pawn up until move 35, then plays normally, leans toward trades" ('' when off) */
  const pawnTxt = cp => { const p = Math.abs(cp) / 100; return p === 1 ? 'a pawn' : p + ' pawns'; };
  const eqText = cfg => { const q = normCfg(cfg).eq; return q.pts ? 'plays to the score (±' + q.pts + '): aims for ' + (q.target ? 'you ' + pawnTxt(q.target) + (q.target > 0 ? ' up' : ' down') : 'an equal game') + (q.moves ? ' until move ' + q.moves + ', then plays normally' : ' all game') + (q.trade ? ', leans toward trades' : '') : ''; };
  /* the Bot labs row: strength (points), until move, aim (pawns, the player's view), trade lean; data-eq = the field, data-eqn buttons +- its step (EQSTEP); .blout / .blz repainted by eqPaint */
  const EQSTEP = { pts: 50, moves: 5, target: 50, trade: .5 }, EQF = [['pts', 'Strength', 'rating points it shifts by; 0 = off'], ['moves', 'Until move', '0 = the whole game'], ['target', 'Aim for you, in pawns', '+1 = you a pawn up, -1 = you a pawn down'], ['trade', 'Leans toward trades', 'while it plays to the score; 0 = off, up to 3']];
  const eqOut = c => c.eq.pts ? eqText(c).replace(/^p/, 'P') + '. A little weaker when it is doing better than that, a little stronger when worse.' : 'Off: plays at one level all game.';
  /* the Strength gauge: [normal | warm | hot] by shape over 0..eq.max (the right half of a trait gauge, since eq shifts both ways by pts), a pointer on pts; aria-hidden like the trait gauge: the number and the zone word carry the meaning */
  const eqPct = c => c.eq.pts / EQ().max * 100 + '%';
  const eqGauge = c => { const t = TB(), M = EQ().max, e = [0, Math.min(t.warm, M), Math.min(t.hot, M), M];
    return '<span class="blgauge" aria-hidden="true" style="position:relative;display:flex;height:8px;min-width:110px;max-width:200px;flex:1;border:1px solid var(--line)">' + ['tzn', 'tzw', 'tzh'].map((k, i) => e[i + 1] > e[i] ? '<span class="' + k + '" style="flex:0 0 ' + (e[i + 1] - e[i]) / M * 100 + '%"></span>' : '').join('') + '<span class="blptr" style="position:absolute;top:-3px;width:3px;height:14px;background:currentColor;left:' + eqPct(c) + '"></span></span>'; };
  const eqRow = cfg => { const c = normCfg(cfg), z = zone1(-c.eq.pts, levelOf(c));
    return '<div class="blrow bltr bleq" data-treq="1" role="group" aria-label="Plays to the score" style="flex-wrap:wrap;gap:6px;align-items:center;width:100%"><span class="bllab"><b>Plays to the score</b><span class="small mute"> holds the game near an aim, then plays normally</span></span>' +
      EQF.map(([k, n, h]) => { const v = k === 'target' ? c.eq.target / 100 : c.eq[k], st = k === 'target' ? .5 : EQSTEP[k]; return '<span class="small" title="' + esc(h) + '">' + esc(n) + '</span><button class="ib" data-eqn="' + k + '" data-dir="-1" aria-label="' + esc(n) + ' down ' + st + '">&minus;</button><input type="number" data-eq="' + k + '" step="' + st + '" value="' + v + '" aria-label="' + esc(n + ', ' + h) + '" style="width:76px"><button class="ib" data-eqn="' + k + '" data-dir="1" aria-label="' + esc(n) + ' up ' + st + '">+</button>' + (k === 'pts' ? eqGauge(c) : ''); }).join('') +
      '<button class="ib blz" data-tz="eq"' + (z === 'normal' ? ' hidden' : '') + '>' + zmark(z) + '</button><span class="small blout">' + esc(eqOut(c)) + '</span></div>'; };
  const eqPaint = (row, cfg) => { const c = normCfg(cfg), z = zone1(-c.eq.pts, levelOf(c)), zb = row.querySelector('.blz'), o = row.querySelector('.blout'), p = row.querySelector('.blptr'); if (zb) { zb.hidden = z === 'normal'; zb.innerHTML = zmark(z); } if (o) o.textContent = eqOut(c); if (p) p.style.left = eqPct(c);
    row.querySelectorAll('[data-eq]').forEach(i => { const k = i.dataset.eq, v = k === 'target' ? c.eq.target / 100 : c.eq[k]; if (+i.value !== v && window.document.activeElement !== i) i.value = v; }); };
  /* set one field of cfg.eq from the row (target typed in pawns) or a +- button (dir); returns the normalised cfg */
  const eqSet = (cfg, k, v, dir) => { const c = normCfg(cfg); c.eq[k] = dir ? c.eq[k] + dir * EQSTEP[k] : k === 'target' ? Math.round(+v * 100) || 0 : +v || 0; return normCfg(c); };
  /* one trait row, shared by Bot labs and the builder (data-tr = id, data-tn buttons +-step, data-tv the number, .blptr / .blz / .blout repainted by traitPaint). The gauge: [hot | warm | normal | warm | hot] by shape, a pointer on the points; aria-hidden, the number and the zone word carry the meaning */
  const zmark = z => z === 'hot' ? '&#9650;&#xFE0E;&#9650;&#xFE0E; ' + esc(ZONE.hot) : z === 'warm' ? '&#9650;&#xFE0E; ' + esc(ZONE.warm) : '';
  const outText = (n, b, d) => { const t = TB(), e = b + d; return n === 'Fighting spirit' ? (!d ? 'normal for its rating' : d < 0 ? 'resigns and takes draws sooner (same strength)' : 'plays on and declines draws (same strength)') : !d ? 'normal for its rating' : e >= 3200 ? 'never makes a mistake here' : e <= t.lo ? 'as weak as it gets' : 'plays ' + n.toLowerCase() + ' like a ' + Math.round(e); };
  const traitRow = (cfg, id, base) => {
    const c = normCfg(cfg), t = TB(), r = TRAITS.find(x => x[0] === id), n = r[1], d = c.trait[id], z = r[3] === 'style' ? 'normal' : zone1(d, base), W = t.max - t.min, w = [t.max - t.hot, t.hot - t.warm, 2 * t.warm, t.hot - t.warm, t.max - t.hot], cl = ['tzh', 'tzw', 'tzn', 'tzw', 'tzh'];
    return '<div class="blrow bltr" data-tr="' + id + '" style="flex-wrap:wrap;gap:6px;align-items:center;width:100%"><span class="bllab"><b>' + esc(n) + '</b><span class="small mute"> ' + esc(r[2]) + '</span></span>' +
      '<button class="ib" data-tn="' + id + '" data-dir="-1" aria-label="' + esc(n) + ' down ' + t.step + '">&minus;</button><input type="number" data-tv="' + id + '" min="' + t.min + '" max="' + t.max + '" step="' + t.step + '" value="' + d + '" aria-label="' + esc(n) + ', rating points" style="width:76px"><button class="ib" data-tn="' + id + '" data-dir="1" aria-label="' + esc(n) + ' up ' + t.step + '">+</button>' +
      '<span class="blgauge" aria-hidden="true" style="position:relative;display:flex;height:8px;min-width:110px;max-width:200px;flex:1;border:1px solid var(--line)">' + w.map((x, i) => '<span class="' + cl[i] + '" style="flex:0 0 ' + x / W * 100 + '%"></span>').join('') + '<span class="blptr" style="position:absolute;top:-3px;width:3px;height:14px;background:currentColor;left:' + (d - t.min) / W * 100 + '%"></span></span>' +
      '<button class="ib blz" data-tz="' + id + '"' + (z === 'normal' ? ' hidden' : '') + '>' + zmark(z) + '</button><span class="small blout">' + esc(outText(n, base, d)) + '</span></div>';
  };
  const traitPaint = (row, cfg, id, base) => {
    const c = normCfg(cfg), t = TB(), d = c.trait[id], z = TRAITS.find(x => x[0] === id)[3] === 'style' ? 'normal' : zone1(d, base), q = x => row.querySelector(x), n = TRAITS.find(x => x[0] === id)[1], p = q('.blptr'), zb = q('.blz'), i = q('input');
    if (p) p.style.left = (d - t.min) / (t.max - t.min) * 100 + '%'; if (zb) { zb.hidden = z === 'normal'; zb.innerHTML = zmark(z); } if (q('.blout')) q('.blout').textContent = outText(n, base, d); if (i && +i.value !== d && window.document.activeElement !== i) i.value = d;
  };
  const newCfg = (id, O = window.Opponents) => {
    const t = id && O && O.get(id); if (!t) return normCfg(null); const k = t.knobs || {}, bk = t.book || {}, ln = a => (a || []).map(l => ({ name: l.name, san: l.san }));
    return normCfg({ v: 2, from: t.id, rating: t.band ? Math.round((t.band[0] + t.band[1]) / 100) * 50 : 1200, trait: toTraits({ phase: k.phase, sit: k.sit, eg: k.eg, skill: k.skill }), slip: k.slip, speed: k.speed, bookP: k.bookP === undefined ? 80 : k.bookP * 100, structs: t.struct ? [t.struct] : [], book: { w: ln(bk.w), b: ln(bk.b) } });
  };
  const mergeShape = (ids, S) => { const out = { w: [], b: [] }; ids.forEach(id => { const s = shapeFor(id, S); if (s) ['w', 'b'].forEach(x => s[x].forEach(q => { if (!out[x].includes(q)) out[x].push(q); })); }); return out.w.length + out.b.length ? out : null; };   // shortcut: all picked structures' squares at once (the engine has one shape), so many picks pull weakly; the builder allows 3
  const cfgType = (c, O = window.Opponents, S = window.Structures) => {
    const t = O && c.from && O.get(c.from), bk = t && t.knobs || {}, kn = {};
    if (typeof bk.style === 'string') kn.style = bk.style; if (bk.complex !== undefined) kn.complex = bk.complex; ['kingTo', 'prep'].forEach(x => { if (bk[x]) kn[x] = bk[x]; });   // bl is gone: overall strength is the rating
    const tr = {}; TRAITS.forEach(([k]) => { if (c.trait[k]) tr[k] = c.trait[k]; }); if (Object.keys(tr).length) kn.trait = tr; if (c.eq && c.eq.pts) kn.eq = Object.assign({}, c.eq);
    kn.slip = {}; GROUPS.slip.forEach(([k]) => { if (c.slip[k] > 0) kn.slip[k] = c.slip[k]; }); ['copy', 'clock'].forEach(k => { if (bk.slip && bk.slip[k] > 0) kn.slip[k] = bk.slip[k]; });
    const ln = a => a.map(l => ({ name: l.name, san: l.san.slice(), w: 1 })), book = c.bookP > 0 ? { w: ln(c.book.w), b: ln(c.book.b) } : { w: [], b: [] }; if (c.bookP > 0) kn.bookP = c.bookP / 100;
    const sh = mergeShape(c.structs, S); if (sh) kn.shape = sh;
    return Object.assign({ id: c.from || 'custom', book, knobs: kn }, t && t.trick && c.bookP > 0 ? { trick: t.trick } : {});   // the style's scripted trick (Fennel's Scholar's mate) stays on the edited copy; bookP 0 = no book and no trick, as typeFrom
  };
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';   // own base64url: no btoa in the Node vm, and no '=' or ',' to break a spec line
  const b64e = s => { let o = ''; for (let i = 0; i < s.length; i += 3) { const n = (s.charCodeAt(i) << 16) | ((s.charCodeAt(i + 1) || 0) << 8) | (s.charCodeAt(i + 2) || 0); o += B64[n >> 18] + B64[(n >> 12) & 63] + (i + 1 < s.length ? B64[(n >> 6) & 63] : '') + (i + 2 < s.length ? B64[n & 63] : ''); } return o; };
  const b64d = s => { if (!/^[\w-]*$/.test(s) || s.length % 4 === 1) throw new Error('bad cfg'); let o = ''; for (let i = 0; i < s.length; i += 4) { const v = [0, 1, 2, 3].map(j => i + j < s.length ? B64.indexOf(s[i + j]) : 0), n = (v[0] << 18) | (v[1] << 12) | (v[2] << 6) | v[3], m = Math.min(4, s.length - i); o += String.fromCharCode(n >> 16) + (m > 2 ? String.fromCharCode((n >> 8) & 255) : '') + (m > 3 ? String.fromCharCode(n & 255) : ''); } return o; };
  const toWire = c => { c = normCfg(c); const ln = a => a.map(l => l.san.join(' ')), tr = {}; TRAITS.forEach(([k]) => { if (c.trait[k]) tr[k] = c.trait[k]; }); return b64e(JSON.stringify({ v: 2, f: c.from, k: GROUPS.slip.map(([k]) => c.slip[k]), w: ln(c.book.w), b: ln(c.book.b), bp: c.bookP, st: c.structs, g: c.engine, sc: c.scale, ht: c.humanTime, sp: c.speed, tr, eq: c.eq.pts ? [c.eq.pts, c.eq.moves, c.eq.target, c.eq.trade] : undefined })); };
  const fromWire = s => {
    let j; try { j = JSON.parse(b64d(String(s))); } catch (e) { throw new Error('bad cfg'); } if (!j || typeof j !== 'object') throw new Error('bad cfg');
    const arr = (g, a) => { const o = {}; GROUPS[g].forEach(([k], i) => { o[k] = Array.isArray(a) ? a[i] : undefined; }); return o; }, ln = a => (Array.isArray(a) ? a : []).map(t => ({ name: '', san: String(t).split(' ') })), rest = { from: j.f, slip: arr('slip', j.k), book: { w: ln(j.w), b: ln(j.b) }, bookP: j.bp, structs: j.st, engine: j.g, scale: j.sc, humanTime: j.ht, speed: j.sp, eq: Array.isArray(j.eq) ? { pts: j.eq[0], moves: j.eq[1], target: j.eq[2], trade: j.eq[3] } : undefined };
    if (j.v === 2) return normCfg(Object.assign(rest, { v: 2, trait: j.tr }));   // an old wire (no v): the multipliers p / s / e / sk / sg / wk, converted by normCfg
    return normCfg(Object.assign(rest, { phase: arr('phase', j.p), sit: arr('sit', j.s), eg: arr('eg', j.e), skill: Object.fromEntries(SLIDERS.map(([k], i) => [k, Array.isArray(j.sk) ? j.sk[i] : undefined])), strength: j.sg, weakness: j.wk }));
  };
  const specOf = b => b.cfg ? b.spec + ',cfg=' + toWire(b.cfg) : b.spec;   // what the match runner / server gets
  /* a pasted opening line ("1.e4 e5 2.Nf3 Nc6", comments and marks allowed) -> { san: [canonical SAN] } or { error: plain message }, checked move by move */
  const parseLine = (text, C = window.Chess) => {
    if (!C) return { error: 'The chess engine is not loaded.' };
    const tk = String(text || '').replace(/\{[^}]*\}|\([^)]*\)|\$\d+|;[^\n]*/g, ' ').replace(/\d+\s*\.+/g, ' ').replace(/[!?]+/g, '').split(/\s+/).filter(t => t && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)).map(t => t.replace(/^0-0(-0)?([+#]?)$/, m => m.replace(/0/g, 'O')));
    if (!tk.length) return { error: 'No moves found.' }; if (tk.length > MAXPLY) return { error: 'Lines are limited to ' + MAXPLY + ' half-moves.' };
    try { const p = new C.Pos().setFen(C.START), san = []; for (let i = 0; i < tk.length; i++) { const lg = p.legal(), m = p.fromSan(tk[i], lg); if (!m) return { error: '"' + tk[i] + '" (move ' + (Math.floor(i / 2) + 1) + ') is not legal in that position.' }; san.push(p.san(m, lg)); p.make(m); } return { san }; } catch (e) { return { error: 'Could not read that line.' }; }
  };
  /* "Build from his games": BotPrep.fromGames(pgn, name) -> { name, rating, games, book:{w,b}, structs:[{id,n}], sticks 0-1 } fills his rating, lines (re-checked), structures (known ones, most games first) and sticks %. The mistake sliders are not touched. */
  const fillFromGames = (cfg, prep, C = window.Chess, S = window.Structures) => {
    const c = normCfg(cfg); if (!prep) return c; const bk = prep.book || {};
    const ln = l => { const r = parseLine(Array.isArray(l && l.san) ? l.san.join(' ') : l && l.san || (typeof l === 'string' ? l : ''), C); return r.error ? null : { name: l.name ? String(l.name) : 'Own: ' + r.san.slice(0, 4).join(' '), san: r.san }; };
    c.book = { w: (bk.w || []).map(ln).filter(Boolean), b: (bk.b || []).map(ln).filter(Boolean) }; if (prep.rating > 0) c.rating = prep.rating; if (prep.sticks > 0) c.bookP = Math.round(prep.sticks * 100);
    c.structs = (prep.structs || []).filter(s => s && shapeFor(s.id, S)).sort((a, b) => b.n - a.n).slice(0, 3).map(s => s.id); return normCfg(c);
  };
  /* the plain summary: "plays at 1650 (his 1450 + 200), London and Caro-Kann, slips 3x in open positions and knight endings, likes the Carlsbad" */
  const lst = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const KINDTXT = { hang: 'hangs pieces', geo: 'misses forks and pins', struct: 'ignores pawn structure', king: 'forgets king safety', backrank: 'overlooks the back rank', greed: 'is greedy', trade: 'likes trades', notrade: 'avoids trades', attack: 'over-attacks', queen: 'brings the queen out early' };
  /* "1340 (base 1200, traits +140)", or "1650 (his 1450 + 200)" when no trait is set */
  const atText = c => { const b = levelOf(c), t = trueOf(c); return t + (TRAITS.some(([k]) => c.trait[k]) || c.eq.pts ? ' (base ' + b + ', traits ' + sg(t - b) + ')' : c.up ? ' (his ' + c.rating + ' + ' + c.up + ')' : ''); };
  const describeCfg = cfg => {
    const c = normCfg(cfg), out = ['plays at ' + atText(c)], names = []; let own = 0;
    [...c.book.w, ...c.book.b].forEach(l => { if (!l.name || /^Own\b/.test(l.name)) own++; else { const n = l.name.split(':')[0].replace(/\s*\(.*\)/, '').replace(/\s+(Defen[cs]e|Opening|Game|System|Attack)$/i, '').trim(); if (!names.includes(n)) names.push(n); } });
    if (names.length) out.push(lst(names.slice(0, 3))); if (own) out.push(own + ' line' + (own > 1 ? 's' : '') + ' of his own');
    const L = TRAITS.filter(x => x[3] !== 'style').map(([k, n]) => [n.toLowerCase(), c.trait[k]]).filter(x => x[1]), say = (a, w) => { if (a.length) out.push(w + ' in ' + (a.length > 3 ? a.slice(0, 3).map(x => x[0] + ' (' + sg(x[1]) + ')').join(', ') + ' and ' + (a.length - 3) + ' more' : lst(a.map(x => x[0] + ' (' + sg(x[1]) + ')')))); };
    say(L.filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]), 'strong'); say(L.filter(x => x[1] < 0).sort((a, b) => a[1] - b[1]), 'weak'); if (c.trait.fight) out.push(c.trait.fight < 0 ? 'resigns and takes draws sooner' : 'plays on and declines draws');
    if (c.eq.pts) out.push(eqText(c)); const z = zoneOf(c).bot; if (z !== 'normal') out.push(ZONE[z].toLowerCase());
    const kinds = GROUPS.slip.filter(([k]) => c.slip[k] > 0).map(([k]) => KINDTXT[k]); if (kinds.length) out.push(lst(kinds));
    if (c.speed !== 'normal') out.push('moves ' + (c.speed === 'fast' ? 'quickly' : 'slowly') + ' on the clock');
    const st = c.structs.map(id => window.Structures && Structures.get(id)).filter(Boolean).map(s => 'the ' + s.name.replace(/\s*\(.*\)$/, '').replace(/\s+structure$/i, '')); if (st.length) out.push('likes ' + lst(st));
    return out.join(', ');
  };
  const oname = id => { const t = window.Opponents && window.Opponents.get(id); return t ? t.label : id; }, sname = id => { const t = window.Structures && window.Structures.get(id); return t ? t.name.replace(/\s*\(.*\)$/, '') : id; };
  const like = l => /^the /i.test(l) ? 'the ' + l.slice(4) : (/^([aei]|o(?!ne))/i.test(l) ? 'an ' : 'a ') + l;
  const styleText = k => (k.type ? ', plays like ' + like(oname(k.type)) : '') + (k.opening === 'none' ? ', no set opening' : k.opening ? ', opens like ' + like(oname(k.opening)) : '') + (k.bookp !== undefined ? ', sticks to its opening ' + k.bookp + '% of the time' : '') +
    (k.weak === 'none' ? ', no weak phase' : PHASE[k.weak] ? ', slips in ' + PHASE[k.weak] : '') + (k.shape && k.shape !== 'none' ? ', leans to the ' + sname(k.shape) : '');
  const describe = (spec, cfg) => { if (cfg) return describeCfg(cfg); const k = keys(spec), kind = kindOf(spec); return kind === 'bot' ? 'Fianchetto bot, level ' + k.bot + (k.style ? ', ' + k.style : '') + (k.mistakes !== undefined ? ', mistakes x' + k.mistakes : '') + styleText(k) : kind === 'claude' ? 'Claude (' + k.claude + ')' : kind === 'ai' ? 'AI model ' + k.ai : (k.engine || 'stockfish') + (k.elo ? ' at Elo ' + k.elo : ', full strength') + Object.keys(k).filter(x => !/^(engine|elo|ms|depth)$/.test(x)).map(x => ', ' + x + ' ' + k[x]).join(''); };
  const eloOf = spec => { const k = keys(spec); return +(k.bot || k.elo) || 0; };
  const needsServer = b => kindOf(b.spec) !== 'bot';
  /* the character fields a bot can carry: name, icon, title, note (bio), hi (greeting), st (personality for the AI chat) */
  const FIELDS = [['name', 40], ['icon', 4], ['title', 60], ['note', 200], ['hi', 120], ['st', 200]];
  const clean = (b, into) => { FIELDS.forEach(([k, n]) => { if (b[k] !== undefined) into[k] = String(b[k]).slice(0, n); }); if (b.cfg) into.cfg = normCfg(b.cfg); return into; };
  const pic = b => { const d = ICON[kindOf(b.spec)]; return window.Icons && Icons.has(d.av) && (!b.icon || b.icon === d.icon) ? Icons.svg(d.av, { size: 28, title: b.name }) : b.icon ? esc(b.icon) : esc((b.name || 'B')[0]); };   // the kind's default icon (or none) shows drawn; own text shows as text
  const add = b => { const l = list(), id = 'mb' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); l.push(clean(b, { id, name: 'Bot', icon: ICON[kindOf(b.spec)].icon, spec: String(b.spec).slice(0, 400) })); save(l); sync(); return id; };
  const remove = id => { save(list().filter(b => b.id !== id)); sync(); };
  const edit = (id, f) => { const l = list(), b = l.find(x => x.id === id); if (b) { const g = Object.assign({}, f); if (!g.name) delete g.name; if (g.spec) b.spec = String(g.spec).slice(0, 400); clean(g, b); save(l); sync(); } };   // an empty name keeps the old one
  const rename = (id, name) => edit(id, { name });
  const toText = b => 'fianchetto-bot ' + JSON.stringify(clean(b, { spec: b.spec }));
  const fromText = s => { const m = /^\s*fianchetto-bot\s+(\{[\s\S]*\})\s*$/.exec(s || ''); if (!m) throw new Error('That is not a Fianchetto bot line.'); const j = JSON.parse(m[1]); if (!j.spec || !/^[^:=,]+:/.test(j.spec)) throw new Error('That bot line has no player spec.'); return clean(j, { spec: String(j.spec) }); };
  /* every saved bot is a ChessSpecial entry, so the opponent chat head, lines and mode system work; the bot's id is the mode */
  const sync = () => { const E = window.ChessSpecial; if (!E) return; Object.keys(E).forEach(k => { if (E[k].mybot) delete E[k]; }); list().forEach(b => { const d = describe(b.spec, b.cfg); E[b.id] = { n: b.name, i: b.icon, t: b.title || d, bio: b.note || d, special: b.id, mybot: 1, noElo: 1, st: (b.st || 'polite, brief and focused on the game') + '; a chess opponent called ' + b.name + ' (' + d + ')', L: { hi: b.hi || 'Hello, I am ' + b.name + '. Good luck!', cap: 'Taken.', lost: 'Well played.', chk: 'Check.', chkd: 'A check. Let me think.', win: 'Good game.', lose: 'You won. Well done!', draw: 'A draw.', chat: ['Thinking.', 'Your move.'] } }; }); };
  /* ---------- Bot builder screen: draws into `host`, works with no server and no AI ----------
     builder(host, { cfg?, name?, withName?, onChange?(cfg), actions?: [[label, fn(cfg, name), primary?]] }) -> { get(): cfg, name(): string }
     Used by Play bots > My bots ("Build a bot", "Settings") and by Engine Lab > Matches (Knobs of a Fianchetto bot row). */
  const builder = (host, o) => {
    o = o || {}; const C = window.Chess, O = window.Opponents, S = window.Structures, BP = window.BotPrep, lib = (window.CHESS_STUDY && window.CHESS_STUDY.openings) || [];
    let cfg = normCfg(o.cfg), name = o.name || '', ratingSet = !!o.cfg, pgn = '', who = '', people = null, paste = '', msg = {}; const open = { traits: true }, KIND = v => ['off', 'a bit', 'often', 'very often'][Math.round(v)] || v, box = document.createElement('div');
    host.innerHTML = ''; host.appendChild(box);
    const short = s => s.name.replace(/\s*\(.*\)$/, '');
    const sliders = g => GROUPS[g].map(([k, l]) => '<label class="small" style="display:flex;gap:8px;align-items:center;min-width:290px"><span style="min-width:170px">' + esc(l) + '</span><input type="range" data-g="' + g + '" data-k="' + k + '" min="0" max="3" step="1" value="' + cfg[g][k] + '" style="flex:1;min-width:90px"><b style="min-width:62px">' + KIND(cfg[g][k]) + '</b></label>').join('');
    const changed = g => GROUPS[g].filter(([k]) => cfg[g][k] !== DEFAULT[g]).length, trows = grp0 => TRAITS.filter(x => x[3] === grp0).map(x => traitRow(cfg, x[0], levelOf(cfg))).join(''), nset = grp0 => TRAITS.filter(x => x[3] === grp0 && cfg.trait[x[0]]).length;
    const grp = (id, title, hint, body, n) => '<details data-d="' + id + '"' + (open[id] ? ' open' : '') + ' style="margin:6px 0"><summary style="cursor:pointer"><b>' + title + '</b>' + (n ? ' <span class="small" style="color:var(--acc2)">' + n + ' changed</span>' : '') + '</summary><div class="small mute" style="margin:4px 0 6px">' + hint + '</div><div style="display:flex;flex-wrap:wrap;gap:6px 24px">' + body + '</div></details>';
    const lines = s => cfg.book[s].map((l, i) => '<div class="row" style="gap:6px;align-items:center;width:100%"><span class="small" style="flex:1">' + esc(l.name || l.san.slice(0, 4).join(' ')) + ' <span class="mute">' + esc(l.san.slice(0, 10).join(' ')) + (l.san.length > 10 ? ' ...' : '') + '</span></span><button class="ib" data-a="rm" data-s="' + s + '" data-i="' + i + '">Remove</button></div>').join('') || '<div class="small mute">none yet</div>';
    const sum = () => esc(describeCfg(cfg)), lv = () => 'Plays at ' + atText(cfg) + '.';
    const paint = () => {
      const sts = S && S.list ? S.list().filter(s => shapeFor(s.id, S)) : [], btn = (a, t, x) => '<button class="ib" data-a="' + a + '"' + (x || '') + '>' + t + '</button>';
      box.innerHTML = '<div style="margin:2px 0 8px;padding:8px;border:1px solid var(--line);border-radius:8px"><span class="small mute">This bot</span><div id="bb-sum" style="font-weight:bold">' + sum() + '</div></div>' +
        (o.withName ? '<div class="row" style="gap:8px;align-items:center;margin:4px 0"><span class="small mute" style="min-width:110px">Name</span><input type="text" id="bb-name" maxlength="40" placeholder="e.g. Prep for Ivan" value="' + esc(name) + '" style="flex:1;max-width:300px"></div>' : '') +
        (O && O.list ? '<div class="row" style="gap:8px;align-items:center;margin:4px 0"><span class="small mute" style="min-width:110px">Start from</span><select id="bb-from"><option value="">Blank</option>' + O.list().map(t => '<option value="' + esc(t.id) + '"' + (t.id === cfg.from ? ' selected' : '') + '>' + esc(t.label) + '</option>').join('') + '</select><span class="small mute">copies an opponent&#39;s rating, openings, structures, traits and slips into the settings below; change anything.</span></div>' : '') +
        '<div class="row" style="gap:8px 16px;align-items:center;flex-wrap:wrap;margin:6px 0"><label class="small mute">His rating <input type="number" id="bb-rating" data-f="rating" min="25" max="3000" value="' + cfg.rating + '" style="width:80px"> <select id="bb-sc" title="The scale his rating is on. Bots play on chess.com rapid.">' + SCALES().map(x => '<option value="' + x + '"' + (x === cfg.scale ? ' selected' : '') + '>' + esc(SCALE_NAME[x] || x) + '</option>').join('') + '</select></label><label class="small mute">Play stronger by <input type="range" data-f="up" min="0" max="600" step="50" value="' + cfg.up + '" style="width:140px"> <b id="bb-up">+' + cfg.up + '</b></label></div>' +
        '<div class="small" id="bb-lv" style="margin:0 0 6px">' + esc(lv()) + '</div>' +
        '<div class="row" style="gap:8px;align-items:center;margin:4px 0"><span class="small mute" style="min-width:110px">Engine</span><select id="bb-eng">' + engOpts(cfg.engine) + '</select></div><div class="small mute" style="margin:0 0 6px">Every setting plays the same on every engine. Auto uses the strongest one here and falls back to the built-in engine.</div>' +
        grp('traits', 'Traits', '0 = normal for its rating. Up plays that part stronger, down weaker, in rating points: Endgames -200 on a 1200 bot plays endgames like a 1000. The rating above moves with them.', trows('main'), nset('main')) +
        grp('tpos', 'Traits: position types', 'Only in that kind of position.', trows('pos'), nset('pos')) + grp('teg', 'Traits: kinds of ending', 'Only counts once the game is in the endgame.', trows('eg'), nset('eg')) +
        grp('tkind', 'Traits: tactic kinds', 'How well it sees that kind of tactic.', trows('kind'), nset('kind')) + grp('tmore', 'Traits: more', 'Long forced lines and the clock.', trows('more'), nset('more')) +
        grp('kinds', 'Mistakes: by kind', 'Which kind of mistake he leans to. Off is the normal mix for the rating.', sliders('slip'), changed('slip')) +
        grp('book', 'Openings', 'His lines as White and as Black, played from move 1. Add one from the library, or paste moves.',
          '<div style="width:100%"><b class="small">As White</b>' + lines('w') + '</div><div style="width:100%"><b class="small">As Black</b>' + lines('b') + '</div>' +
          (lib.length ? '<div class="row" style="gap:6px;width:100%;align-items:center"><select id="bb-lib">' + lib.map((p, i) => '<option value="' + i + '">' + esc(p.name) + ' (' + (p.c > 0 ? 'White' : 'Black') + ')</option>').join('') + '</select>' + btn('libadd', 'Add from library') + '</div>' : '') +
          '<div class="row" style="gap:6px;width:100%;align-items:center;flex-wrap:wrap"><input type="text" id="bb-paste" placeholder="1.e4 c6 2.d4 d5" value="' + esc(paste) + '" style="flex:1;min-width:200px">' + btn('padd', 'Add as White', ' data-s="w"') + btn('padd', 'Add as Black', ' data-s="b"') + '</div>' +
          '<div class="small" id="bb-pmsg" style="width:100%;color:var(--bad)">' + esc(msg.paste || '') + '</div>' +
          '<label class="small" style="display:flex;gap:8px;align-items:center;width:100%"><span style="min-width:170px">Sticks to his openings</span><input type="range" data-f="bookP" min="0" max="100" step="5" value="' + cfg.bookP + '" style="flex:1;max-width:220px"><b id="bb-bp" style="min-width:50px">' + cfg.bookP + '%</b></label>', cfg.book.w.length + cfg.book.b.length) +
        (sts.length ? grp('structs', 'Structures he steers toward', 'Pick up to three. The bot leans to their key pawn squares (all picked squares are merged).', sts.map(s => '<label class="small" style="min-width:250px"><input type="checkbox" data-st="' + esc(s.id) + '"' + (cfg.structs.includes(s.id) ? ' checked' : '') + '> ' + esc(short(s)) + '</label>').join('') + '<div class="small" style="width:100%;color:var(--bad)">' + esc(msg.st || '') + '</div>', cfg.structs.length) : '') +
        (BP && BP.players && BP.fromGames ? grp('games', 'Build from his games', 'Paste or open his games (PGN). Pick his name: the openings, structures, sticks % and rating fill in. The mistake sliders stay as you set them: reading his mistake rates needs engine analysis, a later step.',
          '<textarea id="bb-pgn" rows="4" placeholder="Paste PGN here" style="width:100%">' + esc(pgn) + '</textarea><div class="row" style="gap:6px;width:100%;align-items:center;flex-wrap:wrap"><input type="file" id="bb-file" accept=".pgn,.txt">' + btn('find', 'Find players') +
          (people && people.length ? '<select id="bb-who">' + people.map(p => '<option value="' + esc(p.name) + '"' + (p.name === who ? ' selected' : '') + '>' + esc(p.name) + ' (' + p.games + ' games' + (p.rating ? ', ' + p.rating : '') + ')</option>').join('') + '</select>' + btn('fill', 'Fill from his games') : '') + '</div><div class="small" style="width:100%">' + esc(msg.games || '') + '</div>', 0) : '') +
        (o.actions ? '<div class="row" style="gap:8px;margin-top:10px">' + o.actions.map((a, i) => '<button class="' + (a[2] ? 'pri' : 'ib') + '" data-act="' + i + '">' + esc(a[0]) + '</button>').join('') + '</div>' : '');
    };
    const live = () => { cfg = normCfg(cfg); const e = x => box.querySelector(x); if (e('#bb-sum')) e('#bb-sum').textContent = describeCfg(cfg); if (e('#bb-lv')) e('#bb-lv').textContent = lv(); box.querySelectorAll('.bltr').forEach(r => traitPaint(r, cfg, r.dataset.tr, levelOf(cfg))); if (o.onChange) o.onChange(cfg); };
    const addLine = (s, san, nm) => { const l = cfg.book[s]; if (l.some(x => x.san.join(' ') === san.join(' '))) return 'That line is already in the list.'; if (l.length >= MAXLINES) return 'At most ' + MAXLINES + ' lines per side.'; l.push({ name: nm, san }); return ''; };
    box.addEventListener('toggle', e => { if (e.target.dataset && e.target.dataset.d) open[e.target.dataset.d] = e.target.open; }, true);
    box.oninput = e => {
      const t = e.target;
      if (t.dataset.tv) { cfg.trait[t.dataset.tv] = +t.value || 0; live(); }
      else if (t.dataset.g) { cfg[t.dataset.g][t.dataset.k] = +t.value; t.nextElementSibling.textContent = KIND(+t.value); live(); }
      else if (t.dataset.f) { cfg[t.dataset.f] = +t.value; if (t.dataset.f === 'rating') ratingSet = true; if (t.dataset.f === 'up') box.querySelector('#bb-up').textContent = '+' + t.value; if (t.dataset.f === 'bookP') box.querySelector('#bb-bp').textContent = t.value + '%'; live(); }
      else if (t.id === 'bb-name') name = t.value; else if (t.id === 'bb-paste') paste = t.value; else if (t.id === 'bb-pgn') { pgn = t.value; people = null; }
    };
    box.onchange = e => {
      const t = e.target;
      if (t.id === 'bb-eng' || t.id === 'bb-sc') { cfg[t.id === 'bb-eng' ? 'engine' : 'scale'] = t.value; live(); }
      else if (t.id === 'bb-from') { const f = newCfg(t.value, O); if (ratingSet) f.rating = cfg.rating; f.up = cfg.up; cfg = normCfg(f); paint(); live(); }
      else if (t.dataset.st) { const l = cfg.structs.filter(x => x !== t.dataset.st); if (t.checked) { if (l.length >= 3) { msg.st = 'Pick at most three.'; } else { l.push(t.dataset.st); msg.st = ''; } } cfg.structs = l; paint(); live(); }
      else if (t.id === 'bb-who') who = t.value;
      else if (t.id === 'bb-file' && t.files[0]) { const r = new FileReader(); r.onload = () => { pgn = String(r.result || ''); people = null; msg.games = ''; paint(); }; r.readAsText(t.files[0]); }
    };
    box.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a;
      if (b.dataset.act !== undefined) { const f = o.actions[+b.dataset.act]; if (f) f[1](cfg, name.trim()); return; }
      if (b.dataset.tn) { const st = TB(); cfg.trait[b.dataset.tn] = Math.min(st.max, Math.max(st.min, (cfg.trait[b.dataset.tn] || 0) + st.step * +b.dataset.dir)); const row = b.closest('.bltr'), inp = row && row.querySelector('input'); if (inp) inp.value = cfg.trait[b.dataset.tn]; live(); }
      else if (a === 'rm') { cfg.book[b.dataset.s].splice(+b.dataset.i, 1); paint(); live(); }
      else if (a === 'libadd') { const p = lib[+box.querySelector('#bb-lib').value], r = p && parseLine(p.m, C); msg.paste = !r ? '' : r.error ? p.name + ': ' + r.error : addLine(p.c > 0 ? 'w' : 'b', r.san, p.name); paint(); live(); }
      else if (a === 'padd') { const r = parseLine(paste, C); msg.paste = r.error || addLine(b.dataset.s, r.san, 'Own: ' + r.san.slice(0, 4).join(' ')); if (!msg.paste) paste = ''; paint(); live(); }
      else if (a === 'find') { try { people = BP.players(pgn) || []; who = people[0] ? people[0].name : ''; msg.games = people.length ? 'Pick his name, then press Fill.' : 'No players found in that text.'; } catch (er) { people = null; msg.games = 'Could not read those games: ' + er.message; } paint(); }
      else if (a === 'fill') { try { const p = BP.fromGames(pgn, who); cfg = fillFromGames(cfg, p, C, S); ratingSet = true; msg.games = 'Filled from ' + (p.games || '?') + ' games: ' + cfg.book.w.length + ' White lines, ' + cfg.book.b.length + ' Black lines, ' + cfg.structs.length + ' structures. Set the mistake sliders yourself.'; } catch (er) { msg.games = 'Could not read those games: ' + er.message; } paint(); live(); }
    };
    paint(); if (!engList && window.EngineHub) EngineHub.ready().then(l => { engList = l; const e = box.querySelector('#bb-eng'); if (e) e.innerHTML = engOpts(cfg.engine); }).catch(() => { });
    return { get: () => cfg, name: () => name.trim() };
  };
  /* a scout folder (web/js/scout.js, window.Scout: get(id).player, pgn(id)) -> the builder settings filled exactly as "Build from his games" does: { cfg, name } or null (no Scout, no BotPrep, no such folder) */
  const fromScout = (id, cfg) => {
    try { const Sc = window.Scout, BP = window.BotPrep, f = id && Sc && Sc.get && Sc.get(id); if (!f || !BP || !BP.fromGames) return null; const p = BP.fromGames(Sc.pgn(id), f.player); return { cfg: fillFromGames(cfg || newCfg(), p), name: String((f.player && f.player.name) || f.name || (p && p.name) || '') }; } catch (e) { return null; }
  };
  /* openBuilder({ host?, bot?, cfg?, name?, fromScout?, ctx?, done?(id) }): the builder with Save / Save and play / Cancel. No host = a dialog. bot = edit that saved bot. fromScout = a scout folder id to prefill from. ctx = { show } (the Play bots context) for "Save and play". Works with no server. */
  const openBuilder = opts => {
    opts = opts || {}; const bot = opts.bot || null; let cfg = opts.cfg || (bot && bot.cfg), nm = opts.name || (bot ? bot.name : ''), host = opts.host, dlg = false;
    if (opts.fromScout) { const r = fromScout(opts.fromScout, cfg); if (r) { cfg = r.cfg; if (!nm && r.name) nm = 'Prep for ' + r.name; } }
    if (!host) { window.A.dlg('<div class="hd"><b>Build a bot</b></div><div class="bd"><div id="mbo"></div></div>'); host = document.getElementById('mbo'); dlg = true; }
    const end = id => { if (dlg) window.A.closeDlg(); if (opts.done) opts.done(id); };
    const save = (c, n, go) => {
      n = n || (bot ? bot.name : 'My bot'); const spec = n.replace(/[^\w.-]+/g, '-') + ':bot=' + levelOf(c) + ',ms=200'; let id;
      if (bot) { edit(bot.id, { name: n, spec, cfg: c }); id = bot.id; } else id = add({ name: n, spec, cfg: c });
      window.A.toast('Saved.'); end(id); if (go && opts.ctx) play(list().find(x => x.id === id), 0, opts.ctx);
    };
    return builder(host, { cfg, name: nm, withName: true, actions: [['Save', (c, n) => save(c, n), true], ...(opts.ctx ? [['Save and play', (c, n) => save(c, n, true), true]] : []), ['Cancel', () => end()]] });
  };
  /* Edit dialog: the character fields */
  const editDlg = (b, done) => {
    const A0 = window.A, row = (k, label, ph, w) => '<div class="row" style="gap:8px;align-items:center;margin:4px 0"><span class="small mute" style="min-width:80px">' + label + '</span><input type="text" id="mbe-' + k + '" value="' + esc(b[k] || '') + '" placeholder="' + ph + '" style="flex:1;max-width:' + w + 'px"></div>';
    A0.dlg('<div class="hd"><b>' + pic(b) + ' ' + esc(b.name) + '</b></div><div class="bd">' + row('name', 'Name', 'Bot', 300) + row('icon', 'Icon', 'letter or sign', 80) + row('title', 'Title', 'e.g. The Careful One', 300) + row('note', 'About', 'one line shown on the card', 420) + row('hi', 'Greeting', 'what it says when a game starts', 420) + row('st', 'Personality', 'for the AI chat, e.g. a gruff old club player', 420) + '<div class="small mute" style="margin-top:4px">' + esc(describe(b.spec, b.cfg)) + '</div><div class="row" style="margin-top:10px"><span class="sp"></span><button class="ib" id="mbe-x">Cancel</button><button class="pri" id="mbe-ok">Save</button></div></div>');
    document.getElementById('mbe-x').onclick = A0.closeDlg; document.getElementById('mbe-ok').onclick = () => { const f = {}; FIELDS.forEach(([k]) => { f[k] = document.getElementById('mbe-' + k).value.trim(); }); A0.closeDlg(); done(f); };
  };
  /* community upload: client side only; the server (LATER 4) answers POST <community>/api/bots with the bot line. Shown only when env.caps.community is true */
  const upload = async b => { const u = A().env.community; const r = await fetch(u + '/api/bots', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: toText(b), signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error('The community server said ' + r.status); return r; };
  /* a built bot standing in for a built-in character (Play bots > Edit): store 'botover' = { <character rating>: cfg }. Resolved by ChessBots.over(e); Reset removes it. */
  const overs = () => { const o = A() ? A().store.get('botover', {}) : {}; return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; };
  const override = e => { const c = overs()[e]; return c ? normCfg(c) : null; };
  const setOverride = (e, cfg) => { const o = overs(); o[e] = normCfg(cfg); A().store.set('botover', o); }, clearOverride = e => { const o = overs(); delete o[e]; A().store.set('botover', o); };
  /* Edit on a character card: the builder prefilled from the character (or its saved stand-in); Save keeps it as the stand-in, Reset to original removes it. char = a ChessBots.R entry */
  const editChar = (char, done) => {
    const ck = char.k !== undefined ? char.k : char.e, cfg = override(ck) || Object.assign(newCfg(char.type), { rating: char.e }), finish = () => { window.A.closeDlg(); if (done) done(); };
    window.A.dlg('<div class="hd"><b>Edit ' + esc(char.n) + '</b></div><div class="bd" style="max-height:75vh;overflow:auto"><div class="small mute" style="margin-bottom:6px">Your version stands in for ' + esc(char.n) + ' everywhere (Play bots, Staircase, Worlds). Same name and chat.</div><div id="mbo"></div></div>');
    builder(document.getElementById('mbo'), { cfg, actions: [['Save', c => { setOverride(ck, c); window.A.toast('Saved. ' + char.n + ' now plays your version.'); finish(); }, true], ...(override(ck) ? [['Reset to original', () => { clearOverride(char.e); window.A.toast(char.n + ' is back to the original.'); finish(); }]] : []), ['Cancel', () => window.A.closeDlg()]] });
  };
  const active = () => { const m = window.ChessBots ? ChessBots.mode() : ''; return list().find(b => b.id === m) || null; };
  /* the game screen asks here first (chess-play.js engineMove): { move } for the position, or null when no saved bot is the opponent */
  /* the UCI move a 'bot' spec plays in pos: its style's trick / book first, else Chess.think with the style's knobs (what chess-play.js engineMove does for a character; none at the no-handicap rating). k = the spec keys (strings, or numbers from tools/engine-match.js).
     pos should carry the game's moves (its stack), or no book line can follow them. The bot's own style / mistakes / complex win over the type's. */
  const pick = async (C, k, pos, ms, clk) => { const r = await pickFor(C, k, pos, ms, clk); return r ? pos.uci(r.move) : null; };
  /* pickFor(C, k, pos, ms, clk, g) -> { move, score?, from: 'book' | 'engine', why?, lines? } (as BotMove.moveFor answers), or null. g = what the game knows (BotMove.gameStyle: st = the per-game state, rep, oppLow):
     a game passes it (choose, Bot labs Watch a match), so a My bot gets the same state, repetition steering and score as a character; without g (tools/engine-match.js) the style is as it was.
     Opening: its own lines for the side to move (its repertoire) go as set (Chess.typeMove at its bookP, its trick); with none, and a book allowed (not bookP 0), it opens like every bot (BotMove.openStep: trick, traps, the memory under g.st.key, the book of its rating group; BotMove.config.mineOpen). No BotMove (tools/engine-match.js): typeMove, as before. */
  const pickFor = async (C, k, pos, ms, clk, g) => {   // async: the search runs in the engine worker (Chess.thinkOff), not on the page
    const B = window.BotMove, ty0 = +k.bot < C.PERSONA.noHandicap ? typeFrom(k) : null, ty = B && B.kingTo ? B.kingTo(ty0, +k.bot) : ty0, own = ty && ty.book && (pos.side > 0 ? ty.book.w : ty.book.b) || [];
    const open = !!(B && B.config && B.config.mineOpen && B.openStep) && !own.length && (!ty || !!ty.knobs && ty.knobs.bookP !== undefined);   // no lines of its own for this side (its own: Chess.typeMove at its bookP, as set) and not "no book" (bookP 0): the opening like every bot (BotMove.openStep), under its state's key ('mine:<id>')
    const om = open ? await B.openStep(pos, { elo: +k.bot, ty, memKey: g && g.st ? g.st.key : null }) : null; if (om && om.move != null) return { move: om.move, from: 'book', why: om.why };
    const tm = !open && ty ? C.typeMove(pos, ty) : null; if (tm != null) return { move: tm, from: 'book' };
    const ex = {}; if (clk && clk.leftMs !== undefined && (!window.BotMove || window.BotMove.on('clock'))) { ex.left = clk.left; ex.leftMs = clk.leftMs; } if (k.style) ex.base = k.style;   // clk: the bot's clock (the 'time' trait, the scramble gate), as BotMove.moveFor gives a character
    if (k.mistakes !== undefined) ex.bl = +k.mistakes; if (k.complex !== undefined) ex.complex = +k.complex || 0;
    const s1 = ty ? C.typeStyle(ty, undefined, ex, pos) : ex, s0 = om ? B.openStyle(s1, om) : s1, st = g && B && B.gameStyle ? (g.st && window.BotGame && BotGame.aim && BotGame.aim(g.st, pos, s0), B.gameStyle(s0, g)) : s0, eng =(k.cfg && typeof k.cfg === 'object' && k.cfg.engine !== 'auto' && k.cfg.engine) || k.engine || 'auto';   // any engine's lines through the one brain (BotMove.play); node (tools/engine-match.js): the built-in engine
    const r = B && window.EngineHub ? await B.play(pos, { elo: +k.bot, ms, style: st, engine: eng }) : C.thinkOff ? await C.thinkOff(pos, +k.bot, ms, st) : C.think(pos, +k.bot, ms, st); return r && r.move != null ? Object.assign({ from: 'engine' }, r) : null;
  };
  /* the game screen sends only the FEN, so the moves are rebuilt: the last position we saw plus one move (ours, then the opponent's) or one move from the start, kept as a Pos with its move stack for the book */
  let trail = null;
  const follow = (C, fen) => {
    const want = new C.Pos().setFen(fen).key();
    for (const g of [trail, new C.Pos().setFen(C.START)]) {
      if (!g) continue; if (g.key() === want) return trail = g; const m = g.legal().find(x => { g.make(x); const hit = g.key() === want; g.unmake(); return hit; });
      if (m !== undefined) { g.make(m); return trail = g; }
    }
    return trail = new C.Pos().setFen(fen);   // shortcut: only for callers that pass no game position (the game screen does): the history is lost, so no book line until the next game from the start
  };
  const choose = async ({ fen, ms, pos: game, left, leftMs, st, rep, oppLow }) => {   // game = the game screen's own Pos (its move stack lets the book follow the game, take-backs too); left as it was; st / rep / oppLow: what the game knows (pickFor's g)
    const b = active(); if (!b) return null; const C = window.Chess; let pos, uci, x = null;
    const k = keys(b.spec), asBot = kindOf(b.spec) === 'bot' || (kindOf(b.spec) === 'engine' && +k.elo > 0 && k.engine);   // an engine preset with a level (Engine Lab, e.g. Koivisto at 1500) is a brain bot on that engine: its cfg works too
    if (asBot) { if (!k.bot) k.bot = k.elo; if (b.cfg) k.cfg = normCfg(b.cfg); pos = game || follow(C, fen); x = await pickFor(C, k, pos, Math.min(ms, +k.ms || ms), { left, leftMs }, { st, rep, oppLow }); uci = x && pos.uci(x.move); }   // the worker thinks; Chess.BRAIN.cap limits the time by rating
    else { pos = new C.Pos().setFen(fen); const r = await (await fetch('/api/match/move', { method: 'POST', body: JSON.stringify({ spec: b.spec, fen }) })).json(); if (r.error) throw new Error(r.error); uci = r.uci; }
    const m = uci && pos.fromUci(uci); if (!m) throw new Error('no move'); if (pos === trail) pos.make(m); return { move: m, score: x ? x.score : undefined, from: x ? x.from : 'engine' };   // score: the brain's own view (resign, draws); a server engine gives none
  };
  const play = (b, col, ctx) => {   // col 1 / -1 / 0 = random, applied through the game screen's own colour picker (it starts the game)
    try { ChessBots.setMode(b.id); } catch (e) { }
    ls.set('chess', JSON.stringify({ v: 2, elo: eloOf(b.spec) || 1500, human: 1, moves: [], flipped: false, tc: 'none', clock: null, started: 0 }));
    const P = window.ChessUI._pb || (ChessUI._pb = {}); P.game = true; P.mode = 'quick'; P.ht = ''; ctx.show('play');
    const c = document.getElementById('pcol'); if (c) { c.value = String(col); if (c.onchange) c.onchange(); }
  };
  /* Play bots > My bots */
  const section = (host, api, ctx) => {
    const srv = !!(A() && A().env && A().env.caps && A().env.caps.server), social = !!(A() && A().env && A().env.caps && A().env.caps.community);
    const card = b => '<div class="card" style="margin:0"><div class="row" style="gap:8px;align-items:center"><span style="font-size:28px">' + pic(b) + '</span><div style="flex:1;min-width:0"><b>' + esc(b.name) + '</b>' + (b.title ? ' <span class="small" style="color:var(--acc2)">' + esc(b.title) + '</span>' : '') + '<div class="small mute">' + esc(b.note || describe(b.spec, b.cfg)) + '</div></div></div>' +
      '<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><button class="pri" data-p="1" data-id="' + b.id + '">Play as White</button><button class="ib" data-p="-1" data-id="' + b.id + '">Black</button><button class="ib" data-p="0" data-id="' + b.id + '">Random</button></div>' +
      '<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><button class="ib" data-a="ren" data-id="' + b.id + '">Edit</button>' + (b.cfg ? '<button class="ib" data-a="clone" data-id="' + b.id + '" title="Open Bot labs with a copy of this bot">Clone</button>' : '') + (b.cfg ? '<button class="ib" data-a="cfg" data-id="' + b.id + '">Settings</button>' : '') + '<button class="ib" data-a="exp" data-id="' + b.id + '">Export</button><button class="ib" data-a="del" data-id="' + b.id + '">Delete</button>' + (social ? '<button class="ib" data-a="up" data-id="' + b.id + '">Upload</button>' : '') + '</div></div>';
    const build = bot => {   // the Bot builder in place of the list
      host.innerHTML = '<div class="card" style="margin:0"><b>' + (bot ? 'Settings: ' + esc(bot.name) : 'Build a bot') + '</b><div class="small mute" style="margin:2px 0 8px">Copy how an opponent plays (his rating, where he slips, his openings and structures), then play it a bit stronger to prepare. Needs no server.</div><div id="mbb"></div></div>';
      openBuilder({ host: host.querySelector('#mbb'), bot, ctx, done: draw });
    };
    const draw = () => {
      const all = list(), l = all.filter(b => srv || !needsServer(b)), hidden = all.length - l.length;
      host.innerHTML = '<div class="small mute" style="margin:6px 0">Bots you built here or saved in Bot labs > Matches with "Save as bot".' + (hidden ? ' ' + hidden + ' engine or AI bot' + (hidden > 1 ? 's need' : ' needs') + ' the Fianchetto program running (START-Fianchetto.bat).' : '') + '</div>' +
        (l.length ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px">' + l.map(card).join('') + '</div>' : '<div class="card" style="margin:0"><b>No bots here yet.</b><div class="small mute">Press "Build a bot" to copy an opponent: his rating, where he slips, his openings. Engine bots come from Bots > Bot labs (Matches, "Save as bot").</div></div>') +
        '<div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap;align-items:center"><button class="pri" id="mbbuild">Build a bot</button><button class="ib" id="mbimp">Import a bot line</button><span class="small mute">Export copies a bot as one line of text; a friend pastes it here with Import. Sharing to the community comes when its server is live.</span></div>';
    };
    host.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return; if (b.id === 'mbbuild') return build(); if (b.id === 'mbimp') { const t = prompt('Paste the bot line:'); if (!t) return; try { add(fromText(t)); window.A.toast('Bot added.'); } catch (er) { alert(er.message); } return draw(); }
      const bot = list().find(x => x.id === b.dataset.id); if (!bot) return;
      if (b.dataset.p !== undefined) return play(bot, +b.dataset.p, ctx);
      if (b.dataset.a === 'cfg') return build(bot);
      if (b.dataset.a === 'clone') { (window.ChessUI._pb || (ChessUI._pb = {})).labFrom = 'mine:' + bot.id; if (ctx && ctx.show) ctx.show('lab'); return; }
      if (b.dataset.a === 'ren') return editDlg(bot, f => { edit(bot.id, f); draw(); });
      if (b.dataset.a === 'del') { if (confirm('Delete ' + bot.name + '?')) remove(bot.id); return draw(); }
      if (b.dataset.a === 'exp') { const t = toText(bot); try { await navigator.clipboard.writeText(t); window.A.toast('Copied. Send that line to a friend.'); } catch (er) { prompt('Copy this line:', t); } return; }
      if (b.dataset.a === 'up') { try { await upload(bot); window.A.toast('Shared with the community.'); } catch (er) { window.A.toast('Could not share: ' + er.message, 4000); } }
    };
    draw(); return () => { host.onclick = null; };
  };
  window.MyBots = { list, add, remove, rename, edit, toText, fromText, keys, kindOf, describe, eloOf, needsServer, active, choose, upload, sync, section, override, setOverride, clearOverride, editChar, typeFrom, pick, pickFor, GROUPS, newCfg, normCfg, levelOf, cfgType, parseLine, toWire, fromWire, describeCfg, SKILLS, SLIDERS, TRAITS, ptsOf, toTraits, trueOf, trueInfo, baseFor, setTrue, zoneOf, pullBack, traitText, traitRow, traitPaint, eqText, eqRow, eqPaint, eqSet, engKind, ZONE, SCALE_NAME, engOpts, play, loadEngines: cb => { if (!engList && window.EngineHub) EngineHub.ready().then(l => { engList = l; cb(); }).catch(() => { }); else cb(); }, fillFromGames, specOf, builder, openBuilder, fromScout };
  if (window.ChessUI && window.ChessUI.sections) window.ChessUI.sections.mybots = section;
  sync();
})();
