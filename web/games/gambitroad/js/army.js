/* Gambit Road — your army. Pure logic with no DOM, so tests can load it in Node.
 * A piece: { id, type, name, lvl, xp, hurt, hero }. Types follow ChessWars: 1 pawn, 2 knight, 3 bishop, 4 rook, 5 queen, 6 king.
 * The hero is the player's king and fights in every battle. Captured pieces are hurt until healed.
 * Promotion at a shrine: pawn lv 3 -> knight or bishop, knight or bishop lv 5 -> rook, rook lv 7 -> queen. */
(function (root) {
  const NAMES = { 1: 'pawn', 2: 'knight', 3: 'bishop', 4: 'rook', 5: 'queen', 6: 'king' };
  const GLYPH = { 1: '♙', 2: '♘', 3: '♗', 4: '♖', 5: '♕', 6: '♔' };
  const VAL = { 1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 0 };
  const POOL = {
    1: ['Tam', 'Hedda', 'Brin', 'Osk', 'Lise', 'Pell', 'Wat', 'Nan', 'Cobb', 'Ida', 'Rafe', 'Mabel', 'Jory', 'Fenn', 'Agny', 'Dace'],
    2: ['Sir Bramble', 'Dame Quill', 'Sir Harrow', 'Dame Fallow', 'Sir Corriden'],
    3: ['Brother Lume', 'Sister Vane', 'Brother Ashby', 'Sister Merrow'],
    4: ['Warder Stone', 'Warder Pike', 'Warder Holm'],
    5: ['Champion Isolde', 'Champion Rhee']
  };
  const xpNeed = lvl => 20 * lvl;
  const heroNeed = lvl => 20 * lvl;
  const cap = S => Math.min(40, 6 + 2 * ((S && S.p && S.p.lvl) || 1));

  function nameFor(S, type) {
    const used = new Set((S.army || []).map(x => x.name)), pool = POOL[type] || POOL[1];
    const free = pool.find(n => !used.has(n));
    return free || (pool[0] + ' ' + (S.army.length + 1));
  }
  function starting() {
    return [{ id: 'hero', type: 6, name: 'You', lvl: 1, xp: 0, hurt: false, hero: true },
      { id: 'p1', type: 1, name: 'Tam', lvl: 1, xp: 0, hurt: false },
      { id: 'p2', type: 1, name: 'Hedda', lvl: 1, xp: 0, hurt: false },
      { id: 'p3', type: 1, name: 'Brin', lvl: 1, xp: 0, hurt: false },
      { id: 'p4', type: 1, name: 'Osk', lvl: 1, xp: 0, hurt: false }];
  }
  function add(S, type, name) {
    S.nextId = (S.nextId || 10) + 1;
    const p = { id: 'u' + S.nextId, type, name: name || nameFor(S, type), lvl: 1, xp: 0, hurt: false };
    S.army.push(p); return p;
  }
  const sorted = S => S.army.slice().sort((a, b) => (!!b.hero - !!a.hero) || (VAL[b.type] - VAL[a.type]) || (b.lvl - a.lvl) || a.name.localeCompare(b.name));
  /* the pieces taken into a battle: the hero first, then healthy pieces by value and level, up to max (default: command cap) */
  function pick(S, max) {
    const n = Math.max(1, max || cap(S));
    return sorted(S).filter(x => x.hero || !x.hurt).slice(0, n);
  }
  function toArmy(list) { const a = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }; list.forEach(x => { a[x.type]++; }); return a; }

  /* after a won battle: captured pieces are hurt; survivors earn xp. Returns messages about level-ups. */
  function afterBattle(S, deployedIds, capturedIds, xpEach) {
    const out = [], cap = new Set(capturedIds || []);
    (deployedIds || []).forEach(id => {
      const x = S.army.find(y => y.id === id); if (!x || x.hero) return;
      if (cap.has(id)) { x.hurt = true; return; }
      x.xp += xpEach || 0;
      while (x.xp >= xpNeed(x.lvl)) { x.xp -= xpNeed(x.lvl); x.lvl++; out.push(x.name + ' reached level ' + x.lvl + '.'); }
      if (canPromote(x).length && !x.toldPromote) { x.toldPromote = true; out.push(x.name + ' can be promoted at a Promotion Shrine.'); }
    });
    return out;
  }
  function heroXp(S, n) {
    const p = S.p; p.xp += n || 0; let up = 0;
    while (p.xp >= heroNeed(p.lvl)) { p.xp -= heroNeed(p.lvl); p.lvl++; up++; }
    return up;
  }
  function heal(S) { let n = 0; S.army.forEach(x => { if (x.hurt) { x.hurt = false; n++; } }); return n; }
  function canPromote(x) {
    if (!x || x.hero) return [];
    if (x.type === 1 && x.lvl >= 3) return [2, 3];
    if ((x.type === 2 || x.type === 3) && x.lvl >= 5) return [4];
    if (x.type === 4 && x.lvl >= 7) return [5];
    return [];
  }
  function promote(S, id, type) {
    const x = S.army.find(y => y.id === id); if (!x || !canPromote(x).includes(type)) return false;
    x.type = type; x.lvl = 1; x.xp = 0; x.toldPromote = false; return true;
  }
  /* a lost battle: half the crowns (rounded down) are gone, the army is tended at the inn */
  function defeat(S) { const lost = Math.floor((S.gold || 0) / 2); S.gold = Math.max(0, (S.gold || 0) - lost); heal(S); return lost; }

  const label = x => GLYPH[x.type] + ' ' + x.name + (x.hero ? '' : ' (' + NAMES[x.type] + ')');
  const describe = x => !x ? '' : x.hero ? 'You. The king of your army: if you are captured, the battle is lost.' :
    'A ' + NAMES[x.type] + ', level ' + x.lvl + '. ' + (x.hurt ? 'Hurt: rest at an inn or use a Mending Tonic. ' : '') +
    (canPromote(x).length ? 'Ready to promote to ' + canPromote(x).map(t => NAMES[t]).join(' or ') + ' at a Promotion Shrine.' : x.type === 5 ? 'A queen cannot be promoted further.' : 'Promotes at level ' + ({ 1: 3, 2: 5, 3: 5, 4: 7 }[x.type]) + '.');
  /* the overworld sprite for a group: its own, or a grey statue of its strongest piece */
  function groupSprite(id) {
    const g = root && root.GR && root.GR.DATA.groups[id]; if (!g) return 'g1';
    if (g.sprite) return g.sprite;
    for (const t of [5, 4, 3, 2, 6, 1]) if (+g.army[t]) return 'g' + t;
    return 'g1';
  }

  const API = { NAMES, GLYPH, VAL, POOL, xpNeed, heroNeed, cap, starting, add, nameFor, sorted, pick, toArmy, afterBattle, heroXp, heal, canPromote, promote, defeat, label, describe, groupSprite };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root && root.GR) root.GR.Army = API;
})(typeof window !== 'undefined' ? window : null);
