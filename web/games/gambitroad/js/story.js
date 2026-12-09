/* Gambit Road — story logic: chapter changes, freeing the four blanked rulers, the Promotion Shrine and the ending.
 * Main quest stages (data-world.js): 0 Wynn, 1 mill, 2 to Slantmere, 3 Orrin, 4 Glass Key, 5 Abbess, 6 Castlemarch, 7 siege,
 * 8 Coldridge, 9 enter the keep, 10 Mirror Host, 11 Sovereign, 12 done. */
(function () {
  const Story = {
    async chapter(n, num, title) {
      const S = GR.S; if ((S.chapter || 1) >= n) return;
      S.chapter = n;
      GR.UI.toast('Chapter ' + num + ': ' + title, 'quest');
      if (GR.Cine) GR.Cine.chapter(num, title);
      GR.State.requestAutosave('Chapter ' + num);
    },
    async freeAshgrove() {
      GR.State.flag('ashgrove_free', true);
      GR.Quests.set('main', 2);
      if (GR.World.refreshEnts) GR.World.refreshEnts();
      await GR.Game.say('ashgrove_free');
      await this.chapter(2, 'Two', 'The Long Diagonal');
    },
    async freeAbbess() {
      GR.State.flag('abbess_free', true);
      GR.Quests.set('main', 6);
      if (GR.World.refreshEnts) GR.World.refreshEnts();
      await GR.Game.say('abbess_free');
      GR.Game.recruit(3, 'Sister Merrow');
      await this.chapter(3, 'Three', 'The Tower Siege');
    },
    async freeColdridge() {
      GR.State.flag('coldridge_free', true);
      GR.Quests.set('main', 9);
      GR.Inv.add('bastionseal');
      if (GR.World.refreshEnts) GR.World.refreshEnts();
      await GR.Game.say('coldridge_free');
      GR.Game.recruit(4, 'Warder Holm');
      await this.chapter(4, 'Four', 'The Endgame Crown');
    },
    /* called after every warp: arriving somewhere can move the main quest on */
    onMap(id) {
      const st = GR.Quests.stage('main');
      if (id === 'slantmere' && st === 2) GR.Quests.set('main', 3);
      if (id === 'mirrorkeep' && st === 9) { GR.Quests.set('main', 10); if (GR.Quests.stage('champion') < 0) GR.Quests.set('champion', 0); }
    },
    /* the Promotion Shrine: a conversation built from whoever is ready */
    shrine() {
      const S = GR.S, A = GR.Army, ready = S.army.filter(x => A.canPromote(x).length);
      if (!ready.length) return GR.Game.say('shrine_none');
      const c = [];
      ready.forEach(x => A.canPromote(x).forEach(t => c.push({
        t: x.name + ' (' + A.NAMES[x.type] + ', Lv ' + x.lvl + ') becomes a ' + A.NAMES[t],
        do: () => { if (A.promote(S, x.id, t)) { GR.Audio.sfx('level'); if (GR.WorldFX) GR.WorldFX.levelUp(); GR.UI.toast(x.name + ' is now a ' + A.NAMES[t] + '!', 'good'); GR.UI.updateHUD(); } },
        n: 'done'
      })));
      c.push({ t: 'Not now', n: 'bye' });
      GR.DATA.dialogue._shrine = {
        start: { l: [['n', 'The Promotion Shrine glows. A crown of light hangs over it. Who will you promote?']], c },
        done: { l: [['n', 'Light settles on their shoulders. They stand a little taller.']] },
        bye: { l: [['n', 'The light fades back into the stone.']] }
      };
      return GR.Game.say('_shrine');
    },
    async ending() {
      const S = GR.S;
      GR.Quests.set('main', 12);
      GR.State.flag('won_game', true);
      GR.State.requestAutosave('The Endgame Crown');
      const freed = S.army.filter(x => !x.hero).length;
      await GR.Game.narrate('The Hollow Sovereign\'s king tips over. For a moment nothing happens. Then the black glass of the keep turns clear, and through it you see the whole board of Rankmoor, every square in colour.');
      GR.UI.epilogue([
        { title: 'The Endgame Crown', text: ['The Hollow Sovereign was never a king. He was the first grey piece, a pawn who forgot his own name and decided that nobody should have one.', 'When his last game was lost, he remembered. His name was Ansel. He asked to be taken home to Fileford, where he was born.'] },
        { title: 'The Ranks', text: ['Miller Ashgrove ground flour for the feast. Abbess Merriel opened the cathedral windows. Warden Coldridge rebuilt the bastion gate and left it open.', 'Your army of ' + freed + ' pieces marched home along the long road, and every village they passed came out to count them.'] },
        { title: 'The Heir of Fileford', text: ['Elder Wynn set the old crown on your head in the Long House, and then made you sweep up afterwards.', 'Thank you for playing Gambit Road.'] }
      ]);
    }
  };
  GR.Story = Story;
})();
