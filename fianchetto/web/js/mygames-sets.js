// Board Sense B4b: Leif's analysed imported games -> problem-set items in BoardSense.sched under gameId 'mygames'. Works with no server, AI off (reads the saved ana rows only).
// sched.add('mygames', 'mg:<extId>:<ply>:<kind>', { fen, best, played, kind, side, extId, gameRef, ply, source, date, opening, dw, title }). Position before the move; side to move = the solver; answer = best (UCI).
// Kinds: blunder / mistake (both sides), missed (the other side erred at ply-1 and the reply lost >= missedDw; replaces the mistake item of that ply), outOfBook (first move after book, each side), firstInacc (first drop >= firstDw, each side).
// Only games with ana and human !== 0. Self-check: tools/mygames-test.js. Exposed: window.MyGamesSets = { build, buildAll, items, counts, kinds }.
(function (root) {
  const BS = root.BoardSense, AN = root.ChessAna, CH = root.Chess; if (!BS || !BS.sched || !AN || !CH) return;
  BS.addConfig('mygames', { missedDw: 10, outOfBookDw: 2, onlyIfWorse: true, firstDw: 5, mistakeDw: 10 });   // win-chance drops in percentage points; mistakeDw = blunder/mistake line
  const KEY = 'mygames-sets', G = 'mygames', kinds = ['blunder', 'mistake', 'missed', 'outOfBook', 'firstInacc'], C = () => BS.config.mygames, A = () => root.ChessApp;
  let st = null; const load = () => st || (st = (() => { let s = null; try { s = A().store.get(KEY, null); } catch (e) { } return s && s.done && s.ids ? s : { done: [], ids: [] }; })()), save = () => { try { A().store.set(KEY, st); } catch (e) { } };
  const ok = r => r && !r.unk && r.c && r.b, err = r => ok(r) && (r.c === 'blunder' || r.c === 'mistake');
  const TXT = { blunder: ['Your blunder', "Opponent's blunder"], mistake: ['Your mistake', "Opponent's mistake"], missed: ["Opponent's error you missed", 'Your error the opponent missed'], outOfBook: ['You left the book', 'Opponent left the book'], firstInacc: ['Your first slip', "Opponent's first slip"] };
  /* picks the problems of one analysed game: [{ ply, kind }] with one item per position (missed > mistake/blunder > outOfBook > firstInacc) */
  const pick = rows => {
    const K = C(), at = {}, put = (p, kind) => { if (!at[p]) at[p] = kind; }, N = rows.length;
    for (let i = 1; i < N; i++) if (err(rows[i - 1]) && ok(rows[i]) && rows[i].dw >= K.missedDw && rows[i].c !== 'book') put(i, 'missed');
    rows.forEach((r, i) => { if (err(r)) put(i, r.c); });
    let j = 0; while (j < N && rows[j] && rows[j].c === 'book') j++;
    if (j > 0) [j, j + 1].forEach(i => { if (ok(rows[i]) && (!K.onlyIfWorse || rows[i].dw > K.outOfBookDw)) put(i, 'outOfBook'); });
    [0, 1].forEach(par => { const i = rows.findIndex((r, k) => k % 2 === par && ok(r) && (r.c === 'inaccuracy' || r.dw >= K.firstDw)); if (i >= 0) put(i, 'firstInacc'); });
    return Object.keys(at).map(Number).sort((a, b) => a - b).map(p => ({ ply: p, kind: at[p] }));
  };
  const build = g => {
    const rows = g && g.ana && g.ana.rows, out = []; if (!rows || !g.human || !g.moves || !g.moves.length) return out;
    const mineBit = g.human > 0 ? 0 : 1, ext = g.extId || g.id, s = load(), pos = new CH.Pos().setFen(g.startFen || CH.START), fens = [], sans = [];
    for (const u of g.moves) { fens.push(pos.fen()); const m = pos.fromUci(u); if (!m) break; sans.push(pos.san(m)); pos.make(m); }
    const op = AN.opening(sans), name = op ? op.name : '';
    for (const { ply, kind } of pick(rows)) {
      const r = rows[ply], fen = fens[ply]; if (!fen || !ok(r)) continue;
      const side = ply % 2 === mineBit ? 'you' : 'opp', itemId = 'mg:' + ext + ':' + ply + ':' + kind;
      if (BS.sched.get(itemId)) continue;
      const data = { fen, best: r.b, played: g.moves[ply], kind, side, extId: ext, gameRef: g.id, ply, source: g.source, date: g.date, opening: name, dw: r.dw, title: TXT[kind][side === 'you' ? 0 : 1] + ', move ' + (ply / 2 + 1 | 0) };
      BS.sched.add(G, itemId, data); s.ids.push(itemId); out.push({ itemId, kind, side, ply, data });
    }
    if (s.done.indexOf(ext) < 0) s.done.push(ext); save(); return out;
  };
  const buildAll = async () => { let n = 0; const L = A().games, s = load(); for (const g of await L.all()) if (g.ana && g.human && !s.done.includes(g.extId || g.id)) n += build(g).length; return n; };
  const items = f => { f = f || {}; return load().ids.map(i => BS.sched.get(i)).filter(it => it && Object.keys(f).every(k => it.data[k] === f[k])); };
  const counts = () => { const o = { total: 0, byKind: {}, bySide: {} }; items().forEach(it => { o.total++; o.byKind[it.data.kind] = (o.byKind[it.data.kind] || 0) + 1; o.bySide[it.data.side] = (o.bySide[it.data.side] || 0) + 1; }); return o; };
  root.MyGamesSets = { build, buildAll, items, counts, kinds };
  let tm = null; const later = () => { clearTimeout(tm); tm = setTimeout(() => buildAll().catch(() => { }), 500); };
  try { const bus = A() && A().bus; if (bus && bus.on) bus.on('games', e => { if (e && e.analysed) later(); }); } catch (e) { }
  if (root.addEventListener) root.addEventListener('load', later); else if (A() && A().games) later();
})(typeof window !== 'undefined' ? window : globalThis);
