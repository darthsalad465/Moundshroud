/* Gambit Road — who's who, what stands where, the grey groups you fight, the duels, items, quests and every conversation.
 * Entities per map (same format as the engine): npc { speaker, talk, marker, when }, object { sprite, use }, enemy { group },
 * warp { to, tx, ty, dir, cond, deny }, chest { item | gold }. Groups: { name, desc, n (squares), army {1..6}, ai, gold, xp, joins, after }.
 * Dialogue trees: { node: { l: [[speaker, text, cond?]], c: [{ t, n, if, do }], n, do(G,S), then(G,S) } }. */
(function (root) {
  const GR = root.GR, D = GR.DATA, P = GR.PAL;
  const F = k => GR.State.flag(k), Q = id => GR.Quests.stage(id), ch = () => (GR.S && GR.S.chapter) || 1;
  const A = (p, n, b, r, q, k) => ({ 1: p, 2: n, 3: b, 4: r, 5: q, 6: k });

  /* ------------------------------------------------------------------ speakers */
  const sp = (name, title, o) => ({
    name, title,
    sprite: { skin: o.skin, hair: o.hair, cloak: o.cloak, dark: o.dark, accent: o.accent, hat: o.hat, helm: o.helm, beard: o.beard, hood: o.hood, small: o.small },
    portrait: { style: o.style || 'short', skin: o.skin, hair: o.hair, cloth: o.cloak, trim: o.accent, bg: o.bg || o.dark, mouth: o.mouth || 'smile', beard: o.beard, helm: o.helm, hat: o.hat, blush: o.blush, tired: o.tired, scar: o.scar }
  });
  const grey = { skin: P.stone3, hair: P.stone2, cloak: P.stone1, dark: P.stone0, accent: P.violet3, bg: P.violet0, mouth: 'flat', tired: true };
  D.speakers = {
    n: { name: '' },
    player: sp('{name}', 'Heir of Fileford', { skin: P.skin[1], hair: P.wood1, cloak: P.parch1, dark: P.wood1, accent: P.ember3, mouth: 'flat' }),
    marrow: sp('Reeve Marrow', 'Fileford', { skin: P.skin[2], hair: P.stone3, cloak: P.moss2, dark: P.moss1, accent: P.ember2, beard: P.stone3, mouth: 'grin' }),
    wynn: sp('Elder Wynn', 'Fileford Long House', { skin: P.skin[0], hair: P.stone4, cloak: P.violet2, dark: P.violet1, accent: P.ember3, style: 'long', tired: true }),
    bess: sp('Bess Hollin', 'Innkeeper', { skin: P.skin[1], hair: P.ember1, cloak: P.ember1, dark: P.wood1, accent: P.parch2, style: 'long', mouth: 'grin', blush: true }),
    ada: sp('Sergeant Ada', 'Fileford Muster Hall', { skin: P.skin[3], hair: P.ink2, cloak: P.slate2, dark: P.slate1, accent: P.stone3, helm: true, style: 'cropped', mouth: 'flat' }),
    penn: sp('Drillmaster Penn', 'Sparring yard', { skin: P.skin[1], hair: P.wood0, cloak: P.slate3, dark: P.slate1, accent: P.ember3, beard: P.wood0, mouth: 'grin' }),
    gil: sp('Old Gil', 'Plays for coins', { skin: P.skin[0], hair: P.stone4, cloak: P.wood2, dark: P.wood0, accent: P.parch2, hat: P.wood1, beard: P.stone4, tired: true }),
    lark: sp('Lark Bramble', 'Fileford', { skin: P.skin[2], hair: P.wood0, cloak: P.moss3, dark: P.moss1, accent: P.ember3, style: 'wild', mouth: 'frown' }),
    ashgrove: sp('Miller Ashgrove', 'Blanked', grey),
    ashgrove_free: sp('Miller Ashgrove', 'Ashgrove Mill', { skin: P.skin[1], hair: P.parch1, cloak: P.parch0, dark: P.wood1, accent: P.ember2, beard: P.parch1, mouth: 'smile' }),
    quill: sp('Dame Quill', 'Knight of the Mill', { skin: P.skin[1], hair: P.ember2, cloak: P.slate3, dark: P.slate1, accent: P.ember3, style: 'braid', mouth: 'smile' }),
    orrin: sp('Dean Orrin', 'Slantmere', { skin: P.skin[2], hair: P.stone2, cloak: P.parch2, dark: P.parch0, accent: P.violet3, hood: true, style: 'hood', mouth: 'flat' }),
    vane: sp('Sister Vane', 'Slantmere', { skin: P.skin[0], hair: P.parch3, cloak: P.slate4, dark: P.slate2, accent: P.violet3, hood: true, style: 'hood', mouth: 'frown' }),
    pell: sp('Deacon Pell', 'Plays on the long diagonal', { skin: P.skin[3], hair: P.ink2, cloak: P.violet2, dark: P.violet1, accent: P.parch2, mouth: 'grin' }),
    tansy: sp('Tansy Reed', 'Innkeeper', { skin: P.skin[2], hair: P.moss1, cloak: P.moss2, dark: P.moss0, accent: P.ember3, style: 'long', mouth: 'smile' }),
    cobb: sp('Quartermaster Cobb', 'Slantmere Muster Hall', { skin: P.skin[1], hair: P.wood2, cloak: P.slate2, dark: P.slate0, accent: P.ember2, helm: true, mouth: 'flat' }),
    abbess: sp('The Grey Abbess', 'Blanked', Object.assign({}, grey, { hood: true, style: 'hood' })),
    abbess_free: sp('Abbess Merriel', 'Cathedral of the Long Diagonal', { skin: P.skin[0], hair: P.stone4, cloak: P.parch3, dark: P.parch1, accent: P.violet3, hood: true, style: 'hood', mouth: 'smile' }),
    hale: sp('Captain Hale', 'Castlemarch', { skin: P.skin[2], hair: P.wood0, cloak: P.red2, dark: P.ink2, accent: P.ember3, helm: true, style: 'cropped', scar: true, mouth: 'flat' }),
    rusk: sp('Rusk the Tallyman', 'Plays for silver', { skin: P.skin[1], hair: P.ember0, cloak: P.wood1, dark: P.wood0, accent: P.ember3, beard: P.ember0, mouth: 'grin' }),
    nell: sp('Nell Tower', 'Innkeeper', { skin: P.skin[3], hair: P.ink, cloak: P.slate3, dark: P.slate1, accent: P.parch2, style: 'long', mouth: 'smile' }),
    brann: sp('Warden Brann', 'Castlemarch Muster Hall', { skin: P.skin[0], hair: P.ember2, cloak: P.stone2, dark: P.stone0, accent: P.ember2, helm: true, mouth: 'flat' }),
    mira: sp('Mira Stone', 'Castlemarch', { skin: P.skin[1], hair: P.stone2, cloak: P.moss2, dark: P.moss0, accent: P.parch2, style: 'braid', mouth: 'frown' }),
    coldridge: sp('Warden Coldridge', 'Blanked', Object.assign({}, grey, { helm: true })),
    coldridge_free: sp('Warden Coldridge', 'Bastion Gate', { skin: P.skin[2], hair: P.stone3, cloak: P.slate2, dark: P.slate0, accent: P.ember2, helm: true, scar: true, mouth: 'flat' }),
    reflection: sp('Your Reflection', 'Mirror Keep', { skin: P.stone4, hair: P.wood1, cloak: P.violet2, dark: P.violet0, accent: P.violet4, mouth: 'flat' }),
    sovereign: sp('The Hollow Sovereign', 'Mirror Keep', { skin: P.violet1, hair: P.violet0, cloak: P.violet0, dark: P.ink, accent: P.violet4, helm: true, bg: P.ink, mouth: 'flat' })
  };

  /* ------------------------------------------------------------------ groups (Chess Wars battles) */
  D.groups = {
    drill1: { name: 'Practice drill', desc: 'Penn\'s training pieces. Nothing is lost in practice.', n: 36, army: A(3, 0, 0, 0, 0, 1), ai: 'easy', gold: 0, xp: 8 },
    m_line: { name: 'Grey pawn line', desc: 'A row of blanked pawns, marching nowhere.', n: 36, army: A(4, 0, 0, 0, 0, 1), ai: 'easy', gold: 15, xp: 12 },
    m_scouts: { name: 'Grey scouts', desc: 'Blanked scouts with a knight to lead them.', n: 36, army: A(3, 1, 0, 0, 0, 1), ai: 'easy', gold: 18, xp: 14 },
    m_crowd: { name: 'Kingless crowd', desc: 'Grey pawns with no king. You must take every one.', n: 36, army: A(6, 0, 0, 0, 0, 0), ai: 'easy', gold: 15, xp: 14 },
    m_bramble: { name: 'The Thorn Ring', desc: 'A ring of grey pieces around a blanked knight.', n: 49, army: A(4, 1, 0, 0, 0, 1), ai: 'easy', gold: 20, xp: 18,
      joins: { type: 2, name: 'Sir Bramble', text: 'The grey knight shudders. Colour runs back into his cloak, and Sir Bramble remembers his own name, and his sister\'s.' },
      after: () => { if (Q('bramble') >= 0) GR.Quests.set('bramble', 1); } },
    m_guard: { name: 'Mill guard', desc: 'Grey pieces guarding the mill road.', n: 49, army: A(5, 0, 1, 0, 0, 1), ai: 'easy', gold: 25, xp: 20 },
    drill2: { name: 'Practice drill', desc: 'Cobb\'s drill squad. Nothing is lost in practice.', n: 49, army: A(4, 1, 0, 0, 0, 1), ai: 'easy', gold: 0, xp: 15 },
    g_glass: { name: 'Glass sentries', desc: 'Grey bishops posted among the glass pines.', n: 64, army: A(5, 0, 2, 0, 0, 1), ai: 'easy', gold: 30, xp: 22 },
    g_pines: { name: 'Pine pickets', desc: 'Grey riders on the forest road.', n: 64, army: A(6, 2, 0, 0, 0, 1), ai: 'normal', gold: 35, xp: 26 },
    g_lume: { name: 'The Shattered Choir', desc: 'A blanked bishop and the choir that follows him.', n: 64, army: A(5, 1, 2, 0, 0, 1), ai: 'normal', gold: 35, xp: 28,
      joins: { type: 3, name: 'Brother Lume', text: 'The grey bishop lifts his head and starts to hum. It is Brother Lume, and he remembers every hymn at once.' },
      after: () => { if (Q('glass') >= 0) GR.Quests.set('glass', 1); } },
    g_keyward: { name: 'Keyward', desc: 'The grey host that guards the Glass Key.', n: 64, army: A(6, 0, 1, 1, 0, 1), ai: 'normal', gold: 40, xp: 30,
      after: G => { G.give('glasskey'); GR.Quests.set('main', 5); } },
    drill3: { name: 'Practice drill', desc: 'Brann\'s tower drill. Nothing is lost in practice.', n: 64, army: A(6, 1, 1, 0, 0, 1), ai: 'normal', gold: 0, xp: 25 },
    b_scouts: { name: 'Siege scouts', desc: 'Grey outriders of the siege host.', n: 81, army: A(6, 2, 1, 0, 0, 1), ai: 'normal', gold: 45, xp: 32 },
    b_wall: { name: 'Grey earthwork', desc: 'Pawns dug in behind bishops and a rook.', n: 100, army: A(8, 0, 2, 1, 0, 1), ai: 'normal', gold: 50, xp: 34 },
    b_beacon: { name: 'Beacon garrison', desc: 'Grey rooks holding the old beacon tower.', n: 100, army: A(7, 1, 0, 2, 0, 1), ai: 'normal', gold: 50, xp: 36,
      joins: { type: 4, name: 'Warder Stone', text: 'The tallest grey rook cracks down the middle, and Warder Stone steps out, coughing dust. "Mira? Is my sister safe?"' },
      after: () => { if (Q('towers') >= 0) GR.Quests.set('towers', 1); } },
    b_siege: { name: 'The Siege Host', desc: 'The great grey army camped before Castlemarch.', n: 144, army: A(10, 2, 2, 2, 1, 1), ai: 'normal', gold: 80, xp: 50, boss: true,
      after: () => GR.Quests.set('main', 8) },
    k_shards: { name: 'Shard guard', desc: 'Grey pieces made of mirror glass.', n: 100, army: A(8, 2, 2, 1, 0, 1), ai: 'normal', gold: 60, xp: 40 },
    k_isolde: { name: 'Champion in grey', desc: 'A blanked queen leads this guard. She is the strongest piece in the keep.', n: 121, army: A(8, 2, 2, 2, 1, 1), ai: 'hard', gold: 70, xp: 60,
      joins: { type: 5, name: 'Champion Isolde', text: 'The grey queen lowers her sword. "I knelt to him once," says Champion Isolde. "I will not kneel twice. Let me march with you."' },
      after: () => { if (Q('champion') >= 0) GR.Quests.set('champion', 1); } },
    k_host: { name: 'The Mirror Host', desc: 'The Sovereign\'s last army, on a sixteen-square board.', n: 256, army: A(12, 3, 3, 2, 1, 1), ai: 'normal', gold: 150, xp: 80, boss: true, sprite: 'gx',
      after: () => GR.Quests.set('main', 11) }
  };

  /* ------------------------------------------------------------------ duels (8x8 standard chess) */
  D.duels = {
    gil: { name: 'Old Gil', elo: 450, ms: 400, gold: 40, xp: 20, intro: 'Gil plays slowly and hums while he thinks.', win: '"Well played! Take your coins, and come back when I have more."', lose: '"Ha! Again? I have all night."' },
    ashgrove: { name: 'Miller Ashgrove', elo: 600, ms: 500, gold: 60, xp: 60, boss: true, intro: 'The grey miller moves his pieces without looking at them.', win: 'The grey miller\'s king topples. Colour floods back into his face.', lose: 'The grey miller does not even blink. You can try again.',
      after: (G, S, first) => first && GR.Story.freeAshgrove() },
    pell: { name: 'Deacon Pell', elo: 800, ms: 500, gold: 70, xp: 30, intro: 'Pell loves bishops and will tell you so.', win: '"The diagonal giveth and the diagonal taketh away. Mostly it took from me."', lose: '"Bishops, my friend. Always the bishops."' },
    abbess: { name: 'The Grey Abbess', elo: 900, ms: 600, gold: 80, xp: 90, boss: true, intro: 'The Grey Abbess folds her hands. Her pieces move by themselves.', win: 'The Abbess\'s king falls, and the cathedral windows blaze with colour.', lose: 'The grey cathedral swallows the sound of your king falling. Try again.',
      after: (G, S, first) => first && GR.Story.freeAbbess() },
    rusk: { name: 'Rusk the Tallyman', elo: 1100, ms: 600, gold: 100, xp: 40, intro: 'Rusk counts every pawn twice.', win: '"I miscounted. I never miscount. Here, take it, take it."', lose: '"One, two, three, checkmate. Again?"' },
    coldridge: { name: 'Warden Coldridge', elo: 1200, ms: 700, gold: 120, xp: 120, boss: true, intro: 'The grey warden plays like a wall: slow, solid, closing in.', win: 'Coldridge\'s king falls and the bastion gate groans open.', lose: 'The gate stays shut. Coldridge waits.',
      after: (G, S, first) => first && GR.Story.freeColdridge() },
    mirror: { name: 'Your Reflection', elo: 1350, ms: 800, gold: 150, xp: 50, intro: 'It plays your favourite openings, but better.', win: 'Your reflection bows and cracks into a thousand pieces.', lose: 'Your reflection smiles your smile. Try again.' },
    sovereign: { name: 'The Hollow Sovereign', elo: 1500, ms: 900, gold: 0, xp: 0, boss: true, intro: 'The Sovereign has no colour, so he plays white\'s mirror: black.', win: 'The Hollow Sovereign\'s king tips over, and the Mirror Keep begins to ring like a struck glass.', lose: 'The Sovereign does not gloat. He simply resets the board.',
      after: (G, S, first) => first && GR.Story.ending() }
  };

  /* ------------------------------------------------------------------ items and shops */
  D.items = {
    mend: { name: 'Mending Tonic', icon: 'tonic', type: 'use', price: 40, fx: { mend: true }, desc: 'Heals every hurt piece in your army at once.' },
    glasskey: { name: 'The Glass Key', icon: 'key', type: 'key', desc: 'A key of stained glass, cut on the diagonal. It opens the cathedral in Slantmere.' },
    bastionseal: { name: 'Bastion Seal', icon: 'seal', type: 'key', desc: 'Warden Coldridge\'s seal. The Mirror Keep road is open to you.' },
    crownmap: { name: 'Map of Rankmoor', icon: 'scroll', type: 'key', desc: 'Elder Wynn\'s map. Fileford, the Meadow Marches, Slantmere, the Glasswood, Castlemarch, the Bastion Fields, and far at the edge, the Mirror Keep.' }
  };
  D.shops = {
    inn1: { name: 'The Pawn and Pillow', keeper: 'bess', stock: ['mend'] },
    inn2: { name: 'The Leaning Bishop', keeper: 'tansy', stock: ['mend'] },
    inn3: { name: 'The Castled King', keeper: 'nell', stock: ['mend'] }
  };

  /* ------------------------------------------------------------------ quests */
  D.quests = {
    main: { title: 'Cross the Board', type: 'Main', done: 12, stages: [
      'Reeve Marrow says Elder Wynn is waiting at the Long House, at the north end of Fileford.',
      'The mill in the Meadow Marches has gone grey. Go east, free the pieces on the road, and find out what happened to Miller Ashgrove.',
      'Ashgrove spoke of a grey cathedral. Follow the road east from the Meadow Marches to Slantmere.',
      'Speak with Dean Orrin in Slantmere about the cathedral.',
      'The Glass Key is held by a grey host in the Glasswood, north of Slantmere. Win it back.',
      'Open the cathedral with the Glass Key and face the Grey Abbess.',
      'Go through the Glasswood to Castlemarch and find Captain Hale in the keep.',
      'Defeat the Siege Host in the Bastion Fields, south of Castlemarch.',
      'Warden Coldridge holds the bastion gate. Beat him to open the road to the Mirror Keep.',
      'Enter the Mirror Keep beyond the bastion gate.',
      'Break the Mirror Host in the keep.',
      'Face the Hollow Sovereign on his throne.',
      'The Hollow Sovereign is beaten. Rankmoor has its colour back.'
    ],
      where: st => [{ map: 'fileford', x: 17, y: 8, label: 'The Long House' }, { map: 'meadow', x: 37, y: 7, label: 'Ashgrove Mill' }, { map: 'slantmere', x: 2, y: 18, label: 'Slantmere' },
        { map: 'slantmere', x: 19, y: 9, label: 'Dean Orrin' }, { map: 'glasswood', x: 36, y: 7, label: 'The Keyward' }, { map: 'slantmere', x: 19, y: 8, label: 'The cathedral' },
        { map: 'castlemarch', x: 18, y: 18, label: 'Castlemarch Keep' }, { map: 'bastion', x: 26, y: 24, label: 'The Siege Host' }, { map: 'bastion', x: 33, y: 8, label: 'Warden Coldridge' },
        { map: 'bastion', x: 35, y: 7, label: 'The bastion gate' }, { map: 'mirrorkeep', x: 17, y: 12, label: 'The Mirror Host' }, { map: 'mirrorkeep', x: 16, y: 5, label: 'The Hollow Throne' }][st] || null },
    bramble: { title: 'The Thorn Ring', type: 'Side', done: 2, stages: ['Lark\'s brother, Sir Bramble, rode into the Meadow Marches and did not come back. Look for a ring of grey pieces there.', 'Sir Bramble is free. Tell Lark in Fileford.', 'Sir Bramble is home, and riding with you.'],
      where: st => st === 0 ? { map: 'meadow', x: 12, y: 21, label: 'The Thorn Ring' } : { map: 'fileford', x: 12, y: 15, label: 'Lark' } },
    glass: { title: 'The Shattered Choir', type: 'Side', done: 2, stages: ['Sister Vane\'s brother, Brother Lume, led a choir into the Glasswood. Find them.', 'Brother Lume is free. Tell Sister Vane in Slantmere.', 'Brother Lume sings again, and marches with you.'],
      where: st => st === 0 ? { map: 'glasswood', x: 14, y: 24, label: 'The Shattered Choir' } : { map: 'slantmere', x: 22, y: 18, label: 'Sister Vane' } },
    towers: { title: 'The Beacon Tower', type: 'Side', done: 2, stages: ['Mira Stone\'s brother held the beacon tower in the Bastion Fields. Free its garrison.', 'Warder Stone is free. Tell Mira in Castlemarch.', 'Warder Stone stands with you.'],
      where: st => st === 0 ? { map: 'bastion', x: 8, y: 6, label: 'The beacon tower' } : { map: 'castlemarch', x: 22, y: 21, label: 'Mira Stone' } },
    champion: { title: 'Champion in Grey', type: 'Side', done: 1, stages: ['A blanked queen guards the west hall of the Mirror Keep. Free her, if you dare.', 'Champion Isolde marches with you.'],
      where: () => ({ map: 'mirrorkeep', x: 6, y: 16, label: 'Champion in grey' }) }
  };

  /* ------------------------------------------------------------------ entities */
  const E = {};
  const R = D.rooms, DR = D.doors;
  /* doors: every room links to its town door, both ways */
  Object.keys(R).forEach(id => {
    const r = R[id], out = DR[r.town][r.key];
    (E[r.town] = E[r.town] || []).push({ type: 'warp', x: out.x, y: out.y, to: id, tx: r.door.x, ty: r.door.y - 1, dir: 'up',
      cond: id === 'slantmere_cathedral' ? (() => GR.Inv.has('glasskey') || F('abbess_free')) : id === 'mirrorkeep_throne' ? (() => Q('main') >= 11) : null,
      deny: id === 'slantmere_cathedral' ? 'deny_cathedral' : id === 'mirrorkeep_throne' ? 'deny_throne' : null });
    (E[id] = E[id] || []).push({ type: 'warp', x: r.door.x, y: r.door.y, to: r.town, tx: out.x, ty: out.y + 1, dir: 'down' });
  });
  const link = (a, ax, ay, b, bx, by, dir, back, cond, deny) => {
    (E[a] = E[a] || []).push({ type: 'warp', x: ax, y: ay, to: b, tx: bx, ty: by, dir, cond, deny });
  };
  /* map edges: Fileford <-> Meadow <-> Slantmere <-> Glasswood <-> Castlemarch <-> Bastion <-> Mirror Keep */
  [[13, 13], [14, 14]].forEach(([a, b]) => { link('fileford', 33, a, 'meadow', 1, b, 'right', 0, () => F('met_wynn'), 'deny_east'); link('meadow', 0, b, 'fileford', 32, a, 'left'); });
  [[20, 18], [21, 19]].forEach(([a, b]) => { link('meadow', 45, a, 'slantmere', 1, b, 'right', 0, () => ch() >= 2, 'deny_road2'); link('slantmere', 0, b, 'meadow', 44, a, 'left'); });
  [[30, 30], [31, 31]].forEach(([a, b]) => { link('slantmere', a, 0, 'glasswood', b, 28, 'up'); link('glasswood', b, 29, 'slantmere', a, 1, 'down'); });
  [[6, 6], [7, 7]].forEach(([a, b]) => { link('glasswood', 41, a, 'castlemarch', 1, b, 'right', 0, () => ch() >= 3, 'deny_road3'); link('castlemarch', 0, b, 'glasswood', 40, a, 'left'); });
  [[17, 17], [18, 18]].forEach(([a, b]) => { link('castlemarch', a, 25, 'bastion', b, 1, 'down'); link('bastion', b, 0, 'castlemarch', a, 24, 'up'); });
  [[34, 16], [35, 17]].forEach(([a, b]) => { link('bastion', a, 6, 'mirrorkeep', b, 30, 'up', 0, () => ch() >= 4, 'deny_gate'); link('mirrorkeep', b, 31, 'bastion', a, 7, 'down'); });

  const npc = (id, speaker, x, y, talk, more) => Object.assign({ id, type: 'npc', speaker, x, y, dir: 'down', talk, wander: 0 }, more || {});
  const foe = (id, group, x, y, wander) => ({ id, type: 'enemy', group, x, y, wander: wander === undefined ? 3 : wander });
  const shrine = (x, y) => ({ type: 'object', x, y, sprite: 'shrine', use: () => GR.Story.shrine() });
  const add = (map, list) => { E[map] = (E[map] || []).concat(list); };

  add('fileford', [
    npc('marrow', 'marrow', 17, 18, 'marrow', { marker: S => !F('met_wynn') && !F('marrow_talked') ? '!' : null, wander: 2 }),
    npc('penn', 'penn', 11, 20, 'penn'),
    npc('lark', 'lark', 12, 15, 'lark', { marker: S => Q('bramble') < 0 && F('met_wynn') ? '!' : Q('bramble') === 1 ? '?' : null, wander: 1 }),
    shrine(23, 18)
  ]);
  add('fileford_longhouse', [npc('wynn', 'wynn', 7, 3, 'wynn', { marker: S => !F('met_wynn') ? '!' : null })]);
  add('fileford_inn', [npc('bess', 'bess', 2, 3, 'inn'), npc('gil', 'gil', 5, 6, 'gil', { dir: 'right' })]);
  add('fileford_muster', [npc('ada', 'ada', 3, 3, 'muster')]);

  add('meadow', [
    foe('m1', 'm_line', 10, 9), foe('m2', 'm_scouts', 15, 20), foe('m3', 'm_crowd', 27, 9), foe('m4', 'm_bramble', 12, 21, 1), foe('m5', 'm_guard', 33, 10),
    { id: 'm_chest', type: 'chest', x: 42, y: 25, item: 'mend', text: 'Someone hid a tonic in a hollow log.' },
    npc('quill', 'quill', 38, 8, 'quill', { when: S => F('ashgrove_free') && !F('quill_joined'), marker: () => '!' })
  ]);
  add('meadow_mill', [npc('ashgrove', 'ashgrove', 7, 7, 'ashgrove', { when: S => !F('ashgrove_free'), marker: () => '!' }), npc('ashgrove2', 'ashgrove_free', 7, 7, 'ashgrove_free', { when: S => F('ashgrove_free') })]);

  add('slantmere', [
    npc('orrin', 'orrin', 19, 10, 'orrin', { marker: S => Q('main') === 3 ? '!' : null }),
    npc('vane', 'vane', 22, 18, 'vane', { marker: S => Q('glass') < 0 && Q('main') >= 3 ? '!' : Q('glass') === 1 ? '?' : null, wander: 1 }),
    shrine(18, 16)
  ]);
  add('slantmere_inn', [npc('tansy', 'tansy', 2, 3, 'inn'), npc('pell', 'pell', 9, 6, 'pell', { dir: 'left' })]);
  add('slantmere_muster', [npc('cobb', 'cobb', 3, 3, 'muster'), npc('cobb_drill', 'cobb', 8, 7, 'drill', { dir: 'left' })]);
  add('slantmere_cathedral', [npc('abbess', 'abbess', 8, 3, 'abbess', { when: S => !F('abbess_free'), marker: () => '!' }), npc('abbess2', 'abbess_free', 8, 3, 'abbess_free', { when: S => F('abbess_free') })]);
  add('glasswood', [
    foe('g1', 'g_glass', 20, 24), foe('g2', 'g_pines', 9, 13), foe('g3', 'g_lume', 14, 24, 1), foe('g4', 'g_keyward', 36, 7, 1), foe('g5', 'g_glass', 25, 7),
    { id: 'g_chest', type: 'chest', x: 4, y: 26, gold: 60, text: 'A glass box, cut on the diagonal. Inside: crowns.' }
  ]);

  add('castlemarch', [npc('mira', 'mira', 22, 21, 'mira', { marker: S => Q('towers') < 0 && Q('main') >= 6 ? '!' : Q('towers') === 1 ? '?' : null, wander: 1 }), shrine(10, 21)]);
  add('castlemarch_keep', [npc('hale', 'hale', 7, 3, 'hale', { marker: S => Q('main') === 6 ? '!' : null })]);
  add('castlemarch_inn', [npc('nell', 'nell', 2, 3, 'inn'), npc('rusk', 'rusk', 9, 6, 'rusk', { dir: 'left' })]);
  add('castlemarch_muster', [npc('brann', 'brann', 3, 3, 'muster'), npc('brann_drill', 'brann', 8, 7, 'drill', { dir: 'left' })]);
  add('bastion', [
    foe('b1', 'b_scouts', 10, 14), foe('b2', 'b_wall', 25, 12), foe('b3', 'b_beacon', 8, 6, 1), foe('b4', 'b_siege', 26, 24, 0), foe('b5', 'b_scouts', 38, 20),
    npc('coldridge', 'coldridge', 33, 8, 'coldridge', { marker: S => Q('main') >= 8 ? '!' : null, when: S => Q('main') >= 7 && !F('coldridge_free') }),
    npc('coldridge2', 'coldridge_free', 33, 8, 'coldridge_free', { when: S => F('coldridge_free') }),
    { type: 'object', x: 4, y: 4, sprite: 'watchfire', use: 'camp' }
  ]);

  add('mirrorkeep', [
    foe('k1', 'k_shards', 9, 22), foe('k2', 'k_shards', 25, 22), foe('k3', 'k_isolde', 6, 16, 0), foe('k4', 'k_host', 17, 12, 0),
    npc('reflection', 'reflection', 26, 8, 'reflection'),
    { type: 'object', x: 19, y: 28, sprite: 'watchfire', use: 'camp' },
    shrine(14, 28),
    { id: 'k_chest', type: 'chest', x: 28, y: 16, item: 'mend', n: 2, text: 'A chest of black glass. Two tonics, still warm.' }
  ]);
  add('mirrorkeep_throne', [npc('sovereign', 'sovereign', 8, 3, 'sovereign', { marker: () => '!' })]);
  D.entities = E;

  /* ------------------------------------------------------------------ signs */
  D.signs = {
    'fileford:15,24': 'FILEFORD. First rank. Mind the pawns.',
    'fileford:30,12': 'East: the Meadow Marches. Beyond them, Slantmere.',
    'fileford:19,11': 'The Long House. Elder Wynn keeps the old crown here.',
    'meadow:8,12': 'The Meadow Marches. Squares of grass for nine miles.',
    'meadow:43,19': 'East: Slantmere, the cathedral town.',
    'slantmere:28,7': 'North: the Glasswood. East of the wood: Castlemarch.',
    'slantmere:3,17': 'SLANTMERE. Walk the diagonal; it is shorter than it looks.',
    'glasswood:28,19': 'Do not lick the trees.',
    'castlemarch:15,22': 'South: the Bastion Fields. The siege is out there.',
    'castlemarch:3,5': 'CASTLEMARCH. Rooks welcome. Everyone else, wipe your boots.',
    'bastion:19,3': 'North: Castlemarch. East: the bastion gate and the Mirror Keep road.',
    'mirrorkeep:14,27': 'Every hall here reflects a hall that is not there. Trust the floor, not the walls.'
  };

  /* ------------------------------------------------------------------ dialogue */
  const muster = (who, town) => ({
    start: { l: [[who, 'Looking to fill your ranks? Every recruit here is ready to march.']], n: 'menu' },
    menu: { l: [['n', S => 'You have ' + S.gold + ' crowns and ' + S.army.length + ' pieces.']], c: [
      { t: 'Hire a pawn (30 crowns)', if: S => S.gold >= 30, do: G => { G.gold(-30); G.recruit(1); }, n: 'menu' },
      { t: 'Hire a knight (110 crowns)', if: S => S.gold >= 110, do: G => { G.gold(-110); G.recruit(2); }, n: 'menu' },
      { t: 'Hire a bishop (120 crowns)', if: S => S.gold >= 120 && ch() >= 2, do: G => { G.gold(-120); G.recruit(3); }, n: 'menu' },
      { t: 'Hire a rook (200 crowns)', if: S => S.gold >= 200 && ch() >= 3, do: G => { G.gold(-200); G.recruit(4); }, n: 'menu' },
      { t: 'What can you offer?', n: 'what' },
      { t: 'That\'s all', n: 'bye' }] },
    what: { l: [[who, 'Pawns are cheap and brave. Knights jump. ' + (town >= 2 ? 'Bishops cover the long diagonals. ' : 'Bishops sign on in Slantmere. ') + (town >= 3 ? 'Rooks hold files and ranks.' : 'Rooks are trained in Castlemarch.') + ' Queens? Queens are not for hire. You promote one, or you earn one.']], n: 'menu' },
    bye: { l: [[who, 'March well.']] }
  });
  const inn = { start: { l: [[S => ({ fileford_inn: 'bess', slantmere_inn: 'tansy', castlemarch_inn: 'nell' }[S.map] || 'bess'), 'Welcome in. A bed for you, and cots for every piece in your army.']], c: [
    { t: 'Rest (free)', n: 'rest' }, { t: 'Buy supplies', n: 'shop' }, { t: 'Nothing, thanks', n: 'bye' }] },
    rest: { l: [['n', 'You sleep. Bandages are changed, boots are dried, and everyone wakes ready to march.']], then: G => G.rest() },
    shop: { l: [], then: G => G.shop({ fileford_inn: 'inn1', slantmere_inn: 'inn2', castlemarch_inn: 'inn3' }[GR.S.map] || 'inn1') },
    bye: { l: [['n', 'The fire crackles.']] } };
  const duelAsk = (who, id, ask, again) => ({
    start: { l: [[who, S => F('duel_' + id) ? again : ask]], c: [{ t: 'Play a game', n: 'play' }, { t: 'Not now', n: 'bye' }] },
    play: { l: [], then: G => G.startDuel(id) },
    bye: { l: [[who, 'The board will be here.']] }
  });

  D.dialogue = {
    marrow_arrive: { start: { l: [['marrow', 'There you are, {name}! Elder Wynn has been asking for you all morning.'], ['marrow', 'The Long House, north end of the village. Go on, I will mind the pawns.']], do: () => GR.State.flag('marrow_talked', true) } },
    wynn: {
      start: { l: [['wynn', S => F('met_wynn') ? null : 'Come in, come in. Sit. No, not on the crown.'],
        ['wynn', S => F('met_wynn') ? 'You are the king of your own small army now. Look after them, and they will look after you.' : null]],
        c: [{ t: '"You sent for me?"', n: 'story', if: S => !F('met_wynn') }, { t: '"Any advice?"', n: 'advice', if: S => F('met_wynn') }, { t: 'Leave', n: 'bye', if: S => F('met_wynn') }] },
      story: { l: [['wynn', 'The miller has gone grey. Ashgrove, who grinds the flour for three villages. He stands in his mill like a statue and the wheel does not turn.'],
        ['wynn', 'The grey is the Hollow Sovereign\'s work. He sits in the Mirror Keep at the far edge of the board, and he takes the colour out of people until they march for him.'],
        ['wynn', 'Your grandmother wore the old crown of Rankmoor. It is yours now. A crown means nothing alone. A king needs pieces.'],
        ['wynn', 'Take these two. Fenn and Wat volunteered. Well. Fenn volunteered, and Wat was standing next to him.'],
        ['wynn', 'Go east to the Meadow Marches. Free whatever grey pieces you meet, and find out what happened at the mill.'],
        ['wynn', 'Remember: when you fight, you are the king on the board. If they take you, the battle is lost. Keep your pieces in front of you.']],
        do: G => { GR.State.flag('met_wynn', true); G.recruit(1, 'Fenn'); G.recruit(1, 'Wat'); G.give('crownmap'); GR.Quests.set('main', 1); if (GR.State.settings.gambit && !F('gambit_knight')) { GR.State.flag('gambit_knight', true); G.recruit(2, 'Dame Fallow'); } } },
      advice: { l: [['wynn', 'Battles grow as you travel. Small boards here, great ones at the edge of the world. More pieces matter, but so does how you use them.'],
        ['wynn', 'Rest at the inn when your pieces are hurt. Hire more at the Muster Hall. And the shrine in the square can promote a pawn who has seen enough fighting.']] },
      bye: { l: [['wynn', 'Go well, my king.']] }
    },
    inn,
    gil: duelAsk('gil', 'gil', 'A game, young king? Forty crowns if you beat me. Nothing if you lose, I am not a monster.', 'Back for another? The purse is empty, but the board is not.'),
    pell: duelAsk('pell', 'pell', 'Do you know why I love Slantmere? Every street is a diagonal. Play me. Seventy crowns says my bishops win.', 'My bishops have forgiven you. Another game?'),
    rusk: duelAsk('rusk', 'rusk', 'Rusk counts. Rusk tallies. Rusk has a hundred crowns that say you cannot beat him.', 'Again? Rusk has recounted. Rusk is ready.'),
    reflection: duelAsk('reflection', 'mirror', 'You came all this way to play yourself? Very well. I know every move you are about to make.', 'Again? I have been practising. I am you, after all.'),
    penn: { start: { l: [['penn', 'Drill! Drill makes the pieces sharp. Want a practice battle? Nobody gets hurt, and everyone learns something.']], c: [{ t: 'Practice battle', n: 'go' }, { t: '"How do battles work?"', n: 'how' }, { t: 'Later', n: 'bye' }] },
      go: { l: [], then: G => G.startBattle('drill1', { practice: true }) },
      how: { l: [['penn', 'Both armies line up: you at the bottom, them at the top. Pieces move like chess pieces. But there is no check: kings are taken, like anything else.'],
        ['penn', 'Take their king and you win. If their army has no king, you must take every piece. Lose your own king and it is over.'],
        ['penn', 'Before the battle starts you can swap your pieces about. Put the pawns in front. Keep yourself behind them. Simple!']], n: 'start' },
      bye: { l: [['penn', 'Sharp pieces, sharp minds!']] } },
    drill: { start: { l: [[S => S.map === 'slantmere_muster' ? 'cobb' : 'brann', 'A practice battle? Nothing is lost, and the pieces learn.']], c: [{ t: 'Practice battle', n: 'go' }, { t: 'Later', n: 'bye' }] },
      go: { l: [], then: G => G.startBattle(GR.S.map === 'slantmere_muster' ? 'drill2' : 'drill3', { practice: true }) },
      bye: { l: [['n', 'The drill pieces wait in their racks.']] } },
    lark: {
      start: { l: [['lark', S => Q('bramble') < 0 ? 'My brother Bramble rode out to the Meadow Marches three days ago. His horse came back grey. He did not come back at all.' : Q('bramble') === 1 ? null : Q('bramble') >= 2 ? 'Bramble talks about you all the time. It is very annoying. Thank you.' : 'There is a ring of grey pieces in the south of the meadow. I think he is in it.']],
        c: [{ t: '"I will find him."', if: S => Q('bramble') < 0, do: () => GR.Quests.set('bramble', 0), n: 'thanks' }, { t: '"Sir Bramble is free."', if: S => Q('bramble') === 1, n: 'done' }] },
      thanks: { l: [['lark', 'Look for a ring of grey pieces in the south of the meadow. Please hurry.']] },
      done: { l: [['lark', 'He is? He IS! He is riding up the road right now, waving his sword like a fool.'], ['lark', 'Take these. Mother made them for him, but he will want you to have them.']], do: G => { GR.Quests.set('bramble', 2); G.give('mend', 2); } }
    },
    deny_east: { start: { l: [['marrow', 'Hold on, {name}! See Elder Wynn at the Long House before you go wandering off east.']] } },
    deny_road2: { start: { l: [['n', 'Grey fog lies thick on the east road. The mill to the north is where it seems to come from.']] } },
    deny_road3: { start: { l: [['n', 'A wall of grey glass blocks the road east. The cathedral in Slantmere hums in the same note.']] } },
    deny_gate: { start: { l: [['n', 'The bastion gate is barred from the inside, and a grey warden stands before it.']] } },
    deny_cathedral: { start: { l: [['n', 'The cathedral door is locked with a lock of stained glass, cut on the diagonal.']] } },
    deny_throne: { start: { l: [['n', 'The throne room door will not open while the Mirror Host holds the hall.']] } },
    ashgrove: { start: { l: [['ashgrove', '...'], ['ashgrove', 'Grind. Grind. The board needs no flour. The board needs no miller.'], ['n', 'The grey miller sets out a chessboard on his flour sacks without looking at you.']],
      c: [{ t: 'Sit down and play', n: 'play' }, { t: 'Step back', n: 'bye' }] },
      play: { l: [], then: G => G.startDuel('ashgrove') },
      bye: { l: [['n', 'The miller goes on staring at nothing.']] } },
    ashgrove_free: { start: { l: [['ashgrove_free', 'Flour! I can smell flour again!'], ['ashgrove_free', 'The grey came from the east, from a grey cathedral in Slantmere. A woman in a grey hood. She said the Sovereign wanted every square quiet.'], ['ashgrove_free', 'My daughter Quill is outside. She rides better than anyone in the Marches. Talk to her.']] } },
    quill: { start: { l: [['quill', 'You freed my father. I am a knight of the mill, and my horse is very fast and very rude.'], ['quill', 'Let me ride with you.']], do: G => { GR.State.flag('quill_joined', true); G.recruit(2, 'Dame Quill'); } } },
    orrin: {
      start: { l: [['orrin', S => Q('main') < 3 ? 'Welcome to Slantmere, traveller.' : Q('main') === 3 ? 'You are the young king from Fileford? Good. We need one.' : F('abbess_free') ? 'The windows have their colour back. Slantmere will not forget you.' : 'The Glass Key. Bring it back from the Glasswood.']],
        c: [{ t: '"Tell me about the cathedral."', if: S => Q('main') === 3, n: 'tell' }] },
      tell: { l: [['orrin', 'Our Abbess went grey a month ago. She locked the cathedral with the Glass Key and gave the key to a grey host in the Glasswood, north of town.'],
        ['orrin', 'Win back the key and the door will open. Then, if you can, beat her at her own board. She was the best player in Rankmoor before the grey.']],
        do: () => GR.Quests.set('main', 4) }
    },
    vane: {
      start: { l: [['vane', S => Q('glass') < 0 ? 'My brother, Brother Lume, led the choir into the Glasswood to sing the grey away. None of them came back.' : Q('glass') === 1 ? null : Q('glass') >= 2 ? 'I can hear him singing from here. Thank you.' : 'The choir went west of the forest road, in the south of the wood.']],
        c: [{ t: '"I will bring him back."', if: S => Q('glass') < 0, do: () => GR.Quests.set('glass', 0), n: 'thanks' }, { t: '"Brother Lume is free."', if: S => Q('glass') === 1, n: 'done' }] },
      thanks: { l: [['vane', 'The south of the Glasswood. Listen for broken singing.']] },
      done: { l: [['vane', 'You found him. You found him! Take this, it is all I have.']], do: G => { GR.Quests.set('glass', 2); G.gold(80); } }
    },
    abbess: { start: { l: [['abbess', 'You came through my door with my own key. How rude.'], ['abbess', 'Every square should be quiet. Every piece should be grey. Sit. Lose. Be quiet.']],
      c: [{ t: 'Sit down and play', n: 'play' }, { t: 'Not yet', n: 'bye' }] },
      play: { l: [], then: G => G.startDuel('abbess') },
      bye: { l: [['abbess', 'The board will wait. The grey is patient.']] } },
    abbess_free: { start: { l: [['abbess_free', 'I remember. I remember everything, and I am so sorry.'], ['abbess_free', 'The Sovereign\'s next fortress is the siege before Castlemarch, past the Glasswood to the east. The grey glass on the road will be gone now.']] } },
    hale: {
      start: { l: [['hale', S => Q('main') === 6 ? 'A king? Here? Then the old stories are true. Good. We are surrounded.' : Q('main') === 7 ? 'The Siege Host is camped in the south of the Bastion Fields. Break it.' : Q('main') === 8 ? 'Coldridge holds the gate. He was my teacher. Beat him, and bring him home.' : 'Rankmoor owes you, my king.']],
        c: [{ t: '"Tell me about the siege."', if: S => Q('main') === 6, n: 'tell' }] },
      tell: { l: [['hale', 'The Siege Host sits in the Bastion Fields, south of here. Twelve squares a side, the biggest army I have ever seen.'],
        ['hale', 'Behind it, Warden Coldridge holds the bastion gate. He has gone grey. Beyond the gate is the road to the Mirror Keep.'],
        ['hale', 'Hire rooks from Brann. You will need them.']], do: () => GR.Quests.set('main', 7) }
    },
    mira: {
      start: { l: [['mira', S => Q('towers') < 0 ? 'My brother held the beacon tower in the Bastion Fields, in the north-west. Now the beacon is dark and the tower is full of grey rooks.' : Q('towers') === 1 ? null : Q('towers') >= 2 ? 'The beacon is lit again. Thank you, my king.' : 'The beacon tower is in the north-west of the Bastion Fields.']],
        c: [{ t: '"I will relight the beacon."', if: S => Q('towers') < 0, do: () => GR.Quests.set('towers', 0), n: 'thanks' }, { t: '"Warder Stone is free."', if: S => Q('towers') === 1, n: 'done' }] },
      thanks: { l: [['mira', 'Thank you. Take care: there are many of them.']] },
      done: { l: [['mira', 'He is alive. Here, our family\'s savings. Hire more rooks.']], do: G => { GR.Quests.set('towers', 2); G.gold(150); } }
    },
    coldridge: { start: { l: [['coldridge', S => Q('main') < 8 ? 'None pass while the Siege Host stands.' : 'The gate is mine. The board is his. Play, if you want to pass.']],
      c: [{ t: 'Sit down and play', if: S => Q('main') >= 8, n: 'play' }, { t: 'Step back', n: 'bye' }] },
      play: { l: [], then: G => G.startDuel('coldridge') },
      bye: { l: [['coldridge', '...']] } },
    coldridge_free: { start: { l: [['coldridge_free', 'I held this gate for forty years and I let him in. Never again.'], ['coldridge_free', 'Take my seal. The Mirror Keep is beyond the gate. Its halls lie to you; trust the floor.']] } },
    camp: { start: { l: [['n', 'A small fire, sheltered from the wind. You can rest here.']], c: [{ t: 'Rest', n: 'rest' }, { t: 'Move on', n: 'bye' }] },
      rest: { l: [['n', 'You rest by the fire. Your pieces bind their wounds and sleep.']], then: G => G.rest() },
      bye: { l: [] } },
    sovereign: { start: { l: [['sovereign', 'Little king. You took my miller, my abbess, my warden and my host.'], ['sovereign', 'Do you know why I take the colour? Because colour chooses sides. Grey has no sides. Grey has no losses.'],
      ['sovereign', 'One game. If you win, have your colours back. If you lose, you will be the greyest piece I own.']],
      c: [{ t: 'Sit down and play', n: 'play' }, { t: 'Not yet', n: 'bye' }] },
      play: { l: [], then: G => G.startDuel('sovereign') },
      bye: { l: [['sovereign', 'I have waited three hundred years. I can wait for you.']] } },
    shrine_none: { start: { l: [['n', 'The Promotion Shrine glows softly. None of your pieces has seen enough fighting to be promoted yet.'], ['n', 'Pawns at level 3 can become knights or bishops. Knights and bishops at level 5 can become rooks. Rooks at level 7 can become queens.']] } }
  };
  /* shared trees */
  D.dialogue.marrow = { start: { l: [['marrow', S => !F('met_wynn') ? 'Elder Wynn is waiting at the Long House, north end of the village. Something about the mill, and the grey.' : 'The road east goes to the Meadow Marches. Keep your pawns in front of you!']], do: () => GR.State.flag('marrow_talked', true) },
    later: { l: [['marrow', 'The road east goes to the Meadow Marches. Keep your pawns in front of you!']] } };
  /* every muster hall shares one tree; the speaker changes with the town */
  D.dialogue.muster = (() => { const t = muster('ada', 1); const who = S => ({ fileford_muster: 'ada', slantmere_muster: 'cobb', castlemarch_muster: 'brann' }[S.map] || 'ada');
    const town = () => ({ fileford_muster: 1, slantmere_muster: 2, castlemarch_muster: 3 }[GR.S.map] || 1);
    t.start.l[0][0] = who; t.bye.l[0][0] = who; t.what.l[0][0] = who;
    t.what.l[0][1] = S => 'Pawns are cheap and brave. Knights jump. ' + (ch() >= 2 ? 'Bishops cover the long diagonals. ' : 'Bishops sign on once the road to Slantmere is open. ') + (ch() >= 3 ? 'Rooks hold files and ranks.' : 'Rooks are trained in Castlemarch.') + ' Queens are not for hire. You promote one, or you earn one.';
    return t; })();
  if (typeof module !== 'undefined' && module.exports) module.exports = D;
})(typeof window !== 'undefined' ? window : globalThis);
