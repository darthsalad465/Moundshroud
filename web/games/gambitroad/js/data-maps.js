/* Gambit Road — maps, built by a small layout helper so they stay easy to read and change.
 * Tile legend (the engine's): . grass , flowers " tall grass : path c cobble T tree P pine B bush r rock ~ water = bridge
 * R roof H wall D door (warp) d shut door f fence w well s sign G grave # stone wall X ruin wall p pillar _ stone floor
 * F wood floor W inner wall t table k shelf b bed C counter h hearth o dungeon floor O dungeon wall a dais.
 * Every house door is a D tile; data-world.js puts a warp on it. Exits off the map edge are path tiles with a warp. */
(function (root) {
  const GR = root.GR = root.GR || {};
  GR.DATA = GR.DATA || {};

  function Map(w, h, fill) {
    const g = Array.from({ length: h }, () => Array(w).fill(fill));
    const M = {
      w, h, g,
      set(x, y, c) { if (x >= 0 && y >= 0 && x < w && y < h) g[y][x] = c; return M; },
      get(x, y) { return g[y] && g[y][x]; },
      rect(x, y, rw, rh, c) { for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) M.set(x + i, y + j, c); return M; },
      frame(c, t) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < t || y < t || x >= w - t || y >= h - t) g[y][x] = c; return M; },
      hpath(x0, x1, y, c = ':', wd = 1) { for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let k = 0; k < wd; k++) M.set(x, y + k, c); return M; },
      vpath(x, y0, y1, c = ':', wd = 1) { for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let k = 0; k < wd; k++) M.set(x + k, y, c); return M; },
      /* a house: roof rows then one wall row with a door in the middle; returns the door square */
      house(x, y, hw, hh) { M.rect(x, y, hw, hh - 1, 'R').rect(x, y + hh - 1, hw, 1, 'H'); const d = { x: x + (hw >> 1), y: y + hh - 1 }; M.set(d.x, d.y, 'D'); return d; },
      /* scatter a tile over squares that are currently `on`, deterministic */
      scatter(c, n, seed, on = '.', area) {
        let s = seed * 9301 + 49297; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
        const [ax, ay, aw, ah] = area || [0, 0, w, h];
        for (let k = 0, tries = 0; k < n && tries < n * 30; tries++) { const x = ax + Math.floor(rnd() * aw), y = ay + Math.floor(rnd() * ah); if (g[y] && g[y][x] === on) { g[y][x] = c; k++; } }
        return M;
      },
      rows() { return g.map(r => r.join('')); }
    };
    return M;
  }
  /* an interior: wood floor in walls, one door in the bottom wall */
  function room(w, h, furnish) {
    const M = Map(w, h, 'F').frame('W', 1).rect(0, 0, w, 2, 'W');
    const door = { x: w >> 1, y: h - 1 }; M.set(door.x, door.y, 'D');
    if (furnish) furnish(M);
    return { tiles: M.rows(), door };
  }
  GR.DATA.layout = { Map, room };
  const maps = GR.DATA.maps = {}, doors = GR.DATA.doors = {};
  const put = (id, meta, M) => { maps[id] = Object.assign({ tiles: M.tiles || M.rows() }, meta); };

  /* ================================================== Chapter One: Fileford and the Meadow Marches */
  {
    const M = Map(34, 26, '.').frame('T', 2);
    M.vpath(16, 2, 25, ':', 2).hpath(2, 33, 13, ':', 2);
    doors.fileford = {
      longhouse: M.house(12, 3, 10, 5),
      inn: M.house(3, 8, 8, 4),
      muster: M.house(23, 8, 8, 4)
    };
    M.rect(19, 16, 6, 5, 'c'); M.set(21, 17, 'w');
    M.rect(4, 17, 7, 1, 'f').rect(4, 22, 7, 1, 'f').rect(4, 17, 1, 6, 'f').rect(10, 17, 1, 6, 'f').rect(5, 18, 5, 4, '"');
    M.set(15, 24, 's').set(30, 12, 's').set(19, 11, 's');
    M.scatter('B', 8, 3).scatter(',', 22, 5).scatter('T', 6, 7, '.', [2, 2, 30, 22]);
    M.set(33, 13, ':').set(33, 14, ':');
    put('fileford', { name: 'Fileford', sub: 'The last village on the first rank', biome: 'village', border: 'T', ambient: 'day', checkpoint: { x: 7, y: 13 } }, M);
  }
  {
    const M = Map(46, 28, '.').frame('T', 2);
    M.hpath(0, 30, 13, ':', 2).vpath(30, 6, 21, ':', 2).hpath(30, 45, 20, ':', 2);
    M.rect(20, 2, 3, 24, '~').rect(20, 13, 3, 2, '=');
    doors.meadow = { mill: M.house(33, 2, 8, 5) };
    M.scatter('"', 140, 11).scatter(',', 30, 12).scatter('T', 22, 13).scatter('B', 14, 14).scatter('r', 6, 15);
    M.rect(34, 7, 7, 2, '.').vpath(37, 7, 8, ':');
    M.set(0, 13, ':').set(0, 14, ':').set(45, 20, ':').set(45, 21, ':').set(8, 12, 's').set(43, 19, 's');
    put('meadow', { name: 'The Meadow Marches', sub: 'Grass in squares, as far as you can see', biome: 'wilds', border: 'T', ambient: 'day' }, M);
  }
  /* ================================================== Chapter Two: Slantmere and the Glasswood */
  {
    const M = Map(36, 26, 'c').frame('#', 1);
    M.rect(1, 1, 34, 1, 'T').rect(1, 24, 34, 1, 'T');
    for (let i = 2; i < 24; i++) M.set(i + 4, i, ':'); /* the long diagonal street */
    M.hpath(0, 10, 18, ':', 2).vpath(30, 0, 6, ':', 2);
    doors.slantmere = {
      cathedral: M.house(13, 2, 12, 6),
      inn: M.house(2, 9, 8, 4),
      muster: M.house(26, 12, 8, 4)
    };
    M.rect(17, 15, 6, 6, '.').scatter(',', 10, 21, '.', [17, 15, 6, 6]).set(19, 17, 'w');
    M.set(0, 18, ':').set(0, 19, ':').set(30, 0, ':').set(31, 0, ':').set(28, 7, 's').set(3, 17, 's');
    put('slantmere', { name: 'Slantmere', sub: 'A cathedral town built along one long diagonal', biome: 'village', border: '#', ambient: 'day', checkpoint: { x: 6, y: 13 } }, M);
  }
  {
    const M = Map(42, 30, '.').frame('P', 2);
    M.vpath(30, 20, 29, ':', 2).hpath(8, 31, 20, ':', 2).vpath(8, 6, 20, ':', 2).hpath(8, 41, 6, ':', 2);
    M.scatter('P', 70, 21).scatter('"', 90, 22).scatter(',', 20, 23).scatter('B', 16, 24).scatter('r', 8, 25);
    M.set(30, 29, ':').set(31, 29, ':').set(41, 6, ':').set(41, 7, ':').set(28, 19, 's');
    put('glasswood', { name: 'The Glasswood', sub: 'Pines with leaves like coloured glass', biome: 'wilds', border: 'P', ambient: 'forest' }, M);
  }
  /* ================================================== Chapter Three: Castlemarch and the Bastion Fields */
  {
    const M = Map(36, 26, '_').frame('#', 2);
    M.hpath(0, 33, 6, ':', 2).vpath(17, 6, 25, ':', 2);
    doors.castlemarch = {
      keep: M.house(13, 13, 10, 5),
      inn: M.house(3, 10, 8, 4),
      muster: M.house(25, 10, 8, 4)
    };
    for (const x of [5, 9, 26, 30]) M.set(x, 20, 'p');
    M.set(0, 6, ':').set(0, 7, ':').set(17, 25, ':').set(18, 25, ':').set(15, 22, 's').set(3, 5, 's');
    put('castlemarch', { name: 'Castlemarch', sub: 'A river fortress of rooks and towers', biome: 'ruins', border: '#', ambient: 'day', checkpoint: { x: 7, y: 15 } }, M);
  }
  {
    const M = Map(44, 30, '.').frame('r', 2);
    M.vpath(17, 0, 24, ':', 2).hpath(17, 34, 24, ':', 2).vpath(34, 8, 24, ':', 2);
    M.rect(30, 2, 10, 5, '#').rect(33, 6, 4, 1, '_').set(34, 6, '_').set(35, 6, '_');
    M.scatter('"', 100, 31).scatter('r', 26, 32).scatter('B', 12, 33).scatter('T', 10, 34).scatter(',', 12, 35);
    M.set(17, 0, ':').set(18, 0, ':').set(34, 7, ':').set(35, 7, ':').set(19, 3, 's');
    put('bastion', { name: 'The Bastion Fields', sub: 'Siege lines in the long grass', biome: 'wilds', border: 'r', ambient: 'dusk' }, M);
  }
  /* ================================================== Chapter Four: the Mirror Keep */
  {
    const M = Map(34, 32, 'o').frame('O', 2);
    M.vpath(16, 2, 31, '_', 2).hpath(4, 29, 16, '_', 2);
    for (let y = 4; y < 28; y += 4) { M.set(12, y, 'p'); M.set(21, y, 'p'); }
    M.rect(14, 2, 6, 3, '#'); M.set(16, 4, 'D'); M.set(17, 4, '#');
    doors.mirrorkeep = { throne: { x: 16, y: 4 } };
    M.set(16, 31, '_').set(17, 31, '_').set(14, 27, 's');
    put('mirrorkeep', { name: 'The Mirror Keep', sub: 'Every hall reflects a hall that is not there', biome: 'dungeon', border: 'O', ambient: 'dark', checkpoint: { x: 17, y: 28 } }, M);
  }

  /* ================================================== interiors */
  const inn = M => { M.rect(1, 2, 4, 1, 'C').set(1, 3, 'C').rect(10, 2, 2, 1, 'h').set(12, 3, 'k').set(12, 4, 'k').set(8, 5, 't').set(4, 6, 't').set(9, 7, 't').set(12, 7, 'b').set(12, 8, 'b'); };
  const muster = M => { M.rect(1, 2, 5, 1, 'C').set(1, 3, 'C').rect(9, 2, 4, 1, 'k').set(6, 6, 't').set(9, 6, 't'); };
  const ROOMS = {
    fileford_longhouse: ['The Long House', 'Where Fileford argues and decides', M => { M.rect(4, 4, 6, 2, 't').rect(1, 2, 2, 1, 'k').rect(11, 2, 2, 1, 'h'); }, 'fileford', 'longhouse', 14, 11],
    fileford_inn: ['The Pawn and Pillow', 'Fileford\'s inn. Beds for every rank.', inn, 'fileford', 'inn', 14, 11],
    fileford_muster: ['Fileford Muster Hall', 'Sign up here. Bring your own boots.', muster, 'fileford', 'muster', 14, 11],
    meadow_mill: ['Ashgrove Mill', 'The great wheel has stopped turning', M => { M.rect(4, 3, 6, 3, '#').set(6, 6, 't').rect(1, 2, 2, 1, 'k'); }, 'meadow', 'mill', 14, 11],
    slantmere_cathedral: ['Cathedral of the Long Diagonal', 'The windows run corner to corner', M => { for (let y = 4; y < 9; y += 2) { M.rect(2, y, 4, 1, 't').rect(10, y, 4, 1, 't'); } M.rect(6, 2, 4, 1, 'a'); }, 'slantmere', 'cathedral', 16, 12],
    slantmere_inn: ['The Leaning Bishop', 'Slantmere\'s inn. The floor tilts a little.', inn, 'slantmere', 'inn', 14, 11],
    slantmere_muster: ['Slantmere Muster Hall', 'Clerics and riders sign on here', muster, 'slantmere', 'muster', 14, 11],
    castlemarch_keep: ['Castlemarch Keep', 'The war room of the river fortress', M => { M.rect(4, 4, 6, 3, 't').rect(1, 2, 3, 1, 'k').rect(11, 2, 2, 1, 'k'); }, 'castlemarch', 'keep', 14, 11],
    castlemarch_inn: ['The Castled King', 'Castlemarch\'s inn, inside the walls', inn, 'castlemarch', 'inn', 14, 11],
    castlemarch_muster: ['Castlemarch Muster Hall', 'Towers need wardens', muster, 'castlemarch', 'muster', 14, 11],
    mirrorkeep_throne: ['The Hollow Throne', 'A throne room of black glass', M => { M.rect(6, 2, 4, 1, 'a').rect(2, 4, 1, 5, 'p').rect(13, 4, 1, 5, 'p'); }, 'mirrorkeep', 'throne', 16, 12]
  };
  GR.DATA.rooms = {};
  Object.keys(ROOMS).forEach(id => {
    const [name, sub, furnish, town, key, w, h] = ROOMS[id];
    const r = room(w, h, furnish);
    maps[id] = { name, sub, biome: 'interior', border: 'W', ambient: 'indoor', interior: true, tiles: r.tiles };
    GR.DATA.rooms[id] = { town, key, door: r.door };
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = GR.DATA;
})(typeof window !== 'undefined' ? window : globalThis);
