// Chess Wars (Chess > ⚔ Wars): the any-size engine in web/js/chess-wars-engine.js and its wiring into the chess tab.
// Checks board sizes from total squares, setup zones, formations, move rules (pawns, promotion, sliders stop at pieces),
// the win rules (king capture, kingless armies, draws), the computer finding a won capture, speed on a 32x32 board, saving, and the campaign.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), read = f => { try { return fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch (e) { return ''; } };

module.exports = async ok => {
  const W = require(path.join(ROOT, 'web', 'js', 'chess-wars-engine.js'));

  /* board sizes */
  ok('chess wars: 64 squares is 8x8 and 256 is 16x16', JSON.stringify(W.dims(64)) === '{"w":8,"h":8,"n":64}' && W.dims(256).w === 16 && W.dims(256).h === 16);
  ok('chess wars: sizes clamp to 6x6 and 32x32', W.dims(1).n === 36 && W.dims(99999).n === 1024);
  const d300 = W.dims(300); ok('chess wars: an odd total picks the closest board', Math.abs(d300.n - 300) <= 6 && d300.w - d300.h <= 4, JSON.stringify(d300));

  /* zones: own half less one row, never overlapping */
  const z1 = W.zone(8, 8, 1), z2 = W.zone(8, 8, -1);
  ok('chess wars: 8x8 setup zones are three rows each', z1.length === 24 && z2.length === 24 && z1.every(i => i >= 40) && z2.every(i => i < 24));
  const zb = W.zone(32, 32, 1), zt = W.zone(32, 32, -1);
  ok('chess wars: zones never meet, even on 32x32', zb.every(i => !zt.includes(i)) && Math.min(...zb) - Math.max(...zt) > 32);

  /* formations */
  const g = W.create(8, 8); W.autoPlace(g, 1, W.CLASSIC); W.autoPlace(g, -1, W.CLASSIC); W.begin(g);
  ok('chess wars: the lines formation places all 16 pieces in the zone', W.count(g, 1).n === 16 && W.count(g, -1).n === 16 && z1.every(i => !g.sq[i] || g.sq[i] > 0));
  ok('chess wars: lines put pawns in front of the king', g.sq.indexOf(6) >= 56 && [...g.sq.slice(48, 56)].every(p => p === 1));
  ok('chess wars: both sides start with kings (royal)', g.royal[1] && g.royal['-1']);
  ok('chess wars: White moves first with 20 opening moves in the lines formation', g.side === 1 && W.gen(g).length === 20, W.gen(g).length);
  const r = W.create(12, 12); W.autoPlace(r, 1, { 1: 30, 2: 10, 3: 5, 4: 5, 5: 3, 6: 2 }, 'random');
  ok('chess wars: a random formation stays in the zone and fits the cap', W.count(r, 1).n === Math.min(55, W.zone(12, 12, 1).length) && W.zone(12, 12, 1).length === 60 && r.sq.every((p, i) => !p || W.zone(12, 12, 1).includes(i)));

  /* move rules */
  const at = (x, y, w) => y * w + x;
  const p = W.create(8, 8); p.sq[at(0, 6, 8)] = 1; p.sq[at(7, 0, 8)] = -6; p.sq[at(7, 7, 8)] = 6; W.begin(p);
  const pm = W.gen(p).filter(m => W.from(m) === at(0, 6, 8)).map(W.to).sort((a, b) => a - b);
  ok('chess wars: an unmoved pawn steps one or two', JSON.stringify(pm) === JSON.stringify([at(0, 4, 8), at(0, 5, 8)]));
  const pr = W.create(8, 8); pr.sq[at(3, 1, 8)] = 1; pr.sq[at(7, 7, 8)] = 6; pr.sq[at(0, 3, 8)] = -6; W.begin(pr);
  const prm = W.gen(pr).find(m => W.from(m) === at(3, 1, 8)); W.play(pr, prm);
  ok('chess wars: a pawn on the far edge becomes a queen', pr.sq[at(3, 0, 8)] === 5 && (prm & W.PROMO));
  const bp = W.create(8, 8); bp.sq[at(4, 1, 8)] = -1; bp.sq[at(0, 0, 8)] = -6; bp.sq[at(0, 7, 8)] = 6; W.begin(bp); bp.side = -1;
  ok('chess wars: Black pawns move down the board', W.gen(bp).filter(m => W.from(m) === at(4, 1, 8)).map(W.to).includes(at(4, 3, 8)));
  const sl = W.create(10, 10); sl.sq[at(0, 9, 10)] = 4; sl.sq[at(0, 5, 10)] = 1; sl.sq[at(5, 9, 10)] = -3; sl.sq[at(9, 0, 10)] = -6; sl.sq[at(9, 9, 10)] = 6; W.begin(sl);
  const rm = W.gen(sl).filter(m => W.from(m) === at(0, 9, 10)).map(W.to);
  ok('chess wars: a rook stops at its own pawn and captures the first enemy', rm.length === 3 + 5 && rm.includes(at(5, 9, 10)) && !rm.includes(at(6, 9, 10)) && !rm.includes(at(0, 5, 10)), rm.length);
  const kn = W.create(6, 6); kn.sq[0] = 2; kn.sq[35] = 6; kn.sq[5] = -6; W.begin(kn);
  ok('chess wars: a knight in the corner has two jumps', W.gen(kn).filter(m => W.from(m) === 0).length === 2);

  /* winning and drawing */
  const kc = W.create(8, 8); kc.sq[at(0, 0, 8)] = -6; kc.sq[at(0, 7, 8)] = 4; kc.sq[at(7, 7, 8)] = 6; kc.sq[at(5, 0, 8)] = -1; W.begin(kc);
  const cap = W.gen(kc).find(m => W.to(m) === at(0, 0, 8)); const res = W.play(kc, cap);
  ok('chess wars: capturing the last king wins', res && res.winner === 1 && /king/.test(res.txt), JSON.stringify(res));
  const two = W.create(8, 8); two.sq[0] = -6; two.sq[7] = -6; two.sq[at(0, 7, 8)] = 4; two.sq[63] = 6; W.begin(two);
  W.play(two, W.gen(two).find(m => W.to(m) === 0));
  ok('chess wars: with two kings, losing one is not the end', two.over === null && W.count(two, -1).k === 1);
  const hl = W.create(8, 8); hl.sq[at(3, 4, 8)] = -1; hl.sq[at(2, 5, 8)] = 1; hl.sq[63] = 6; W.begin(hl);
  ok('chess wars: an army without kings is not royal', hl.royal['-1'] === false && hl.royal[1] === true);
  const hr = W.play(hl, W.gen(hl).find(m => W.to(m) === at(3, 4, 8)));
  ok('chess wars: a kingless army loses when every piece is gone', hr && hr.winner === 1 && /army/.test(hr.txt), JSON.stringify(hr));
  const kk = W.create(8, 8); kk.sq[0] = -6; kk.sq[63] = 6; W.begin(kk);
  ok('chess wars: only kings left is a draw', W.result(kk) && W.result(kk).draw === true);
  const qt = W.create(8, 8); qt.sq[0] = -6; qt.sq[63] = 6; qt.sq[62] = 4; W.begin(qt); qt.quiet = W.quietLimit(qt);
  ok('chess wars: a long quiet spell is a draw', W.result(qt) && W.result(qt).draw && W.quietLimit(W.create(32, 32)) === 1024);

  /* make / unmake leave the board as it was */
  const big = W.create(16, 16); W.autoPlace(big, 1, { 1: 16, 2: 4, 3: 4, 4: 4, 5: 2, 6: 1 }); W.autoPlace(big, -1, { 1: 20, 2: 2, 3: 2, 4: 2, 5: 1, 6: 1 }); W.begin(big);
  const before = Array.from(big.sq).join(','); let same = true;
  for (const m of W.gen(big)) { const u = W.make(big, m); W.unmake(big, u); if (Array.from(big.sq).join(',') !== before || big.side !== 1) same = false; }
  ok('chess wars: make and unmake restore the board', same);

  /* the computer */
  const t1 = W.create(10, 10); t1.sq[at(0, 0, 10)] = -6; t1.sq[at(0, 9, 10)] = 4; t1.sq[at(9, 9, 10)] = 6; t1.sq[at(5, 0, 10)] = -5; W.begin(t1);
  const best = W.think(t1, { ms: 400, depth: 3 });
  ok('chess wars: the computer takes a king that is hanging', W.to(best.move) === at(0, 0, 10), JSON.stringify(best));
  const t2 = W.create(8, 8); t2.sq[at(4, 7, 8)] = 6; t2.sq[at(4, 6, 8)] = 1; t2.sq[at(0, 0, 8)] = -6; t2.sq[at(3, 5, 8)] = -2; W.begin(t2); t2.side = 1;
  const b2 = W.think(t2, { ms: 400, depth: 3 }); W.make(t2, b2.move);
  ok('chess wars: the computer does not leave its king to a knight', !W.kingAttacked(t2, 1) || W.gen(t2).every(m => t2.sq[W.to(m)] !== 6));
  const huge = W.create(32, 32); W.autoPlace(huge, 1, { 1: 100, 2: 30, 3: 30, 4: 30, 5: 15, 6: 2 }); W.autoPlace(huge, -1, { 1: 100, 2: 30, 3: 30, 4: 30, 5: 15, 6: 2 }); W.begin(huge);
  const t0 = Date.now(), hb = W.think(huge, { ms: 300, depth: 6 }), took = Date.now() - t0;
  ok('chess wars: the computer answers on a 32x32 board with 414 pieces in time', hb.move !== null && W.gen(huge).includes(hb.move) && took < 1500, took + ' ms, depth ' + hb.depth);
  const self = W.create(8, 8); W.autoPlace(self, 1, W.CLASSIC); W.autoPlace(self, -1, { 1: 8, 6: 1 }); W.begin(self);
  let plies = 0; while (!self.over && plies < 300) { W.play(self, W.think(self, { ms: 30, depth: 2 }).move); plies++; }
  ok('chess wars: a full army beats a pawn army in a computer game', self.over && self.over.winner === 1, plies + ' plies ' + JSON.stringify(self.over));

  /* saving */
  const sv = JSON.parse(JSON.stringify(W.save(big))), lg = W.load(sv);
  ok('chess wars: a saved battle loads back the same', Array.from(lg.sq).join(',') === before && lg.w === 16 && lg.royal[1] === true && W.gen(lg).length === W.gen(big).length);

  /* the campaign */
  ok('chess wars: the campaign has ten battles with unique ids', W.CAMPAIGN.length === 10 && new Set(W.CAMPAIGN.map(c => c.id)).size === 10);
  ok('chess wars: every campaign army fits its setup rows', W.CAMPAIGN.every(c => { const d = W.dims(c.n), cap = W.zone(d.w, d.h, 1).length; return W.armySize(c.you) <= cap && W.armySize(c.foe) <= cap && W.armySize(c.you) > 0; }));
  ok('chess wars: the campaign grows past 8x8 and has uneven and kingless battles', W.dims(W.CAMPAIGN[9].n).n > 400 && W.CAMPAIGN.some(c => !c.foe[6]) && W.CAMPAIGN.some(c => W.armySize(c.you) !== W.armySize(c.foe)) && W.CAMPAIGN.every(c => W.AI[c.ai]));

  /* the worker entry point: the engine file answers a think message */
  {
    const src = read('web/js/chess-wars-engine.js'), posted = [], ctx = { self: {}, importScripts() { }, Date, Math, Array, Object, Int8Array, Uint8Array, Set, JSON, String, Number };
    ctx.self.postMessage = m => posted.push(m); vm.runInNewContext(src, ctx);
    const wg = W.create(8, 8); W.autoPlace(wg, 1, W.CLASSIC); W.autoPlace(wg, -1, W.CLASSIC); W.begin(wg);
    ctx.self.onmessage({ data: { id: 7, game: W.save(wg), opt: { ms: 100, depth: 2 } } });
    ok('chess wars: the engine works as a Web Worker', posted.length === 1 && posted[0].id === 7 && W.gen(wg).includes(posted[0].move), JSON.stringify(posted[0]));
  }

  /* wiring */
  const hub = read('web/js/play-chess-study.js'), html = read('web/index.html'), ui = read('web/js/chess-wars.js'), guide = read('web/js/guide.js');
  ok('chess wars: the Wars tab is in the chess tab row and its section is wired', /\['wars', '⚔ Wars'\]/.test(hub) && /wars\(host\) \{ return ChessUI\.sections\.wars/.test(hub));
  ok('chess wars: index.html loads the engine before the tab', html.indexOf('chess-wars-engine.js') > 0 && html.indexOf('chess-wars-engine.js') < html.indexOf('/web/js/chess-wars.js'));
  ok('chess wars: the tab is valid JavaScript and registers its section', (() => { try { new vm.Script(ui); return /UI\.sections\.wars = function/.test(ui); } catch (e) { return false; } })());
  ok('chess wars: the tab opens no window or dialog', !/window\.open\(|confirm\(|alert\(|prompt\(/.test(ui));
  ok('chess wars: the tab states the rules (kings, promotion, zones)', /Kings are captured/.test(ui) && /becomes a queen/.test(ui) && /home rows/.test(ui));
  ok('chess wars: the guide has a section and a changelog line', /id: 'chesswars'/.test(guide) && /⚔ Chess Wars\.<\/b>/.test(guide));
};
