// Gambit Road (Entertainment › Gambit Road): the chess RPG in web/games/gambitroad, forked from Middle Watch's engine.
// Checks the page and its scripts, the army rules, every map link and data reference, that every place and person can be reached,
// that every battle group builds a legal Chess Wars game, the duel results, saving and loading, and the registrations in the app.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), read = f => { try { return fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch (e) { return ''; } };
const DIR = 'web/games/gambitroad/';

/* load the pure game scripts into a sandbox with a stand-in palette (no canvas needed) */
function sandbox() {
  const P = new Proxy({ skin: ['#a', '#b', '#c', '#d'] }, { get: (o, k) => k in o ? o[k] : '#123456' });
  const store = {};
  const ctx = { console, Math, JSON, Object, Array, Set, Map, Promise, String, Number, Date, setTimeout, clearTimeout,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }, key: i => Object.keys(store)[i], get length() { return Object.keys(store).length; } } };
  ctx.window = ctx; ctx.globalThis = ctx; ctx.GR = { PAL: P, DATA: {} }; ctx._store = store;
  ctx.ChessWars = require(path.join(ROOT, 'web', 'js', 'chess-wars-engine.js'));
  ctx.Chess = require(path.join(ROOT, 'web', 'js', 'chess-engine.js')).Chess;
  vm.createContext(ctx);
  for (const f of ['army.js', 'data-maps.js', 'data-world.js', 'battle.js', 'duel.js']) vm.runInContext(read(DIR + 'js/' + f), ctx, { filename: f });
  return ctx;
}

module.exports = async ok => {
  /* ---------------- the page */
  const html = read(DIR + 'index.html');
  const files = ['art.js', 'core.js', 'army.js', 'data-maps.js', 'data-world.js', 'systems.js', 'ui.js', 'battle.js', 'duel.js', 'story.js', 'game.js'];
  ok('gambitroad: the page and all its scripts exist', html.length > 1000 && files.every(f => read(DIR + 'js/' + f).length > 100));
  const order = files.map(f => html.indexOf('src="js/' + f + '"'));
  ok('gambitroad: the page loads the engines first and its scripts in order', html.indexOf('/web/js/chess-wars-engine.js') > 0 && html.indexOf('/web/js/chess-engine.js') > 0 && order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])), order.join());
  ok('gambitroad: fonts come from Middle Watch\'s folder and exist', html.includes("url('../middlewatch/fonts/") && fs.existsSync(path.join(ROOT, 'web/games/middlewatch/fonts/PixelifySans-400.woff2')));
  const src = files.map(f => read(DIR + 'js/' + f)).join('\n');
  for (const f of files) { let err = null; try { new vm.Script(read(DIR + 'js/' + f), { filename: f }); } catch (e) { err = e.message; } ok('gambitroad: ' + f + ' parses', !err, err); }
  ok('gambitroad: no Middle Watch content hooks are left', !/\bMW\b|GR\.(Social|Romance|Factions|Homes|LongWatch|Hidden|SideQuests|Combat|BattleFX|Story[0-9])\b/.test(src), (src.match(/\bMW\b|GR\.(Social|Romance|Factions|Homes|LongWatch|Hidden|SideQuests|Combat|BattleFX|Story[0-9])\b/) || [])[0]);
  ok('gambitroad: no alert, confirm, prompt or new windows', !/\b(alert|confirm|prompt)\s*\(|window\.open\s*\(/.test(src.replace(/GR\.UI\.prompt|nameEntry\(prompt|esc\(prompt\)|\(prompt,|prompt\)/g, '')));
  ok('gambitroad: saves use the gambitroad. prefix', /SAVE_KEY = 'gambitroad\.save\.'/.test(src) && /SET_KEY = 'gambitroad\.settings'/.test(src));
  ok('gambitroad: the computer thinks in Web Workers', src.includes("new Worker('/web/js/chess-wars-engine.js')") && src.includes("new Worker('/web/js/chess-engine.js')"));

  const C = sandbox(), GR = C.GR, D = GR.DATA, A = GR.Army, W = C.ChessWars;

  /* ---------------- army rules */
  const S0 = () => ({ p: { lvl: 1, xp: 0 }, gold: 0, army: A.starting(), nextId: 10, flags: {} });
  let S = S0();
  ok('gambitroad: a new army is the hero king and four pawns', S.army.length === 5 && S.army.filter(x => x.hero && x.type === 6).length === 1 && S.army.filter(x => x.type === 1).length === 4);
  ok('gambitroad: command starts at 8 and grows 2 a level, up to 40', A.cap(S) === 8 && A.cap({ p: { lvl: 5 } }) === 16 && A.cap({ p: { lvl: 99 } }) === 40);
  S.army.forEach(x => { if (!x.hero) x.hurt = true; });
  const solo = A.pick(S);
  ok('gambitroad: with every piece hurt, the hero still deploys alone', solo.length === 1 && solo[0].hero);
  A.heal(S); A.add(S, 5, 'Q'); A.add(S, 2);
  const pk = A.pick(S, 3);
  ok('gambitroad: pick takes the hero, then the strongest healthy pieces', pk[0].hero && pk[1].type === 5 && pk[2].type === 2 && pk.length === 3);
  ok('gambitroad: toArmy counts types', JSON.stringify(A.toArmy(S.army)) === JSON.stringify({ 1: 4, 2: 1, 3: 0, 4: 0, 5: 1, 6: 1 }));
  const msgs = A.afterBattle(S, ['hero', 'p1', 'p2'], ['p2'], 25);
  const p1 = S.army.find(x => x.id === 'p1'), p2 = S.army.find(x => x.id === 'p2');
  ok('gambitroad: after a battle captured pieces are hurt and survivors gain xp and levels', p2.hurt && !p1.hurt && p1.lvl === 2 && p1.xp === 5 && msgs.some(m => /level 2/.test(m)), JSON.stringify([p1, p2]));
  ok('gambitroad: heal clears hurt pieces and counts them', A.heal(S) === 1 && !p2.hurt);
  ok('gambitroad: a level 1 pawn cannot promote', A.canPromote(p2).length === 0 && !A.promote(S, 'p2', 2));
  p1.lvl = 3;
  ok('gambitroad: a level 3 pawn can become a knight or bishop', JSON.stringify(A.canPromote(p1)) === '[2,3]' && A.promote(S, 'p1', 3) && p1.type === 3 && p1.lvl === 1);
  p1.lvl = 5; ok('gambitroad: a level 5 bishop can become a rook', JSON.stringify(A.canPromote(p1)) === '[4]' && !A.promote(S, 'p1', 5) && A.promote(S, 'p1', 4));
  p1.lvl = 7; ok('gambitroad: a level 7 rook can become a queen, and the hero never promotes', JSON.stringify(A.canPromote(p1)) === '[5]' && A.canPromote(S.army[0]).length === 0);
  S.gold = 0; ok('gambitroad: losing with 0 crowns keeps 0', A.defeat(S) === 0 && S.gold === 0);
  S.gold = 75; ok('gambitroad: losing takes half the crowns, rounded down', A.defeat(S) === 37 && S.gold === 38);
  S.p = { lvl: 1, xp: 0 }; ok('gambitroad: hero xp levels up on 20 per level', A.heroXp(S, 65) === 2 && S.p.lvl === 3 && S.p.xp === 5);

  /* ---------------- maps and data */
  const SOLID = new Set(((read(DIR + 'js/systems.js').match(/const SOLID = new Set\('([^']*)'/) || [])[1] || '').split(''));
  ok('gambitroad: the solid tile set was found', SOLID.size > 20);
  const maps = D.maps, E = D.entities;
  ok('gambitroad: seven outdoor maps and eleven interiors', Object.keys(maps).filter(k => !maps[k].interior).length === 7 && Object.keys(maps).filter(k => maps[k].interior).length === 11, Object.keys(maps).join());
  ok('gambitroad: every map is a rectangle', Object.values(maps).every(m => m.tiles.length > 5 && m.tiles.every(r => r.length === m.tiles[0].length)));
  const tile = (m, x, y) => (maps[m].tiles[y] || '')[x];
  const walk = (m, x, y) => { const t = tile(m, x, y); return t !== undefined && !SOLID.has(t); };
  const bad = [];
  for (const m in E) {
    if (!maps[m]) { bad.push('entities for missing map ' + m); continue; }
    for (const e of E[m]) {
      const t = tile(m, e.x, e.y);
      if (t === undefined) bad.push(m + ': ' + (e.id || e.type) + ' off the map at ' + e.x + ',' + e.y);
      if (e.type === 'warp') { if (!maps[e.to]) bad.push(m + ': warp to missing ' + e.to); else if (!walk(e.to, e.tx, e.ty)) bad.push(m + ': warp lands on solid ' + e.to + ' ' + e.tx + ',' + e.ty + ' (' + tile(e.to, e.tx, e.ty) + ')'); if (e.deny && !D.dialogue[e.deny]) bad.push(m + ': missing deny ' + e.deny); }
      if ((e.type === 'npc' || e.type === 'enemy' || e.type === 'chest') && SOLID.has(t)) bad.push(m + ': ' + e.id + ' stands on solid ' + t);
      if (e.type === 'npc') { if (!D.speakers[e.speaker]) bad.push(m + ': no speaker ' + e.speaker); const tk = typeof e.talk === 'string' ? e.talk.split('.') : null; if (!tk || !D.dialogue[tk[0]] || !D.dialogue[tk[0]][tk[1] || 'start']) bad.push(m + ': talk ' + e.talk); }
      if (e.type === 'enemy' && !D.groups[e.group]) bad.push(m + ': no group ' + e.group);
      if (e.type === 'object' && typeof e.use === 'string' && !D.dialogue[e.use]) bad.push(m + ': object use ' + e.use);
      if (e.type === 'chest' && e.item && !D.items[e.item]) bad.push(m + ': chest item ' + e.item);
    }
  }
  ok('gambitroad: every warp, person, foe and chest is placed on the map and refers to real data', !bad.length, bad.slice(0, 6).join(' | '));
  const ids = []; for (const m in E) for (const e of E[m]) if (e.id) ids.push(e.id);
  ok('gambitroad: entity ids are unique (beaten foes and opened chests are remembered by id)', new Set(ids).size === ids.length, ids.filter((x, i) => ids.indexOf(x) !== i).join());
  const doorsOk = Object.keys(D.rooms).every(r => (E[r] || []).some(e => e.type === 'warp' && e.to === D.rooms[r].town) && (E[D.rooms[r].town] || []).some(e => e.type === 'warp' && e.to === r));
  ok('gambitroad: every room has a door in and a door out', doorsOk);
  const dlg = D.dialogue, dbad = [];
  for (const t in dlg) for (const n in dlg[t]) {
    const node = dlg[t][n]; if (!node || typeof node !== 'object') { dbad.push(t + '.' + n + ' is empty'); continue; }
    const nexts = [node.n].concat((node.c || []).map(c => c.n)).filter(x => x !== undefined);
    nexts.forEach(x => { if (typeof x !== 'string') { dbad.push(t + '.' + n + ' next is not a string'); return; } const [a, b] = x.includes('.') ? x.split('.') : [t, x]; if (!dlg[a] || !dlg[a][b]) dbad.push(t + '.' + n + ' -> ' + x); });
    (node.l || []).forEach(l => { const w = l[0]; if (typeof w === 'string' && !D.speakers[w]) dbad.push(t + '.' + n + ' speaker ' + w); });
  }
  ok('gambitroad: every conversation step leads somewhere real, spoken by someone real', !dbad.length, dbad.slice(0, 6).join(' | '));
  const allSrc = read(DIR + 'js/data-world.js') + read(DIR + 'js/story.js');
  const used = (re) => [...allSrc.matchAll(re)].map(m => m[1]);
  ok('gambitroad: every duel and battle started from a conversation exists', used(/startDuel\('([a-z_0-9]+)'/g).every(id => D.duels[id]) && used(/startBattle\('([a-z_0-9]+)'/g).every(id => D.groups[id]));
  ok('gambitroad: every quest that is set exists', used(/Quests\.set\('([a-z_0-9]+)'/g).every(id => D.quests[id]) && used(/Q\('([a-z_0-9]+)'\)/g).every(id => D.quests[id]));
  ok('gambitroad: every item given or sold exists', used(/give\('([a-z_0-9]+)'/g).concat(used(/Inv\.add\('([a-z_0-9]+)'/g)).every(id => D.items[id]) && Object.values(D.shops).every(s => s.stock.every(id => D.items[id]) && D.speakers[s.keeper]));
  ok('gambitroad: duels range from elo 400 to 2000', Object.values(D.duels).every(d => d.elo >= 400 && d.elo <= 2000 && d.name && d.win && d.lose));
  ok('gambitroad: each of the four chapters ends in a boss duel', ['ashgrove', 'abbess', 'coldridge', 'sovereign'].every(id => D.duels[id] && D.duels[id].boss && D.duels[id].after));
  ok('gambitroad: the main quest has twelve steps plus its ending, each with a place to go', D.quests.main.stages.length === 13 && D.quests.main.done === 12 && [...Array(12).keys()].every(i => { const w = D.quests.main.where(i); return w && maps[w.map] && w.x < maps[w.map].tiles[0].length && w.y < maps[w.map].tiles.length; }));
  ok('gambitroad: side quests point to real places', ['bramble', 'glass', 'towers', 'champion'].every(q => [0, 1].every(st => { const w = D.quests[q].where(st); return w && maps[w.map]; })));

  /* reachability: from the start square, walking and taking every warp, every map and every person or foe can be reached */
  const seen = {}, q = [['fileford', 17, 22]], key = (m, x, y) => m + ':' + x + ',' + y;
  const warpAt = (m, x, y) => (E[m] || []).find(e => e.type === 'warp' && e.x === x && e.y === y);
  while (q.length) {
    const [m, x, y] = q.shift(), k = key(m, x, y); if (seen[k]) continue; seen[k] = 1;
    const w = warpAt(m, x, y); if (w) { q.push([w.to, w.tx, w.ty]); }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (walk(m, nx, ny) || warpAt(m, nx, ny)) q.push([m, nx, ny]); }
  }
  const unreachable = [];
  for (const m in maps) if (!Object.keys(seen).some(k => k.startsWith(m + ':'))) unreachable.push('map ' + m);
  for (const m in E) for (const e of E[m]) if (e.type === 'npc' || e.type === 'enemy' || e.type === 'chest' || e.type === 'object') {
    if (![[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]].some(([dx, dy]) => seen[key(m, e.x + dx, e.y + dy)])) unreachable.push(m + ' ' + (e.id || e.sprite) + ' at ' + e.x + ',' + e.y);
  }
  ok('gambitroad: the start square is walkable', walk('fileford', 17, 22));
  ok('gambitroad: every map, person, foe, chest and shrine can be reached on foot', !unreachable.length, unreachable.slice(0, 8).join(' | '));

  /* ---------------- battles */
  S = S0(); S.p.lvl = 12; [2, 2, 3, 3, 4, 4, 5, 1, 1, 1, 1, 1, 1].forEach(t => A.add(S, t));
  const gbad = [];
  for (const id in D.groups) {
    const g = D.groups[id]; if (W.armySize(g.army) < 1 || !g.name || !(g.n >= 36 && g.n <= 256) || !W.AI[g.ai]) { gbad.push(id + ' bad data'); continue; }
    try {
      const st = GR.Battle.setup(S, id);
      const white = W.count(st.game, 1).n, black = W.count(st.game, -1).n, zone = W.zone(st.game.w, st.game.h, -1).length;
      const kingSq = st.game.sq.indexOf(6);
      if (W.gen(st.game).length < 1) gbad.push(id + ' no moves');
      if (white !== st.deployed.length) gbad.push(id + ' owners ' + st.deployed.length + ' vs pieces ' + white);
      if (st.owner[kingSq] !== 'hero') gbad.push(id + ' hero not on the king square');
      if (black !== Math.min(W.armySize(g.army), zone)) gbad.push(id + ' enemy pieces ' + black);
    } catch (e) { gbad.push(id + ' ' + e.message); }
  }
  ok('gambitroad: every grey group builds a legal Chess Wars battle with you as the king', !gbad.length, gbad.slice(0, 5).join(' | '));
  const st = GR.Battle.setup(S, 'm_line', ['hero', 'p1', 'p2']);
  ok('gambitroad: a battle deploys only the chosen pieces', st.deployed.length === 3 && W.count(st.game, 1).n === 3);
  const z = W.zone(st.game.w, st.game.h, 1), kSq = st.game.sq.indexOf(6), empty = z.find(i => !st.game.sq[i]);
  ok('gambitroad: swapping inside your zone moves the piece and its owner', GR.Battle.swap(st, kSq, empty) && st.game.sq[empty] === 6 && st.owner[empty] === 'hero' && !st.owner[kSq]);
  ok('gambitroad: swaps outside your zone are refused', !GR.Battle.swap(st, empty, 0));
  /* play a capture of a white piece and check it is recorded */
  const g2 = GR.Battle.setup(S, 'm_line', ['hero', 'p1']); const pawnSq = g2.game.sq.findIndex((p, i) => p === 1);
  g2.game.sq[pawnSq - g2.game.w + 1] = -1; g2.game.side = -1;
  const cap = W.gen(g2.game).find(m => W.to(m) === pawnSq);
  const r = cap !== undefined ? GR.Battle.track(g2, cap) : {};
  ok('gambitroad: a captured piece of yours is reported by id', r.captured === 'p1' && g2.owner[pawnSq] === null, JSON.stringify(r));

  /* ---------------- duels */
  const Ch = C.Chess, pos = new Ch.Pos().setFen(Ch.START);
  ok('gambitroad: a fresh duel has no result', GR.Duel.outcome(pos, {}) === null);
  const mate = new Ch.Pos().setFen('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3');
  const o1 = GR.Duel.outcome(mate, {});
  ok('gambitroad: checkmate of white is a loss for you', o1 && o1.winner === -1 && /Checkmate/.test(o1.txt));
  const stale = new Ch.Pos().setFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  ok('gambitroad: stalemate is a draw', (GR.Duel.outcome(stale, {}) || {}).draw === true);
  ok('gambitroad: threefold repetition is a draw', (GR.Duel.outcome(pos, { [pos.key()]: 3 }) || {}).draw === true);

  /* ---------------- saving: newGame defaults fill gaps in old saves */
  const core = read(DIR + 'js/core.js');
  ok('gambitroad: a new game starts in Fileford with the army and chapter 1', /map: 'fileford'/.test(core) && /chapter: 1/.test(core) && /army: GR\.Army \? GR\.Army\.starting\(\)/.test(core));
  ok('gambitroad: loading an old save without an army restores the hero', /if \(!Array\.isArray\(GR\.S\.army\) \|\| !GR\.S\.army\.some\(x => x\.hero\)\)/.test(core));

  /* ---------------- registration in the app */
  const card = read('web/js/play-gambitroad.js');
  ok('gambitroad: the Entertainment card frames the page', /P\.games\.gambitroad = \{/.test(card) && card.includes("/web/games/gambitroad/index.html") && !/\b(alert|confirm|prompt)\(/.test(card));
  ok('gambitroad: the card script is loaded by the app', read('web/index.html').includes('<script defer src="/web/js/play-gambitroad.js"></script>'));
  ok('gambitroad: listed in play meta and help', /gambitroad: G\('adventure'/.test(read('web/js/play-meta.js')) && /gambitroad: \['/.test(read('web/js/play-help.js')));
  ok('gambitroad: its saves are included in backups and data export', /gambitroad\\\./.test(read('web/js/backup.js')) && /gambitroad\\\./.test(read('web/js/storage.js')));
  ok('gambitroad: the guide book lists it under play', /'gambitroad'/.test(read('web/js/guide-book.js')) && /gambitroad: 'play'/.test(read('web/js/guide-book.js')));
  ok('gambitroad: the guide mentions it', /Gambit Road/.test(read('web/js/guide.js')));
  ok('gambitroad: the app map describes its page', read('lib/appmap.js').includes("'web/games/gambitroad/index.html'"));
};
