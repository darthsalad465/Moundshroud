// rpg-art.js: the RPG's pixel art, all drawn in code (no image files, so it is free to use). Sets window.RpgArt. Load before rpg-town.js.
// Everything is drawn at 16x16 pixels per tile on a small canvas that the page scales up with image-rendering: pixelated. Each tile / sprite is drawn once and cached.
//   ground(g, m, x, y, X, Y, frame)  ground layer of map tile (x, y) at pixel X, Y (water animates with frame)
//   object(g, m, x, y, X, Y)         tall things drawn after the ground and before people (tree tops, pines, pillars, wells, bushes, rocks); true if it drew one
//   person(g, look, dir, step, X, Y, gear)  a 16x20 person (feet at Y + 16); look = LOOKS id or an object; dir 'down'|'up'|'left'|'right'; step 0 stand, 1/2 walk; gear = { hat, cloak, staff, board } gear objects (RpgWorld.GEAR)
//   setStory(m, st) / lightOf(m): what the story changes in the pictures (st = RpgWorld.storyArt(hero): the ghost ship, the stolen chess sets, the keep lamps, the snow). jobOf(m, x, y): the job of a building (roof colour and sign).
//   LOOKS: palettes and headgear for every NPC look id. BODY: the hand-drawn body pixel rows (tools/rpg-art-test.js checks their sizes).
(function (root) {
  const P = 16, cache = new Map();
  const mk = (w, h) => { const c = root.document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const cached = (key, w, h, draw) => { let c = cache.get(key); if (!c) { c = mk(w, h); const g = c.getContext('2d'); draw(g); cache.set(key, c); } return c; };
  // seeded random per tile, so the same tile always looks the same
  const rng = s => { s = (Math.abs(s | 0) % 2147483646) + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };
  const hash = (x, y, k) => ((x * 73856093) ^ (y * 19349663) ^ ((k || 0) * 83492791)) >>> 0;
  const px = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w || 1, h || 1); };
  const speck = (g, r, n, cols, x0, y0, w, h) => { for (let i = 0; i < n; i++) px(g, cols[Math.floor(r() * cols.length)], x0 + Math.floor(r() * w), y0 + Math.floor(r() * h)); };

  /* ---------- palette ---------- */
  const C = {
    grass: ['#5c9e3d', '#4d8c33', '#71b34c', '#3f7a2b', '#86c45a'], path: ['#d4b07a', '#b8925a', '#e4c690', '#a07c48'], sand: ['#e9d59c', '#d6bd80', '#f5e6b8', '#c8ac6e'],
    water: ['#3a76c4', '#2f62a8', '#5c98dc', '#a8d4f6', '#e4f2fc'], plank: ['#a8723a', '#7c5028', '#c08a4c', '#4a2e16'], stone: ['#b4aa96', '#968c7a', '#cac2ae', '#7a7262'],
    wall: ['#76748a', '#4e4c60', '#94929e', '#33313f', '#b4b2c0'], rock: ['#8a8494', '#666070', '#aaa4b4', '#4a4454', '#c8c2d0'], snow: ['#eaf0f8', '#d2dcec', '#ffffff', '#b8c6dc'],
    leaf: ['#1e4a22', '#2d7034', '#3f9444', '#68b858'], pine: ['#173a2a', '#225238', '#2f6c48', '#4a8c62'], trunk: ['#5c3a1e', '#7a4e28', '#3c2410'],
    roofs: [['#b4483a', '#8c3428', '#d0684e'], ['#3e64ac', '#2c4a84', '#5e84c8'], ['#4e8a48', '#386a34', '#6eaa60'], ['#7c4c96', '#5c3474', '#9c6cb4'], ['#9a6436', '#744824', '#b8844e']],
    plaster: ['#eadfc4', '#cfc1a0', '#f6eedc'], timber: ['#6a462a', '#4c301a'], glass: ['#7cc0e8', '#b8e0f6', '#3a6a8c'], door: ['#7a4824', '#5a3218', '#9a6434', '#f2c230'],
    carpet: ['#a8283a', '#801c2c', '#d8b040'], fence: ['#a07040', '#6c4826', '#c89660'], outline: '#241a1e', shadow: 'rgba(0,0,0,.25)'
  };
  const BASE = Object.assign({}, C);
  const PALS = {
    meadow: {},
    forest: { grass: ['#3a7234', '#306530', '#47863f', '#27552a', '#559a4c'], leaf: ['#0f2f19', '#1b4f26', '#296e31', '#489044'], path: ['#b49668', '#967a4e', '#c8ac7c', '#80663c'] },
    grove: { grass: ['#3a8a62', '#2e7a54', '#4aa072', '#246a46', '#5ab884'], leaf: ['#14503c', '#1f7a56', '#2e9a6c', '#58c890'], water: ['#3a9ac4', '#2e82aa', '#5cbce0', '#b0ecf8', '#e8fcff'], path: ['#a8a078', '#8a8260', '#bcb48c', '#746c4c'] },
    coast: { grass: ['#7ca84a', '#6c9842', '#8eba5a', '#5a8430', '#9eca6a'], path: ['#dcc08a', '#c0a470', '#ecd6a4', '#a88c58'], water: ['#2a8cc4', '#2276a8', '#50b2de', '#a4e2f6', '#e6f8fc'], leaf: ['#2a5a2a', '#3c8038', '#52a04a', '#7ac868'] },
    highland: { grass: ['#6c8e4e', '#5e8044', '#7ca05c', '#4e7038', '#8cb06a'], path: ['#c0b090', '#a09070', '#d4c4a4', '#887858'], pine: ['#1a3a30', '#26523e', '#346c50', '#4e8c6a'] },
    keep: { grass: ['#5a8250', '#4e7446', '#6a925e', '#3e6438', '#7aa46c'], stone: ['#b0a8a0', '#908880', '#c6beb4', '#706862'], wall: ['#72707e', '#4c4a58', '#8c8a98', '#2e2c3a', '#aeacbc'] },
    mountain: { rock: ['#7e7a8c', '#5e5a6c', '#a0a0b4', '#403c50', '#d0d4e4'], snow: ['#f0f4fc', '#d8e2f2', '#ffffff', '#b8c8e0'], pine: ['#14342a', '#1e4a38', '#2c6248', '#46826a'], path: ['#b8a888', '#9c8c6e', '#ccbea0', '#847458'] },
    crypt: { stone: ['#6a6478', '#58526a', '#7e7890', '#403a50'], wall: ['#4a4658', '#34303f', '#5e5a70', '#1e1a28', '#78748c'], carpet: ['#6a2a4a', '#4a1c34', '#a88a50'] }
  };
  let curPal = 'meadow';
  const usePal = name => { name = PALS[name] ? name : 'meadow'; if (name !== curPal) { Object.assign(C, BASE, PALS[name]); curPal = name; } return name; };
  // the tile name at (x, y); the story can show a tile as another (m._alias, set by setStory): the ghost ship as plain water once it is gone
  const kind = (m, x, y) => { if (x < 0 || y < 0 || x >= m.w || y >= m.h) return null; const nm = (m.legend[m.rows[y][x]] || {}).name || 'grass'; return (m._alias && m._alias[nm]) || nm; };
  // st = { sets, ship, lit, snow } from RpgWorld.storyArt. true when the pictures changed (the layer and light caches are keyed by m._sk)
  const setStory = (m, st) => {
    st = st || {}; const key = ['sets', 'ship', 'lit', 'snow'].map(k => st[k] ? 1 : 0).join(''); if (m._sk === key) return false;
    m._sk = key; m._st = { sets: !!st.sets, ship: !!st.ship, lit: !!st.lit, snow: !!st.snow }; m._alias = {}; if (!m._st.ship) m._alias.ghostship = 'water'; if (!m._st.sets) m._alias.chessset = 'crate'; m._lights = null; return true;
  };
  // the keep sits in shadow until the Black Bishop falls
  const lightOf = m => m.light === 'day' && m.pal === 'keep' && m._st && !m._st.lit ? 'gloom' : m.light;
  const same = (m, x, y, names) => names.includes(kind(m, x, y));

  /* ---------- ground tiles: (g, r = seeded random, ctx) on a 16x16 canvas ---------- */
  const grass = (g, r, flowers, t) => {
    const v = t ? hash(t.x >> 2, t.y >> 2, 21) % 5 : 2, A = v === 0 ? 2 : v === 1 ? 1 : 0;   // big soft patches of lighter and darker grass
    px(g, C.grass[A], 0, 0, P, P); speck(g, r, 16, [C.grass[(A + 1) % 3], C.grass[A], C.grass[1]], 0, 0, P, P);
    for (let i = 0; i < 3; i++) { const x = 1 + Math.floor(r() * 13), y = 2 + Math.floor(r() * 12); px(g, C.grass[3], x, y); px(g, C.grass[3], x + 2, y); px(g, C.grass[4], x + 1, y - 1); }
    if (t && !flowers) { const q = r(); if (q < .07) { const x = 2 + Math.floor(r() * 11), y = 3 + Math.floor(r() * 10); px(g, '#a8a090', x, y, 2, 1); px(g, '#78726a', x, y + 1, 2, 1); } else if (q < .11) { const x = 3 + Math.floor(r() * 9), y = 4 + Math.floor(r() * 8); px(g, C.grass[4], x, y); px(g, C.grass[4], x + 1, y); px(g, C.grass[4], x, y + 1); px(g, C.grass[3], x + 1, y + 1); } }
    if (flowers) { const cols = [['#f4f4f4', '#f2d040'], ['#e8506a', '#f8e070'], ['#f2d040', '#c8682a'], ['#8aa8f0', '#ffffff']]; for (let i = 0; i < 3; i++) { const [p, c] = cols[Math.floor(r() * cols.length)], x = 2 + Math.floor(r() * 11), y = 2 + Math.floor(r() * 11); px(g, p, x - 1, y); px(g, p, x + 1, y); px(g, p, x, y - 1); px(g, p, x, y + 1); px(g, c, x, y); } }
  };
  const edges = (g, m, x, y, names, col, w) => { w = w || 1; if (!same(m, x, y - 1, names)) px(g, col, 0, 0, P, w); if (!same(m, x, y + 1, names)) px(g, col, 0, P - w, P, w); if (!same(m, x - 1, y, names)) px(g, col, 0, 0, w, P); if (!same(m, x + 1, y, names)) px(g, col, P - w, 0, w, P); };
  const WALKWAY = ['path', 'door', 'planks'];
  const GROUND = {
    grass: (g, r, t) => grass(g, r, false, t),
    flowers: (g, r, t) => grass(g, r, true, t),
    path: (g, r, t) => {
      px(g, C.path[0], 0, 0, P, P); speck(g, r, 16, [C.path[1], C.path[2]], 0, 0, P, P);
      for (let i = 0; i < 3; i++) { const x = Math.floor(r() * 14), y = Math.floor(r() * 14); px(g, C.path[3], x, y + 1, 2, 1); px(g, C.path[2], x, y, 2, 1); }
      // grass fringe where the path meets grass
      const fr = (side) => { for (let i = 0; i < P; i += 1) { if (r() < .55) { const d = 1 + Math.floor(r() * 2); if (side === 'n') px(g, C.grass[i % 3 ? 0 : 1], i, 0, 1, d); if (side === 's') px(g, C.grass[i % 3 ? 0 : 1], i, P - d, 1, d); if (side === 'w') px(g, C.grass[i % 3 ? 0 : 1], 0, i, d, 1); if (side === 'e') px(g, C.grass[i % 3 ? 0 : 1], P - d, i, d, 1); } } };
      const isG = (dx, dy) => same(t.m, t.x + dx, t.y + dy, ['grass', 'flowers', 'tree', 'bush', 'fence', 'well']);
      if (isG(0, -1)) fr('n'); if (isG(0, 1)) fr('s'); if (isG(-1, 0)) fr('w'); if (isG(1, 0)) fr('e');
    },
    sand: (g, r) => { px(g, C.sand[0], 0, 0, P, P); speck(g, r, 18, [C.sand[1], C.sand[2], C.sand[3]], 0, 0, P, P); if (r() < .3) { const x = 3 + Math.floor(r() * 9), y = 3 + Math.floor(r() * 9); px(g, '#f4f0e8', x, y, 2, 1); px(g, '#d8a890', x, y + 1, 2, 1); } },
    snow: (g, r) => { px(g, C.snow[0], 0, 0, P, P); speck(g, r, 12, [C.snow[1], C.snow[2]], 0, 0, P, P); for (let i = 0; i < 2; i++) { const x = Math.floor(r() * 12), y = Math.floor(r() * 15); px(g, C.snow[1], x, y, 4, 1); } },
    stone: (g, r) => {
      px(g, C.stone[0], 0, 0, P, P);
      for (let by = 0; by < 2; by++) for (let bx = 0; bx < 2; bx++) { const X = bx * 8, Y = by * 8; px(g, C.stone[2], X + 1, Y + 1, 6, 1); px(g, C.stone[1], X + 1, Y + 6, 6, 1); speck(g, r, 3, [C.stone[1], C.stone[2]], X + 1, Y + 2, 6, 4); }
      px(g, C.stone[3], 0, 7, P, 1); px(g, C.stone[3], 7, 0, 1, P); px(g, C.stone[3], 0, 15, P, 1); px(g, C.stone[3], 15, 0, 1, P);
    },
    carpet: (g, r, t) => {
      GROUND.stone(g, r, t); px(g, C.carpet[0], 2, 0, 12, P); speck(g, r, 6, [C.carpet[1]], 3, 0, 10, P);
      px(g, C.carpet[2], 2, 0, 1, P); px(g, C.carpet[2], 13, 0, 1, P); for (let y = 2; y < P; y += 4) { px(g, C.carpet[2], 7, y, 2, 1); px(g, C.carpet[2], 6, y + 1, 4, 1); px(g, C.carpet[2], 7, y + 2, 2, 1); }
      if (!same(t.m, t.x, t.y - 1, ['carpet'])) px(g, C.carpet[2], 2, 0, 12, 1); if (!same(t.m, t.x, t.y + 1, ['carpet'])) px(g, C.carpet[2], 2, 15, 12, 1);
    },
    planks: (g, r, t) => {
      const wet = (dx, dy) => same(t.m, t.x + dx, t.y + dy, ['water']);
      px(g, C.plank[0], 0, 0, P, P);
      const vert = same(t.m, t.x, t.y - 1, ['planks']) && same(t.m, t.x, t.y + 1, ['planks']) && !(same(t.m, t.x - 1, t.y, ['planks']) && same(t.m, t.x + 1, t.y, ['planks']) && false);
      for (let i = 0; i < 4; i++) {
        const o = i * 4;
        if (vert) { px(g, C.plank[1], o, 0, 1, P); px(g, C.plank[2], o + 1, 0, 1, P); px(g, C.plank[3], o + 2, 3 + (i % 2) * 6, 1, 1); px(g, C.plank[1], o + 1, 8 + (i % 2) * 4 - 4, 3, 1); }
        else { px(g, C.plank[1], 0, o, P, 1); px(g, C.plank[2], 0, o + 1, P, 1); px(g, C.plank[3], 3 + (i % 2) * 6, o + 2, 1, 1); px(g, C.plank[1], 8 + (i % 2) * 4 - 4, o + 1, 1, 3); }
      }
      if (wet(0, 1)) { px(g, C.plank[3], 0, 14, P, 2); px(g, '#2a4a7a', 0, 15, P, 1); }
      if (wet(-1, 0)) px(g, C.plank[3], 0, 0, 1, P); if (wet(1, 0)) px(g, C.plank[3], 15, 0, 1, P);
      const pier = (t.m.deco || []).find(d => d.k === 'pier' && t.x >= d.x && t.x < d.x + d.w && t.y >= d.y && t.y < d.y + d.h); if (pier) paintPier(g, t.x - pier.x, t.y - pier.y, pier.w);
    },
    water: (g, r, t) => {
      px(g, C.water[0], 0, 0, P, P); speck(g, r, 8, [C.water[1]], 0, 0, P, P);
      const f = t.frame % 4;
      for (let i = 0; i < 3; i++) { const y = 3 + i * 5, x = ((hash(t.x, t.y + i, 3) % 12) + f * 2 + i * 3) % 14; px(g, C.water[2], x, y, 3, 1); px(g, C.water[3], x + 1, y, 1, 1); }
      const land = (dx, dy) => { const k = kind(t.m, t.x + dx, t.y + dy); return k && k !== 'water' && k !== 'planks' && k !== 'ghostship'; };
      const foam = f % 2 ? C.water[4] : C.water[3];
      if (land(0, -1)) { px(g, '#2a4e84', 0, 0, P, 2); px(g, foam, 0, 2, P, 1); }
      if (land(0, 1)) { px(g, foam, 0, 14, P, 1); px(g, C.water[3], 0, 15, P, 1); }
      if (land(-1, 0)) { px(g, foam, 0, 0, 1, P); px(g, C.water[2], 1, 0, 1, P); }
      if (land(1, 0)) { px(g, foam, 15, 0, 1, P); px(g, C.water[2], 14, 0, 1, P); }
    },
    rock: (g, r, t) => {
      const top = !same(t.m, t.x, t.y - 1, ['rock']), front = !same(t.m, t.x, t.y + 1, ['rock']);
      px(g, C.rock[0], 0, 0, P, P); speck(g, r, 10, [C.rock[1], C.rock[2]], 0, 0, P, P);
      if (r() < .6) { const x = 2 + Math.floor(r() * 9), y = 3 + Math.floor(r() * 7); px(g, C.rock[2], x, y, 4, 1); px(g, C.rock[2], x, y, 1, 2); px(g, C.rock[1], x + 1, y + 2, 4, 1); px(g, C.rock[1], x + 4, y + 1, 1, 2); }
      if (top) { px(g, C.snow[0], 0, 0, P, 3); for (let i = 0; i < P; i++) if (r() < .5) px(g, C.snow[0], i, 3, 1, 1 + Math.floor(r() * 2)); px(g, C.snow[2], 2, 1, 5, 1); }
      if (front) { px(g, C.rock[1], 0, 10, P, 6); for (let i = 1; i < P; i += 3) px(g, C.rock[3], i, 10 + (i % 2), 1, 6); px(g, C.rock[3], 0, 15, P, 1); }
    },
    wall: (g, r, t) => {
      const front = !same(t.m, t.x, t.y + 1, ['wall']);
      if (!front) {   // wall top: battlement walkway
        px(g, C.wall[1], 0, 0, P, P);
        for (let by = 0; by < 2; by++) for (let bx = 0; bx < 2; bx++) { const X = bx * 8, Y = by * 8; px(g, C.wall[0], X + 1, Y + 1, 6, 6); px(g, C.wall[2], X + 1, Y + 1, 6, 1); px(g, C.wall[3], X + 1, Y + 6, 6, 1); }
        speck(g, r, 6, [C.wall[1], C.wall[2]], 1, 1, 14, 14);
        if (!same(t.m, t.x, t.y - 1, ['wall'])) { px(g, C.wall[3], 0, 0, P, 1); px(g, C.wall[4], 0, 1, P, 1); }
        if (!same(t.m, t.x - 1, t.y, ['wall'])) { px(g, C.wall[3], 0, 0, 1, P); px(g, C.wall[4], 1, 0, 1, P); } if (!same(t.m, t.x + 1, t.y, ['wall'])) { px(g, C.wall[3], 15, 0, 1, P); px(g, C.wall[1], 14, 0, 1, P); }
        return;
      }
      px(g, C.wall[1], 0, 0, P, P);
      for (let row = 0; row < 4; row++) { const y = row * 4, off = row % 2 ? 4 : 0; for (let bx = -off; bx < P; bx += 8) { px(g, C.wall[0], bx + 1, y + 1, 6, 2); px(g, C.wall[2], bx + 1, y + 1, 6, 1); } }
      px(g, C.wall[3], 0, 14, P, 2);
      if (same(t.m, t.x, t.y - 1, ['wall'])) {} else { px(g, C.wall[4], 0, 0, P, 1); }
    },
    building: (g, r, t) => {
      // top-left of this building picks the roof colour
      let x0 = t.x, y0 = t.y; while (same(t.m, x0 - 1, t.y, ['building', 'door'])) x0--; while (same(t.m, t.x, y0 - 1, ['building', 'door'])) y0--;
      const bd = buildingDoor(t.m, t.x, t.y), job = bd ? bd.interior : null, roof = job ? JOBS[job].roof : C.roofs[hash(x0, y0, 9) % C.roofs.length], front = !same(t.m, t.x, t.y + 1, ['building', 'door']);
      const L = !same(t.m, t.x - 1, t.y, ['building', 'door']), R = !same(t.m, t.x + 1, t.y, ['building', 'door']), top = !same(t.m, t.x, t.y - 1, ['building', 'door']);
      if (!front) {
        px(g, roof[0], 0, 0, P, P);
        for (let row = 0; row < 4; row++) { const y = row * 4 + 3, off = row % 2 ? 2 : 0; px(g, roof[1], 0, y, P, 1); for (let bx = off; bx < P; bx += 4) px(g, roof[1], bx, y - 2, 1, 2); px(g, roof[2], 0, y - 3, P, 1); }
        if (top) { px(g, roof[1], 0, 0, P, 2); px(g, roof[2], 0, 2, P, 1); }
        if (!same(t.m, t.x, t.y + 2, ['building', 'door']) || !same(t.m, t.x, t.y + 1, ['building', 'door'])) { /* eaves */ }
        if (same(t.m, t.x, t.y + 1, ['building', 'door']) && !same(t.m, t.x, t.y + 2, ['building', 'door'])) { px(g, roof[1], 0, 13, P, 3); px(g, C.outline, 0, 15, P, 1); }
        if (L) px(g, roof[1], 0, 0, 2, P); if (R) px(g, roof[1], 14, 0, 2, P);
        if (L || R) px(g, C.outline, L ? 0 : 15, 0, 1, P);
        if (top) px(g, C.outline, 0, 0, P, 1);
        // chimney on one roof tile per building
        if (top && t.x === x0 + 1) { px(g, '#7a6a64', 4, 1, 4, 6); px(g, '#5a4a44', 4, 1, 4, 1); px(g, '#9a8a84', 5, 2, 1, 4); }
        if (job && t.x === bd.x && t.y === bd.y - 1) plaque(g, JOBS[job].icon);   // the sign above the door that shows what the building is for
        return;
      }
      px(g, C.plaster[0], 0, 0, P, P); speck(g, r, 6, [C.plaster[1], C.plaster[2]], 0, 0, P, P);
      px(g, C.timber[0], 0, 0, P, 2); px(g, C.timber[0], 0, 14, P, 2);
      if (L) px(g, C.timber[0], 0, 0, 2, P); if (R) px(g, C.timber[0], 14, 0, 2, P);
      if (L || R) px(g, C.outline, L ? 0 : 15, 0, 1, P);
      // window
      px(g, C.timber[1], 4, 4, 8, 7); px(g, C.glass[0], 5, 5, 6, 5); px(g, C.glass[1], 5, 5, 2, 2); px(g, C.timber[1], 7, 5, 2, 5); px(g, C.timber[1], 5, 7, 6, 1); px(g, '#8a5a3a', 3, 11, 10, 1);
      if (r() < .5) { px(g, '#d84a5a', 4, 10, 1, 1); px(g, '#f2d040', 7, 10, 1, 1); px(g, '#d84a5a', 10, 10, 1, 1); px(g, C.grass[1], 4, 11, 8, 1); }
    },
    door: (g, r, t) => {
      if (!same(t.m, t.x, t.y - 1, ['building', 'wall'])) { GROUND.path(g, r, t); px(g, '#5a3a22', 3, 2, 10, 13); px(g, C.door[0], 4, 3, 8, 12); px(g, C.door[3], 10, 9, 1, 1); return; }   // a lone door, e.g. a cave
      GROUND.building(g, r, Object.assign({}, t));
      px(g, C.timber[1], 3, 2, 10, 14); px(g, C.door[0], 4, 4, 8, 12); px(g, C.door[0], 5, 3, 6, 1);
      px(g, C.door[1], 6, 4, 1, 12); px(g, C.door[1], 9, 4, 1, 12); px(g, C.door[2], 4, 4, 1, 12); px(g, C.door[3], 10, 10, 1, 1); px(g, C.path[1], 3, 15, 10, 1);
    }
  };
  const UNDER = { tree: 'grass', bush: 'grass', fence: 'grass', well: 'grass', pine: 'snow', pillar: 'stone' };

  /* ---------- chess motifs (round 5): piece pictures, building job signs, the painted pier ---------- */
  // six pieces, 8 wide and 12 high ('x' = the piece): stone statues in the towns, paint on the pier, the king and pawn on the Endgame Door
  const PIECES = {
    pawn: ['...xx...', '..xxxx..', '..xxxx..', '...xx...', '..xxxx..', '...xx...', '...xx...', '..xxxx..', '..xxxx..', '.xxxxxx.', '.xxxxxx.', 'xxxxxxxx'],
    rook: ['xx.xx.xx', 'xxxxxxxx', '.xxxxxx.', '..xxxx..', '..xxxx..', '..xxxx..', '..xxxx..', '..xxxx..', '.xxxxxx.', '.xxxxxx.', 'xxxxxxxx', 'xxxxxxxx'],
    knight: ['..xx....', '.xxxxx..', 'xxxxxxx.', 'xx.xxxxx', 'x..xxxxx', '...xxxx.', '..xxxxx.', '..xxxxx.', '.xxxxxx.', '.xxxxxx.', 'xxxxxxxx', 'xxxxxxxx'],
    bishop: ['...xx...', '..xxxx..', '.xxxxxx.', '.xxx.xx.', '.xxxxxx.', '..xxxx..', '...xx...', '..xxxx..', '...xx...', '..xxxx..', '.xxxxxx.', 'xxxxxxxx'],
    queen: ['x..xx..x', 'xx.xx.xx', 'xxxxxxxx', '.xxxxxx.', '..xxxx..', '..xxxx..', '...xx...', '...xx...', '..xxxx..', '.xxxxxx.', 'xxxxxxxx', 'xxxxxxxx'],
    king: ['...xx...', '.xxxxxx.', '...xx...', '..xxxx..', '.xxxxxx.', '..xxxx..', '...xx...', '...xx...', '..xxxx..', '.xxxxxx.', 'xxxxxxxx', 'xxxxxxxx']
  };
  const PIECE_NAMES = Object.keys(PIECES);
  // a piece drawn in one colour with an outline, top-left at (x0, y0)
  const paintPiece = (g, name, x0, y0, body, line) => {
    const rows = PIECES[name], each = f => rows.forEach((row, j) => { for (let i = 0; i < 8; i++) if (row[i] === 'x') f(i, j); });
    if (line) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => each((i, j) => px(g, line, x0 + i + dx, y0 + j + dy)));
    each((i, j) => px(g, body, x0 + i, y0 + j));
  };
  // the same piece at half size (4 x 6): a cell is lit when any of its 2 x 2 source cells is
  const miniPiece = (g, name, x0, y0, col) => { const rows = PIECES[name]; for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) if ('x' === rows[j * 2][i * 2] || 'x' === rows[j * 2][i * 2 + 1] || 'x' === rows[j * 2 + 1][i * 2] || 'x' === rows[j * 2 + 1][i * 2 + 1]) px(g, col, x0 + i, y0 + j); };
  // the pier is painted with the Ruy Lopez, one move per plank row: 1.e4 e5 2.Nf3 Nc6 3.Bb5 a6 4.Ba4 Nf6 5.O-O Be7 6.Re1. Left plank: the move number (white's moves), right plank: the piece that moves
  const RUY = ['pawn', 'pawn', 'knight', 'knight', 'bishop', 'pawn', 'bishop', 'knight', 'king', 'bishop', 'rook'];
  const DIGITS = { 1: ['010', '110', '010', '010', '111'], 2: ['110', '001', '010', '100', '111'], 3: ['110', '001', '010', '001', '110'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '110', '001', '110'], 6: ['011', '100', '110', '101', '010'] };
  const paintPier = (g, col, row, w) => {
    const white = row % 2 === 0, body = white ? '#f6f0dc' : '#241e2a', line = white ? '#3a2a1a' : '#d8c8a8';
    if (col === w - 1 && RUY[row]) paintPiece(g, RUY[row], 4, 2, body, line);
    else if (col === 0 && white && DIGITS[row / 2 + 1]) DIGITS[row / 2 + 1].forEach((r, j) => { for (let i = 0; i < 3; i++) if (r[i] === '1') { px(g, '#3a2a1a', 6 + i * 2, 4 + j * 2, 2, 2); px(g, '#f6f0dc', 5 + i * 2, 3 + j * 2, 2, 2); } });
  };
  // the door of the building that has the tile (x, y), found by walking over its connected building tiles: what the building is for. The roof takes the job's colour and carries its sign above the door.
  const buildingDoor = (m, x, y) => {
    m._jobs = m._jobs || {}; const k0 = x + ',' + y; if (k0 in m._jobs) return m._jobs[k0];
    const seen = [], stack = [[x, y]], mark = new Set([k0]); let door = null;
    while (stack.length) {
      const [cx, cy] = stack.pop(); seen.push(cx + ',' + cy);
      if (kind(m, cx, cy) === 'door') { const d = (m.doors || []).find(q => q.x === cx && q.y === cy); if (d && JOBS[d.interior]) door = d; }
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = cx + dx, ny = cy + dy, k = nx + ',' + ny; if (!mark.has(k) && same(m, nx, ny, ['building', 'door'])) { mark.add(k); stack.push([nx, ny]); } });
    }
    seen.forEach(k => { m._jobs[k] = door; }); return door;
  };
  const jobOf = (m, x, y) => { const d = buildingDoor(m, x, y); return d ? d.interior : null; };
  // 8 x 8 signs ('.' = clear). ICON_COLORS: b steel, h wood, g gold, c blue, d dark blue, w paper, r red, m beer, o ink, a harbour blue
  const ICON_COLORS = { b: '#d4dae6', h: '#8a5a2a', g: '#e8c040', c: '#4a74c8', d: '#243258', w: '#f6eedc', r: '#d03848', m: '#c88a30', o: '#2a1e16', a: '#7a9ac8' };
  const BOOK = ['.cccccc.', 'cdwwwwwc', 'cdwcccwc', 'cdwwwwwc', 'cdwcccwc', 'cdwwwwwc', 'cdwwwwwc', '.cccccc.'];
  const JOBS = {
    dojo: { roof: ['#b4483a', '#8c3428', '#d0684e'], icon: ['...bb...', '...bb...', '...bb...', '...bb...', '...bb...', '.gggggg.', '...hh...', '...hh...'] },
    library: { roof: ['#3e64ac', '#2c4a84', '#5e84c8'], icon: BOOK },
    hall: { roof: ['#4e8a48', '#386a34', '#6eaa60'], icon: ['wwddwwdd', 'wwddwwdd', 'ddwwddww', 'ddwwddww', 'wwddwwdd', 'wwddwwdd', 'ddwwddww', 'ddwwddww'] },
    study: { roof: ['#7c4c96', '#5c3474', '#9c6cb4'], icon: ['..gggg..', '.g....g.', 'g..ww..g', 'g..ww..g', '.g....g.', '..gggg.h', '......hh', '.....hh.'] },
    arena: { roof: ['#c47a2e', '#945a1c', '#e09a4e'], icon: ['b......b', '.b....b.', '..b..b..', '...bb...', '...bb...', '..b..b..', '.h....h.', 'h......h'] },
    palace: { roof: ['#d8a830', '#a87c1c', '#f0c850'], icon: ['g..gg..g', 'gg.gg.gg', 'gggggggg', 'gggggggg', '.grrrrg.', '.gggggg.', '.gggggg.', '........'] },
    challenge: { roof: ['#2e8a8a', '#1e6a6a', '#4eaaaa'], icon: ['g.gggg.g', 'gggggggg', 'gggggggg', '.gggggg.', '..gggg..', '...gg...', '...gg...', '.gggggg.'] },
    tavern: { roof: ['#9a6436', '#744824', '#b8844e'], icon: ['.wwwwww.', 'wwwwwww.', 'mmmmmmmh', 'mmmmmm.h', 'mmmmmm.h', 'mmmmmmmh', 'mmmmmm..', '.mmmmm..'] },
    chart: { roof: ['#3a6a9c', '#284e78', '#5a8abc'], icon: ['...aa...', '...aa...', '.aaaaaa.', '...aa...', '...aa...', 'a..aa..a', 'aa.aa.aa', '.aaaaaa.'] },
    shop: { roof: ['#6a8a3a', '#4e6a28', '#8aaa5a'], icon: ['..gggg..', '.gggggg.', 'ggghhggg', 'gghhgggg', 'ggghhggg', 'gghhgggg', '.gggggg.', '..gggg..'] },
    monastery: { roof: ['#c0702a', '#904e18', '#e0904a'], icon: ['...gg...', '..gggg..', '.gggggg.', '.gggggg.', '.gggggg.', 'gggggggg', 'gggggggg', '...hh...'] },
    war: { roof: ['#6a6a78', '#4a4a58', '#8a8a98'], icon: ['hrrrrr..', 'hrrrrrr.', 'hrrrrrrr', 'hrrrrrr.', 'hrrrrr..', 'h.......', 'h.......', 'h.......'] }
  };
  // the sign on the roof: a small wooden plaque with the picture
  const plaque = (g, icon) => { px(g, '#c8a060', 2, 2, 12, 11); px(g, '#262634', 3, 3, 10, 9); icon.forEach((row, j) => { for (let i = 0; i < 8; i++) if (row[i] !== '.') px(g, ICON_COLORS[row[i]], 4 + i, 4 + j); }); };

  /* ---------- objects: drawn over the ground, may stick out above the tile ---------- */
  const OBJ = {
    tree: (g, r) => {   // 16 x 24 canvas, the tile is the bottom 16 rows
      px(g, C.shadow, 3, 20, 11, 3);
      px(g, C.trunk[0], 6, 15, 4, 6); px(g, C.trunk[1], 7, 15, 1, 6); px(g, C.trunk[2], 9, 16, 1, 5); px(g, C.trunk[2], 5, 20, 6, 1);
      const blob = [[5, 0, 6], [3, 1, 10], [2, 2, 12], [1, 3, 14], [0, 4, 16], [0, 5, 16], [0, 6, 16], [0, 7, 16], [0, 8, 16], [0, 9, 16], [0, 10, 16], [1, 11, 14], [1, 12, 14], [2, 13, 12], [4, 14, 8], [6, 15, 4]];
      blob.forEach(([x, y, w]) => { px(g, C.leaf[0], x, y + 1, w, 1); });
      blob.forEach(([x, y, w]) => { if (w > 2) px(g, C.leaf[1], x + 1, y + 1, w - 2, 1); });
      [[4, 2, 7], [3, 3, 9], [2, 4, 10], [2, 5, 10], [2, 6, 9], [3, 7, 7], [4, 8, 5]].forEach(([x, y, w]) => px(g, C.leaf[2], x, y + 1, w, 1));
      [[5, 3, 3], [4, 4, 3], [4, 5, 2]].forEach(([x, y, w]) => px(g, C.leaf[3], x, y + 1, w, 1));
      speck(g, r, 10, [C.leaf[0], C.leaf[1]], 2, 5, 12, 9); speck(g, r, 4, [C.leaf[3]], 3, 3, 6, 5);
      px(g, C.leaf[0], 4, 10, 3, 1); px(g, C.leaf[0], 10, 8, 3, 1); px(g, C.leaf[0], 7, 13, 3, 1);
    },
    pine: (g, r) => {
      px(g, C.shadow, 3, 20, 11, 3); px(g, C.trunk[0], 7, 18, 3, 4);
      for (let tier = 0; tier < 3; tier++) { const y0 = tier * 6, wmax = 8 + tier * 3; for (let i = 0; i < 8; i++) { const w = Math.min(wmax, 2 + i * 2 + tier), x = 8 - (w >> 1); px(g, C.pine[0], x, y0 + i + 1, w, 1); if (w > 2) px(g, C.pine[1], x + 1, y0 + i + 1, w - 2, 1); if (w > 4) px(g, C.pine[2], x + 1, y0 + i + 1, (w >> 1) - 1, 1); } px(g, C.snow[0], 8 - (4 + tier), y0 + 7, 3, 1); px(g, C.snow[2], 8 + tier, y0 + 6, 2, 1); }
      px(g, C.snow[2], 7, 1, 2, 1); speck(g, r, 3, [C.pine[3]], 5, 6, 6, 10);
    },
    bush: (g, r) => {
      px(g, C.shadow, 2, 21, 12, 2);
      [[4, 11, 8], [2, 12, 12], [1, 13, 14], [1, 14, 14], [1, 15, 14], [1, 16, 14], [1, 17, 14], [2, 18, 12], [3, 19, 10], [5, 20, 6]].forEach(([x, y, w]) => { px(g, C.leaf[0], x, y, w, 1); if (w > 2) px(g, C.leaf[1], x + 1, y, w - 2, 1); });
      [[4, 12, 5], [3, 13, 5], [3, 14, 4]].forEach(([x, y, w]) => px(g, C.leaf[2], x, y, w, 1)); px(g, C.leaf[3], 5, 12, 2, 1);
      for (let i = 0; i < 3; i++) px(g, '#d8344a', 3 + Math.floor(r() * 10), 14 + Math.floor(r() * 5));
    },
    fence: (g, r, t) => {
      const h = same(t.m, t.x - 1, t.y, ['fence']) || same(t.m, t.x + 1, t.y, ['fence']), v = same(t.m, t.x, t.y - 1, ['fence']) || same(t.m, t.x, t.y + 1, ['fence']);
      if (h || !v) { px(g, C.shadow, 0, 21, 16, 1); px(g, C.fence[1], 0, 13, 16, 2); px(g, C.fence[2], 0, 13, 16, 1); px(g, C.fence[1], 0, 17, 16, 2); px(g, C.fence[2], 0, 17, 16, 1); }
      if (v) { px(g, C.fence[1], 7, 8, 2, 16); px(g, C.fence[2], 7, 8, 1, 16); }
      [[2], [12]].forEach(([x]) => { if (h || !v) { px(g, C.fence[1], x, 10, 3, 11); px(g, C.fence[2], x, 10, 1, 11); px(g, C.fence[0], x + 1, 10, 1, 11); px(g, C.outline, x, 9, 3, 1); } });
    },
    well: g => {
      px(g, C.shadow, 1, 21, 15, 2);
      px(g, C.stone[3], 2, 13, 12, 9); px(g, C.stone[0], 3, 13, 10, 8); px(g, C.stone[2], 3, 13, 10, 1);
      px(g, C.water[1], 5, 14, 6, 3); px(g, C.water[2], 6, 14, 2, 1);
      for (let i = 0; i < 3; i++) px(g, C.stone[1], 3 + i * 4, 18, 3, 1);
      px(g, C.timber[0], 2, 4, 1, 10); px(g, C.timber[0], 13, 4, 1, 10); px(g, C.roofs[0][1], 0, 2, 16, 3); px(g, C.roofs[0][0], 1, 2, 14, 1); px(g, '#5a4a40', 7, 5, 1, 7); px(g, '#8a6a40', 6, 10, 3, 2);
    },
    pillar: g => {
      px(g, C.shadow, 3, 21, 12, 2);
      px(g, C.stone[3], 3, 2, 10, 3); px(g, C.stone[2], 3, 2, 10, 1); px(g, C.stone[3], 4, 5, 8, 15); px(g, C.stone[0], 5, 5, 6, 15); px(g, C.stone[2], 5, 5, 2, 15); px(g, C.stone[1], 9, 5, 1, 15);
      px(g, C.stone[3], 3, 19, 10, 3); px(g, C.stone[2], 3, 19, 10, 1);
      px(g, '#f2a030', 7, 0, 2, 2); px(g, '#ffe080', 7, 1, 1, 1);   // a little flame on top
    }
  };

  // groundAt, layer, ground and object are defined below (world update)
  const isObject = (m, x, y) => !!OBJ[kind(m, x, y)];

  /* ---------- people ---------- */
  // Body rows (16 wide, 16 tall; drawn 4 rows down in a 16x20 canvas so hats can stick out). Keys: o outline, s skin, S skin shade, e eye, h hair, H hair shade, c tunic, C tunic shade, a belt, p trousers, b boots
  const half = rows => rows.map(r => r + r.split('').reverse().join(''));
  const DOWN = half([
    '........', '....oooo', '...ohhhh', '..ohhhhh', '..ohhhhh', '..ohhsss', '..ossess', '..osssss',
    '...oSsss', '..occccc', '.occcccc', '.osCaaaa', '..oCcccc', '...opppp', '...oppo.', '...obbo.']);
  const UP = half([
    '........', '....oooo', '...ohhhh', '..ohhhhh', '..ohhhhh', '..ohhhhh', '..ohhhhh', '..oHhhhh',
    '...oHHHH', '..occccc', '.occcccc', '.osCaaaa', '..oCcccc', '...opppp', '...oppo.', '...obbo.']);
  const SIDE = [
    '................', '.....oooooo.....', '....ohhhhhho....', '...ohhhhhhhho...', '...ohhhhhhhho...', '...ohhhhsssso...', '...ohhhsssseso..', '...ohhssssssso..',
    '....ohSsssso....', '....occcccco....', '...occcCccco....', '...oaaasaaao....', '....occccco.....', '....opppppo.....', '....oppppo......', '....obbbbo......'];
  const LEGS = {   // walking leg rows (13-15) per direction and step
    down: [null, ['...oppppppppo...', '...oppo..obbo...', '...obbo.........'], ['...oppppppppo...', '...obbo..oppo...', '.........obbo...']],
    side: [null, ['...oppppppo.....', '..oppo..oppo....', '..obbo..obbo....'], ['....opppppo.....', '.....oppo.......', '.....obbo.......']]
  };
  const BODY = { DOWN, UP, SIDE, LEGS };
  const LOOKS = {
    hero: { skin: '#f2c49a', hair: '#6a3e1e', tunic: '#2f8a8a', pants: '#5a4030', boots: '#3a2618', belt: '#c89a3a' },
    elder: { skin: '#e8b890', hair: '#e8e8f0', tunic: '#6a5a8a', pants: '#4a3e60', boots: '#2e2438', belt: '#c8a040', beard: 1, robe: 1, hood: '#4a3e60' },
    knight: { skin: '#f0c098', hair: '#8a5a2a', tunic: '#3a5aa8', pants: '#6a6a78', boots: '#3a3a44', belt: '#d8b040', head: 'helm', headc: '#c0c8d4' },
    nun: { skin: '#f2c8a0', hair: '#2a2a2a', tunic: '#e8e8f0', pants: '#c8c8d8', boots: '#4a4a5a', belt: '#5a7ac8', robe: 1, head: 'mitre', headc: '#f4f4f8' },
    kid: { skin: '#f6d0a8', hair: '#c8862a', tunic: '#e8c040', pants: '#6a5a3a', boots: '#4a3220', belt: '#8a5a2a' },
    queen: { skin: '#f0c49c', hair: '#2a1a2a', tunic: '#8a3aa8', pants: '#6a2a88', boots: '#3a1a48', belt: '#f2c230', robe: 1, head: 'crown', headc: '#f2c230' },
    king: { skin: '#e8b88c', hair: '#c8c8d0', tunic: '#b8323a', pants: '#7a1e28', boots: '#3a1a1a', belt: '#f2c230', beard: 1, robe: 1, head: 'crown', headc: '#f2c230' },
    trainer: { skin: '#e8b890', hair: '#3a2a1a', tunic: '#c86a3a', pants: '#4a3a2a', boots: '#2a1e14', belt: '#e8d070', head: 'band', headc: '#f4f4f4' },
    guide: { skin: '#f0c49c', hair: '#5a3a1a', tunic: '#5a8a3a', pants: '#5a4a30', boots: '#3a2a1a', belt: '#a07a3a', head: 'hat', headc: '#8a5a2a' },
    ranger: { skin: '#e8b48a', hair: '#8a3a1a', tunic: '#3a6a34', pants: '#4a3e2a', boots: '#3a2a1a', belt: '#8a6a3a', hood: '#2e5a2a' },
    hunter: { skin: '#d8a478', hair: '#4a2a14', tunic: '#8a5a30', pants: '#5a4a30', boots: '#3a2614', belt: '#3a2614', head: 'cap', headc: '#6a4a24' },
    herbalist: { skin: '#f2c8a0', hair: '#a8a8a8', tunic: '#8a7ab8', pants: '#5a4a7a', boots: '#3a2e4a', belt: '#7ab86a', hood: '#7a6aa8', robe: 1 },
    bandit: { skin: '#d8a070', hair: '#1a1a1a', tunic: '#7a1e1e', pants: '#2a2a2a', boots: '#1a1414', belt: '#a07030', head: 'bandana', headc: '#2a2a2a', mask: 1 },
    harbour: { skin: '#e0ac80', hair: '#c86a2a', tunic: '#2a3e6a', pants: '#2a2a3a', boots: '#1a1a24', belt: '#d8b040', head: 'cap', headc: '#2a3e6a' },
    sailor: { skin: '#d8a074', hair: '#2a1a0a', tunic: '#f0f0f0', pants: '#2a4a8a', boots: '#2a2a2a', belt: '#c83a3a', head: 'bandana', headc: '#c83a3a', stripes: '#2a4a8a' },
    merchant: { skin: '#f0c49c', hair: '#4a2a1a', tunic: '#d8a030', pants: '#7a3a6a', boots: '#3a1a2a', belt: '#7a3a6a', head: 'hat', headc: '#7a3a6a', beard: 1, robe: 1 },
    fisher: { skin: '#d8a074', hair: '#8a6a3a', tunic: '#4a7ab8', pants: '#5a4a30', boots: '#3a3a2a', belt: '#8a6a3a', head: 'straw', headc: '#e2c35a' },
    captain: { skin: '#c8d8d0', hair: '#e8e8e8', tunic: '#1e4a4a', pants: '#1a2a2a', boots: '#0e1414', belt: '#d8b040', head: 'tricorn', headc: '#1e1e28', beard: 1 },
    castellan: { skin: '#e8b890', hair: '#8a8a8a', tunic: '#7a2a3a', pants: '#4a3a3a', boots: '#2a1e1e', belt: '#c8a040' },
    guard: { skin: '#e8b48a', hair: '#5a3a1a', tunic: '#a83a2a', pants: '#5a5a64', boots: '#2a2a30', belt: '#5a5a64', head: 'helm', headc: '#9aa2ae' },
    librarian: { skin: '#f2c8a0', hair: '#6a4a8a', tunic: '#7a5a3a', pants: '#5a4030', boots: '#3a2a1a', belt: '#e8d070', robe: 1, glasses: 1 },
    darkbishop: { skin: '#d8d0d8', hair: '#1a1a1a', tunic: '#2a1a3a', pants: '#1a0e24', boots: '#0e0814', belt: '#a83ad8', robe: 1, head: 'mitre', headc: '#1a1a24' },
    monk: { skin: '#e0a878', hair: '#e0a878', tunic: '#e07a2a', pants: '#b85a1a', boots: '#5a3a1a', belt: '#7a3a1a', robe: 1, bald: 1 },
    warden: { skin: '#e8d8e8', hair: '#c8e0f0', tunic: '#d8e8f8', pants: '#7a9ab8', boots: '#4a5a7a', belt: '#4a8ad8', head: 'helm', headc: '#a8d0f0' },
    hermit: { skin: '#d8a880', hair: '#d8d8d8', tunic: '#7a7064', pants: '#5a5248', boots: '#3a342c', belt: '#5a5248', hood: '#5a5248', beard: 1, robe: 1 },
    greyking: { skin: '#c8c8cc', hair: '#9a9aa0', tunic: '#5a5a64', pants: '#3a3a44', boots: '#1e1e24', belt: '#d8d8e0', robe: 1, beard: 1, head: 'crown', headc: '#b8b8c8' }
  };
  const TRAINER_COLS = ['#c86a3a', '#3a8ac8', '#8a3ac8', '#3ac87a', '#c83a6a', '#c8b83a', '#3ac8c8', '#6a8a3a', '#c8783a', '#5a5ac8', '#a8a8a8', '#c84a4a'];
  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16), c = v => Math.max(0, Math.min(255, Math.round(v * f))); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => c(v).toString(16).padStart(2, '0')).join(''); };
  const palette = L => ({ o: C.outline, s: L.skin, S: shade(L.skin, .85), e: '#1a1418', h: L.hair, H: shade(L.hair, .8), c: L.tunic, C: shade(L.tunic, .78), a: L.belt, p: L.pants, b: L.boots });
  const lookOf = (look, id) => { const base = typeof look === 'object' && look ? look : LOOKS[look] || LOOKS.trainer; if (look === 'trainer' && id) { const i = hash(id.length, id.charCodeAt(id.length - 1), 1) % TRAINER_COLS.length; return Object.assign({}, base, { tunic: TRAINER_COLS[i] }); } return base; };
  const rowsFor = (dir, step) => {
    const side = dir === 'left' || dir === 'right', rows = (side ? SIDE : dir === 'up' ? UP : DOWN).slice(), legs = (side ? LEGS.side : LEGS.down)[step || 0];
    if (legs) { rows[13] = legs[0]; rows[14] = legs[1]; rows[15] = legs[2]; }
    return rows;
  };
  const drawRows = (g, rows, pal, oy, flip) => rows.forEach((r, y) => { for (let x = 0; x < 16; x++) { const k = r[x], c = pal[k]; if (c) px(g, c, flip ? 15 - x : x, y + oy); } });
  // headgear, cloak, staff, board: plain rectangles per direction, drawn on the 16x20 canvas (body starts at row 4)
  const HEAD = {
    helm: (g, c, d) => { const s = shade(c, .75), l = shade(c, 1.15); px(g, C.outline, 3, 4, 10, 1); px(g, c, 3, 5, 10, 5); px(g, l, 4, 5, 6, 1); px(g, s, 3, 9, 10, 1); if (d === 'down') { px(g, '#1a1418', 5, 10, 6, 1); px(g, c, 4, 10, 1, 2); px(g, c, 11, 10, 1, 2); } else if (d !== 'up') { px(g, '#1a1418', d === 'right' ? 9 : 3, 10, 4, 1); } px(g, '#c83a3a', 7, 2, 2, 3); },
    mitre: (g, c, d) => { const s = shade(c, .8); px(g, C.outline, 5, 0, 6, 1); px(g, c, 5, 1, 6, 5); px(g, c, 4, 4, 8, 4); px(g, s, 4, 7, 8, 1); px(g, '#d8b040', 7, 1, 2, 6); px(g, '#d8b040', 5, 3, 6, 1); },
    crown: (g, c) => { const s = shade(c, .75); px(g, s, 4, 4, 8, 3); px(g, c, 4, 4, 8, 2); [4, 7, 10].forEach(x => { px(g, c, x, 2, 2, 2); px(g, shade(c, 1.2), x, 2, 1, 1); }); px(g, '#d83a4a', 7, 5, 2, 1); },
    band: (g, c, d) => { px(g, c, 3, 7, 10, 1); if (d === 'up') { px(g, c, 7, 8, 1, 3); px(g, c, 8, 8, 1, 2); } },
    hat: (g, c) => { const s = shade(c, .75); px(g, s, 1, 8, 14, 1); px(g, c, 2, 7, 12, 1); px(g, c, 4, 2, 8, 5); px(g, s, 4, 6, 8, 1); px(g, shade(c, 1.2), 5, 2, 6, 1); },
    cap: (g, c, d) => { const s = shade(c, .75); px(g, c, 3, 4, 10, 4); px(g, shade(c, 1.2), 4, 4, 6, 1); if (d === 'down') px(g, s, 3, 8, 10, 1); else if (d === 'right') px(g, s, 9, 8, 5, 1); else if (d === 'left') px(g, s, 2, 8, 5, 1); px(g, '#e8e8e8', d === 'left' ? 11 : 4, 1, 1, 4); px(g, '#c83a3a', d === 'left' ? 12 : 3, 1, 1, 3); },
    straw: (g, c) => { const s = shade(c, .78); px(g, s, 0, 8, 16, 1); px(g, c, 1, 7, 14, 1); px(g, c, 4, 4, 8, 3); px(g, shade(c, 1.15), 5, 4, 6, 1); px(g, '#c83a3a', 4, 6, 8, 1); },
    tricorn: (g, c) => { px(g, c, 1, 6, 14, 2); px(g, c, 3, 4, 10, 2); px(g, c, 5, 3, 6, 1); px(g, '#d8b040', 1, 7, 14, 1); px(g, '#e8e8e8', 7, 4, 2, 2); },
    wizard: (g, c) => { const s = shade(c, .75); px(g, s, 1, 8, 14, 1); px(g, c, 2, 7, 12, 1); px(g, c, 4, 5, 8, 2); px(g, c, 5, 3, 6, 2); px(g, c, 6, 1, 4, 2); px(g, c, 7, 0, 3, 1); px(g, '#ffe14a', 6, 5, 1, 1); px(g, '#ffe14a', 9, 3, 1, 1); },
    bandana: (g, c, d) => { px(g, c, 3, 5, 10, 3); px(g, shade(c, 1.3), 4, 5, 3, 1); if (d === 'up' || d === 'left') px(g, c, d === 'up' ? 7 : 12, 8, 2, 3); }
  };
  const person = (g, look, dir, step, X, Y, gear, id) => {
    const L = lookOf(look, id), flip = dir === 'left', gr = gear || {};
    const key = 'p|' + (typeof look === 'string' ? look + (id || '') : JSON.stringify(L)) + '|' + dir + '|' + (step || 0) + '|' + ['hat', 'cloak', 'staff', 'board'].map(s => gr[s] ? gr[s].id : '').join(',');
    const c = cached(key, 16, 20, g => {
      const pal = palette(L), d = dir === 'left' ? 'right' : dir, side = d === 'right';
      const fx = (x, w) => flip ? 16 - x - (w || 1) : x, R = (col, x, y, w, h) => px(g, col, fx(x, w), y, w, h);
      // shadow
      g.fillStyle = C.shadow; g.fillRect(3, 18, 10, 2); g.fillRect(2, 19, 12, 1);
      const cloak = gr.cloak, board = gr.board, staff = gr.staff;
      // behind the body
      if (cloak && d !== 'up') { const cc = cloak.color, cs = shade(cc, .75); if (d === 'down') { R(cs, 2, 13, 2, 6); R(cs, 12, 13, 2, 6); R(cc, 3, 13, 1, 5); R(cc, 12, 13, 1, 5); } else { R(cs, 2, 13, 3, 6); R(cc, 3, 13, 2, 5); } }
      if (board && d === 'down') { /* drawn in front below */ } else if (board && d === 'right') { const b = board; R(b.dark, 1, 12, 4, 5); for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2) R(b.color, 1 + i, 12 + j, 1, 1); }
      if (staff && (d === 'up')) { R(staff.color, 13, 5, 1, 14); R(shade(staff.color, .7), 14, 6, 1, 13); }
      let rows = rowsFor(d, step);
      if (L.robe) rows = rows.map((r, y) => y === 13 ? r.replace(/p/g, 'c') : y === 14 && !step ? r.replace(/p/g, 'C') : r);
      if (L.bald) rows = rows.map((r, y) => y >= 2 && y <= 4 && d !== 'up' ? r.replace(/h/g, 's') : r);
      drawRows(g, rows, pal, 4, flip);
      if (L.stripes) for (let y = 14; y <= 16; y += 2) R(L.stripes, side ? 5 : 3, y, side ? 6 : 10, 1);
      if (L.beard && d !== 'up') { const b = L.hair; if (d === 'down') { R(b, 4, 11, 8, 2); R(b, 5, 13, 6, 1); R(shade(b, .85), 6, 14, 4, 1); R(pal.s, 6, 11, 4, 1); R('#8a4a3a', 7, 11, 2, 1); } else { R(b, 7, 11, 5, 2); R(b, 8, 13, 3, 1); } }
      if (L.mask && d !== 'up') { if (d === 'down') R('#2a2a2a', 3, 10, 10, 1); else R('#2a2a2a', 8, 10, 5, 1); }
      if (L.glasses && d !== 'up') { if (d === 'down') { R('#2a2a2a', 4, 10, 3, 1); R('#2a2a2a', 9, 10, 3, 1); } else R('#2a2a2a', 9, 10, 3, 1); }
      if (L.hood) { const hc = L.hood, hs = shade(hc, .75); R(hs, 2, 5, 12, 1); R(hc, 2, 6, 2, 7); R(hc, 12, 6, 2, 7); R(hc, 3, 4, 10, 2); R(shade(hc, 1.15), 4, 4, 6, 1); if (d === 'up') { R(hc, 3, 6, 10, 7); R(hs, 4, 12, 8, 1); } else if (side) { R(hc, 3, 6, 5, 7); } }
      // cloak from behind covers the back
      if (cloak && d === 'up') { const cc = cloak.color, cs = shade(cc, .75); R(cs, 3, 13, 10, 7); R(cc, 4, 13, 8, 6); R(cs, 7, 14, 1, 5); R(shade(cc, 1.2), 4, 13, 8, 1); }
      if (cloak && d !== 'up') { R(shade(cloak.color, 1.15), d === 'down' ? 4 : 5, 13, d === 'down' ? 8 : 5, 1); }
      // head gear (hats replace hair drawing on top)
      const hat = gr.hat, hc = hat ? HEAD[hat.look] : L.head ? HEAD[L.head] : null;
      if (hc) { const tmp = mk(16, 20), tg = tmp.getContext('2d'); hc(tg, hat ? hat.color : L.headc, d); if (flip) { g.save(); g.translate(16, 0); g.scale(-1, 1); g.drawImage(tmp, 0, 0); g.restore(); } else g.drawImage(tmp, 0, 0); }
      // in front of the body
      if (staff && d !== 'up') {
        const x = d === 'down' ? 13 : 11, col = staff.color;
        R(col, x, 6, 1, 14); R(shade(col, .7), x, 12, 1, 8);
        if (staff.look === 'orb') { R(shade(staff.gem, .7), x - 1, 3, 3, 3); R(staff.gem, x - 1, 3, 2, 2); R('#ffffff', x - 1, 3, 1, 1); }
        else if (staff.look === 'crook') { R(col, x, 3, 3, 1); R(col, x + 2, 4, 1, 2); R(staff.gem, x, 6, 1, 1); }
        else R(shade(col, 1.2), x, 5, 1, 1);
        R(pal.s, x - (d === 'down' ? 1 : 0), 15, d === 'down' ? 1 : 2, 1);
      }
      if (board && d === 'down') { const b = board; R(C.outline, 0, 13, 6, 6); R(b.dark, 0, 14, 5, 4); for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) R(b.color, i, 14 + j, 1, 1); }
      if (board && d === 'up') { const b = board; R(C.outline, 5, 12, 6, 6); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) R((i + j) % 2 ? b.color : b.dark, 6 + i, 13 + j, 1, 1); }
    });
    if (L.alpha) { g.save(); g.globalAlpha = L.alpha; g.drawImage(c, X, Y - 4); g.restore(); } else g.drawImage(c, X, Y - 4);
  };
  // a small floating icon over an npc: '!' story or quest ready, '?' quest to take, 'boss', 'fight'
  const badge = (g, kindOf, X, Y, t) => {
    const bob = Math.round(Math.sin((t || 0) / 250) * 1);
    if (kindOf === '!' || kindOf === '?') { const col = kindOf === '!' ? '#f2c230' : '#e8e8f0'; px(g, C.outline, X + 5, Y - 13 + bob, 6, 9); px(g, col, X + 6, Y - 12 + bob, 4, 7); px(g, C.outline, X + 7, Y - 11 + bob, 2, kindOf === '!' ? 3 : 1); if (kindOf === '!') px(g, C.outline, X + 7, Y - 7 + bob, 2, 1); else { px(g, C.outline, X + 8, Y - 10 + bob, 1, 2); px(g, C.outline, X + 7, Y - 7 + bob, 2, 1); } }
    else if (kindOf === 'boss') { const y = Y - 12 + bob; px(g, C.outline, X + 3, y, 10, 6); px(g, '#d83a3a', X + 4, y + 1, 8, 4); px(g, '#ffe080', X + 4, y + 1, 2, 2); px(g, '#ffe080', X + 7, y + 1, 2, 2); px(g, '#ffe080', X + 10, y + 1, 2, 2); }
    else if (kindOf === 'fight') { const y = Y - 11 + bob; px(g, C.outline, X + 4, y, 8, 8); px(g, '#e8e8f0', X + 5, y + 1, 1, 1); px(g, '#e8e8f0', X + 6, y + 2, 1, 1); px(g, '#e8e8f0', X + 7, y + 3, 2, 2); px(g, '#e8e8f0', X + 9, y + 5, 1, 1); px(g, '#e8e8f0', X + 10, y + 6, 1, 1); px(g, '#e8e8f0', X + 10, y + 1, 1, 1); px(g, '#e8e8f0', X + 9, y + 2, 1, 1); px(g, '#e8e8f0', X + 6, y + 5, 1, 1); px(g, '#e8e8f0', X + 5, y + 6, 1, 1); px(g, '#c8a040', X + 4, y + 6, 1, 1); px(g, '#c8a040', X + 11, y + 6, 1, 1); }
  };
  // map edge exits: an arrow on the ground
  const arrow = (g, dir, X, Y, locked, t) => {
    const b = Math.round(Math.sin((t || 0) / 200) * 1), col = locked ? '#c84a4a' : '#ffffff', sh = 'rgba(0,0,0,.45)';
    const tri = (o, c) => { for (let i = 0; i < 4; i++) { const w = 7 - i * 2; if (dir === 'n') px(g, c, X + 8 - (w >> 1) - .5 + .5, Y + 5 + i + o - b, w, 1); if (dir === 's') px(g, c, X + 8 - (w >> 1), Y + 10 - i + o + b, w, 1); if (dir === 'w') px(g, c, X + 5 + i - b, Y + 8 - (w >> 1) + o, 1, w); if (dir === 'e') px(g, c, X + 10 - i + b, Y + 8 - (w >> 1) + o, 1, w); } };
    tri(1, sh); tri(0, col);
  };
  /* ================= WORLD UPDATE: palettes, richer tiles, objects, gates, critters, light, interiors ================= */
  const lerp = (a, b, k) => a + (b - a) * k;
  const rgb = a => 'rgb(' + a.map(v => Math.round(Math.max(0, Math.min(255, v * 255)))).join(',') + ')';

  // ground tiles that only the new maps use
  Object.assign(GROUND, {
    road: (g, r, t) => {   // cobbles with a curb
      px(g, '#9c9484', 0, 0, P, P);
      for (let by = 0; by < 4; by++) for (let bx = 0; bx < 4; bx++) { const o = (by % 2) * 2, X = bx * 4 - o, Y = by * 4; if (X < 0 && X > -3) continue; px(g, r() < .5 ? '#b4ac9a' : '#a8a08e', Math.max(0, X) + 0, Y, 3, 3); px(g, '#cac2b0', Math.max(0, X), Y, 3, 1); px(g, '#7e766a', Math.max(0, X), Y + 3, 4, 1); }
      speck(g, r, 6, ['#8a8272', '#bcb4a2'], 0, 0, P, P);
      const R = ['road', 'door', 'planks', 'stone', 'fountain', 'statue'];
      if (!same(t.m, t.x, t.y - 1, R)) { px(g, '#6e665a', 0, 0, P, 1); px(g, '#d4ccb8', 0, 1, P, 1); } if (!same(t.m, t.x, t.y + 1, R)) { px(g, '#6e665a', 0, 15, P, 1); px(g, '#7e766a', 0, 14, P, 1); }
      if (!same(t.m, t.x - 1, t.y, R)) { px(g, '#6e665a', 0, 0, 1, P); px(g, '#d4ccb8', 1, 0, 1, P); } if (!same(t.m, t.x + 1, t.y, R)) { px(g, '#6e665a', 15, 0, 1, P); px(g, '#7e766a', 14, 0, 1, P); }
    },
    mushroom: (g, r, t) => {
      grass(g, r, false, t); for (let i = 0; i < 2; i++) { const x = 2 + Math.floor(r() * 11), y = 4 + Math.floor(r() * 9), c = r() < .5 ? '#d8403a' : '#e8d0a8';
        px(g, '#f0e8d8', x + 1, y + 2, 1, 2); px(g, c, x, y + 1, 3, 1); px(g, c, x + 1, y, 1, 1); px(g, '#ffffff', x + 1, y + 1, 1, 1); }
    },
    ice: (g, r) => { px(g, '#bfe0f4', 0, 0, P, P); speck(g, r, 10, ['#d8f0fc', '#a0cce8'], 0, 0, P, P); for (let i = 0; i < 2; i++) { const x = Math.floor(r() * 10), y = Math.floor(r() * 14); px(g, '#ffffff', x, y, 5, 1); px(g, '#8cbce0', x + 2, y + 1, 4, 1); } px(g, '#a0cce8', 0, 15, P, 1); },
    cave: (g, r, t) => { px(g, '#4a4458', 0, 0, P, P); speck(g, r, 16, ['#3a3448', '#5a546a', '#322c3e'], 0, 0, P, P); if (r() < .3) { const x = 2 + Math.floor(r() * 10), y = 2 + Math.floor(r() * 10); px(g, '#6a647a', x, y, 3, 1); px(g, '#2a2434', x + 1, y + 1, 3, 1); } }
  });
  // round 5: chess floors and light. checker = black and white squares (the town square, the keep, the Grey King's hall); in the keep the squares are dim until the Black Bishop falls.
  Object.assign(GROUND, {
    checker: (g, r, t) => {
      const dark = (t.x + t.y) & 1, keep = t.m.pal === 'keep', dim = keep && t.m._st && !t.m._st.lit;
      const base = dark ? (keep ? (dim ? '#2c2838' : '#5a5670') : '#47424f') : (keep ? (dim ? '#4a465c' : '#cfc7b4') : '#e9e3d3');
      px(g, base, 0, 0, P, P); speck(g, r, 8, [shade(base, 1.1), shade(base, .9)], 0, 0, P, P);
      px(g, shade(base, dark ? 1.3 : 1.07), 0, 0, P, 1); px(g, shade(base, dark ? 1.3 : 1.07), 0, 0, 1, P); px(g, shade(base, .8), 0, 15, P, 1); px(g, shade(base, .8), 15, 0, 1, P);
    },
    // a lane inlaid in the floor with a gold diamond: the keep's bishop lanes
    inlay: (g, r, t) => {
      px(g, (t.x + t.y) & 1 ? '#8e879c' : '#aaa3b8', 0, 0, P, P); speck(g, r, 6, ['#9a93a8', '#b8b0c4'], 0, 0, P, P);
      for (let i = 0; i < 6; i++) { px(g, '#e8c860', 7 - i, 2 + i); px(g, '#e8c860', 8 + i, 2 + i); px(g, '#c8a43c', 7 - i, 13 - i); px(g, '#c8a43c', 8 + i, 13 - i); }
    },
    // grass in a shaft of sunlight that shimmers: the lit gap to the Whispering Thicket and Grimble's glade
    sunlit: (g, r, t) => {
      grass(g, r, false, t); g.fillStyle = 'rgba(255,238,150,.30)'; g.fillRect(0, 0, P, P); const f = (t.frame || 0) % 4;
      for (let i = 0; i < 3; i++) { const x = (hash(t.x, t.y, 31 + i) % 12) + 1, y = ((hash(t.x, t.y, 41 + i) % 12) + f * 2) % 13 + 1; px(g, '#fff6b8', x, y, 1, 3); px(g, '#ffe58a', x + 1, y + 1, 1, 2); }
    },
    // the sea under the ghost ship, with drifting mist (the ship itself is drawn as an object)
    ghostship: (g, r, t) => {
      GROUND.water(g, r, t); const f = (t.frame || 0) % 4; g.fillStyle = 'rgba(205,228,236,.34)';
      for (let i = 0; i < 3; i++) { const y = 2 + i * 5, x = ((hash(t.x, t.y + i, 17) % 10) + f * 3 + i * 4) % 14; g.fillRect(x - 6, y, 12, 2); }
    }
  });
  // the stone floor of the crypt / hall: darker, from the palette
  const stoneFloor = GROUND.stone;
  GROUND.stone = (g, r, t) => { stoneFloor(g, r, t); if (t && t.m && (t.m.pal === 'crypt')) { g.fillStyle = 'rgba(20,10,40,.28)'; g.fillRect(0, 0, P, P); } };
  GROUND.grass = (g, r, t) => grass(g, r, false, t);
  GROUND.flowers = (g, r, t) => grass(g, r, true, t);
  // sand: a grass fringe where it meets grass, wet band at the water
  const sandBase = GROUND.sand;
  GROUND.sand = (g, r, t) => {
    sandBase(g, r);
    const isG = (dx, dy) => same(t.m, t.x + dx, t.y + dy, ['grass', 'flowers', 'tree', 'bush', 'mushroom']);
    [['n', 0, -1], ['s', 0, 1], ['w', -1, 0], ['e', 1, 0]].forEach(([s, dx, dy]) => { if (isG(dx, dy)) for (let i = 0; i < P; i++) if (r() < .5) { const d = 1 + Math.floor(r() * 2); if (s === 'n') px(g, C.grass[i % 3 ? 0 : 1], i, 0, 1, d); if (s === 's') px(g, C.grass[i % 3 ? 0 : 1], i, P - d, 1, d); if (s === 'w') px(g, C.grass[i % 3 ? 0 : 1], 0, i, d, 1); if (s === 'e') px(g, C.grass[i % 3 ? 0 : 1], P - d, i, d, 1); } });
    if (same(t.m, t.x, t.y + 1, ['water'])) { px(g, '#c8b078', 0, 12, P, 4); px(g, '#b09858', 0, 14, P, 2); } if (same(t.m, t.x, t.y - 1, ['water'])) px(g, '#c8b078', 0, 0, P, 3);
  };
  // door in a rock face or tree: a dark arch instead of a house door
  const doorBase = GROUND.door;
  GROUND.door = (g, r, t) => {
    const up = kind(t.m, t.x, t.y - 1);
    if (up === 'rock' || up === 'wall' && t.m.pal !== 'keep' || up === 'tree') {
      const bg = up === 'tree' ? GROUND.grass : up === 'wall' ? GROUND.stone : GROUND.snow; bg(g, r, t);
      px(g, C.outline, 2, 1, 12, 15); px(g, '#15101c', 3, 2, 10, 14); px(g, '#15101c', 4, 1, 8, 1); px(g, up === 'tree' ? '#4a6a3a' : '#5a5668', 2, 1, 1, 15); px(g, up === 'tree' ? '#4a6a3a' : '#5a5668', 13, 1, 1, 15); px(g, '#2a2234', 5, 4, 6, 12); px(g, '#f2c230', 10, 9, 1, 1); return;
    }
    doorBase(g, r, t);
  };
  // ground post effects: soft shadow from tall neighbours, curbs
  const TALL = ['building', 'wall', 'tree', 'pine', 'rock', 'pillar', 'hedge', 'tent', 'statue', 'banner', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
  const SHADOWED = ['grass', 'flowers', 'mushroom', 'sand', 'snow', 'path', 'road', 'stone', 'ice', 'cave', 'carpet', 'planks', 'checker', 'sunlit', 'inlay'];
  const finish = (g, m, x, y, k) => {
    if (!SHADOWED.includes(k)) return;
    const n = kind(m, x, y - 1), w = kind(m, x - 1, y), e = kind(m, x + 1, y);
    if (n && TALL.includes(n)) { g.fillStyle = 'rgba(10,12,30,.20)'; g.fillRect(0, 0, P, 3); g.fillStyle = 'rgba(10,12,30,.10)'; g.fillRect(0, 3, P, 2); }
    if (w && TALL.includes(w) && w !== 'tree' && w !== 'pine') { g.fillStyle = 'rgba(10,12,30,.14)'; g.fillRect(0, 0, 2, P); }
    if (e && (e === 'water' || e === 'cave') && k === 'grass') { g.fillStyle = 'rgba(40,30,10,.22)'; g.fillRect(14, 0, 2, P); }
  };
  // what is under an object tile (a tree on grass, a lamp on a road): the commonest ground around it
  const BUILT = { lamp: 1, barrel: 1, crate: 1, flagpole: 1, statue: 1, fountain: 1, brazier: 1, banner: 1, well: 1, fence: 1, pillar: 1, cart: 1 };
  const SKIP = ['building', 'wall', 'rock', 'water', 'door', 'planks', 'carpet'];
  const baseOf = (m, x, y, k) => {
    const cnt = {}; let best = null, bn = 0;
    [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([dx, dy]) => {
      let n = kind(m, x + dx, y + dy); if (!n || !GROUND[n] || SKIP.includes(n)) return; if (n === 'flowers' || n === 'mushroom') n = 'grass';
      if (!BUILT[k] && (n === 'road' || n === 'path' || n === 'stone')) return;
      cnt[n] = (cnt[n] || 0) + 1; if (cnt[n] > bn) { bn = cnt[n]; best = n; }
    });
    return best || (m.pal === 'mountain' ? 'snow' : m.pal === 'crypt' ? 'stone' : UNDER[k] || 'grass');
  };
  const groundAt = (g, m, x, y, X, Y, frame) => {
    const k = kind(m, x, y) || 'grass', base = GROUND[k] ? k : baseOf(m, x, y, k);
    g.save(); g.translate(X, Y); GROUND[base](g, rng(hash(x, y, 2)), { m, x, y, frame: frame % 4 }); finish(g, m, x, y, base); g.restore();
  };
  const layer = (m, frame) => { usePal(m.pal); return cached('L|' + m.name + '|' + (m.pal || '') + '|' + m.w + 'x' + m.h + '|' + (frame % 4) + '|' + (m._sk || ''), m.w * P, m.h * P, g => { for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) groundAt(g, m, x, y, x * P, y * P, frame); }); };
  const ground = (g, m, x, y, X, Y, frame) => { usePal(m.pal); groundAt(g, m, x, y, X, Y, frame || 0); };

  /* ----- new objects (canvas 16 x 24, the tile is the bottom 16 rows) ----- */
  const sh = (g, x, w) => px(g, C.shadow, x == null ? 3 : x, 21, w || 11, 2);
  const flame = (g, x, y, f) => { const h = 3 + (f % 2) + (f === 2 ? 1 : 0); px(g, '#e8501a', x - 1, y - h + 1, 4, h); px(g, '#f8a020', x, y - h, 2, h); px(g, '#ffe070', x, y - h + 2, 2, h - 2); if (f % 2) px(g, '#f8a020', x + 1, y - h - 1, 1, 1); };
  Object.assign(OBJ, {
    lamp: g => { sh(g, 5, 7); px(g, '#2a2a34', 7, 7, 2, 14); px(g, '#4a4a58', 7, 7, 1, 14); px(g, '#2a2a34', 5, 19, 6, 2); px(g, '#2a2a34', 4, 5, 8, 1); px(g, '#2a2a34', 5, 2, 6, 1); px(g, '#2a2a34', 4, 3, 1, 3); px(g, '#2a2a34', 11, 3, 1, 3); px(g, '#f8e08a', 5, 3, 6, 3); px(g, '#ffffff', 6, 3, 2, 1); },
    barrel: (g, r) => { sh(g, 3, 11); [[5, 11, 6], [4, 12, 8], [3, 13, 10], [3, 14, 10], [3, 15, 10], [3, 16, 10], [3, 17, 10], [3, 18, 10], [4, 19, 8], [5, 20, 6]].forEach(([x, y, w]) => { px(g, '#8a5a2e', x, y, w, 1); px(g, '#6a4220', x, y, 1, 1); px(g, '#a8743e', x + 1, y, 2, 1); }); px(g, '#3a2e2a', 3, 14, 10, 1); px(g, '#3a2e2a', 3, 18, 10, 1); px(g, '#c89860', 5, 11, 6, 1); },
    crate: (g, r) => { sh(g, 2, 13); px(g, '#6a4a28', 3, 11, 10, 10); px(g, '#b08850', 4, 12, 8, 8); px(g, '#c8a068', 4, 12, 8, 1); px(g, '#6a4a28', 4, 15, 8, 1); px(g, '#6a4a28', 7, 12, 1, 8); px(g, '#8a6a3a', 5, 17, 2, 1); },
    haystack: g => { sh(g, 1, 14); [[4, 11, 8], [3, 12, 10], [2, 13, 12], [1, 14, 14], [1, 15, 14], [1, 16, 14], [1, 17, 14], [2, 18, 12], [3, 19, 10], [5, 20, 6]].forEach(([x, y, w]) => { px(g, '#d8b848', x, y, w, 1); px(g, '#b89430', x + w - 3, y, 3, 1); px(g, '#f0d870', x, y, 2, 1); }); for (let i = 0; i < 6; i++) px(g, '#9a7a24', 2 + (i * 5) % 12, 12 + i * 1.3 | 0, 2, 1); },
    boulder: (g, r) => { sh(g, 2, 13); [[5, 10, 6], [3, 11, 10], [2, 12, 12], [1, 13, 14], [1, 14, 14], [1, 15, 14], [1, 16, 14], [1, 17, 14], [2, 18, 12], [3, 19, 10], [5, 20, 6]].forEach(([x, y, w]) => { px(g, '#8a8494', x, y, w, 1); px(g, '#666070', x + w - 4, y, 4, 1); px(g, '#aaa4b4', x, y, 3, 1); }); px(g, '#c8c2d0', 4, 12, 4, 1); px(g, '#4a4454', 3, 20, 10, 1); px(g, '#4a4454', 6, 14, 1, 3); px(g, '#4a4454', 7, 17, 3, 1); },
    flagpole: (g, r, t) => { const f = (t && t.frame) || 0; sh(g, 5, 6); px(g, '#6a5a4a', 7, 2, 2, 19); px(g, '#e8d070', 7, 1, 2, 1); const col = ['#d83a4a', '#3a64c8', '#2f8a4a', '#8a3ac8'][hash(t ? t.x : 0, t ? t.y : 0, 3) % 4];
      for (let i = 0; i < 7; i++) { const dy = Math.round(Math.sin((i + f * 1.6) * .9) * 1); px(g, col, 9 + i, 3 + dy, 1, 5); px(g, shade(col, .75), 9 + i, 7 + dy, 1, 1); } px(g, '#fff', 10, 4 + Math.round(Math.sin(f * 1.4)), 2, 1); },
    banner: (g, r, t) => { const f = (t && t.frame) || 0; px(g, '#4a3a2a', 2, 3, 12, 1); for (let y = 0; y < 14; y++) { const o = Math.round(Math.sin((y + f * 1.5) * .45)); px(g, '#8a1c2c', 4 + o, 4 + y, 8, 1); px(g, '#c0283c', 5 + o, 4 + y, 2, 1); } px(g, '#e8c04a', 7, 8, 2, 4); px(g, '#e8c04a', 6, 12, 4, 1); px(g, '#e8c04a', 7, 6, 2, 1); px(g, '#8a1c2c', 6, 18, 4, 1); px(g, '#8a1c2c', 7, 19, 2, 1); },
    statue: (g, r, t) => { sh(g, 2, 12); px(g, '#7a7468', 3, 17, 10, 4); px(g, '#a8a090', 3, 17, 10, 1); px(g, '#968e7e', 4, 15, 8, 2); const c = '#c4bcac', d = '#8e8678'; px(g, c, 6, 6, 4, 9); px(g, d, 9, 6, 1, 9); px(g, c, 5, 13, 6, 2); px(g, c, 6, 3, 4, 4); px(g, d, 9, 3, 1, 4); px(g, c, 7, 2, 2, 1); px(g, '#e8e0d0', 6, 3, 1, 3); },
    tent: (g, r, t) => { const c = [['#c0503a', '#8a3424'], ['#3e64ac', '#2c4a84'], ['#8a7a3a', '#6a5a24']][hash(t ? t.x : 0, t ? t.y : 0, 6) % 3]; sh(g, 1, 14); for (let i = 0; i < 10; i++) { const w = 2 + i * 1.4 | 0; px(g, c[0], 8 - w / 2 | 0, 11 + i, w, 1); px(g, c[1], 8 + (w / 2 | 0) - 2, 11 + i, 2, 1); } px(g, '#241a1e', 7, 17, 3, 4); px(g, '#4a3a2a', 7, 9, 2, 3); },
    campfire: (g, r, t) => { const f = (t && t.frame) || 0; sh(g, 3, 10); px(g, '#6a6a74', 3, 17, 10, 3); px(g, '#8a8a94', 4, 17, 8, 1); px(g, '#5a3a1e', 4, 18, 8, 2); px(g, '#7a4e28', 5, 18, 6, 1); flame(g, 6, 18, f); flame(g, 8, 18, f + 1); },
    brazier: (g, r, t) => { const f = (t && t.frame) || 0; sh(g, 4, 8); px(g, '#2a2a34', 7, 14, 2, 7); px(g, '#2a2a34', 5, 20, 6, 1); px(g, '#4a4a58', 4, 11, 8, 3); px(g, '#2a2a34', 4, 14, 8, 1); px(g, '#6a6a78', 4, 11, 8, 1); flame(g, 6, 11, f); flame(g, 8, 11, f + 2); },
    fountain: (g, r, t) => { const f = (t && t.frame) || 0; sh(g, 0, 16); px(g, '#6e665a', 0, 12, 16, 10); px(g, '#cac2ae', 1, 12, 14, 2); px(g, '#968c7a', 1, 14, 14, 6); px(g, '#4a8ad0', 2, 14, 12, 4); px(g, '#80b8ec', 2 + (f * 2) % 8, 15, 3, 1); px(g, '#a8d4f6', 4 + (f * 3) % 7, 16, 2, 1);
      px(g, '#cac2ae', 7, 5, 2, 9); px(g, '#968c7a', 6, 11, 4, 2); const h = 3 + (f % 2); px(g, '#a8d4f6', 7, 3 - (f % 2), 2, 2); for (let i = 0; i < 4; i++) { px(g, '#80b8ec', 4 + i, 5 + (i < 2 ? 2 - i : i - 1), 1, 1); px(g, '#80b8ec', 11 - i, 5 + (i < 2 ? 2 - i : i - 1), 1, 1); } },
    log: g => { sh(g, 1, 14); px(g, '#5c3a1e', 1, 15, 14, 5); px(g, '#7a4e28', 1, 15, 14, 2); px(g, '#3c2410', 1, 19, 14, 1); px(g, '#c89860', 1, 16, 2, 3); px(g, '#8a5a30', 1, 17, 1, 1); px(g, '#4a8a3a', 6, 14, 3, 1); },
    deadtree: g => { sh(g, 4, 9); px(g, '#4a3a2e', 7, 8, 3, 13); px(g, '#6a5444', 7, 8, 1, 13); [[4, 6, 3, 1], [3, 5, 1, 2], [10, 9, 4, 1], [13, 7, 1, 3], [5, 11, 3, 1], [4, 9, 1, 3], [8, 4, 1, 4], [9, 2, 1, 3]].forEach(([x, y, w, h]) => px(g, '#4a3a2e', x, y, w, h)); },
    cart: g => { sh(g, 1, 14); px(g, '#7a5028', 2, 13, 12, 5); px(g, '#a8723a', 2, 13, 12, 1); px(g, '#4a2e16', 2, 17, 12, 1); px(g, '#d8b848', 3, 11, 4, 2); px(g, '#c85a3a', 8, 11, 3, 2); [4, 11].forEach(x => { px(g, '#2a1a10', x, 17, 4, 4); px(g, '#8a6a40', x + 1, 18, 2, 2); }); px(g, '#5a3a1e', 13, 15, 3, 1); },
    reeds: (g, r, t) => { const f = (t && t.frame) || 0; for (let i = 0; i < 5; i++) { const x = 2 + i * 3, sw = Math.round(Math.sin(f * 1.5 + i) * 1), hgt = 9 + (i * 3) % 5; px(g, '#4a7a3a', x + sw, 20 - hgt, 1, hgt); px(g, '#6a9a4a', x + sw, 21 - hgt, 1, 3); if (i % 2) px(g, '#6a4a2a', x + sw, 18 - hgt, 2, 3); } },
    stalagmite: g => { sh(g, 3, 10); [[7, 7, 2], [6, 9, 4], [5, 12, 6], [4, 15, 8], [3, 18, 10]].forEach(([x, y, w]) => { px(g, '#5a546a', x, y, w, 3); px(g, '#7a7490', x, y, 1, 3); px(g, '#3a3448', x + w - 2, y, 2, 3); }); },
    hedge: (g, r, t) => { const nb = (dx, dy) => same(t.m, t.x + dx, t.y + dy, ['hedge']); px(g, C.shadow, 0, 21, 16, 2); const x0 = nb(-1, 0) ? 0 : 1, x1 = nb(1, 0) ? 16 : 15; px(g, '#1e4a22', x0, 11, x1 - x0, 10); px(g, '#2d7034', x0, 11, x1 - x0, 7); px(g, '#3f9444', x0, 11, x1 - x0, 3); speck(g, r, 14, ['#68b858', '#1e4a22'], x0, 11, x1 - x0, 10); px(g, '#1e4a22', x0, 20, x1 - x0, 1); }
  });
  Object.assign(UNDER, { lamp: 'grass', barrel: 'grass', crate: 'grass', haystack: 'grass', boulder: 'grass', flagpole: 'grass', statue: 'road', tent: 'grass', campfire: 'grass', brazier: 'stone', fountain: 'road', log: 'grass', deadtree: 'grass', cart: 'grass', reeds: 'sand', stalagmite: 'cave', hedge: 'grass', banner: 'stone' });

  /* ----- round 5 objects: piece statues, the chess table, the stolen chess sets, keep lamps, the ghost ship ----- */
  // a stone statue of a piece on a plinth (canvas 16 x 24, the tile is the bottom 16 rows)
  const statue = (g, name) => {
    sh(g, 2, 12); px(g, C.stone[3], 3, 18, 10, 4); px(g, C.stone[0], 4, 19, 8, 2); px(g, C.stone[2], 3, 18, 10, 1); px(g, C.stone[1], 4, 21, 8, 1);
    const rows = PIECES[name], body = C.stone[2], lit = shade(C.stone[2], 1.12), dark = C.stone[0];
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => rows.forEach((row, j) => { for (let i = 0; i < 8; i++) if (row[i] === 'x') px(g, C.stone[3], 4 + i + dx, 6 + j + dy); }));
    rows.forEach((row, j) => { const a = row.indexOf('x'), b = row.lastIndexOf('x'); for (let i = a; i <= b; i++) if (row[i] === 'x') px(g, i === a ? lit : i === b ? dark : body, 4 + i, 6 + j); });
  };
  const SHIP = { hull: '#4a5868', hullHi: '#6a7c8c', hullLo: '#34404c', glow: '#7ee8d8', sail: '#d8e4ec', sailLo: '#aebfcc' };
  // the whole ship on a canvas of w x h tiles (+8 rows above): a pale, ragged ghost ship. Each tile of the ship draws its own slice of this picture.
  const shipSprite = (w, h) => cached('ship|' + w + '|' + h, w * P, h * P + 8, g => {
    const W_ = w * P, H_ = h * P + 8, top = H_ - 28, bot = H_ - 12, hr = rng(W_ * 7 + H_);
    for (let y = top; y < bot; y++) { const k = y - top, a = Math.round(2 + k * .9), b = W_ - 3 - Math.round(k * .6); px(g, SHIP.hull, a, y, b - a, 1); px(g, SHIP.hullHi, a + 1, y, b - a - 2, 1); if (k % 4 === 3) px(g, SHIP.hullLo, a, y, b - a, 1); }
    px(g, '#8a9cac', 2, top, W_ - 5, 1); px(g, '#4a5868', 0, top - 3, 14, 2);
    for (let x = 14; x < W_ - 22; x += 12) { px(g, '#1e2630', x, top + 5, 4, 4); px(g, SHIP.glow, x + 1, top + 6, 2, 2); }
    px(g, '#5a6a7a', W_ - 28, top - 8, 22, 8); px(g, '#7a8c9c', W_ - 28, top - 8, 22, 1); px(g, '#1e2630', W_ - 22, top - 5, 3, 3); px(g, SHIP.glow, W_ - 21, top - 4, 1, 1);
    [[Math.round(W_ * .3), 8, 26], [Math.round(W_ * .62), 12, 22]].forEach(([mx, t0, sw]) => {
      px(g, '#3a4654', mx, t0 - 4, 3, top - t0 + 4); const x0 = mx + 1 - (sw >> 1);
      for (let y = t0 + 2; y < top - 4; y++) { const rag = y > top - 12 ? Math.floor(hr() * 5) : 0, off = y > top - 12 ? Math.floor(hr() * 3) : 0; px(g, SHIP.sail, x0 + off, y, sw - rag - off, 1); if ((y - t0) % 6 === 5) px(g, SHIP.sailLo, x0 + off, y, sw - rag - off, 1); }
      px(g, '#1e1e28', mx + 3, t0 - 4, 9, 4); px(g, '#f2f2f8', mx + 5, t0 - 3, 1, 1); px(g, '#f2f2f8', mx + 8, t0 - 3, 1, 1); px(g, SHIP.glow, mx, t0 - 5, 3, 1);
    });
    px(g, '#c8dce8', 0, bot - 1, W_, 1); px(g, '#9ab4c8', 6, bot, W_ - 14, 1);
  });
  // which part of a block of the same tile this tile is: { i, j } = columns and rows from the top left, { w, h } = the block size
  const blockOf = (m, x, y, name) => { let i = 0, j = 0, r = 0, d = 0; while (kind(m, x - i - 1, y) === name) i++; while (kind(m, x, y - j - 1) === name) j++; while (kind(m, x + r + 1, y) === name) r++; while (kind(m, x, y + d + 1) === name) d++; return { i, j, w: i + r + 1, h: j + d + 1 }; };
  Object.assign(OBJ, {
    chesstable: g => {   // a little table with a chess board and a stool each side; one stool is empty, waiting for a duelist
      sh(g, 0, 16); [1, 12].forEach(x => { px(g, '#3c2410', x + 1, 17, 1, 4); px(g, '#5a3a1e', x, 15, 3, 2); px(g, '#8a5a30', x, 14, 3, 1); });
      px(g, '#3c2410', 5, 17, 2, 4); px(g, '#3c2410', 9, 17, 2, 4); px(g, '#4a2e16', 3, 11, 10, 6); px(g, '#8a5a30', 3, 11, 10, 1);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) px(g, (i + j) % 2 ? '#f0e8d0' : '#5a3a22', 4 + i * 2, 12 + j * 2, 2, 2);
      px(g, '#f6f0dc', 5, 9, 1, 3); px(g, '#f6f0dc', 5, 8, 1, 1); px(g, '#241e2a', 10, 9, 1, 3); px(g, '#241e2a', 10, 8, 1, 1);
    },
    chessset: g => {   // a crate with a chess set on top: Grimble's loot
      sh(g, 2, 13); px(g, '#6a4a28', 2, 13, 12, 8); px(g, '#a07040', 3, 14, 10, 6); px(g, '#c8a068', 3, 14, 10, 1); px(g, '#6a4a28', 3, 17, 10, 1);
      px(g, '#3a2818', 3, 9, 10, 5); for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) px(g, (i + j) % 2 ? '#f0e8d0' : '#6a4426', 3 + i * 2, 10 + j * 2, 2, 2);
      px(g, '#f6f0dc', 4, 6, 1, 3); px(g, '#f6f0dc', 4, 5, 1, 1); px(g, '#241e2a', 7, 6, 1, 3); px(g, '#241e2a', 7, 5, 1, 1); px(g, '#f6f0dc', 10, 7, 1, 2); px(g, '#f6f0dc', 9, 8, 3, 1);
    },
    keeplamp: (g, r, t) => {   // dark until the Black Bishop falls (RpgWorld.storyArt .lit), then bright
      const lit = !!(t && t.m && t.m._st && t.m._st.lit); sh(g, 5, 7); px(g, '#2a2a34', 7, 7, 2, 14); px(g, '#4a4a58', 7, 7, 1, 14); px(g, '#2a2a34', 5, 19, 6, 2); px(g, '#2a2a34', 4, 5, 8, 1); px(g, '#2a2a34', 5, 2, 6, 1); px(g, '#2a2a34', 4, 3, 1, 3); px(g, '#2a2a34', 11, 3, 1, 3);
      if (lit) { px(g, '#fff0a0', 5, 3, 6, 3); px(g, '#ffffff', 6, 3, 2, 1); px(g, '#ffe58a', 3, 4, 1, 1); px(g, '#ffe58a', 12, 4, 1, 1); px(g, '#ffe58a', 8, 1, 1, 1); } else { px(g, '#3c3c4c', 5, 3, 6, 3); px(g, '#5a5a6c', 6, 3, 2, 1); }
    },
    ghostship: (g, r, t) => { const b = blockOf(t.m, t.x, t.y, 'ghostship'); g.drawImage(shipSprite(b.w, b.h), b.i * P, b.j * P, P, P + 8, 0, 0, P, P + 8); }
  });
  PIECE_NAMES.forEach(k => { OBJ[k] = g => statue(g, k); UNDER[k] = 'stone'; BUILT[k] = 1; });
  Object.assign(UNDER, { chesstable: 'grass', chessset: 'grass', keeplamp: 'stone', ghostship: 'water' });
  BUILT.keeplamp = 1; BUILT.chesstable = 1;
  const ANIM = { flagpole: 1, banner: 1, campfire: 1, brazier: 1, fountain: 1, reeds: 1 };
  const object = (g, m, x, y, X, Y, frame) => {
    const k = kind(m, x, y); if (!OBJ[k]) return false; usePal(m.pal);
    const nb = k === 'fence' ? [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([dx, dy]) => kind(m, x + dx, y + dy) === 'fence' ? 1 : 0).join('') : k === 'hedge' ? [[-1, 0], [1, 0]].map(([dx, dy]) => kind(m, x + dx, y + dy) === 'hedge' ? 1 : 0).join('') : k === 'ghostship' ? Object.values(blockOf(m, x, y, 'ghostship')).join(',') : k === 'keeplamp' ? (m._st && m._st.lit ? 'lit' : 'dark') : '';
    const f = ANIM[k] ? ((frame || 0) + hash(x, y, 8)) % 4 : 0;
    g.drawImage(cached('o|' + m.pal + '|' + k + '|' + (hash(x, y, 4) % 4) + '|' + nb + '|' + f, P, P + 8, c => OBJ[k](c, rng(hash(x, y, 5) % 4 + 7), { m, x, y, frame: f })), X, Y - 8);
    return true;
  };

  /* ----- tile gates (bridges, thorns, runes...), chests, waystones, signs ----- */
  const spr = (key, draw) => cached(key, P, P + 8, draw);
  const GATE = {
    bridge: (g, open, t) => { const v = t.dir === 'v'; if (!open) { if (v) { px(g, '#5a3a1e', 1, 8, 1, 2); px(g, '#5a3a1e', 14, 8, 1, 2); } else { px(g, '#5a3a1e', 8, 8, 2, 1); px(g, '#5a3a1e', 8, 22, 2, 1); } for (let i = 0; i < 3; i++) px(g, '#8a6a40', v ? 3 + i * 4 : 8 + 0, v ? 8 + 0 : 10 + i * 4, 1, 1); return; }
      px(g, '#3c2410', v ? 2 : 0, v ? 8 : 10, v ? 12 : 16, v ? 16 : 12); for (let i = 0; i < 4; i++) { if (v) { px(g, '#a8723a', 3, 9 + i * 4, 10, 3); px(g, '#c08a4c', 3, 9 + i * 4, 10, 1); px(g, '#6a4220', 3, 11 + i * 4, 10, 1); } else { px(g, '#a8723a', 1 + i * 4, 11, 3, 10); px(g, '#c08a4c', 1 + i * 4, 11, 1, 10); px(g, '#6a4220', 3 + i * 4, 11, 1, 10); } }
      if (v) { px(g, '#d8c8a0', 2, 8, 1, 16); px(g, '#d8c8a0', 13, 8, 1, 16); px(g, '#6a5a3a', 1, 8, 1, 16); px(g, '#6a5a3a', 14, 8, 1, 16); } else { px(g, '#d8c8a0', 0, 10, 16, 1); px(g, '#d8c8a0', 0, 21, 16, 1); px(g, '#6a5a3a', 0, 9, 16, 1); px(g, '#6a5a3a', 0, 22, 16, 1); } },
    thorns: (g, open, t) => { if (open) return; px(g, C.shadow, 1, 21, 14, 2); for (let i = 0; i < 20; i++) { const x = 1 + (i * 7) % 13, y = 9 + (i * 5) % 12; px(g, i % 3 ? '#3a2a1e' : '#5a3a28', x, y, 3, 1); px(g, '#4a6a2a', x + 1, y + 1, 1, 2); } for (let i = 0; i < 12; i++) { const x = 1 + (i * 5) % 14, y = 9 + (i * 3) % 12; px(g, '#c0283c', x, y); } px(g, '#2a1a10', 3, 14, 10, 1); px(g, '#2a1a10', 2, 18, 12, 1); },
    vines: (g, open, t, f) => { if (open) return; const lit = t.look === 'light'; px(g, C.shadow, 1, 21, 14, 2);
      if (lit) { px(g, '#fff4b0', 7, 9, 2, 14); px(g, '#ffe58a', 6, 10, 1, 12); px(g, '#ffe58a', 9, 10, 1, 12); if ((f || 0) % 2) px(g, '#ffffff', 7, 11 + ((f || 0) * 3) % 9, 2, 2); }   // light shines through a gap in the vines
      for (let i = 0; i < 9; i++) { if (lit && i === 3) continue; const x = 1 + i * 2; const len = 8 + (i * 5) % 8; px(g, i % 2 ? '#2d7034' : '#1e5a28', x, 10, 2, len); px(g, '#68b858', x, 10, 1, len - 3); }
      if (lit) { px(g, '#3f9444', 0, 9, 7, 3); px(g, '#3f9444', 9, 9, 7, 3); px(g, '#68b858', 1, 9, 5, 1); px(g, '#68b858', 10, 9, 5, 1); } else { px(g, '#3f9444', 0, 9, 16, 3); px(g, '#68b858', 1, 9, 14, 1); }
      for (let i = 0; i < 4; i++) px(g, '#f2d040', 2 + i * 4, 14 + (i * 3) % 6, 1, 1); },
    hidden: (g, open, t, f) => { if (!open) return; const s = Math.floor(f || 0); [[4, 12], [10, 16], [7, 19], [12, 11]].forEach(([x, y], i) => { if ((s + i) % 3 === 0) { px(g, '#fff8c0', x, y - 1, 1, 3); px(g, '#fff8c0', x - 1, y, 3, 1); } else px(g, '#f2d040', x, y, 1, 1); }); },
    boulder: (g, open, t) => { if (!open) { OBJ.boulder(g, rng(7)); px(g, '#8a8494', 0, 18, 3, 2); return; } px(g, '#8a8494', 3, 19, 3, 2); px(g, '#666070', 9, 17, 2, 2); px(g, '#aaa4b4', 11, 20, 3, 1); },
    rune: (g, open, t, f) => { const gl = open ? 0 : .5 + .5 * Math.sin((f || 0) * .8); if (open) { px(g, '#15101c', 2, 8, 12, 15); px(g, '#2a2234', 4, 10, 8, 13); px(g, '#5a5668', 1, 8, 1, 15); px(g, '#5a5668', 14, 8, 1, 15); return; }
      px(g, C.outline, 1, 7, 14, 16); px(g, '#6a6678', 2, 8, 12, 15); px(g, '#8a869a', 2, 8, 12, 1); px(g, '#4a4658', 3, 20, 10, 1); px(g, '#4a4658', 8, 8, 1, 15); const c = gl > .6 ? '#ffe880' : '#d8a840';
      if (t.look === 'kp') { miniPiece(g, 'king', 3, 10, c); miniPiece(g, 'pawn', 9, 13, c); px(g, c, 3, 19, 10, 1); }   // the Endgame Door: a lone king and a pawn
      else { px(g, c, 6, 12, 4, 1); px(g, c, 7, 11, 2, 1); px(g, c, 7, 13, 2, 3); px(g, c, 6, 16, 4, 1); px(g, c, 5, 14, 1, 2); px(g, c, 10, 14, 1, 2); } },
    ice: (g, open, t) => { if (open) return; px(g, 'rgba(0,0,0,.2)', 1, 21, 14, 2); [[2, 11, 12, 10], [4, 9, 8, 2]].forEach(([x, y, w, h]) => { px(g, '#9ccae8', x, y, w, h); px(g, '#d4eefc', x, y, w, 2); px(g, '#7aaed0', x + w - 3, y, 3, h); }); px(g, '#ffffff', 4, 12, 2, 1); px(g, '#ffffff', 5, 10, 3, 1); px(g, '#6a9ec0', 5, 15, 5, 1); px(g, '#6a9ec0', 8, 15, 1, 4); },
    gate: (g, open, t) => { const top = open ? 8 : 22; px(g, '#2a2a34', 0, 8, 16, 2); for (let i = 0; i < 6; i++) { const x = 1 + i * 3; px(g, '#4a4a58', x, 10, 1, open ? 3 : 12); px(g, '#8a8a98', x, 10, 1, open ? 2 : 3); if (!open) px(g, '#2a2a34', x + 1, 10, 1, 12); } if (!open) { px(g, '#2a2a34', 0, 14, 16, 1); px(g, '#2a2a34', 0, 19, 16, 1); } px(g, '#2a2a34', 0, 8, 1, 14); px(g, '#2a2a34', 15, 8, 1, 14); }
  };
  const gateSprite = (kindName, open, dir, f, look) => spr('g|' + kindName + '|' + open + '|' + dir + '|' + f + '|' + (look || ''), c => (GATE[kindName] || GATE.thorns)(c, open, { dir, look }, f));
  const gate = (g, kindName, open, X, Y, t, dir, mp, look) => { if (mp) usePal(mp.pal); const f = (kindName === 'hidden' || kindName === 'rune' || kindName === 'vines') ? Math.floor((t || 0) / 300) % 6 : 0; g.drawImage(gateSprite(kindName, !!open, dir || 'h', f, look), X, Y - 8); };
  const chestSprite = (open, lock) => spr('chest|' + open + '|' + lock, c => { px(c, C.shadow, 2, 21, 13, 2); px(c, '#4a2e16', 2, 13, 12, 8); px(c, '#8a5a2e', 3, 14, 10, 6); px(c, '#a8723a', 3, 14, 10, 1); px(c, '#3a3a46', 2, 16, 12, 1);
    if (open) { px(c, '#4a2e16', 2, 9, 12, 5); px(c, '#2a1a10', 3, 10, 10, 3); px(c, '#f2c230', 5, 13, 6, 1); px(c, '#ffe880', 7, 12, 2, 1); } else { px(c, '#4a2e16', 3, 11, 10, 3); px(c, '#6a4220', 3, 11, 10, 1); px(c, lock ? '#d0584a' : '#f2c230', 7, 15, 2, 3); px(c, '#241a1e', 8, 16, 1, 1); } px(c, '#3a3a46', 3, 11, 1, 9); px(c, '#3a3a46', 12, 11, 1, 9); });
  const chest = (g, X, Y, open, lock) => g.drawImage(chestSprite(!!open, !!lock), X, Y - 8);
  const stoneSprite = (lit, f) => spr('wstone|' + lit + '|' + f, c => { px(c, C.shadow, 2, 21, 12, 2); px(c, '#4a4658', 3, 18, 10, 3); px(c, '#6a6678', 4, 18, 8, 1); [[6, 6, 4], [5, 8, 6], [5, 11, 6], [5, 14, 6], [4, 17, 8]].forEach(([x, y, w]) => { px(c, '#7a7690', x, y, w, 3); px(c, '#9a96b0', x, y, 2, 3); px(c, '#5a5670', x + w - 2, y, 2, 3); });
    if (lit) { px(c, '#8ae8ff', 7, 9, 2, 5); px(c, '#ffffff', 7, 10, 1, 2); px(c, '#8ae8ff', 6, 11, 4, 1); if (f % 2) { px(c, '#cfeeff', 3, 6, 1, 1); px(c, '#cfeeff', 12, 9, 1, 1); } else { px(c, '#cfeeff', 12, 5, 1, 1); px(c, '#cfeeff', 3, 10, 1, 1); } } else { px(c, '#4a4658', 7, 9, 2, 5); px(c, '#4a4658', 6, 11, 4, 1); } });
  const stone = (g, X, Y, lit, t) => g.drawImage(stoneSprite(!!lit, Math.floor((t || 0) / 350) % 4), X, Y - 8);
  const signSprite = () => spr('sign', c => { px(c, C.shadow, 3, 21, 10, 2); px(c, '#6a4220', 7, 12, 2, 9); px(c, '#a8723a', 2, 7, 12, 7); px(c, '#c89660', 2, 7, 12, 1); px(c, '#6a4220', 2, 13, 12, 1); px(c, '#3a2a1e', 4, 9, 8, 1); px(c, '#3a2a1e', 4, 11, 6, 1); });
  const sign = (g, X, Y) => g.drawImage(signSprite(), X, Y - 8);

  /* ----- small animals ----- */
  const CRIT = {
    bird: (g, X, Y, t, d, s) => { const w = Math.floor(t / 90 + s) % 2; px(g, '#2a2a34', X + 1, Y + 1, 3, 1); px(g, '#2a2a34', X, Y + (w ? 0 : 2), 1, 1); px(g, '#2a2a34', X + 4, Y + (w ? 0 : 2), 1, 1); },
    gull: (g, X, Y, t, d, s) => { const w = Math.floor(t / 130 + s) % 2; px(g, '#f4f4f8', X + 1, Y + 1, 4, 1); px(g, '#f4f4f8', X, Y + (w ? 0 : 2), 2, 1); px(g, '#f4f4f8', X + 5, Y + (w ? 0 : 2), 2, 1); px(g, '#e8a030', X + (d > 0 ? 6 : -1), Y + 1, 1, 1); },
    crow: (g, X, Y, t, d, s) => { const w = Math.floor(t / 110 + s) % 2; px(g, '#16141c', X + 1, Y + 1, 4, 2); px(g, '#16141c', X, Y + (w ? -1 : 2), 2, 1); px(g, '#16141c', X + 5, Y + (w ? -1 : 2), 2, 1); },
    butterfly: (g, X, Y, t, d, s) => { const w = Math.floor(t / 140 + s) % 2, c = ['#f4a0c8', '#f8e060', '#a0c8f8', '#ffffff'][s % 4]; px(g, c, X + (w ? 0 : 1), Y, 2, 2); px(g, c, X + 3, Y, 2, 2); px(g, '#3a2a2a', X + 2, Y, 1, 2); },
    rabbit: (g, X, Y, t, d, s) => { const hop = Math.floor(t / 220 + s) % 4 === 0 ? -1 : 0; px(g, '#d8d0c0', X + 1, Y + 4 + hop, 5, 3); px(g, '#d8d0c0', X + (d > 0 ? 5 : 0), Y + 2 + hop, 2, 3); px(g, '#d8d0c0', X + (d > 0 ? 5 : 1), Y + hop, 1, 3); px(g, '#fff', X + (d > 0 ? 0 : 6), Y + 5 + hop, 1, 1); px(g, '#2a2a34', X + (d > 0 ? 6 : 0), Y + 3 + hop, 1, 1); },
    chicken: (g, X, Y, t, d, s) => { const p = Math.floor(t / 260 + s) % 2; px(g, '#f4f0e8', X + 1, Y + 3, 5, 4); px(g, '#f4f0e8', X + (d > 0 ? 5 : 0), Y + 1 + p, 2, 3); px(g, '#d83a3a', X + (d > 0 ? 6 : 0), Y + p, 1, 1); px(g, '#e8a030', X + (d > 0 ? 7 : -1), Y + 2 + p, 1, 1); px(g, '#e8a030', X + 2, Y + 7, 1, 1); px(g, '#e8a030', X + 4, Y + 7, 1, 1); px(g, '#c8c0b0', X + (d > 0 ? 0 : 5), Y + 4, 2, 2); },
    crab: (g, X, Y, t, d, s) => { const p = Math.floor(t / 240 + s) % 2; px(g, '#d8583a', X + 1, Y + 2, 5, 3); px(g, '#d8583a', X, Y + (p ? 0 : 1), 1, 2); px(g, '#d8583a', X + 6, Y + (p ? 1 : 0), 1, 2); px(g, '#a8382a', X + 1, Y + 5, 1, 1); px(g, '#a8382a', X + 5, Y + 5, 1, 1); px(g, '#fff', X + 2, Y + 1, 1, 1); px(g, '#fff', X + 4, Y + 1, 1, 1); },
    fish: (g, X, Y, t, d, s) => { const k = (t / 900 + s * .37) % 3; if (k > 1) return; const h = Math.round(Math.sin(k * Math.PI) * 6); px(g, '#e8f4fc', X - 1, Y + 4, 5, 1); px(g, '#8ab8e0', X + 1, Y - h + 3, 3, 2); px(g, '#d8e8f8', X, Y - h + 3, 1, 1); },
    firefly: (g, X, Y, t, d, s) => { const a = .5 + .5 * Math.sin(t / 300 + s * 2); g.globalAlpha = a; px(g, '#ffffb0', X, Y, 2, 2); g.globalAlpha = a * .4; px(g, '#e8ff70', X - 1, Y - 1, 4, 4); g.globalAlpha = 1; },
    snow: (g, X, Y, t, d, s) => { g.globalAlpha = .9; px(g, '#ffffff', X, Y, 1 + (s % 2), 1 + (s % 2)); g.globalAlpha = 1; },
    dust: (g, X, Y, t, d, s) => { g.globalAlpha = .45; px(g, '#c8c0e0', X, Y, 1, 1); g.globalAlpha = 1; }
  };
  const critter = (g, kindName, X, Y, t, dir, seed) => { const f = CRIT[kindName]; if (f) f(g, Math.round(X), Math.round(Y), t, dir || 1, seed || 0); };
  // which animals live on a map: [{ kind, n, area: 'ground'|'sky'|'water'|'sand' }]
  const FAUNA = { birds: ['bird', 'sky'], gulls: ['gull', 'sky'], crows: ['crow', 'sky'], butterflies: ['butterfly', 'meadow'], fireflies: ['firefly', 'meadow'], rabbits: ['rabbit', 'ground'], chickens: ['chicken', 'ground'], crabs: ['crab', 'sandy'], fish: ['fish', 'water'], snow: ['snow', 'sky'], dust: ['dust', 'sky'] };

  /* ----- light: day and night tint, lamp glow ----- */
  const KF = [[0, [.34, .40, .70]], [5, [.38, .44, .74]], [6.5, [1, .78, .66]], [8, [1, .97, .92]], [17, [1, .97, .92]], [18.5, [1, .72, .55]], [20.5, [.55, .5, .75]], [22, [.36, .42, .72]], [24, [.34, .40, .70]]];
  const tint = (hour, light) => {
    if (light === 'cave') return { mul: [.5, .48, .64], night: .8, css: rgb([.5, .48, .64]) };
    if (light === 'gloom') { const d = tint(hour, 'day'), mul = [d.mul[0] * .78, d.mul[1] * .76, d.mul[2] * .9]; return { mul, night: Math.max(d.night, .34), css: rgb(mul) }; }   // the keep under the Black Bishop's shadow
    let h = ((hour % 24) + 24) % 24, i = 0; while (i < KF.length - 2 && KF[i + 1][0] <= h) i++;
    const a = KF[i], b = KF[i + 1], k = (h - a[0]) / (b[0] - a[0]), mul = [0, 1, 2].map(j => lerp(a[1][j], b[1][j], k)), night = Math.max(0, Math.min(1, (1 - (mul[0] + mul[1] + mul[2]) / 3 / .93) * 1.9));
    return { mul, night, css: rgb(mul) };
  };
  const lightsOf = m => { if (m._lights) return m._lights; const L = []; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const k = kind(m, x, y);
      if (k === 'lamp') L.push({ x: x * P + 8, y: y * P - 1, r: 34, c: '255,214,120' }); else if (k === 'brazier' || k === 'campfire') L.push({ x: x * P + 8, y: y * P + 2, r: 30, c: '255,150,60' });
      else if (k === 'building' && !same(m, x, y + 1, ['building', 'door']) && same(m, x, y - 1, ['building']) && (hash(x, y, 2) % 2 === 0)) L.push({ x: x * P + 8, y: y * P + 8, r: 17, c: '255,205,110', win: 1 }); else if (k === 'fountain') L.push({ x: x * P + 8, y: y * P + 8, r: 22, c: '140,210,255' }); else if (k === 'keeplamp' && m._st && m._st.lit) L.push({ x: x * P + 8, y: y * P - 1, r: 40, c: '255,222,140' }); }
    (m.stones || []).forEach(s => L.push({ x: s.x * P + 8, y: s.y * P + 4, r: 26, c: '120,230,255', stone: s.id })); m._lights = L; return L; };
  const drawLights = (g, m, cx, cy, vw, vh, night, t, litStones) => {
    if (night < .12) return; g.save(); g.globalCompositeOperation = 'lighter';
    lightsOf(m).forEach(l => { if (l.stone && !(litStones && litStones[l.stone])) return; const X = l.x - cx, Y = l.y - cy; if (X < -l.r || Y < -l.r || X > vw + l.r || Y > vh + l.r) return; const fl = 1 + .06 * Math.sin(t / 130 + l.x);
      const gr = g.createRadialGradient(X, Y, 1, X, Y, l.r * fl); gr.addColorStop(0, 'rgba(' + l.c + ',' + (.55 * night).toFixed(2) + ')'); gr.addColorStop(1, 'rgba(' + l.c + ',0)'); g.fillStyle = gr; g.fillRect(X - l.r, Y - l.r, l.r * 2, l.r * 2); });
    g.restore();
  };

  /* ----- minimap colours ----- */
  const MINI = { grass: '#4f8a3a', flowers: '#6a9a48', mushroom: '#3f7a5a', path: '#b89258', road: '#9c9484', sand: '#e0c888', snow: '#e8f0f8', ice: '#a8d4f0', stone: '#8c8678', carpet: '#a8283a', planks: '#8a5a30', water: '#3a76c4', rock: '#6a6474', wall: '#4e4c60', building: '#a8483a', door: '#f2c230', cave: '#4a4458', tree: '#245a2c', pine: '#1c4a34', bush: '#2d7034', hedge: '#2d7034', fence: '#7a5a38', pillar: '#a8a090', checker: '#9a94a0', inlay: '#c8a858', sunlit: '#8aae50', ghostship: '#7a8aa0', chessset: '#c8a068', chesstable: '#a8743e', keeplamp: '#f2c230', pawn: '#c4bcac', knight: '#c4bcac', bishop: '#c4bcac', rook: '#c4bcac', queen: '#c4bcac', king: '#c4bcac' };
  const miniColor = name => MINI[name] || '#706a60';

  /* ----- building interiors: a small animated room, drawn on a canvas (w x h pixels) ----- */
  const INT = {   // wall, floor a, floor b, what stands along the back wall
    hall: ['#5a4a6a', '#a07a4a', '#8a6638', ['shelf', 'table', 'banner']], dojo: ['#6a3a32', '#b89458', '#a07e44', ['rack', 'bell', 'banner']], library: ['#4a3a2e', '#8a5a34', '#76492a', ['shelf', 'shelf', 'shelf']],
    arena: ['#3a3a52', '#c8b890', '#6a5a4a', ['banner', 'trophy', 'banner']], study: ['#3e4a56', '#8a6a44', '#765a38', ['shelf', 'desk', 'lamp']], tavern: ['#5a3a2a', '#9a6a3a', '#845630', ['fire', 'barrels', 'table']],
    chart: ['#34506a', '#8a7a58', '#766846', ['map', 'table', 'map']], shop: ['#4a5a3a', '#a08050', '#8a6c40', ['shelf', 'counter', 'shelf']], palace: ['#6a2a3a', '#d8c8a0', '#b8a878', ['banner', 'throne', 'banner']],
    challenge: ['#3a4a5a', '#a89060', '#8e7648', ['trophy', 'table', 'trophy']], monastery: ['#6a5a4a', '#b0a088', '#9a8a72', ['candles', 'bell', 'candles']], war: ['#3a3a44', '#8a8478', '#746e64', ['map', 'table', 'rack']], keep: ['#4a4a5a', '#8a8478', '#746e64', ['banner', 'table', 'banner']]
  };
  const FURN = {
    shelf: (g, x, y, t) => { px(g, '#3a2818', x, y, 22, 26); px(g, '#5a3e22', x + 1, y + 1, 20, 24); for (let r = 0; r < 3; r++) { px(g, '#3a2818', x + 1, y + 8 + r * 8, 20, 1); for (let i = 0; i < 6; i++) px(g, ['#a8383a', '#3a6aa8', '#3a8a4a', '#d8b040', '#8a3aa8', '#c86a2a'][(i + r * 2) % 6], x + 2 + i * 3, y + 2 + r * 8, 2, 6); } },
    table: (g, x, y, t) => { px(g, '#3a2818', x + 2, y + 12, 3, 8); px(g, '#3a2818', x + 17, y + 12, 3, 8); px(g, '#7a5230', x, y + 8, 22, 5); px(g, '#a07040', x, y + 8, 22, 2); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) px(g, (i + j) % 2 ? '#f0e8d0' : '#5a3a22', x + 5 + i * 3, y + 3 + j * 2, 3, 2); },
    banner: (g, x, y, t) => { px(g, '#4a3a2a', x + 3, y, 16, 2); for (let j = 0; j < 22; j++) { const o = Math.round(Math.sin((j + t / 200) * .4)); px(g, '#a82838', x + 5 + o, y + 2 + j, 12, 1); } px(g, '#e8c04a', x + 10, y + 8, 2, 6); px(g, '#e8c04a', x + 8, y + 14, 6, 1); px(g, '#e8c04a', x + 10, y + 5, 2, 2); },
    rack: (g, x, y, t) => { px(g, '#3a2818', x, y + 8, 22, 3); px(g, '#3a2818', x + 1, y + 8, 2, 16); px(g, '#3a2818', x + 19, y + 8, 2, 16); for (let i = 0; i < 5; i++) { px(g, '#c8c8d4', x + 4 + i * 3, y + 1, 1, 14); px(g, '#8a6a30', x + 3 + i * 3, y + 14, 3, 2); px(g, '#e8e8f0', x + 4 + i * 3, y + 1, 1, 3); } },
    bell: (g, x, y, t) => { const sw = Math.round(Math.sin(t / 700) * 1); px(g, '#4a3a2a', x + 2, y, 18, 2); px(g, '#4a3a2a', x + 10, y + 2, 2, 4); px(g, '#d8b040', x + 7 + sw, y + 6, 8, 8); px(g, '#f0d070', x + 8 + sw, y + 6, 2, 8); px(g, '#a88020', x + 5 + sw, y + 13, 12, 2); px(g, '#6a5010', x + 10 + sw, y + 15, 2, 2); },
    trophy: (g, x, y, t) => { px(g, '#3a2818', x + 2, y + 10, 18, 16); px(g, '#5a3e22', x + 3, y + 11, 16, 14); px(g, '#d8b040', x + 7, y + 13, 8, 5); px(g, '#f0d070', x + 8, y + 13, 2, 5); px(g, '#d8b040', x + 10, y + 18, 2, 3); px(g, '#d8b040', x + 8, y + 21, 6, 1); px(g, '#d8b040', x + 5, y + 14, 2, 3); px(g, '#d8b040', x + 15, y + 14, 2, 3); },
    desk: (g, x, y, t) => { px(g, '#3a2818', x + 1, y + 12, 3, 12); px(g, '#3a2818', x + 18, y + 12, 3, 12); px(g, '#6a4628', x, y + 9, 22, 4); px(g, '#8a6038', x, y + 9, 22, 1); px(g, '#f0e8d0', x + 3, y + 5, 7, 4); px(g, '#a8383a', x + 13, y + 6, 5, 3); px(g, '#2a2a34', x + 11, y + 2, 1, 7); },
    lamp: (g, x, y, t) => { px(g, '#3a3a46', x + 10, y + 8, 2, 16); px(g, '#3a3a46', x + 7, y + 22, 8, 2); px(g, '#f6d77a', x + 6, y + 2, 10, 7); px(g, '#fff4c0', x + 8, y + 3, 4, 3); },
    fire: (g, x, y, t) => { px(g, '#3a3030', x, y + 4, 22, 22); px(g, '#15101c', x + 3, y + 8, 16, 18); const f = Math.floor(t / 130) % 3; flame(g, x + 8, y + 24, f); flame(g, x + 12, y + 24, f + 1); px(g, '#5a3a1e', x + 5, y + 23, 12, 3); px(g, '#6a6070', x, y, 22, 5); },
    barrels: (g, x, y, t) => { [[0, 8], [11, 8], [5, 14]].forEach(([dx, dy]) => { px(g, '#6a4220', x + dx, y + dy, 10, 11); px(g, '#8a5a2e', x + dx + 1, y + dy + 1, 8, 9); px(g, '#3a2e2a', x + dx, y + dy + 3, 10, 1); px(g, '#3a2e2a', x + dx, y + dy + 7, 10, 1); }); },
    map: (g, x, y, t) => { px(g, '#3a2818', x + 1, y + 3, 20, 16); px(g, '#e8d8a8', x + 2, y + 4, 18, 14); px(g, '#4a8ad0', x + 4, y + 6, 6, 5); px(g, '#6aa850', x + 11, y + 8, 6, 6); px(g, '#c0283c', x + 8, y + 13, 1, 1); px(g, '#8a6a30', x + 5, y + 15, 10, 1); },
    counter: (g, x, y, t) => { px(g, '#5a3a22', x, y + 8, 22, 14); px(g, '#8a5a30', x, y + 6, 22, 4); px(g, '#a87440', x, y + 6, 22, 1); px(g, '#d8b040', x + 4, y + 2, 4, 4); px(g, '#c85a3a', x + 12, y + 3, 6, 3); },
    throne: (g, x, y, t) => { px(g, '#d8b040', x + 3, y + 2, 16, 24); px(g, '#8a1c2c', x + 5, y + 6, 12, 16); px(g, '#f0d070', x + 3, y + 2, 16, 2); px(g, '#f0d070', x + 3, y + 22, 16, 3); px(g, '#c0283c', x + 7, y + 10, 8, 8); },
    candles: (g, x, y, t) => { [[2, 12], [9, 8], [16, 13]].forEach(([dx, dy], i) => { px(g, '#f4f0e0', x + dx, y + dy, 3, 12); flame(g, x + dx, y + dy, Math.floor(t / 150 + i) % 3); }); }
  };
  const interior = (g, type, w, h, t, look) => {
    const I = INT[type] || INT.hall, wallH = Math.round(h * .5);
    g.fillStyle = I[0]; g.fillRect(0, 0, w, wallH); g.fillStyle = shade(I[0], .8); g.fillRect(0, wallH - 4, w, 4); g.fillStyle = shade(I[0], 1.15); for (let x = 0; x < w; x += 12) g.fillRect(x, 0, 1, wallH - 4);
    for (let y = wallH; y < h; y += 8) for (let x = 0; x < w; x += 16) { g.fillStyle = ((x >> 4) + (y >> 3)) % 2 ? I[1] : I[2]; g.fillRect(x, y, 16, 8); }
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, wallH, w, 3);
    // window with a sky
    g.fillStyle = '#2a1e16'; g.fillRect(w - 40, 8, 26, 26); g.fillStyle = '#8ac8f0'; g.fillRect(w - 38, 10, 22, 22); g.fillStyle = '#e8f6ff'; g.fillRect(w - 38, 10, 8, 6); g.fillStyle = '#2a1e16'; g.fillRect(w - 28, 10, 2, 22); g.fillRect(w - 38, 20, 22, 2);
    const slots = [6, Math.round(w / 2 - 11), w - 80 > 60 ? 50 : 60].map((x, i) => i === 0 ? 6 : i === 1 ? Math.round(w * .38) : Math.round(w * .62));
    (I[3] || []).forEach((f, i) => { if (FURN[f]) FURN[f](g, [8, Math.round(w * .36), Math.round(w * .66)][i] - (i === 2 ? 4 : 0), wallH - 24, t); });
    // rug and the keeper
    g.fillStyle = '#7a2434'; g.fillRect(Math.round(w / 2) - 30, wallH + 6, 60, h - wallH - 12); g.fillStyle = '#d8b040'; g.fillRect(Math.round(w / 2) - 30, wallH + 6, 60, 1); g.fillRect(Math.round(w / 2) - 30, h - 7, 60, 1);
    if (look) person(g, look, 'down', 0, Math.round(w / 2) - 8, wallH + 6, null, type);
  };

  // more people for the new places
  Object.assign(LOOKS, {
    farmer: { skin: '#e0a878', hair: '#8a5a2a', tunic: '#7aa05a', pants: '#6a5a3a', boots: '#4a3220', belt: '#8a6a3a', head: 'straw', headc: '#e2c35a' },
    peddler: { skin: '#d8a070', hair: '#3a2a1a', tunic: '#a8582a', pants: '#4a3a2a', boots: '#2a1e14', belt: '#d8b040', hood: '#7a4a2a' },
    pilgrim: { skin: '#e8d0c0', hair: '#c8c8e0', tunic: '#7a78b8', pants: '#4a4878', boots: '#2a2848', belt: '#e8e0ff', robe: 1, hood: '#5a58a0', beard: 1 },
    mossback: { skin: '#a8b888', hair: '#6a8a4a', tunic: '#4a6a34', pants: '#3a5a2a', boots: '#2a3a1e', belt: '#8a6a3a', robe: 1, beard: 1, hood: '#3a5a2a' },
    beachcomber: { skin: '#d09868', hair: '#d8c8a8', tunic: '#5a9ab0', pants: '#8a7a5a', boots: '#5a4a30', belt: '#c8a050', head: 'bandana', headc: '#e0584a' },
    bard: { skin: '#f0c49c', hair: '#8a3a1a', tunic: '#3a8a8a', pants: '#7a3a5a', boots: '#3a2030', belt: '#e8c040', head: 'cap', headc: '#c8503a' },
    ghost: { skin: '#c8e0f0', hair: '#e8f4ff', tunic: '#8ab0d0', pants: '#6a90b0', boots: '#6a90b0', belt: '#e8f4ff', head: 'tricorn', headc: '#4a6a8a', beard: 1, alpha: .62 }
  });

  root.RpgArt = { P, C, PALS, usePal, BODY, LOOKS, GROUND, OBJ, UNDER, HEAD, ground, layer, object, isObject, person, badge, arrow, lookOf, shade, kind, gate, chest, stone, sign, critter, FAUNA, CRIT, tint, lightsOf, drawLights, miniColor, MINI, interior, INT, GATE, baseOf, hash, rng, px,
    setStory, lightOf, PIECES, JOBS, ICON_COLORS, jobOf, _cache: cache };
})(typeof window !== 'undefined' ? window : globalThis);
