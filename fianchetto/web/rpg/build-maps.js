// build-maps.js: makes the World's map files (web/rpg/maps/*.json) from code, so big maps are easy to change. Run: node web/rpg/build-maps.js
// It reads web/rpg/npcs.json (who each person is: lines, quests, bots) and places them. It checks that everything can be reached
// (with every skill gate open), then writes the JSON and runs sync-maps.js (the built-in copies in web/js/rpg-maps.js).
// Skill gate LEVELS are not set here: they come from the gate table (GATE_TABLE in web/js/rpg-world.js), which also sets what each chapter needs. `gate(` only places a gate; an id missing from the table stops the build.
// Round 5 (Nov 2): landscapes. Tiles for the chess ideas (checker floors, piece statues, a ghost ship, bishop lanes, light in the woods) and `duel` spots (a chess table with an empty seat: typed duelists come in a later round). `deco` = painted areas (the pier).
// Round 6 (Nov 2): typed duelists. Every bot has bot.type (an id from web/js/opponents.js) and every `duel` spot holds one duelist (DUELISTS below, put on the seat by m.duelist). The bot plays that type's opening and slips where it is weak; a rating sits inside the type's band.
// Signs and lines may name a lock as {g-thicket} (a gate) or {ch-dune} (a chest): the number is filled in from the gate or chest, so text can't drift from the maps. validate() fails on a typed skill number that is not a real lock.
const fs = require('fs'), path = require('path');
require('../js/rpg-world.js'); const RW = globalThis.RpgWorld;   // the gate table
const DIR = __dirname, NPCS = JSON.parse(fs.readFileSync(path.join(DIR, 'npcs.json'), 'utf8'));
// people that are new in this world (the rest come from npcs.json)
const Q = (id, tool, n, text, reward, gold, ask) => ({ id, tool, n, text, reward, gold, ask });
Object.assign(NPCS, {
  guide: Object.assign({}, NPCS.guide, { lines: ["Roads lead out of Pawnford in three directions: east to the woods, south to the coast, north to the keep.", "The guards open each road when the story sends you, or when you are strong enough. Elder Rook, just north of the fountain, has the story. Press Q any time to see your next step.", "Walking is slow. Find a waystone in a new place and touch it: you can come back to it any time from the Map tab."] }),
  edda: { id: 'edda', name: 'Farmer Edda', glyph: '♙', look: 'farmer', lines: ['My hens lay better when I read the village chess column aloud.', 'The thorn trail south of the road has a hidden stash. Sharp eyes can find the way ({g-thorns-e}).'], offer: { type: 'talk', label: 'Good luck' }, quest: Q('q-eastroad-course', 'courses', 2, 'Take 2 course lessons', 'Learning pays off, like a good harvest.', 25, 'Learning pays off like a good harvest. I will pay you for your homework.') },
  peddler: { id: 'peddler', name: 'Peddler Wick', glyph: '♙', look: 'peddler', lines: ['Not selling today, friend, just resting my feet.', 'Waystones! Touch one in every place you visit. Then you can walk home in a blink.'], offer: { type: 'talk', label: 'Safe travels' } },
  pilgrim: { id: 'pilgrim', name: 'Moonlit Pilgrim', glyph: '♗', look: 'pilgrim', rare: 1, lines: ['I only walk when the moon is up.', 'The hedge garden in the south west of Pawnford hides a gap. Only a very sharp eye can see it ({g-garden}).', 'Keep playing, traveller. The more you see, the more the world shows you.'], offer: { type: 'talk', label: 'Goodnight' } },
  mossback: { id: 'mossback', name: 'Old Mossback', glyph: '♘', look: 'mossback', rare: 1, bot: { elo: 1250, type: 'viper' }, lines: ['Few find this grove. It listens to those who watch closely.', 'Sit, play a game with an old tree.'], offer: { type: 'talk', label: 'Not now' } },
  pete: { id: 'pete', name: 'Beachcomber Pete', glyph: '♙', look: 'beachcomber', rare: 1, lines: ['I find all sorts on this shore. Shells, coins, a chess piece or two.', 'A chest sits in the rocky dunes. The lock needs a steady sense of time ({ch-dune}).'], offer: { type: 'talk', label: 'Thanks' }, quest: Q('q-coast-review', 'review', 1, 'Review a game', 'Looking back is how the tide teaches.', 30, 'The tide teaches by looking back. Do the same with one of your own games.') },
  ghost: { id: 'ghost', name: "The Admiral's Ghost", glyph: '♚', look: 'ghost', rare: 1, bot: { elo: 1350, type: 'petroffmirror' }, lines: ['I sank with my fleet, but never lost a game.', 'Care to prove me wrong?'], offer: { type: 'talk', label: 'Later' } },
  lyra: { id: 'lyra', name: 'Bard Lyra', glyph: '♙', look: 'bard', rare: 1, lines: ['I sing of the first recorded chess game on this very road.', 'Some say a straight trail through the vines saves a day of walking. Good eyes find it ({g-vines-n}).'], offer: { type: 'talk', label: 'A fine song' } }
});
// typed duelists (round 6): one for each marked duel spot. Lines are their own voice and never name the weak spot (the scouting report does, after the first game).
const Dl = (id, name, glyph, look, type, elo, lines) => ({ id, name, glyph, look, duelist: 1, bot: { elo, type }, lines, offer: { type: 'talk', label: 'Not now' } });
Object.assign(NPCS, {
  fennel: Dl('fennel', 'Fennel', '🦊', 'kid', 'scholar', 400, ['Psst! I know a secret move. Nobody ever stops it.', 'One game, that is all I ask. Sit down, sit down!']),
  dotty: Dl('dotty', 'Dotty Dropsy', '♙', 'farmer', 'dropper', 450, ['Oh, hello! Sorry, I lose track of my pieces. It is the ducks, they are very distracting.', 'A game by the pond? I promise to try very hard.']),
  pippa: Dl('pippa', 'Scout Pippa', '♘', 'ranger', 'forkmagnet', 600, ['Knights are the best. I hop through these woods like one.', 'Sit at the crossroads table. First to spot a fork buys the berries.']),
  pike: Dl('pike', 'Tracker Pike', '♗', 'hunter', 'pinlover', 900, ['I follow a trail one pin at a time. Everything out here is pinned to something.', 'Sit. Let me show you how it holds.']),
  marge: Dl('marge', 'Innkeeper Marge', '♙', 'herbalist', 'london', 1000, ['Same set-up every night, same pot of tea. It has never let me down.', 'Sit at the tavern table. The soup is free if you win.']),
  kip: Dl('kip', 'Dockhand Kip', '♟', 'sailor', 'scandikid', 700, ['Black or nothing! Whatever you open with, I shout d5.', 'A quick game before the next ship? My queen is ready.']),
  hild: Dl('hild', 'Stonewall Hild', '♖', 'guard', 'wall', 1100, ['Nobody passes my pawns. Not in this courtyard, not ever.', 'A wall takes patience. Do you have patience?']),
  edric: Dl('edric', 'Squire Edric', '♘', 'knight', 'kidstormer', 1300, ['Pawns forward, all of them! Fortune favours the loud.', 'The ward table is mine. Sit, and brace yourself.']),
  orrin: Dl('orrin', 'Packman Orrin', '♙', 'peddler', 'endgameslipper', 1100, ['A calm game, please. The pass is long and the air is thin.', 'I play the same opening every time. It keeps my head clear.']),
  cael: Dl('cael', 'Brother Cael', '♗', 'monk', 'fortress', 1450, ['A draw is a fine result. Ask anyone who has waited here a hundred winters.', 'Sit. Trade a few pieces. There is nothing to fear.'])
});


/* ---------- tiles ---------- */
const LEG = {
  '.': ['grass', 1], ',': ['flowers', 1], 'm': ['mushroom', 1], '=': ['path', 1], '+': ['road', 1], 's': ['sand', 1], 'b': ['planks', 1], '*': ['snow', 1], 'I': ['ice', 1], '_': ['stone', 1], 'r': ['carpet', 1], 'k': ['cave', 1], 'd': ['door', 1],
  'B': ['building', 0], 'T': ['tree', 0], 'P': ['pine', 0], '~': ['water', 0], 'f': ['fence', 0], 'o': ['well', 0], 'x': ['bush', 0], '^': ['rock', 0], '#': ['wall', 0], 'i': ['pillar', 0],
  'l': ['lamp', 0], 'u': ['barrel', 0], 'v': ['crate', 0], 'h': ['haystack', 0], 'R': ['boulder', 0], 'F': ['flagpole', 0], 'S': ['statue', 0], 'N': ['tent', 0], 'C': ['campfire', 0], 'W': ['fountain', 0],
  'z': ['log', 0], 'D': ['deadtree', 0], 'A': ['banner', 0], 'Z': ['brazier', 0], 'c': ['cart', 0], 'e': ['reeds', 0], 'q': ['stalagmite', 0], 'H': ['hedge', 0],
  // round 5: chess ideas in the land
  '%': ['checker', 1], 'E': ['inlay', 1], 'w': ['sunlit', 1], 'Y': ['ghostship', 0], 'Q': ['chessset', 0], 'U': ['chesstable', 0], 'L': ['keeplamp', 0],
  'p': ['pawn', 0], 'n': ['knight', 0], 'g': ['bishop', 0], 'j': ['rook', 0], 'y': ['queen', 0], 'K': ['king', 0]
};
const WALK = new Set(Object.keys(LEG).filter(k => LEG[k][1]));
const NATSPOT = '.,ms*_kIr%wE';

function rng(seed) { let s = (seed >>> 0) || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
class Grid {
  constructor(w, h, fill) { this.w = w; this.h = h; this.c = Array.from({ length: h }, () => Array(w).fill(fill)); }
  in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  get(x, y) { return this.in(x, y) ? this.c[y][x] : null; }
  set(x, y, ch) { if (this.in(x, y)) this.c[y][x] = ch; }
  rect(x, y, w, h, ch, over) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (!over || over.includes(this.get(i, j))) this.set(i, j, ch); }
  ring(x, y, w, h, ch, t, over) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i < x + t || i >= x + w - t || j < y + t || j >= y + h - t) if (!over || over.includes(this.get(i, j))) this.set(i, j, ch); }
  blob(cx, cy, rx, ry, ch, r, over) { for (let y = cy - ry - 1; y <= cy + ry + 1; y++) for (let x = cx - rx - 1; x <= cx + rx + 1; x++) { const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + (r() - .5) * .45; if (d < 1 && (!over || over.includes(this.get(x, y)))) this.set(x, y, ch); } }
  // a polyline of straight legs (horizontal first), `wid` tiles wide
  stroke(pts, ch, wid, over) {
    wid = wid || 1;
    const put = (x, y) => { for (let a = 0; a < wid; a++) for (let b = 0; b < wid; b++) { const X = x + a, Y = y + b; if (this.in(X, Y) && (!over || over.includes(this.get(X, Y)))) this.set(X, Y, ch); } };
    for (let i = 0; i + 1 < pts.length; i++) {
      let [x, y] = pts[i]; const [x2, y2] = pts[i + 1]; put(x, y);
      while (x !== x2) { x += Math.sign(x2 - x); put(x, y); } while (y !== y2) { y += Math.sign(y2 - y); put(x, y); }
    }
  }
  scatter(ch, p, r, ok) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (r() < p && ok(x, y, this.get(x, y))) this.set(x, y, ch); }
  near(x, y, set, rad) { for (let j = -rad; j <= rad; j++) for (let i = -rad; i <= rad; i++) if (set.includes(this.get(x + i, y + j))) return true; return false; }
  treeBorder(ch, lo, hi, r) { for (let x = 0; x < this.w; x++) { const a = lo + Math.floor(r() * (hi - lo + 1)), b = lo + Math.floor(r() * (hi - lo + 1)); for (let k = 0; k < a; k++) this.set(x, k, ch); for (let k = 0; k < b; k++) this.set(x, this.h - 1 - k, ch); }
    for (let y = 0; y < this.h; y++) { const a = lo + Math.floor(r() * (hi - lo + 1)), b = lo + Math.floor(r() * (hi - lo + 1)); for (let k = 0; k < a; k++) this.set(k, y, ch); for (let k = 0; k < b; k++) this.set(this.w - 1 - k, y, ch); } }
  building(x, y, w, h, doorX) { this.rect(x, y, w, h, 'B'); if (doorX != null && doorX >= 0) this.set(doorX, y + h - 1, 'd'); }
}

/* ---------- entities of one map ---------- */
class Map_ {
  constructor(key, name, w, h, fill, o) {
    this.key = key; this.name = name; this.g = new Grid(w, h, fill); this.o = Object.assign({ pal: 'meadow', light: 'day', ambient: [], kind: 'region', wm: { x: 50, y: 50 } }, o);
    this.doors = []; this.npcs = []; this.gates = []; this.chests = []; this.stones = []; this.signs = []; this.duels = []; this.deco = []; this.keep = new Set(); this.spawn = null; this.r = rng(w * 31 + h * 17 + key.length);
  }
  hold(x, y, rad) { rad = rad || 0; for (let j = -rad; j <= rad; j++) for (let i = -rad; i <= rad; i++) this.keep.add((x + i) + ',' + (y + j)); }
  free(x, y) { return WALK.has(this.g.get(x, y)) && this.g.get(x, y) !== 'd' && !this.keep.has(x + ',' + y); }
  // nearest free walkable cell (not next to a door or another thing), so hand-placed coordinates never end up inside a wall
  spot(x, y, o) {
    o = o || {}; const clear = o.clear == null ? 1 : o.clear;
    for (let rad = 0; rad < 12; rad++) for (let j = -rad; j <= rad; j++) for (let i = -rad; i <= rad; i++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== rad) continue; const X = x + i, Y = y + j;
      if (!this.free(X, Y) || X < 1 || Y < 1 || X >= this.g.w - 1 || Y >= this.g.h - 1) continue;
      if (!(o.on || NATSPOT).includes(this.g.get(X, Y))) continue;
      let bad = false; for (let b = -clear; b <= clear && !bad; b++) for (let a = -clear; a <= clear; a++) if (this.doors.some(d => d.x === X + a && d.y === Y + b) || this.stones.some(s => s.x === X + a && s.y === Y + b)) bad = true;
      if (!bad) return [X, Y];
    }
    throw new Error('no spot near ' + x + ',' + y + ' in ' + this.key);
  }
  npc(id, x, y, extra) { const base = NPCS[id]; if (!base) throw new Error('no npc ' + id); extra = Object.assign({}, extra); const on = extra._on; delete extra._on; const [X, Y] = this.spot(x, y, on ? { on } : null); this.hold(X, Y); this.npcs.push(Object.assign({}, base, extra || {}, { x: X, y: Y })); return this; }
  door(x, y, d) { this.doors.push(Object.assign({ x, y }, d)); this.hold(x, y, 0); return this; }
  exit(x, y, side, label, map, spawn, need, extra) { this.g.set(x, y, WALK.has(this.g.get(x, y)) ? this.g.get(x, y) : '='); const d = { x, y, map, spawn: { x: spawn[0], y: spawn[1] }, exit: side, label }; if (need) d.need = need; this.doors.push(Object.assign(d, extra || {})); this.hold(x, y, 1); return this; }
  inner(x, y, side, label, map, spawn, need) { this.g.set(x, y, 'd'); const d = { x, y, map, spawn: { x: spawn[0], y: spawn[1] }, exit: side, label, inner: 1 }; if (need) d.need = need; this.doors.push(d); this.hold(x, y, 1); return this; }
  chest(id, x, y, o) { const [X, Y] = this.spot(x, y, { clear: 1 }); this.hold(X, Y); this.chests.push(Object.assign({ id, x: X, y: Y }, o || {})); return this; }
  stone(id, name, x, y, on) { const [X, Y] = this.spot(x, y, { clear: 1, on }); this.hold(X, Y, 1); this.stones.push({ id, name, x: X, y: Y }); return this; }
  sign(x, y, text, title) { const [X, Y] = this.spot(x, y, { clear: 1 }); this.hold(X, Y); this.signs.push({ x: X, y: Y, title: title || 'Signpost', text }); return this; }
  // a marked spot for a typed duelist (m.duelist puts one on the seat): a chess table and a seat next to it. theme = the skill or idea of the region
  duel(id, label, theme, x, y) {
    const [X, Y] = this.spot(x, y, { clear: 2 }); this.g.set(X, Y, 'U');
    const seat = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [X + a, Y + b]).find(([sx, sy]) => this.free(sx, sy) && NATSPOT.includes(this.g.get(sx, sy)) && !this.doors.some(d => Math.abs(d.x - sx) + Math.abs(d.y - sy) <= 1));
    if (!seat) throw new Error('no seat for the table at ' + X + ',' + Y + ' in ' + this.key);
    this.hold(X, Y, 1); this.hold(seat[0], seat[1], 1); this.duels.push({ id, label, theme, x: seat[0], y: seat[1], tx: X, ty: Y }); return this;
  }
  // put a typed duelist (an entry of NPCS made by Dl) on the empty seat of a marked duel spot
  duelist(spotId, id) { const d = this.duels.find(x => x.id === spotId), base = NPCS[id]; if (!d || !base) throw new Error('duelist ' + id + ' or duel spot ' + spotId + ' missing in ' + this.key); this.npcs.push(Object.assign({}, base, { x: d.x, y: d.y, duel: spotId })); return this; }
  // a painted area the art draws on top of the tiles ({ k: 'pier', x, y, w, h })
  mark(k, x, y, w, h) { this.deco.push({ k, x, y, w, h }); return this; }
  // a skill gate: cells that are shut until the skill level is reached (skill and level come from the gate table)
  gate(id, kind, cells, label, o) { const t = RW.GATES[id]; if (!t) throw new Error('gate ' + id + ' is not in the gate table (web/js/rpg-world.js)'); cells.forEach(([x, y]) => { this.hold(x, y, 0); if (kind === 'bridge') this.g.set(x, y, '~'); }); this.gates.push(Object.assign({ id, kind, cells, need: { skill: t.skill, level: t.level }, label }, o || {})); return this; }
  json() {
    const g = this.g, used = new Set(); const rows = g.c.map(r => r.join('')); rows.forEach(r => r.split('').forEach(c => used.add(c)));
    const legend = {}; [...used].sort().forEach(c => { if (!LEG[c]) throw new Error('unknown tile ' + c + ' in ' + this.key); legend[c] = { name: LEG[c][0], walk: LEG[c][1] }; });
    const o = { name: this.name, w: g.w, h: g.h, rows, legend, spawn: { x: this.spawn[0], y: this.spawn[1] }, pal: this.o.pal, light: this.o.light, ambient: this.o.ambient, kind: this.o.kind, wm: this.o.wm, doors: this.doors, npcs: this.npcs };
    ['gates', 'chests', 'stones', 'signs'].forEach(k => { o[k] = this[k]; }); o.duel = this.duels; o.deco = this.deco; return o;
  }
}

/* ---------- helpers for the maps ---------- */
const GROUNDY = '.,m';
const clearOf = (m, x, y, set, rad) => !m.g.near(x, y, set, rad);
function forest(m, ch, p, pad) { m.g.scatter(ch, p, m.r, (x, y, c) => GROUNDY.includes(c) && !m.keep.has(x + ',' + y) && !m.g.near(x, y, '=+bdBs', pad == null ? 1 : pad)); }
function patches(m, ch, n, rx, ry, over) { for (let i = 0; i < n; i++) m.g.blob(2 + Math.floor(m.r() * (m.g.w - 4)), 2 + Math.floor(m.r() * (m.g.h - 4)), rx, ry, ch, m.r, over || '.'); }
const lampLine = (m, pts, step) => { pts.forEach(([x, y]) => { if (m.g.get(x, y) === '.' || m.g.get(x, y) === ',') m.g.set(x, y, 'l'); }); };

const maps = {};

/* ================= PAWNFORD (hub) 56 x 40 ================= */
(() => {
  const m = maps.town = new Map_('town', 'Pawnford', 56, 40, '.', { pal: 'meadow', ambient: ['birds', 'chickens', 'butterflies'], kind: 'hub', wm: { x: 50, y: 50 } }), g = m.g;
  patches(m, ',', 16, 3, 2); g.treeBorder('T', 2, 4, m.r);
  g.stroke([[28, 0], [28, 39]], '+', 1); g.stroke([[4, 19], [55, 19]], '+', 1); g.rect(22, 15, 13, 9, '%'); g.set(28, 19, 'W');   // the town square is a black and white board round the fountain
  g.stroke([[4, 30], [52, 30]], '=', 1);
  // buildings: north band faces the main street, middle band faces the south street
  g.building(8, 6, 5, 3, 10); g.building(36, 6, 5, 3, 38); g.building(44, 4, 7, 4, 47);
  g.building(6, 23, 6, 4, 8); g.building(15, 24, 4, 3, 16); g.building(36, 23, 6, 4, 38); g.building(46, 23, 5, 4, 48);
  g.building(18, 6, 4, 3, -1); g.building(2, 12, 3, 3, -1); g.building(47, 12, 4, 3, -1); g.building(46, 33, 5, 3, -1);   // houses and the mill
  [[10, 9, 19], [38, 9, 19], [47, 8, 19]].forEach(([x, y0, y1]) => g.stroke([[x, y0], [x, y1]], '=', 1, '.,mTx'));
  [[8, 27], [16, 27], [38, 27], [48, 27]].forEach(([x, y]) => g.stroke([[x, y], [x, 30]], '=', 1, '.,mTx'));
  g.stroke([[20, 9], [20, 19]], '=', 1, '.,mTx');   // the house path
  // districts: every door has a stone forecourt in front of it, and its trainers stand there
  [[10, 8], [38, 8], [47, 7], [8, 26], [16, 26], [38, 26], [48, 26]].forEach(([x, y]) => g.rect(x - 2, y + 1, 5, 2, '_', '.,m=Tx'));
  // pond park (west), fields (south east)
  g.blob(15, 13, 4, 2, '~', m.r, '.,'); for (let i = 0; i < 6; i++) { const x = 10 + Math.floor(m.r() * 11), y = 10 + Math.floor(m.r() * 7); if (g.get(x, y) === '.' && g.near(x, y, '~', 1)) g.set(x, y, 'e'); }
  g.ring(40, 32, 12, 7, 'f', 1, '.,T'); g.set(41, 32, '.'); g.set(40, 35, '.');   // gaps in the field fence
  for (let i = 0; i < 9; i++) { const x = 42 + Math.floor(m.r() * 8), y = 33 + Math.floor(m.r() * 5); if (g.get(x, y) === '.') g.set(x, y, 'h'); }
  m.spawn = [28, 24];
  // doors
  m.door(10, 8, { label: 'Games Hall', tools: ['boardsense'], interior: 'hall' }).door(47, 7, { label: 'Palace', place: 'palace', interior: 'palace' }).door(38, 8, { label: 'Tactics Dojo', tools: ['puzzles', 'smart', 'rush'], interior: 'dojo' })
    .door(38, 26, { label: 'Library', tools: ['books', 'courses', 'openings', 'endgames'], interior: 'library' }).door(8, 26, { label: 'Arena', tools: ['bots', 'online'], interior: 'arena' })
    .door(48, 26, { label: 'Challenge Hall', tools: ['challenges'], interior: 'challenge' }).door(16, 26, { label: 'Study', tools: ['review'], interior: 'study' });
  m.exit(55, 19, 'e', 'The East Road', 'road-e', [1, 13], { ch: 2, level: 3 }); m.exit(28, 39, 's', 'The Coast Road', 'road-s', [16, 1], { ch: 4, level: 6 }); m.exit(28, 0, 'n', "The King's Road", 'road-n', [14, 62], { ch: 6, level: 9 });
  // the secret garden (south west): hidden hedge gap, a chest and a night visitor
  g.ring(2, 32, 8, 7, 'H', 1, '.,T'); g.rect(3, 33, 6, 5, ',', 'HT.'); g.set(6, 32, 'H'); g.set(5, 31, '.'); g.set(6, 31, '.'); g.set(7, 31, '.');
  m.gate('g-garden', 'hidden', [[6, 32]], 'Hidden hedge gap', { hint: 'Just a thick hedge. Or is there a gap?' });
  m.hold(6, 31, 1); [[4, 34], [6, 35], [3, 36]].forEach(([x, y]) => m.hold(x, y, 0));
  for (let x = 3; x <= 8; x++) for (let y = 33; y <= 37; y++) if (g.get(x, y) === ',' && m.r() < .15) g.set(x, y, 'm');
  // lamps, barrels, flags, statues
  for (let x = 8; x <= 52; x += 6) { lampLine(m, [[x, 18], [x, 20]]); } for (let y = 4; y <= 36; y += 6) lampLine(m, [[27, y], [29, y]]);
  // piece statues on the square: a pawn in each corner (Pawnford), the queen and king north of the fountain, a bishop and a knight south of it
  [[22, 15, 'p'], [34, 15, 'p'], [22, 23, 'p'], [34, 23, 'p'], [26, 17, 'y'], [30, 17, 'K'], [26, 21, 'g'], [30, 21, 'n']].forEach(([x, y, c]) => g.set(x, y, c));
  [[44, 8], [50, 8]].forEach(([x, y]) => { if (g.get(x, y) === '.') g.set(x, y, 'F'); });
  [[12, 8], [40, 8], [40, 26], [10, 26], [50, 26], [18, 26]].forEach(([x, y]) => { if (g.get(x, y) === '.' || g.get(x, y) === ',') g.set(x, y, m.r() < .5 ? 'u' : 'v'); });
  // entities first, then trees (trees never block them)
  m.stone('stone-town', 'Pawnford Waystone', 24, 19);
  m.sign(53, 18, 'East: the East Road and Greenfile Woods (the guards open it after chapter 2).\nWalking is slow. Waystones you have visited let you travel back.', 'Signpost: east').sign(29, 37, 'South: the Coast Road to Port Castling.\nA long way. Visit the waystone there to come back fast.', 'Signpost: south').sign(27, 2, "North: the King's Road to Bishop's Keep.\nSome shortcuts need sharp Vision or Structure.", 'Signpost: north');
  m.npc('elder', 28, 15).npc('knight', 12, 29, { wander: 2 }).npc('bishop', 41, 15, { wander: 3 }).npc('pawn', 31, 23, { wander: 4 }).npc('scholar', 35, 29, { wander: 2 }).npc('king', 12, 17, { wander: 2 }).npc('guide', 52, 17);
  m.npc('pilgrim', 28, 25, { when: 'night', wander: 3 });
  // trainers: one per skill, each standing at the door of the building that trains it (Games Hall: eyes, Dojo: fighting, Palace: memory, Arena: play, Study: judging, Library: books, Challenge Hall: finishing)
  [['trainer-vision', 8, 9], ['trainer-candidates', 12, 9], ['trainer-tactics', 36, 9], ['trainer-calculation', 40, 9], ['trainer-memory', 45, 8], ['trainer-defence', 6, 27], ['trainer-evaluation', 14, 27], ['trainer-openings', 36, 27], ['trainer-structure', 40, 27], ['trainer-study', 38, 29], ['trainer-conversion', 46, 27], ['trainer-clock', 50, 27]].forEach(([id, x, y]) => m.npc(id, x, y));
  m.chest('ch-dojo', 42, 11, { need: { skill: 'tactics', level: 38 }, gold: 50, text: 'A prize purse the dojo masters keep for sharp students.' }).chest('ch-mill', 44, 36, { need: { skill: 'memory', level: 40 }, gold: 40, text: 'Old coins under a sack of flour.' }).chest('ch-garden', 4, 34, { need: { skill: 'vision', level: 40 }, gold: 30, text: 'A tin box of garden coins, hidden for years.' });
  m.sign(29, 14, 'North Row.\nThe Games Hall (Vision, Candidates), the Tactics Dojo (Tactics, Calculation) and the Palace (Memory).\nEach trainer stands at the door of their building.', 'Signpost: north row').sign(27, 24, 'South Row.\nThe Arena (Defence), the Study (Evaluation), the Library (Openings, Structure, Study) and the Challenge Hall (Conversion, Clock).\nEach trainer stands at the door of their building.', 'Signpost: south row');
  m.duel('duel-town-1', 'Town Square table', 'any', 33, 21).duel('duel-town-2', 'Pond Park table', 'any', 8, 15);
  m.duelist('duel-town-1', 'fennel').duelist('duel-town-2', 'dotty');   // Fennel is the first one you can meet: she sits in the square, a few steps from the fountain
  forest(m, 'T', .06, 2); m.g.scatter('x', .012, m.r, (x, y, c) => c === '.' && !m.keep.has(x + ',' + y) && !g.near(x, y, '=+bd', 1));
})();

/* ================= THE EAST ROAD 80 x 26 ================= */
(() => {
  const m = maps['road-e'] = new Map_('road-e', 'The East Road', 80, 26, '.', { pal: 'meadow', ambient: ['birds', 'butterflies', 'rabbits'], kind: 'road', wm: { x: 64, y: 50 } }), g = m.g;
  patches(m, ',', 14, 3, 2); g.treeBorder('T', 2, 4, m.r);
  g.blob(8, 21, 4, 2, 'T', m.r, '.,'); g.blob(60, 4, 5, 2, 'T', m.r, '.,');
  g.stroke([[0, 13], [16, 13], [16, 8], [34, 8], [34, 17], [56, 17], [56, 10], [79, 10]], '=', 2, '.,mTxf');
  g.rect(44, 0, 2, 26, '~', '.,mTxf'); [[44, 17], [45, 17], [44, 18], [45, 18]].forEach(([x, y]) => g.set(x, y, 'b'));   // stream and bridge
  g.rect(6, 3, 8, 5, ',', '.'); g.ring(5, 2, 10, 7, 'f', 1, '.,T'); g.set(9, 8, '.'); for (let i = 0; i < 5; i++) g.set(7 + i * 1.5 | 0, 5, 'h');
  g.stroke([[36, 19], [36, 22]], '=', 1, '.,mT');   // the camp
  g.rect(32, 21, 9, 4, '.', 'T'); g.set(34, 23, 'N'); g.set(38, 23, 'c'); g.set(36, 23, 'C');
  // thorn trail to a hidden clearing
  g.stroke([[20, 10], [20, 21]], '=', 1, '.,mTx'); g.blob(22, 23, 5, 2, '.', m.r, 'T,'); g.ring(15, 19, 16, 7, 'T', 1, '.,');
  g.stroke([[20, 10], [20, 21]], '=', 1, '.,mTxT');
  m.gate('g-thorns-e', 'thorns', [[20, 19]], 'Thorny trail', { dir: 'v', hint: 'Thorns choke a side trail. You cannot see the way through.' });
  m.spawn = [2, 13];
  m.exit(0, 13, 'w', 'Pawnford', 'town', [54, 19]); m.exit(79, 10, 'e', 'Greenfile Woods', 'woods', [1, 22]);
  m.stone('stone-eastroad', 'Eastroad Waystone', 30, 10).stone('stone-eastend', 'Bridge Waystone', 48, 15);
  m.sign(3, 12, 'West: Pawnford.\nEast: Greenfile Woods, a long walk.', 'Signpost').sign(77, 11, 'East: Greenfile Woods. Ranger Mabel and her hut are by the west end of the woods.\nThe bandit Grimble hides far to the north east, behind the Whispering Thicket ({g-thicket}).', 'Signpost');
  m.npc('edda', 15, 6, { wander: 2 }).npc('peddler', 37, 21, { wander: 2 });
  m.chest('ch-eastroad', 23, 23, { gold: 35, text: 'A hidden stash: someone hid it here long ago.' });
  forest(m, 'T', .07, 2);
})();

/* ================= GREENFILE WOODS 64 x 44 ================= */
(() => {
  const m = maps.woods = new Map_('woods', 'Greenfile Woods', 64, 44, '.', { pal: 'forest', ambient: ['butterflies', 'birds', 'rabbits', 'fireflies'], kind: 'region', wm: { x: 80, y: 46 } }), g = m.g;
  patches(m, ',', 10, 3, 2); patches(m, 'm', 8, 2, 2);
  g.rect(30, 0, 2, 44, '~'); g.rect(30, 22, 2, 2, 'b');
  // paths
  g.stroke([[0, 22], [6, 22], [29, 22]], '=', 1, '.,mTx'); g.stroke([[32, 22], [52, 22]], '=', 1, '.,mTx'); g.stroke([[52, 22], [52, 0]], '=', 1, '.,mTx');
  g.stroke([[10, 20], [10, 22]], '=', 1, '.,mTx'); g.stroke([[16, 22], [16, 31]], '=', 1, '.,mTx'); g.stroke([[7, 22], [7, 35]], '=', 1, '.,mTx');
  g.building(8, 16, 5, 3, 10); g.rect(14, 29, 9, 8, '.', 'T'); g.rect(4, 32, 6, 5, ',', 'T.');
  // the boss glade (north east): ring of trees, one gated trail
  g.rect(37, 2, 13, 9, '.', 'T'); g.ring(35, 1, 17, 11, 'T', 2); g.stroke([[46, 22], [46, 8]], '=', 1, 'T.,mx'); g.stroke([[46, 10], [46, 11]], '=', 1, 'T.,'); g.rect(37, 3, 13, 7, 'w', 'T.,');
  // the Whispering Thicket is a gap of light in the dark trees: a lit column up the trail and a sunlit glade behind the vines
  for (let y = 12; y <= 21; y++) for (let x = 44; x <= 48; x++) if ('.,mx'.includes(g.get(x, y)) && (Math.abs(x - 46) <= 1 || y % 3 === 0)) g.set(x, y, 'w');
  // Grimble's camp: tents, a fire, and every chess set he stole stacked on crates (they go home when he falls)
  g.set(39, 4, 'N'); g.set(48, 4, 'N'); g.set(43, 6, 'C'); [[41, 5], [44, 3], [47, 7], [40, 8], [45, 8]].forEach(([x, y]) => g.set(x, y, 'Q')); [[41, 8], [49, 5]].forEach(([x, y]) => g.set(x, y, 'v')); g.set(38, 6, 'u');
  m.gate('g-thicket', 'vines', [[46, 10], [46, 11]], 'Whispering Thicket', { dir: 'v', look: 'light', hint: 'The Whispering Thicket: the vines hide every turn of the trail. Light shines through the gap.' });
  // the hidden grove nook (north west)
  g.rect(2, 2, 7, 5, ',', 'T.'); g.ring(1, 1, 9, 7, 'T', 1); g.stroke([[5, 21], [5, 8]], '=', 1, '.,mTx'); g.set(5, 7, 'x'); g.set(5, 3, 'd'); g.set(5, 2, 'T'); g.set(4, 2, 'T'); g.set(6, 2, 'T');
  m.gate('g-grove', 'hidden', [[5, 7]], 'A gap in the bushes', { hint: 'A thick bush at the end of an odd little trail.' });
  m.spawn = [2, 22];
  m.exit(0, 22, 'w', 'The East Road', 'road-e', [78, 10]); m.exit(52, 0, 'n', 'Zugzwang Pass', 'pass', [13, 58], { ch: 8, level: 12 });
  m.inner(5, 3, 'n', 'The Hollow Grove', 'grove', [14, 18]);
  m.door(10, 18, { label: "Ranger's Hut", tools: ['boardsense'], interior: 'hall', look: 'ranger', blurb: "Ranger Mabel's hut. Board Sense games here sharpen your eyes: they train Vision and more." });   // the door of the building at (8, 16)
  m.stone('stone-woods', 'Greenfile Waystone', 4, 24).stone('stone-glade', 'Glade Waystone', 44, 4);
  m.duel('duel-woods-1', 'Crossroads table', 'tactics', 24, 20).duel('duel-woods-2', 'Hunter Clearing table', 'tactics', 22, 33);
  m.duelist('duel-woods-1', 'pippa').duelist('duel-woods-2', 'pike');
  m.sign(3, 21, 'Greenfile Woods: tactics country. Forks and traps hide behind every tree.\nRanger Mabel and her hut are just east of here. The bandit hides in the glade far to the north east, beyond the Whispering Thicket.', 'Signpost').sign(47, 21, 'North, just left of here: the Whispering Thicket ({g-thicket} to see the way). Further east, the long trail north leads up to Zugzwang Pass.', 'Signpost');
  m.npc('ranger', 11, 21, { wander: 2 }).npc('hunter', 19, 33, { wander: 4 }).npc('herbalist', 7, 36, { wander: 2 }).npc('bandit', 45, 5);
  m.chest('ch-woods', 14, 38, { need: { skill: 'candidates', level: 35 }, gold: 60, text: 'A ranger cache: coins and a note about a hidden grove.' });
  forest(m, 'T', .30, 1); g.scatter('z', .01, m.r, (x, y, c) => c === '.' && !m.keep.has(x + ',' + y) && !g.near(x, y, '=+bdB', 1));
})();

/* ================= THE HOLLOW GROVE (hidden) 28 x 20 ================= */
(() => {
  const m = maps.grove = new Map_('grove', 'The Hollow Grove', 28, 20, 'T', { pal: 'grove', ambient: ['fireflies', 'butterflies'], kind: 'hidden', wm: { x: 76, y: 62 } }), g = m.g;
  g.blob(14, 10, 12, 7, '.', m.r, 'T'); g.blob(14, 9, 5, 3, '~', m.r, '.'); g.blob(14, 9, 3, 2, '~', m.r, '.,m'); g.stroke([[14, 19], [14, 14]], '=', 1, 'T.'); g.set(14, 19, 'd'); patches(m, ',', 6, 2, 1); patches(m, 'm', 8, 2, 1);
  m.spawn = [14, 18]; m.inner(14, 19, 's', 'The Woods', 'woods', [5, 4]);
  m.stone('stone-grove', 'Grove Waystone', 10, 14); m.npc('mossback', 20, 12, { wander: 2 }); m.chest('ch-grove', 22, 6, { need: { skill: 'candidates', level: 40 }, gold: 80, text: 'Inside lies a circlet of pale blue glass, light as a feather.' });
})();

/* ================= THE COAST ROAD 32 x 70 ================= */
(() => {
  const m = maps['road-s'] = new Map_('road-s', 'The Coast Road', 32, 70, '.', { pal: 'coast', ambient: ['gulls', 'butterflies', 'crabs'], kind: 'road', wm: { x: 50, y: 66 } }), g = m.g;
  patches(m, ',', 10, 2, 2); g.rect(26, 0, 6, 70, '~'); g.rect(24, 0, 2, 70, 's'); g.treeBorder('T', 1, 3, m.r); g.rect(26, 0, 6, 70, '~');
  patches(m, 's', 10, 3, 2, '.'); g.rect(25, 0, 1, 70, 's');
  g.rect(7, 13, 19, 17, 'T', '.,mss');   // dense dune forest between the two legs: the shortcut is a corridor through it
  g.scatter('R', .10, m.r, (x, y, c) => c === 'T' && x > 7 && x < 24 && y > 13 && y < 29); g.scatter('D', .09, m.r, (x, y, c) => c === 'T' && x > 7 && x < 24 && y > 13 && y < 29);
  g.stroke([[16, 0], [16, 12], [6, 12], [6, 30], [24, 30], [24, 50], [12, 50], [12, 60], [24, 60], [24, 69]], '=', 1, '.,msTx~RD');
  g.stroke([[16, 12], [16, 30]], '=', 1, '.,msTxRD'); m.gate('g-boulder-s', 'boulder', [[16, 20]], 'Boulder shortcut', { dir: 'v', hint: 'A boulder sits on the straight trail south. The long way round is much longer.' });
  g.blob(19, 40, 4, 3, 'R', m.r, '.s'); g.blob(19, 40, 3, 2, 's', m.r, 'R');   // a rocky pocket with a chest
  g.stroke([[24, 36], [19, 36]], '=', 1, 's.'); g.rect(17, 38, 5, 4, 's', 'R.');
  m.spawn = [16, 2]; m.exit(16, 0, 'n', 'Pawnford', 'town', [28, 38]); m.exit(24, 69, 's', 'Port Castling', 'port', [28, 1]);
  m.stone('stone-coast', 'Coast Waystone', 22, 33); m.sign(15, 2, 'North: Pawnford.\nSouth: Port Castling. The road bends a lot. A boulder shortcut cuts the first bend.', 'Signpost').sign(23, 66, 'South: Port Castling, harbour town.', 'Signpost');
  m.npc('pete', 14, 55, { wander: 3 }); m.chest('ch-dune', 19, 40, { need: { skill: 'clock', level: 35 }, gold: 45, text: 'A salt-stained box of coins, lost by a sailor.' });
  forest(m, 'T', .05, 2); g.scatter('R', .006, m.r, (x, y, c) => c === 's' && x < 24 && !m.keep.has(x + ',' + y) && !g.near(x, y, '=', 1));
})();

/* ================= PORT CASTLING 56 x 38 ================= */
(() => {
  const m = maps.port = new Map_('port', 'Port Castling', 56, 38, '.', { pal: 'coast', ambient: ['gulls', 'crabs', 'butterflies'], kind: 'region', wm: { x: 50, y: 82 } }), g = m.g;
  patches(m, ',', 8, 2, 2); g.treeBorder('T', 1, 2, m.r); g.rect(0, 23, 56, 15, '~'); g.rect(0, 21, 56, 2, 's'); g.rect(48, 8, 8, 15, '~', '.,T'); g.rect(46, 8, 2, 14, 's', '.,T');
  g.rect(24, 12, 9, 5, '+'); g.stroke([[28, 0], [28, 17]], '+', 1); g.stroke([[4, 18], [46, 18]], '=', 1, '.,mTxs');
  g.building(8, 6, 6, 4, 10); g.building(18, 6, 5, 4, 20); g.building(36, 6, 6, 4, 38); g.building(40, 13, 4, 3, -1); g.building(3, 12, 4, 3, -1);
  g.stroke([[10, 10], [10, 18]], '=', 1, '.,mTx'); g.stroke([[20, 10], [20, 18]], '=', 1, '.,mTx'); g.stroke([[38, 10], [38, 18]], '=', 1, '.,mTx');
  // piers: the main pier, the west pier and the east dock to the ghost captain
  g.rect(28, 19, 2, 11, 'b'); g.rect(8, 21, 2, 7, 'b'); g.rect(30, 27, 20, 2, 'b');
  m.mark('pier', 28, 19, 2, 11);   // the main pier is painted with an opening (the Ruy Lopez)
  g.rect(40, 31, 7, 3, 'Y');   // the ghost ship in the bay: it is gone once chapter 6 is done
  m.gate('g-dock', 'bridge', [[39, 27], [40, 27], [39, 28], [40, 28]], 'Broken dock', { dir: 'h', hint: 'Whole planks are missing from the east dock. You would fall in the sea.' });
  g.rect(46, 8, 8, 4, '_'); g.rect(47, 4, 7, 4, '#'); g.rect(47, 6, 7, 2, '#'); g.rect(47, 9, 7, 3, '_', '.,sT'); g.rect(49, 12, 3, 1, '_'); g.set(50, 8, 'd'); g.stroke([[50, 9], [50, 18]], '=', 1, '.,mTxs');
  g.rect(47, 4, 7, 5, '#'); g.rect(47, 9, 7, 3, '_');   // the old chapel ruin (north east)
  m.spawn = [28, 2]; m.exit(28, 0, 'n', 'The Coast Road', 'road-s', [24, 68]);
  m.door(10, 9, { label: 'Harbour Tavern', tools: ['bots', 'online'], interior: 'tavern' }).door(20, 9, { label: 'Chart Room', tools: ['openings', 'endgames'], interior: 'chart' }).door(38, 9, { label: "Pim's Wares", place: 'shop', interior: 'shop' });
  m.inner(50, 8, 'n', 'Sunken Crypt', 'crypt', [12, 18], { skills: [{ skill: 'memory', level: 50 }] });
  m.stone('stone-port', 'Port Waystone', 25, 15).stone('stone-dock', 'Dock Waystone', 49, 27, 'b');
  m.sign(27, 21, 'The pier planks are painted with an opening, the Ruy Lopez: 1.e4 e5 2.Nf3 Nc6 3.Bb5.\nPort Castling is the home of openings. The ghost ship out in the bay keeps the harbour shut.', 'Signpost: the pier');
  m.duel('duel-port-1', 'Tavern table', 'openings', 14, 13).duel('duel-port-2', 'Market table', 'openings', 33, 15);
  m.duelist('duel-port-1', 'marge').duelist('duel-port-2', 'kip');
  m.sign(27, 3, 'Port Castling.\nTavern west, Chart Room, Pim\'s Wares east. The old chapel ruin to the north east hides a rune door.', 'Signpost');
  m.npc('harbour', 22, 14).npc('sailor', 20, 16, { wander: 5 }).npc('merchant', 39, 12).npc('fisher', 9, 26, { _on: 'b' }).npc('captain', 49, 28, { _on: 'b' });
  m.chest('ch-port', 4, 19, { need: { skill: 'evaluation', level: 35 }, gold: 55, text: 'Behind a stack of crates: a purse with the port seal.' });
  [[26, 19], [31, 19], [27, 24], [31, 24]].forEach(([x, y]) => { if (g.get(x, y) === 's' || g.get(x, y) === '.') g.set(x, y, m.r() < .5 ? 'u' : 'v'); }); [[31, 21], [36, 21], [20, 21], [12, 21], [44, 21]].forEach(([x, y]) => { if (g.get(x, y) === 's') g.set(x, y, 'z'); }); [[27, 20], [30, 20]].forEach(([x, y]) => { if (g.get(x, y) === 's') g.set(x, y, 'l'); }); g.set(33, 22, 'c'); g.set(22, 22, 'h');
  forest(m, 'T', .035, 2); g.scatter('u', .01, m.r, (x, y, c) => c === '.' && !m.keep.has(x + ',' + y) && g.near(x, y, 'B', 2));
})();

/* ================= SUNKEN CRYPT (hidden) 24 x 20 ================= */
(() => {
  const m = maps.crypt = new Map_('crypt', 'The Sunken Crypt', 24, 20, '#', { pal: 'crypt', light: 'cave', ambient: ['dust'], kind: 'hidden', wm: { x: 40, y: 88 } }), g = m.g;
  g.rect(2, 2, 20, 16, 'k'); g.rect(4, 4, 16, 12, '_'); g.rect(11, 14, 2, 5, '_'); [[6, 6], [17, 6], [6, 13], [17, 13]].forEach(([x, y]) => g.set(x, y, 'i')); [[4, 3], [19, 3], [4, 16], [19, 16]].forEach(([x, y]) => g.set(x, y, 'Z'));
  g.rect(9, 8, 6, 3, 'r'); g.set(11, 6, 'S'); g.set(12, 6, 'S'); g.set(12, 19, 'd'); m.spawn = [12, 18];
  m.inner(12, 19, 's', 'Port Castling', 'port', [50, 9]); m.stone('stone-crypt', 'Crypt Waystone', 12, 15);
  m.npc('ghost', 12, 10); m.chest('ch-crypt', 18, 4, { need: { skill: 'memory', level: 55 }, gold: 100, text: 'A mist-grey cloak lies folded in the chest.' });
})();

/* ================= THE KING'S ROAD 30 x 64 ================= */
(() => {
  const m = maps['road-n'] = new Map_('road-n', "The King's Road", 30, 64, '.', { pal: 'highland', ambient: ['crows', 'butterflies'], kind: 'road', wm: { x: 50, y: 32 } }), g = m.g;
  patches(m, ',', 8, 2, 2); g.treeBorder('P', 2, 4, m.r); patches(m, 'P', 8, 3, 3);
  g.rect(7, 37, 15, 13, 'P', '.,m');   // dense pines: the vine shortcut is a corridor
  g.scatter('R', .08, m.r, (x, y, c) => c === 'P' && x > 7 && x < 21 && y > 37 && y < 49); g.scatter('D', .07, m.r, (x, y, c) => c === 'P' && x > 7 && x < 21 && y > 37 && y < 49);
  g.stroke([[14, 63], [14, 50], [22, 50], [22, 36], [6, 36], [6, 22], [14, 22], [14, 0]], '+', 1, '.,mPTxRD');
  g.stroke([[14, 50], [14, 36]], '=', 1, '.,mPTxRD'); m.gate('g-vines-n', 'vines', [[14, 43]], 'Overgrown shortcut', { dir: 'v', hint: 'Vines cover the straight trail. The road takes a big detour.' });
  g.rect(18, 22, 7, 6, '.', 'P'); g.ring(18, 22, 7, 6, '#', 1); g.rect(19, 23, 5, 4, '_'); g.set(21, 27, '_'); g.set(21, 28, '='); g.stroke([[21, 28], [21, 30], [22, 30], [22, 36]], '=', 1, '.,mPT'); g.set(20, 22, '_'); g.set(22, 22, '#');
  m.spawn = [14, 62]; m.exit(14, 63, 's', 'Pawnford', 'town', [28, 1]); m.exit(14, 0, 'n', "Bishop's Keep", 'keep', [28, 38]);
  m.stone('stone-kings', "King's Road Waystone", 16, 30); m.sign(15, 61, "North: Bishop's Keep, a long road.\nA straight trail through the vines saves a lot of walking ({g-vines-n}).", 'Signpost').sign(15, 2, "North: Bishop's Keep.", 'Signpost');
  m.npc('lyra', 10, 40, { wander: 3 }); m.chest('ch-tower', 21, 25, { need: { skill: 'evaluation', level: 35 }, gold: 60, text: 'An old watchman left his savings in the tower.' });
  forest(m, 'P', .06, 2);
})();

/* ================= BISHOP'S KEEP 56 x 40 ================= */
(() => {
  const m = maps.keep = new Map_('keep', "Bishop's Keep", 56, 40, '.', { pal: 'keep', ambient: ['crows', 'dust'], kind: 'region', wm: { x: 50, y: 14 } }), g = m.g;
  g.rect(0, 0, 56, 40, 'T'); g.rect(3, 1, 50, 38, '.'); g.rect(4, 2, 48, 36, '#');   // outer wall
  g.rect(5, 3, 46, 34, '.');
  // every floor is a chessboard: the Black Bishop only walks on the dark squares, so the light squares stay dim until he falls (chapter 8)
  g.rect(5, 22, 46, 15, '%'); g.rect(5, 11, 46, 10, '%'); g.rect(5, 3, 46, 7, '%');
  // curtain wall with the portcullis (y 21) and the throne wall (y 10)
  g.rect(5, 21, 46, 1, '#'); g.rect(5, 10, 46, 1, '#'); g.rect(27, 21, 2, 1, '_'); g.rect(27, 10, 2, 1, '_');
  m.gate('g-portcullis', 'gate', [[27, 21], [28, 21]], 'The Keep Portcullis', { dir: 'h', hint: 'An iron portcullis, locked by the library wardens. They only raise it for those with a scholar\'s mind.' });
  m.gate('g-throne', 'rune', [[27, 10], [28, 10]], 'Throne Room Rune Door', { dir: 'h', look: 'throne', hint: 'A rune door stands before the throne room. It judges those who try to pass.' });
  // inner ward buildings and the throne room
  g.building(8, 13, 7, 4, 11); g.building(42, 13, 7, 4, 45); g.rect(26, 3, 4, 7, 'r'); g.rect(27, 11, 2, 10, 'r', '%');
  [[24, 4], [31, 4], [24, 8], [31, 8]].forEach(([x, y]) => g.set(x, y, 'i')); [[22, 3], [33, 3]].forEach(([x, y]) => g.set(x, y, 'A'));
  [[8, 3], [47, 3], [8, 8], [47, 8]].forEach(([x, y]) => g.set(x, y, 'Z'));
  g.rect(11, 18, 35, 2, '_');   // a stone avenue across the ward
  // courtyard: gardens, fountain, hedges
  g.rect(8, 25, 8, 6, ',', '%'); g.ring(7, 24, 10, 8, 'H', 1, '%,'); g.set(11, 24, '%'); g.rect(40, 25, 8, 6, ',', '%'); g.ring(39, 24, 10, 8, 'H', 1, '%,'); g.set(43, 24, '%');
  g.set(28, 28, 'W');
  // bishop lanes: inlaid paths that only run on the diagonal (a staircase two tiles wide). They make a diamond round the fountain with a gap at each corner (a lamp or a statue stands there)
  const lane = (x, y, dx, dy, n) => { for (let i = 0; i < n; i++) { g.set(x + dx * i, y + dy * i, 'E'); g.set(x + dx * (i + 1), y + dy * i, 'E'); } };
  lane(27, 23, -1, 1, 5); lane(22, 29, 1, 1, 5); lane(29, 33, 1, -1, 5); lane(34, 27, -1, -1, 5);
  // vault: a hidden gap in the west wall of the ward
  g.rect(6, 11, 3, 3, '_'); g.rect(5, 11, 1, 3, '#'); g.set(6, 14, '#'); g.set(7, 14, '#'); g.set(9, 11, '#'); g.set(9, 13, '#'); g.set(9, 12, 'R'); m.gate('g-vault', 'hidden', [[9, 12]], 'A crack in the wall', { hint: 'The wall by the library looks wrong. A stone is out of place.' });
  m.spawn = [28, 36]; g.set(28, 37, '_'); g.set(28, 38, '_'); g.set(28, 39, '_'); g.set(27, 38, '#'); g.set(29, 38, '#');
  m.exit(28, 39, 's', 'The Kings Road', 'road-n', [14, 1]);
  m.door(11, 16, { label: 'Keep Library', tools: ['books', 'courses'], interior: 'library' }).door(45, 16, { label: 'War Room', tools: ['review', 'challenges'], interior: 'war' });
  // statues are chess pieces: rooks guard the ward, bishops stand at the corners of the bishop lanes
  [[24, 12], [32, 12], [24, 19], [32, 19]].forEach(([x, y]) => g.set(x, y, 'j')); [[22, 28], [34, 28], [19, 23], [37, 23], [19, 34], [37, 34]].forEach(([x, y]) => g.set(x, y, 'g'));
  // keep lamps: dark until the Black Bishop falls (chapter 8), then lit. The braziers burn all the time.
  [[28, 33], [28, 23], [18, 27], [38, 27], [18, 33], [38, 33], [13, 20], [43, 20]].forEach(([x, y]) => g.set(x, y, 'L'));
  [[16, 18], [40, 18], [20, 12], [36, 12], [14, 33], [42, 33]].forEach(([x, y]) => { if (g.get(x, y) === '_' || g.get(x, y) === '%') g.set(x, y, 'Z'); });
  for (let x = 6; x < 50; x += 5) { [[x, 4], [x, 36]].forEach(([X, Y]) => { if (g.get(X, Y) === '%') g.set(X, Y, m.r() < .5 ? 'u' : 'v'); }); }
  m.stone('stone-keep', 'Keep Waystone', 24, 34); m.stone('stone-ward', 'Inner Ward Waystone', 28, 14);
  m.sign(29, 36, "Bishop's Keep.\nThe floor is a chessboard and the stone lanes only run on the diagonal, like a bishop. The portcullis ahead opens for {g-portcullis}. The throne room rune door opens for {g-throne}.", 'Signpost');
  m.npc('castellan', 21, 15, { wander: 2 }).npc('guard', 30, 25).npc('librarian', 15, 15).npc('darkbishop', 28, 4);
  m.duel('duel-keep-1', 'Courtyard table', 'structure', 19, 30).duel('duel-keep-2', 'Ward table', 'structure', 36, 16);
  m.duelist('duel-keep-1', 'hild').duelist('duel-keep-2', 'edric');
  m.chest('ch-keepgarden', 12, 28, { need: { skill: 'structure', level: 45 }, gold: 80, text: 'The gardener hid his savings in the hedge roots.' }); m.chest('ch-vault', 7, 12, { need: { skill: 'study', level: 60 }, gold: 150, text: 'The keep treasury, forgotten behind the library wall.' });
})();

/* ================= ZUGZWANG PASS 26 x 60 ================= */
(() => {
  const m = maps.pass = new Map_('pass', 'Zugzwang Pass', 26, 60, '^', { pal: 'mountain', ambient: ['snow', 'crows'], kind: 'road', wm: { x: 82, y: 28 } }), g = m.g;
  g.rect(3, 0, 20, 60, '*'); patches(m, 'P', 0, 1, 1);
  // the pass narrows going up, like an endgame with fewer and fewer moves: a wide valley at the foot, a tight neck at the top
  const half = y => y >= 50 ? 9 : y >= 40 ? 8 : y >= 33 ? 6 : y >= 22 ? 5 : y >= 8 ? 3 : 2;
  for (let y = 0; y < 60; y++) for (let x = 0; x < 26; x++) if (Math.abs(x - 13) > half(y)) g.set(x, y, '^'); g.scatter('P', .12, m.r, (x, y, c) => c === '*' && x > 3 && x < 22); g.scatter('^', .08, m.r, (x, y, c) => c === '*');
  g.stroke([[13, 59], [13, 50], [7, 50], [7, 40], [13, 40], [13, 0]], '=', 1, '*P^');
  g.rect(3, 30, 20, 3, '~'); g.rect(13, 30, 1, 3, '~'); m.gate('g-rope', 'bridge', [[13, 30], [13, 31], [13, 32]], 'Rope Bridge', { dir: 'v', hint: 'The rope bridge over the gorge is old and frayed. Count every step.' });
  g.rect(3, 16, 20, 5, '^'); g.rect(11, 17, 5, 3, 'I'); g.rect(13, 16, 1, 5, 'I'); g.stroke([[13, 24], [13, 4]], '=', 1, '*P^I');
  m.gate('g-ice', 'ice', [[13, 18], [13, 19]], 'Ice Ledge', { dir: 'v', hint: 'The ledge is slick blue ice. A careless step ends badly.' });
  g.set(11, 11, 'p'); g.set(15, 11, 'K');   // a lone king and pawn frozen at the top of the pass: the oldest ending, and almost all that is left on the board
  m.duel('duel-pass-1', 'Foot of the Pass table', 'endgame', 9, 54);
  m.duelist('duel-pass-1', 'orrin');
  g.rect(18, 24, 4, 4, '*', '^P'); g.rect(17, 24, 1, 4, '*');
  m.spawn = [13, 58]; m.exit(13, 59, 's', 'Greenfile Woods', 'woods', [52, 1]); m.exit(13, 0, 'n', 'Mount Zugzwang', 'summit', [21, 32]);
  m.stone('stone-pass', 'Pass Waystone', 10, 44); m.stone('stone-ledge', 'Gorge Waystone', 13, 28);
  m.sign(12, 56, 'Zugzwang Pass.\nThe valley narrows with every step, like an endgame with fewer moves each turn. The rope bridge needs {g-rope}. The ice ledge beyond needs {g-ice}.', 'Signpost');
  m.chest('ch-pass', 20, 26, { need: { skill: 'calculation', level: 50 }, gold: 120, text: 'A chest of an old surveyor: an abacus carved into a staff.' });
  g.blob(7, 22, 3, 2, 'I', m.r, '*'); g.blob(19, 40, 3, 2, 'I', m.r, '*'); g.scatter('D', .015, m.r, (x, y, c) => c === '*' && !m.keep.has(x + ',' + y) && !g.near(x, y, '=dI_', 1)); g.scatter('R', .015, m.r, (x, y, c) => c === '*' && !m.keep.has(x + ',' + y) && !g.near(x, y, '=dI_', 1));
})();

/* ================= MOUNT ZUGZWANG 44 x 34 ================= */
(() => {
  const m = maps.summit = new Map_('summit', 'Mount Zugzwang', 44, 34, '^', { pal: 'mountain', ambient: ['snow', 'crows'], kind: 'region', wm: { x: 84, y: 10 } }), g = m.g;
  g.rect(2, 2, 40, 31, '*'); g.scatter('P', .09, m.r, (x, y, c) => c === '*'); g.scatter('^', .03, m.r, (x, y, c) => c === '*');
  g.stroke([[21, 33], [21, 24], [10, 24], [10, 22]], '=', 1, '*P^'); g.stroke([[21, 24], [32, 24], [32, 18], [21, 18], [21, 12]], '=', 1, '*P^'); g.stroke([[36, 24], [32, 24]], '=', 1, '*P^');
  g.building(6, 17, 6, 4, 8); g.stroke([[8, 21], [8, 24]], '=', 1, '*P^');
  // the Grey King's arena
  g.rect(14, 1, 15, 9, '^'); g.rect(15, 2, 13, 7, '%'); g.set(21, 9, '_'); g.set(21, 10, '='); g.set(21, 11, '=');   // the hall floor is a board with one king on it
  m.gate('g-greyrune', 'rune', [[21, 9]], 'The Endgame Door', { dir: 'h', look: 'kp', hint: 'A rune door seals the Grey King\'s hall. It opens for those who can convert any advantage.' });
  [[16, 2], [26, 2], [16, 8], [26, 8]].forEach(([x, y]) => g.set(x, y, 'Z'));
  // hermit cave (hidden)
  g.rect(38, 11, 5, 4, '^'); g.set(40, 13, 'd'); g.set(40, 14, 'R'); g.stroke([[40, 15], [40, 20], [36, 20], [36, 24]], '=', 1, '*P^');
  m.gate('g-hermit', 'hidden', [[40, 14]], 'A suspicious rockfall', { hint: 'A pile of rocks against the cliff. Odd, with the wind that blows through it.' });
  m.spawn = [21, 31]; m.exit(21, 33, 's', 'Zugzwang Pass', 'pass', [13, 1]); m.inner(40, 13, 'n', "Oda's Cave", 'hermit', [10, 12]);
  m.door(8, 20, { label: 'Monastery', tools: ['puzzles', 'smart', 'rush'], interior: 'monastery' });
  m.duel('duel-summit-1', 'Monastery table', 'endgame', 26, 28);
  m.duelist('duel-summit-1', 'cael');
  m.stone('stone-summit', 'Summit Waystone', 14, 25); m.sign(22, 31, 'Mount Zugzwang.\nThe Grey King waits behind the Endgame Door ({g-greyrune}).', 'Signpost');
  m.chest('ch-summit', 36, 28, { need: { skill: 'tactics', level: 60 }, gold: 140, text: 'A frozen chest of old tournament prizes.' }); m.npc('monk', 11, 23, { wander: 2 }).npc('warden', 28, 20, { wander: 3 }).npc('hermit', 35, 23).npc('greyking', 21, 4);
  g.blob(30, 28, 4, 2, 'I', m.r, '*'); g.blob(8, 8, 3, 2, 'I', m.r, '*'); g.scatter('D', .012, m.r, (x, y, c) => c === '*' && !m.keep.has(x + ',' + y) && !g.near(x, y, '=dI_', 1)); g.scatter('R', .012, m.r, (x, y, c) => c === '*' && !m.keep.has(x + ',' + y) && !g.near(x, y, '=dI_', 1));
})();

/* ================= HERMIT'S CAVE (hidden) 20 x 14 ================= */
(() => {
  const m = maps.hermit = new Map_('hermit', "Oda's Cave", 20, 14, '#', { pal: 'crypt', light: 'cave', ambient: ['dust'], kind: 'hidden', wm: { x: 94, y: 16 } }), g = m.g;
  g.rect(2, 2, 16, 10, 'k'); g.rect(3, 3, 14, 8, '_'); g.set(10, 13, 'd'); g.set(10, 12, 'k'); g.set(5, 4, 'Z'); g.set(14, 4, 'Z'); g.set(7, 8, 'q'); g.set(13, 7, 'q');
  m.spawn = [10, 12]; m.inner(10, 13, 's', 'Mount Zugzwang', 'summit', [40, 14]); m.stone('stone-hermit', 'Cave Waystone', 5, 10);
  m.chest('ch-hermit', 15, 4, { need: { skill: 'conversion', level: 55 }, gold: 150, text: 'A board of black stone, still warm. It glows like embers.' });
})();

/* ---------- lock words: {g-id} / {ch-id} in text -> "Vision 35" ---------- */
const lockWords = () => { const L = {}; Object.values(maps).forEach(m => { m.gates.forEach(g => { L[g.id] = RW.needText(g.need); }); m.chests.forEach(c => { if (c.need) L[c.id] = RW.needText(c.need); }); }); return L; };
function fillTexts() {
  const L = lockWords(), fill = t => t.replace(/\{([\w-]+)\}/g, (a, id) => { if (!L[id]) throw new Error('unknown lock ' + id + ' in: ' + t.slice(0, 50)); return L[id]; });
  Object.values(maps).forEach(m => { m.signs.forEach(x => { x.text = fill(x.text); }); m.npcs.forEach(n => { n.lines = n.lines.map(fill); if (n.quest && n.quest.ask) n.quest.ask = fill(n.quest.ask); }); });
}
fillTexts();

/* ---------- validation: every door, npc, chest, stone and sign can be reached with every gate open ---------- */
function validate() {
  let bad = 0; const err = (...a) => { bad++; console.error('MAP ERROR', ...a); };
  Object.entries(maps).forEach(([k, m]) => {
    const g = m.g, blocked = new Set([].concat(m.npcs.map(n => n.x + ',' + n.y), m.chests.map(c => c.x + ',' + c.y), m.stones.map(s => s.x + ',' + s.y), m.signs.map(s => s.x + ',' + s.y), m.duels.map(d => d.x + ',' + d.y)));   // a duelist will stand on each seat: reach it as if somebody did
    const gateCells = new Set(); m.gates.forEach(gt => gt.cells.forEach(([x, y]) => gateCells.add(x + ',' + y)));
    const ok = (x, y) => g.in(x, y) && (WALK.has(g.get(x, y)) || gateCells.has(x + ',' + y)) && !blocked.has(x + ',' + y);
    const seen = new Set([m.spawn.join(',')]); let q = [m.spawn];
    if (!ok(m.spawn[0], m.spawn[1])) err(k, 'spawn not walkable');
    while (q.length) { const n = []; q.forEach(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const X = x + dx, Y = y + dy, s = X + ',' + Y; if (!seen.has(s) && ok(X, Y)) { seen.add(s); n.push([X, Y]); } })); q = n; }
    const reach = (x, y) => seen.has(x + ',' + y), adj = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => reach(x + dx, y + dy));
    m.doors.forEach(d => { if (!reach(d.x, d.y)) err(k, 'door unreachable', d.label); });
    m.npcs.forEach(n => { if (!adj(n.x, n.y)) err(k, 'npc unreachable', n.id); });
    m.chests.forEach(c => { if (!adj(c.x, c.y)) err(k, 'chest unreachable', c.id); }); m.stones.forEach(s => { if (!adj(s.x, s.y)) err(k, 'stone unreachable', s.id); }); m.signs.forEach(s => { if (!adj(s.x, s.y)) err(k, 'sign unreachable', s.text.slice(0, 20)); });
    m.npcs.forEach(n => { if (!WALK.has(g.get(n.x, n.y))) err(k, 'npc on a wall', n.id); });
    m.duels.forEach(d => { if (g.get(d.tx, d.ty) !== 'U') err(k, 'duel table missing', d.id); if (!WALK.has(g.get(d.x, d.y))) err(k, 'duel seat on a wall', d.id); if (!adj(d.x, d.y)) err(k, 'duel seat unreachable', d.id); });
  });
  // a skill number typed into a sign or a line must be a real gate or chest lock
  const locks = new Set(Object.values(lockWords())), re = new RegExp('(?:' + RW.SKILLS.map(RW.skillName).join('|') + ') \\d+', 'g');
  Object.entries(maps).forEach(([k, m]) => m.signs.map(x => x.text).concat(...m.npcs.map(n => n.lines.concat(n.quest ? [n.quest.text, n.quest.ask || ''] : []))).forEach(t => (t.match(re) || []).forEach(x => { if (!locks.has(x)) err(k, 'text names a lock that is not on any map:', x); })));
  Object.values(NPCS).forEach(n => { if (!Object.values(maps).some(m => m.npcs.some(x => x.id === n.id))) console.warn('npc not placed:', n.id); });
  return bad;
}


/* ---------- write ---------- */
if (require.main === module) {
  const bad = validate();
  if (bad) { console.error(bad + ' problems: nothing written'); process.exit(1); }
  const out = path.join(DIR, 'maps');
  Object.entries(maps).forEach(([k, m]) => { const f = path.join(out, k + '.json'); try { fs.chmodSync(f, 0o644); } catch (e) { } fs.writeFileSync(f, JSON.stringify(m.json()) + '\n'); });
  console.log('maps: ' + Object.keys(maps).join(', '));
  require('./sync-maps.js');
}
module.exports = { maps, validate, NPCS };
