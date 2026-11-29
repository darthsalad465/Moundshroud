// Board Sense game: Structure Scan. Pawn structure questions on a real position (or a made-up one when no puzzle data is loaded). The pawn rules come from the K1 kit (BS.kit.pawns); numbers from BoardSense.config.structure.
// Prompts: tap isolated / passed / backward / doubled pawns, holes, outposts; count pawn islands; name the structure. Modes: untimed (a per-round limit that shrinks with level) and a 60 s sprint.
// With window.Structures (structures.js, loads after this file, so it is read at play time) and the chess engine there are four more prompts on real positions from its table: brk = find the break (move it), sq = best square (tap it), plan = which plan (pick 1 of 3), cname = name the structure (pick 1 of 4+). Harder levels open more structures (config catCount over catOrder). Without Structures none of this exists.
(function () {
  const BS = window.BoardSense; if (!BS || !BS.kit || !BS.kit.pawns) return;
  const { cellsFromFen, pick, view, pool, sideName, randPos, shuffle, esc, sqName } = BS.kit, P = BS.kit.pawns;
  BS.addConfig('structure', {
    mix: [{ from: 1, kinds: ['isolated', 'passed'] }, { from: 3, kinds: ['isolated', 'passed', 'doubled', 'islands'] }, { from: 5, kinds: ['isolated', 'passed', 'doubled', 'islands', 'backward', 'holes'] },
      { from: 7, kinds: ['isolated', 'passed', 'doubled', 'islands', 'backward', 'holes', 'outposts', 'name'] }],   // prompt types, from this level on
    pawnsMin: 8, pawnsMax: 16,                                  // most pawns on the board, level 1 to 10
    pawnsLow: 4, realShare: 0.7, noneShare: 0.15, fullFrom: 6,  // fewest pawns in a real position; share of tries that use a real position; share of name prompts whose answer is "None of these"; from this level the other pieces stay on the board
    fillerPieces: [2, 6],                                       // made-up positions at full-board levels: pieces added per side, level 1 to 10
    nameChoices: [4, 7], tries: 60,                             // answer buttons for a name prompt, level 1 to 10; tries to build one item
    perRoundSecs: [0, 0, 0, 30, 25, 20, 15, 12, 10, 8],         // untimed mode: seconds per position by level (0 = no limit)
    sprintSecs: 60, sprintPass: 0.6, nextMs: 1500,              // sprint length; sprint accuracy that counts as right; pause before the next sprint position
    maxAnswers: [3, 5, 99], timeWeight: 0.2, parBase: 10000, parStep: 500,  // most answers per tap prompt (levels 1-3, 4-7, 8-10); share of a score that is speed; par time
    /* the structures table (needs window.Structures): prompts, by level */
    catMix: [{ from: 2, kinds: ['plan'] }, { from: 3, kinds: ['plan', 'cname'] }, { from: 4, kinds: ['plan', 'cname', 'brk'] }, { from: 5, kinds: ['plan', 'cname', 'brk', 'sq'] }],   // plan = which plan, cname = name it, brk = find the break, sq = best square; from this level on
    catCount: [6, 9, 12, 15, 18, 21, 24, 27, 30, 99],           // how many structures are in play, level 1 to 10 (the first ones of catOrder; more groups open as it grows)
    catOrder: ['iqp', 'carlsbad', 'french', 'kid', 'maroczy', 'hanging', 'slavchain', 'stonewall', 'opensic', 'scheveningen', 'hedgehog', 'exfrench', 'benoni', 'londontri', 'ruyclosed', 'closedcentre', 'doubled', 'qsmaj', 'dragon', 'boleslavsky', 'catalan', 'grunfeld', 'meran', 'exruy', 'sveshnikov', 'bigcentre', 'symeng', 'leningrad', 'botvinnik', 'fourpawns', 'czech', 'benko'],   // most common first; a structure not listed comes last
    catSecsMul: 2, catParMul: 2,                                // these prompts take longer to read: times the per-position limit and the par time
    planChoices: 3,                                             // plans to pick from in a "which plan" prompt
    /* Static Balance: who is better in one element (real positions with pieces; needs the structures table and the engine) */
    balMix: [{ from: 4, kinds: ['material'] }, { from: 5, kinds: ['material', 'king'] }, { from: 6, kinds: ['material', 'king', 'pawns'] }, { from: 7, kinds: ['material', 'king', 'pawns', 'queensoff'] }, { from: 8, kinds: ['material', 'king', 'pawns', 'queensoff', 'pace'] }],   // from this level on
    balTries: 4, balMinPieces: 8, balDepth: 2, balMs: 1000,    // positions tried per item; fewest men on the board; engine depth (fixed); safety stop in ms
    matClear: 1, matEqual: 0.25, bishopPair: 0.5,               // pawns ahead for a clear answer; up to this = Equal; bonus for the bishop pair
    kingShield: [1, 0.5], kingHalfOpen: 1, kingOpen: 1.5, kingZone: 0.4, kingClear: 2, kingEqual: 0.5,   // pawn one / two steps in front of the king; costs of a half-open / open file next to the king and of each king-zone square an enemy attacks; gap for a clear answer; gap that is Equal
    pawnW: { isolated: 1, doubled: 0.75, backward: 0.75, island: 0.5, passed: 1 }, pawnClear: 1.5, pawnEqual: 0.25, balPawnsMin: 3,   // weak pawn costs, passed pawn bonus; gap for clear / Equal; fewest pawns on the board
    qoTempo: 100, qoClear: 100, qoEqual: 40, paceMargin: 40, badMax: 100      // queens off: centipawns for clear / Equal; pace: a move of the other kind must be this much worse; most saved bad answers
  });
  const cfg = () => BS.config.structure, lerp = (a, b, L) => Math.round(a + (b - a) * (L - 1) / 9), clamp = x => Math.max(0, Math.min(1, x));
  const NAMES = ['IQP', 'Hanging pawns', 'Carlsbad', 'Maroczy bind', 'Open centre', 'Closed centre'], NONE = 'None of these';
  const TAP = { isolated: 'isolated pawn', passed: 'passed pawn', doubled: 'doubled pawn', backward: 'backward pawn' };
  const SAMPLE = '4k3/pp3ppp/8/3p4/3P4/8/PP3PPP/4K3 w - - 0 1';

  /* ----- knobs, by level ----- */
  const baseKinds = L => cfg().mix.filter(m => m.from <= L).pop().kinds;
  const catKinds = L => catOn() ? (cfg().catMix.filter(m => m.from <= L).pop() || { kinds: [] }).kinds : [];
  const balKinds = L => balOn() ? (cfg().balMix.filter(m => m.from <= L).pop() || { kinds: [] }).kinds : [];
  const kinds = L => baseKinds(L).concat(catKinds(L), balKinds(L));
  const allKinds = () => cfg().mix[cfg().mix.length - 1].kinds.concat(catOn() ? cfg().catMix[cfg().catMix.length - 1].kinds : [], balOn() ? cfg().balMix[cfg().balMix.length - 1].kinds : []);
  const pawnsMax = L => lerp(cfg().pawnsMin, cfg().pawnsMax, L);
  const roundSecs = L => cfg().perRoundSecs[Math.max(0, Math.min(9, L - 1))] || 0;
  const par = L => cfg().parBase + cfg().parStep * L;
  let memMode = 'untimed';
  const mode = () => { try { return window.ChessApp.store.get('bs:structure:mode', 'untimed'); } catch (e) { return memMode; } };
  const setMode = m => { memMode = m; try { window.ChessApp.store.set('bs:structure:mode', m); } catch (e) { } };
  /* per prompt type: rounds, right, total ms */
  const memStats = {};
  const stats = () => { try { return window.ChessApp.store.get('bs:structure:stats', memStats) || {}; } catch (e) { return memStats; } };
  const noteStat = (kind, ok, ms) => { const s = stats(), k = s[kind] || (s[kind] = { n: 0, ok: 0, ms: 0 }); k.n++; k.ok += ok ? 1 : 0; k.ms += ms || 0; try { window.ChessApp.store.set('bs:structure:stats', s); } catch (e) { } return k; };
  const LABEL = { brk: 'find the break', sq: 'best square', plan: 'which plan', cname: 'name the structure', material: 'who is ahead', king: 'safer king', pawns: 'better pawns', queensoff: 'queens off', pace: 'slow or forcing' };
  const statLine = (kind, k) => (LABEL[kind] || kind) + ': ' +Math.round(100 * k.ok / k.n) + '% right, ' + (Math.round(k.ms / k.n / 100) / 10) + ' s average (' + k.n + ' rounds).';

  /* ----- answers ----- */
  const answer = (cells, kind, side) => kind === 'holes' ? P.holes(cells, side) : kind === 'outposts' ? P.outposts(cells, side) : kind === 'islands' ? P.islands(cells, side) : P[kind](cells, side);
  /* right taps minus wrong taps, over the number of answers; a perfect position earns a time bonus */
  const points = (want, sel, ms, parMs) => {
    const w = new Set(want), s = new Set(sel); let right = 0, wrong = 0;
    s.forEach(i => { if (w.has(i)) right++; else wrong++; });
    const missed = w.size - right, perfect = !wrong && !missed, tw = cfg().timeWeight;
    const base = w.size ? clamp((right - wrong) / w.size) : perfect ? 1 : 0, speed = perfect ? clamp(1 - ms / parMs) : 0;
    return { right, wrong, missed, perfect, score: base * (1 - tw) + tw * speed };
  };
  const choiceScore = (ok, ms, parMs) => ok ? (1 - cfg().timeWeight) + cfg().timeWeight * clamp(1 - ms / parMs) : 0;

  /* ----- positions ----- */
  const fenOf = cells => { let s = ''; for (let r = 0; r < 8; r++) { let e = 0; for (let c = 0; c < 8; c++) { const p = cells[r * 8 + c]; if (!p) { e++; continue; } if (e) { s += e; e = 0; } const ch = 'pnbrqk'[Math.abs(p) - 1]; s += p > 0 ? ch.toUpperCase() : ch; } if (e) s += e; if (r < 7) s += '/'; } return s + ' w - - 0 1'; };
  const nPawns = cells => cells.filter(p => Math.abs(p) === 1).length;
  const pawnsOnly = cells => cells.map(p => Math.abs(p) === 1 ? p : 0);
  /* add random pawns (either side, ranks 2-7) until there are n; ban[side] = files that side may not use */
  const scatter = (cells, n, rnd, ban) => {
    for (let t = 0; t < 400 && nPawns(cells) < n; t++) {
      const s = rnd() < 0.5 ? 1 : -1, f = Math.floor(rnd() * 8), i = P.sqOf(f, 2 + Math.floor(rnd() * 6), s);
      if (!cells[i] && !(ban[s] || []).includes(f)) cells[i] = s;
    }
    return cells;
  };
  const randomPawns = (n, rnd) => scatter(new Array(64).fill(0), n, rnd, {});
  /* a position with a known structure: lay down the pattern for a random colour, then add random pawns on the free files. null if it never came out */
  const named = (name, n, rnd) => {
    const pat = P.PATTERNS.find(p => p.name === name), L = f => 'abcdefgh'.indexOf(f);
    for (let t = 0; t < 40; t++) {
      const cells = new Array(64).fill(0), A = rnd() < 0.5 ? 1 : -1, ban = { 1: [], '-1': [] };
      if (pat.a) [[pat.a, A], [pat.b || {}, -A]].forEach(([spec, s]) => Object.keys(spec).forEach(l => {
        const v = spec[l]; if (v === 0) ban[s].push(L(l)); else { const i = P.sqOf(L(l), v === '*' ? 3 + Math.floor(rnd() * 3) : v, s); if (!cells[i]) cells[i] = s; } }));
      else if (name === 'Open centre') { ban[1] = [3, 4]; ban[-1] = [3, 4]; }
      else [3, 4].forEach(f => { const k = 3 + Math.floor(rnd() * 3); cells[P.sqOf(f, k, 1)] = 1; cells[P.sqOf(f, k + 1, 1)] = -1; });
      scatter(cells, n, rnd, ban);
      if (P.names(cells).some(x => x.name === name)) return cells;
    }
    return null;
  };
  /* pawns that match none of the structure names */
  const none = (n, rnd) => { for (let t = 0; t < 40; t++) { const c = randomPawns(n, rnd); if (!P.names(c).length) return c; } return pawnsOnly(cellsFromFen('4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 w - - 0 1')); };
  /* kings and a few loose pieces on a made-up pawn position, so a full board looks like a game */
  const dress = (cells, L, rnd) => {
    const out = cells.slice(), free = shuffle(out.map((p, i) => i).filter(i => !out[i]), rnd), m = lerp(cfg().fillerPieces[0], cfg().fillerPieces[1], L);
    [1, -1].forEach(s => { out[free.pop()] = 6 * s; for (let j = 0; j < m; j++) { const i = free.pop(); if (i !== undefined && i >> 3 > 0 && i >> 3 < 7) out[i] = s * pick([2, 3, 4, 5], rnd); } });
    return out;
  };
  /* try a real position first (below the full-board level only the pawns stay); test(cells) returns the item parts or null */
  const tryReal = (L, rnd, test) => {
    if (!pool().length) return null;
    for (let t = 0; t < 12; t++) {
      const cells = cellsFromFen(randPos(rnd)), n = nPawns(cells);
      if (n < cfg().pawnsLow || n > pawnsMax(L)) continue;
      const r = test(L >= cfg().fullFrom ? cells : pawnsOnly(cells)); if (r) return r;
    }
    return null;
  };
  const fitsMax = (L, n) => n >= 1 && n <= cfg().maxAnswers[L <= 3 ? 0 : L <= 7 ? 1 : 2];
  const build = (L, rnd, test) => {
    for (let t = 0; t < cfg().tries; t++) {
      const hit = rnd() < cfg().realShare ? tryReal(L, rnd, test) : null; if (hit) return hit;
      const cells = randomPawns(Math.max(cfg().pawnsLow, pawnsMax(L) - Math.floor(rnd() * 4)), rnd), r = test(L >= cfg().fullFrom ? dress(cells, L, rnd) : cells); if (r) return r;
    }
    return null;
  };
  const sample = (L, rnd) => { const c = pawnsOnly(cellsFromFen(SAMPLE)); return L >= cfg().fullFrom ? dress(c, L, rnd) : c; };   // last resort when no random position fits
  const tapItem = (L, kind, rnd) => build(L, rnd, cells => { const s = rnd() < 0.5 ? 1 : -1, want = answer(cells, kind, s); return fitsMax(L, want.length) ? { cells, side: s, want } : null; })
    || (c => ({ cells: c, side: 1, want: answer(c, kind, 1) }))(sample(L, rnd));
  const islandItem = (L, rnd) => build(L, rnd, cells => { const s = rnd() < 0.5 ? 1 : -1, a = P.islands(cells, s); return a >= 1 && a <= 5 ? { cells, side: s, want: a } : null; })
    || (c => ({ cells: c, side: 1, want: P.islands(c, 1) }))(sample(L, rnd));
  const nameItem = (L, rnd) => {
    const n = Math.max(cfg().pawnsLow + 2, pawnsMax(L) - Math.floor(rnd() * 3)), noneAns = rnd() < cfg().noneShare;
    let cells = null, found = [];
    if (!noneAns && rnd() < cfg().realShare) { const hit = tryReal(L, rnd, c => { const f = P.names(c).map(x => x.name).filter(x => NAMES.includes(x)); return f.length ? { cells: c, found: f } : null; }); if (hit) { cells = hit.cells; found = hit.found; } }
    if (!cells) {
      const target = noneAns ? NONE : pick(NAMES, rnd); cells = target === NONE ? null : named(target, n, rnd);
      cells = cells || none(n, rnd); found = P.names(cells).map(x => x.name).filter(x => NAMES.includes(x));
      if (L >= cfg().fullFrom) cells = dress(cells, L, rnd);
    }
    const ans = found.length ? found : [NONE], k = lerp(cfg().nameChoices[0], cfg().nameChoices[1], L), all = P.names(cells).map(x => x.name);
    const others = shuffle(NAMES.concat([NONE]).filter(x => !ans.includes(x) && !all.includes(x)), rnd);
    return { cells, side: 1, want: ans, options: shuffle([ans[0]].concat(others.slice(0, k - 1)), rnd) };
  };
  /* ----- the structures table: real positions, found by what the table knows. Items have cat: 1, sid (structure id), group, fen (the real one), side (to move), text/shown (what to show before / after) ----- */
  const SC = () => window.Structures, CH = () => BS.kit.C && BS.kit.C();
  const catOn = () => { const S = SC(), C = CH(); return !!(S && S.list && S.detect && C && C.Pos && C.START); };
  const CAT = { plan: 1, cname: 1, brk: 1, sq: 1 }, BAL = { material: 1, king: 1, pawns: 1, queensoff: 1, pace: 1 };
  const balOn = () => catOn() && pool().length > 0;   // shortcut: tied to the structures table being loaded, so the old mix stays exactly as it was without it
  const idx = s => 'abcdefgh'.indexOf(s[0]) + (8 - +s[1]) * 8;
  const stmOf = fen => fen.split(' ')[1] === 'b' ? -1 : 1;
  const uniq = a => Array.from(new Set(a));
  /* the position of a tm step: its fen, or the line (SAN from the start) played out; null if a move does not fit */
  const fenOf2 = x => { if (x.fen) return x.fen; const C = CH(), p = new C.Pos().setFen(C.START); for (const t of x.line.split(' ')) { const m = p.fromSan(t); if (!m) return null; p.make(m); } return p.fen(); };
  const legalUcis = fen => { const p = new (CH().Pos)().setFen(fen); return p.legal().map(m => p.uci(m).slice(0, 4)); };
  /* the structures in play at a level: the first catCount[L-1] of catOrder (then any the order does not list), so harder levels open more groups and rarer structures */
  const order = () => { const have = SC().list().map(s => s.id), first = cfg().catOrder.filter(id => have.includes(id)); return first.concat(have.filter(id => !first.includes(id))); };
  const catIds = L => order().slice(0, cfg().catCount[Math.max(0, Math.min(9, L - 1))]);
  const catBase = (st, fen, kind) => ({ cat: 1, kind, sid: st.id, group: st.group, fen, cells: cellsFromFen(fen), side: stmOf(fen) });
  /* positions of a structure where its colours are the natural ones (the plans are written for them), plus the two task positions */
  const natural = st => st.positions.filter(q => !q.owner || q.owner === st.owner).map(q => q.fen);
  const taskFens = st => ['brk', 'sq'].map(k => st.tm && st.tm[k] && fenOf2(st.tm[k])).filter(Boolean);
  const catBuild = {
    brk(st) {
      const x = st.tm && st.tm.brk, fen = x && fenOf2(x); if (!fen) return null;
      const want = x.ok.map(u => u.slice(0, 4));
      return Object.assign(catBase(st, fen, 'brk'), { want, legal: legalUcis(fen), text: x.t, show: uniq([].concat(...want.map(u => [idx(u.slice(0, 2)), idx(u.slice(2))]))),
        shown: 'The break is <b>' + want.map(u => u.slice(0, 2) + '-' + u.slice(2)).join('</b> or <b>') + '</b>. ' + esc(x.why) });
    },
    sq(st) {
      const x = st.tm && st.tm.sq, fen = x && fenOf2(x); if (!fen) return null;
      const want = uniq(x.ok.map(u => idx(u.slice(2, 4))));
      return Object.assign(catBase(st, fen, 'sq'), { want, ring: uniq(x.ok.map(u => idx(u.slice(0, 2)))), show: want, text: x.t, shown: 'The square is <b>' + want.map(sqName).join('</b> or <b>') + '</b>. ' + esc(x.why) });
    },
    plan(st, rnd) {
      const fens = natural(st).concat(taskFens(st)); if (!fens.length) return null;
      const fen = pick(fens, rnd), role = stmOf(fen) === (st.owner === 'b' ? -1 : 1) ? 'owner' : 'other', right = pick(st.plans[role], rnd), here = SC().detect(fen), own = st.plans.owner.concat(st.plans.other);
      /* wrong plans: other structures' plans for the same side; first the same colours in another group, then any */
      const from = ok => uniq([].concat(...SC().list().filter(s => s.id !== st.id && !here.includes(s.id) && ok(s)).map(s => s.plans[role]))).filter(t => !own.includes(t));
      let wrong = []; for (const ok of [s => s.owner === st.owner && s.group !== st.group, s => s.owner === st.owner, () => true]) { wrong = from(ok); if (wrong.length >= cfg().planChoices - 1) break; }
      if (wrong.length < cfg().planChoices - 1) return null;
      return Object.assign(catBase(st, fen, 'plan'), { want: [right], options: shuffle([right].concat(shuffle(wrong, rnd).slice(0, cfg().planChoices - 1)), rnd), shown: 'This is the <b>' + esc(st.name) + '</b>. The plan: ' + esc(right) });
    },
    cname(st, rnd, L) {
      const fens = st.positions.map(q => q.fen).concat(taskFens(st)); if (!fens.length) return null;
      const fen = pick(fens, rnd), here = SC().detect(fen), names = here.map(id => SC().get(id).name), k = lerp(cfg().nameChoices[0], cfg().nameChoices[1], L || 1);
      const others = shuffle(SC().list().filter(s => !here.includes(s.id)).map(s => s.name), rnd);
      return Object.assign(catBase(st, fen, 'cname'), { want: [st.name].concat(names.filter(n => n !== st.name)), options: shuffle([st.name].concat(others.slice(0, k - 1)), rnd), shown: 'It is the <b>' + esc(st.name) + '</b>. ' + esc(st.look) });
    }
  };
  /* a catalogue item of this kind for this structure (null if it has no data for it) */
  const catOne = (kind, st, rnd, L) => catOn() && catBuild[kind] ? catBuild[kind](st, rnd, L) : null;
  /* a catalogue item for a level: a structure from the level's pool that has data for the kind */
  const catItem = (L, kind, rnd) => { for (const id of shuffle(catIds(L), rnd)) { const r = catOne(kind, SC().get(id), rnd, L); if (r) return r; } return null; };

  /* ----- Static Balance: one element per position, only where its answer is clear. Real positions with pieces; engine at a fixed depth. Each test returns { want, shown } or null ----- */
  const AB = d => d > 0 ? 'White' : 'Black';
  const matOf = (cells, s) => cells.reduce((a, p) => a + (Math.sign(p) === s ? BS.config.kit.moves.values[Math.abs(p)] : 0), 0);
  const pairOf = (cells, s) => cells.filter(p => p === 3 * s).length >= 2;
  const edge = (d, clear, eq) => Math.abs(d) >= clear ? AB(d) : Math.abs(d) <= eq ? 'Equal' : null;   // null = not clear enough
  const balTest = {
    material(cells) {
      const c = cfg(), m1 = matOf(cells, 1), m2 = matOf(cells, -1), p1 = pairOf(cells, 1), p2 = pairOf(cells, -1), d = m1 - m2 + c.bishopPair * ((p1 ? 1 : 0) - (p2 ? 1 : 0)), want = edge(d, c.matClear, c.matEqual); if (!want) return null;
      return { want, shown: 'Material: White ' + m1 + ', Black ' + m2 + (p1 !== p2 ? '. ' + (p1 ? 'White' : 'Black') + ' has the bishop pair' : '') + '.' };
    },
    king(cells, fen, pos) {
      const c = cfg(), ks = s => {
        const k = cells.indexOf(6 * s), r = k >> 3, f = k & 7, fw = s > 0 ? -1 : 1, why = []; let sc = 0, sh = 0;
        for (let g = f - 1; g <= f + 1; g++) if (g >= 0 && g < 8) {
          const at = d => { const y = r + d * fw; return y >= 0 && y < 8 && cells[y * 8 + g] === s; };
          if (at(1)) sh += c.kingShield[0]; else if (at(2)) sh += c.kingShield[1];
          const mine = cells.some((p, i) => p === s && (i & 7) === g), theirs = cells.some((p, i) => p === -s && (i & 7) === g);
          if (!mine) { sc -= theirs ? c.kingHalfOpen : c.kingOpen; why.push((theirs ? 'half-open ' : 'open ') + 'abcdefgh'[g] + '-file'); }
        }
        let z = 0; for (let y = r - 1; y <= r + 1; y++) for (let x = f - 1; x <= f + 1; x++) if (y >= 0 && y < 8 && x >= 0 && x < 8 && pos.attacked(y * 8 + x, -s)) z++;
        sc += sh - c.kingZone * z; if (sh < 1) why.unshift('no pawn shield'); if (z >= 3) why.push(z + ' squares attacked');
        return { sc, why };
      };
      const w = ks(1), b = ks(-1), want = edge(w.sc - b.sc, c.kingClear, c.kingEqual); if (!want) return null;
      const weak = want === 'White' ? b : w, wn = want === 'White' ? 'Black' : 'White';
      return { want, shown: want === 'Equal' ? 'Both kings are about as safe.' : wn + ' king: ' + (weak.why.join(', ') || 'fewer defenders') + '.' };
    },
    pawns(cells) {
      const c = cfg(), W = c.pawnW, one = s => {
        const n = k => P[k](cells, s).length, isl = Math.max(0, P.islands(cells, s) - 1), pa = n('passed');
        const t = [['isolated', n('isolated')], ['doubled', n('doubled')], ['backward', n('backward')], ['extra islands', isl], ['passed', pa]].filter(x => x[1]).map(x => x[1] + ' ' + x[0]);
        return { sc: W.passed * pa - W.isolated * n('isolated') - W.doubled * n('doubled') - W.backward * n('backward') - W.island * isl, t };
      };
      if (nPawns(cells) < c.balPawnsMin) return null;
      const w = one(1), b = one(-1), want = edge(w.sc - b.sc, c.pawnClear, c.pawnEqual); if (!want) return null;
      return { want, shown: 'White pawns: ' + (w.t.join(', ') || 'no weak ones') + '. Black pawns: ' + (b.t.join(', ') || 'no weak ones') + '.' };
    },
    queensoff(cells, fen) {
      const c = cfg(), C = CH(); if (!cells.includes(5) || !cells.includes(-5)) return null;
      const bare = cells.map(p => Math.abs(p) === 5 ? 0 : p), q = new C.Pos().setFen(fenOf(bare).split(' ')[0] + ' ' + fen.split(' ').slice(1).join(' ')), me = q.side;
      if (q.attacked(q.ksq[me > 0 ? 1 : 0], me)) return null;   // the side not to move would be in check: not a legal position
      const ar = C.analyze(q, c.balDepth, c.balMs); if (!ar || !ar.length) return null;
      const cp = (ar[0][1] - c.qoTempo) * me, want = edge(cp, c.qoClear, c.qoEqual); if (!want || Math.abs(cp) > 3000) return null;
      return { want, cells: bare, fen: q.fen(), shown: 'Without the queens the engine says ' + (cp > 0 ? '+' : '') + (cp / 100).toFixed(1) + ' for White.' };
    },
    pace(cells, fen, pos) {
      const c = cfg(), C = CH(); if (pos.inCheck()) return null;
      const ar = C.analyze(pos, c.balDepth, c.balMs); if (!ar || ar.length < 2) return null;
      const forcing = m => { const k = BS.kit.moves.kind(fen, pos.uci(m)); return !!k && (k.check || k.capture || k.pawnBreak); }, f = forcing(ar[0][0]);
      if (Math.abs(ar[0][1]) > 3000 || ar.some(x => ar[0][1] - x[1] < c.paceMargin && forcing(x[0]) !== f)) return null;   // a move of the other kind is nearly as good: not clear
      return { want: f ? 'Forcing' : 'Slow', shown: 'The best move, ' + pos.san(ar[0][0]) + ', is ' + (f ? 'a check, capture or pawn break: forcing.' : 'quiet: slow.') };
    }
  };
  const balItem = (L, kind, rnd) => {
    const C = CH(), c = cfg(), test = balTest[kind]; if (!balOn() || !test) return null;
    for (let t = 0; t < c.balTries; t++) {
      const fen = randPos(rnd), cells = cellsFromFen(fen); if (cells.filter(Boolean).length < c.balMinPieces || !cells.includes(6) || !cells.includes(-6)) continue;
      let r; try { r = test(cells, fen, new C.Pos().setFen(fen)); } catch (e) { r = null; }
      if (r) return { bal: 1, kind, cells: r.cells || cells, side: stmOf(fen), want: [r.want], fen: r.fen || fen, options: kind === 'pace' ? ['Slow', 'Forcing'] : ['White', 'Black', 'Equal'], shown: esc(r.shown) };
    }
    return null;
  };
  const badMark = (it, given) => { try { const a = window.ChessApp.store.get('bs:structure:bad', []) || []; a.push({ fen: it.fen, kind: it.kind, answer: it.want[0], given: given == null ? null : given, at: Date.now() }); window.ChessApp.store.set('bs:structure:bad', a.slice(-cfg().badMax)); return true; } catch (e) { return false; } };
  let lastBad = null;   // the newest revealed balance answer, for the Bad answer button (a sprint swaps the click handler)
  const badTap = e => { const b = e.target.closest('[data-bad]'); if (!b || !lastBad) return false; if (!b.dataset.saved && badMark(lastBad.it, lastBad.given)) { b.textContent = 'Saved'; b.dataset.saved = '1'; } return true; };

  /* one item for a level: { kind, side, cells, want, options?, level, pawns, full, fen }. want = squares (tap prompts), a number (islands) or the accepted names (name); catalogue prompts: see above (brk want = uci strings, sq want = squares, plan / cname want = the accepted texts) */
  const one = (L, rnd) => {
    let kind = pick(kinds(L), rnd), r = CAT[kind] ? catItem(L, kind, rnd) : BAL[kind] ? balItem(L, kind, rnd) : null;
    if ((CAT[kind] || BAL[kind]) && !r) kind = pick(baseKinds(L), rnd);   // no data for it: an ordinary prompt
    if (!r) r = kind === 'name' ? nameItem(L, rnd) : kind === 'islands' ? islandItem(L, rnd) : tapItem(L, kind, rnd);
    return Object.assign(r, { kind, level: L, pawns: nPawns(r.cells), full: r.cat || r.bal || L >= cfg().fullFrom ? 1 : 0, fen: r.fen || fenOf(r.cells) });
  };
  const prompt = it => {
    const c = sideName(it.side), l = c.toLowerCase();
    if (it.kind === 'holes') return 'Tap every <b>hole in ' + c + '\'s camp</b>: squares on ' + c + '\'s half of the board that no ' + l + ' pawn can ever attack again.';
    if (it.kind === 'outposts') return 'Tap every <b>outpost for ' + c + '</b>: on ranks 4 to 6 from ' + c + '\'s side, no enemy pawn can ever attack it, and a ' + l + ' pawn defends it.';
    if (it.kind === 'islands') return 'How many <b>pawn islands</b> does <b>' + c + '</b> have? (Groups of pawns on neighbouring files.)';
    if (it.kind === 'name') return 'Name the <b>pawn structure</b>.';
    if (it.kind === 'brk') return '<b>Find the break.</b> ' + esc(it.text) + ' ' + c + ' to move: tap the pawn, then the square it goes to.';
    if (it.kind === 'sq') return '<b>Best square.</b> ' + esc(it.text) + ' The piece is ringed in purple. Tap the square, then press Check.';
    if (it.kind === 'plan') return '<b>Which plan?</b> ' + c + ' to move. Which plan fits <b>' + c + '</b> in this pawn structure?';
    if (it.kind === 'material') return 'Who is <b>ahead in material</b>? Count the pieces.';
    if (it.kind === 'king') return 'Whose <b>king is safer</b>?';
    if (it.kind === 'pawns') return 'Whose <b>pawn structure</b> is better?';
    if (it.kind === 'queensoff') return 'Both queens are off the board. Who is <b>better</b> now?';
    if (it.kind === 'pace') return c + ' to move. Should ' + c + ' play <b>slow or forcing</b>?';
    if (it.kind === 'cname') return 'Name this <b>pawn structure</b>, from a real game.';
    return 'Tap every <b>' + c + '</b> ' + TAP[it.kind] + '. Tap none if there is none, then press Check.';
  };

  /* ----- one position on screen. cb({ ok, score, ms, right, wrong, missed }). Returns a function that ends it. ----- */
  const play = (host, it, secs, cb) => {
    host.innerHTML = '<div class="small mute" data-tm style="min-height:1.2em"></div><div data-bd></div>';
    const bd = host.querySelector('[data-bd]'), tm = host.querySelector('[data-tm]'), t0 = Date.now(), sel = new Set(); let over = false, timer = null, from = null, note = '';
    const stop = () => { over = true; clearInterval(timer); bd.onclick = null; };
    const finish = given => {
      if (over) return; stop(); const ms = Date.now() - t0;
      if (it.cat) {   // given = a uci move (brk), a square (sq) or a text (plan, cname); nothing = time ran out
        const ok = given != null && it.want.includes(given), mark = {}, got = it.kind === 'brk' && given ? [idx(given.slice(0, 2)), idx(given.slice(2))] : it.kind === 'sq' && given != null ? [given] : [];
        if (!ok) got.forEach(i => { mark[i] = '#f90'; }); (it.show || []).forEach(i => { mark[i] = '#3a3'; });
        view(bd, it.cells, (ok ? 'Right. ' : given == null ? 'Time. ' : 'Not that one. ') + it.shown, { mark, flip: it.side < 0 });
        return cb({ ok, ms, score: choiceScore(ok, ms, par(it.level) * cfg().catParMul), right: ok ? 1 : 0, wrong: ok ? 0 : 1, missed: 0 });
      }
      if (it.bal) {   // given = an answer button; nothing = time ran out
        const ok = given != null && it.want.includes(given); lastBad = { it, given };
        view(bd, it.cells, (ok ? 'Right. ' : given == null ? 'Time. ' : 'Not ' + given + '. ') + '<b>' + it.want[0] + '.</b> ' + it.shown, {});
        bd.insertAdjacentHTML('beforeend', '<button class="ib" data-bad="1" style="margin-top:8px">Bad answer</button>'); bd.onclick = badTap;
        return cb({ ok, ms, score: choiceScore(ok, ms, par(it.level) * cfg().catParMul), right: ok ? 1 : 0, wrong: ok ? 0 : 1, missed: 0 });
      }
      if (it.options || it.kind === 'islands') {
        const ok = it.options ? given != null && it.want.includes(given) : given === it.want, shown = it.options ? it.want[0] : sideName(it.side) + ' has ' + it.want;
        view(bd, it.cells, ok ? 'Right. ' + shown + '.' : (given == null ? 'Time. ' : 'Not ' + given + '. ') + shown + '.', {});
        return cb({ ok, ms, score: choiceScore(ok, ms, par(it.level)), right: ok ? 1 : 0, wrong: ok ? 0 : 1, missed: 0 });
      }
      const p = points(it.want, [...sel], ms, par(it.level)), w = new Set(it.want), mark = {};
      sel.forEach(i => { mark[i] = w.has(i) ? '#3a3' : '#f90'; });
      view(bd, it.cells, p.perfect ? 'All of them.' : 'Green was right, <span style="color:#f90">orange</span> was not one, <span style="color:#d33">red</span> was missed.', { mark });
      const late = it.want.filter(i => !sel.has(i)).map(i => { const el = bd.querySelector('.chs[data-s="' + i + '"]'); if (el) el.style.boxShadow = 'inset 0 0 0 4px #d33'; return el; }).filter(Boolean);
      if (late.length && BS.kit.fx) BS.kit.fx.reveal(late);   // missed squares fade in
      cb({ ok: p.perfect, ms, score: p.score, right: p.right, wrong: p.wrong, missed: p.missed });
    };
    const draw = () => {
      const mark = {}; (it.ring || []).forEach(i => { mark[i] = '#a5f'; }); sel.forEach(i => { mark[i] = '#38f'; }); if (from != null) mark[from] = '#38f';
      view(bd, it.cells, prompt(it) + (note ? ' <span style="color:#d33">' + note + '</span>' : ''), { mark, flip: !!it.cat && it.side < 0 });   // a real position with Black to move is drawn from Black's side
      const col = it.kind === 'plan';   // plans are long: one full-width button each
      if (it.options) bd.insertAdjacentHTML('beforeend', '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px' + (col ? ';flex-direction:column;align-items:stretch' : '') + '">' + it.options.map(o => '<button class="ib" data-o="' + esc(o) + '"' + (col ? ' style="text-align:left;white-space:normal"' : '') + '>' + esc(o) + '</button>').join('') + '</div>');
      else if (it.kind === 'islands') bd.insertAdjacentHTML('beforeend', '<div class="row" style="gap:6px;margin-top:8px">' + [1, 2, 3, 4, 5].map(n => '<button class="ib" data-n="' + n + '">' + n + '</button>').join('') + '</div>');
      else if (it.kind !== 'brk') bd.insertAdjacentHTML('beforeend', '<button class="pri" data-c="1" style="margin-top:8px">Check</button>');   // a break is played by tapping, no Check
    };
    /* find the break: tap one of your pieces, then where it goes; an illegal move is not played */
    const own = i => it.cells[i] * it.side > 0;
    const tapMove = i => {
      note = ''; if (from == null || own(i)) { from = !own(i) || i === from ? null : i; return draw(); }
      const u = sqName(from) + sqName(i); if (!it.legal.includes(u)) { note = 'That move is not legal here.'; from = null; return draw(); }
      finish(u);
    };
    bd.onclick = e => {
      if (over) return; const o = e.target.closest('[data-o]'), n = e.target.closest('[data-n]');
      if (o) return finish(o.dataset.o); if (n) return finish(+n.dataset.n);
      if (e.target.closest('[data-c]')) { if (it.kind !== 'sq') return finish(); if (sel.size) finish([...sel][0]); return; }
      const s = e.target.closest('.chs[data-s]'); if (!s || it.options || it.kind === 'islands') return;
      const i = +s.dataset.s; if (it.kind === 'brk') return tapMove(i);
      if (it.kind === 'sq') { const was = sel.has(i); sel.clear(); if (!was) sel.add(i); return draw(); }   // one square at a time
      if (sel.has(i)) sel.delete(i); else sel.add(i); draw();
    };
    draw();
    if (secs) { const end = t0 + secs * 1000, tick = () => { const left = Math.max(0, Math.ceil((end - Date.now()) / 1000)); tm.textContent = left + ' s'; if (!left) finish(); }; timer = setInterval(tick, 250); tick(); }
    return stop;
  };

  const knobs = (it, extra) => Object.assign({ promptType: it.kind, pawns: it.pawns, full: it.full, features: kinds(it.level).length }, it.cat ? { structure: it.sid, group: it.group } : {}, it.bal ? { element: it.kind, answer: it.want[0] } : {}, extra);

  const game = {
    id: 'structure', name: 'Structure Scan', icon: '', skill: 'pattern', levels: 10, step: 100, systems: ['recognition'],
    desc: 'Read the pawn structure: tap isolated, passed, backward and doubled pawns, holes and outposts, count islands, name the structure. With the structures table also: find the break, the best square, which plan. Untimed, or a 60 s sprint.',
    par,
    custom: { needs: ['fen'], make: (pos, c) => { const b = c.base, cells = cellsFromFen(pos.fen), kind = TAP[b.kind] || b.kind === 'holes' || b.kind === 'outposts' || b.kind === 'islands' ? b.kind : 'isolated', side = b.side || 1; return { kind, cells, side, want: answer(cells, kind, side), level: b.level, seed: b.seed, mode: b.mode, secs: b.secs, pawns: nPawns(cells), full: 0, fen: pos.fen }; } },   // B15: your own pawn structure; the book-table kinds (name, break, plan) need data, so they become a tap kind
    rungLabel: L => (kinds(L).length === allKinds().length ? 'All features' : kinds(L).length + ' features') + ' / ' + pawnsMax(L) + ' pawns' + (catOn() ? ' / ' + catIds(L).length + ' structures' : ''),
    make(L, rnd, seed) { const it = one(L, rnd); return Object.assign(it, { seed, mode: mode(), secs: roundSecs(L) * (it.cat || it.bal ? cfg().catSecsMul : 1) }); },
    mount(host, it, done) {
      let stop = null, adv = null, timer = null;
      const clean = () => { clearTimeout(adv); clearInterval(timer); if (stop) { stop(); stop = null; } };
      const frame = () => { clean(); host.innerHTML = '<div class="row" style="gap:6px;margin-bottom:6px"><button class="' + (it.mode === 'untimed' ? 'pri' : 'ib') + '" data-tm="untimed">Untimed</button><button class="' + (it.mode === 'sprint' ? 'pri' : 'ib') + '" data-tm="sprint">Sprint ' + cfg().sprintSecs + ' s</button><span class="small mute ss-s" style="margin-left:auto"></span></div><div class="ss-b"></div>'; return host.querySelector('.ss-b'); };
      host.onclick = e => { const b = e.target.closest('[data-tm]'); if (!b || b.dataset.tm === it.mode) return; setMode(b.dataset.tm); it = game.make(it.level, BS.rng(it.seed), it.seed); start(); };
      const single = () => {
        stop = play(frame(), it, it.secs, r => {
          const k = noteStat(it.kind, r.ok, r.ms);
          done({ ok: r.ok, ms: r.ms, score: r.score, knobs: knobs(it, { mode: it.bal ? 'balance' : 'untimed', secs: it.secs }), note: 'Right ' + r.right + ', wrong ' + r.wrong + ', missed ' + r.missed + '. ' + statLine(it.kind, k) });
        });
      };
      const sprint = () => {
        const board = frame();
        board.innerHTML = '<div class="card" style="margin:0"><b>Sprint: do as many as you can in ' + cfg().sprintSecs + ' s.</b><div class="small mute" style="margin:6px 0 10px">Your score is how accurate your finished positions are. The position still open when the clock runs out does not count against you. The clock starts when you press Start.</div><button class="pri" data-go="1">Start</button></div>';
        board.onclick = e => { if (e.target.closest('[data-go]')) { board.onclick = null; run(); } };
      };
      const run = () => {
        const board = host.querySelector('.ss-b'), stat = host.querySelector('.ss-s'); let end = Date.now() + cfg().sprintSecs * 1000, k = 0, n = 0, total = 0, right = 0, wrong = 0, missed = 0, over = false;
        const rc = BS.race ? BS.race.live('structure', String(cfg().sprintSecs), board.insertAdjacentElement('beforebegin', document.createElement('div'))) : null;   // Ghost Race: points = sum of position scores
        const tick = () => { const left = Math.max(0, Math.ceil((end - Date.now()) / 1000)); stat.textContent = left + ' s · ' + n + ' done'; if (!left) finish(); };
        const finish = () => {
          if (over) return; over = true; clean(); const sc = n ? total / n : 0;
          board.onclick = null; board.innerHTML = '<div class="small"><b>Time!</b> ' + n + ' positions. Right taps ' + right + ', wrong ' + wrong + ', missed ' + missed + '. Score ' + Math.round(sc * 100) + '%.' + (rc ? rc.finish() : '') + '</div>';
          done({ ok: sc >= cfg().sprintPass, ms: cfg().sprintSecs * 1000, score: sc, knobs: knobs(it, { mode: 'sprint', secs: cfg().sprintSecs, promptType: 'sprint' }), note: n + ' positions, right ' + right + ', wrong ' + wrong + ', missed ' + missed + '.' });
        };
        const next = () => {
          clearTimeout(adv); if (stop) stop(); if (over) return;
          const cur = k++ ? Object.assign(one(it.level, BS.rng(it.seed + k * 7919)), { seed: it.seed }) : it;
          stop = play(board, cur, 0, r => {
            noteStat(cur.kind, r.ok, r.ms); n++; total += r.score; right += r.right; wrong += r.wrong; missed += r.missed; if (rc) rc.mark(total); tick();
            const hold = r.ok ? cfg().nextMs : BS.config.kit.wrongHoldMs || cfg().nextMs; if (!r.ok) end += hold;   // a miss stays up longer; the clock waits for it
            board.insertAdjacentHTML('beforeend', '<button class="pri" data-n="1" style="margin-top:8px">Next</button>');
            board.onclick = e => { if (badTap(e)) return; if (e.target.closest('[data-n]')) next(); };
            adv = setTimeout(next, hold);
          });
        };
        timer = setInterval(tick, 250); tick(); next();
      };
      const start = () => it.mode === 'sprint' ? sprint() : single();
      start();
      return () => { host.onclick = null; clean(); };
    }
  };
  BS.register(game);
  BS.structureLogic = { kinds, pawnsMax, roundSecs, par, points, answer, one, named, none, stats, noteStat, statLine, NAMES, NONE, knobs, play, cat: { on: catOn, ids: catIds, item: catOne }, bal: { on: balOn, item: balItem, test: balTest, badMark } };
})();
