/* Gambit Road (forked from Middle Watch's engine). */
/* Gambit Road — boot, game loop, scene switching, and GR.Game:
 * the small API that dialogue/data scripts call (give items, set quests,
 * start battles, warp, etc). */
(function () {
  const $ = s => document.querySelector(s);
  const canvas = $('#screen');
  const ctx = canvas.getContext('2d');
  GR.view = { w: 320, h: 240 };

  const PROLOGUE = [
    'Rankmoor is a kingdom laid out in squares. Every field, road and market is a square of the great board, and its people serve in ranks: pawns who hold the line, knights who ride, bishops who walk the long diagonals, rooks who keep the towers.',
    'For three hundred years the ranks kept the peace. Then the Hollow Sovereign rose in the Mirror Keep, a king with no colour of his own.',
    'Wherever his shadow falls, people turn grey and blank. They forget their names and march for him as statues of stone.',
    'You are {name}, heir of little Fileford, the last village on the first rank. The old crown is yours by right, but a crown without an army is only a hat.',
    'Gather your pieces. Free the grey ones. Cross the board.'
  ];

  const Game = {
    scene: 'boot',

    /* ---------------- lifecycle */
    async newGame(name) {
      GR.S = GR.State.newGame(name);
      await GR.UI.prologue(PROLOGUE);
      await this.enterWorld();
      GR.Quests.set('main', 0);
      if (GR.Tutorial) GR.Tutorial.start();
      await this.say('marrow_arrive');
    },
    loadSlot(i) {
      if (!GR.State.load(i)) { GR.UI.toast('That save could not be read.', 'bad'); this.toTitle(); return; }
      this.enterWorld();
      GR.UI.toast(i === 'auto' ? 'Loaded autosave' : 'Loaded slot ' + i, 'good');
    },
    async enterWorld() {
      const S = GR.S;
      this.scene = 'world';
      GR.UI.showHUD(true);
      $('#title').hidden = true;
      GR.World.load(S.map, S.x, S.y, S.dir);
      GR.UI.updateHUD();
      await GR.UI.fade(false);
    },
    async toTitle() {
      await GR.UI.fade(true);
      document.querySelectorAll('.modal').forEach(m => m.remove());
      GR.UI.dialogueClose();
      GR.UI.title();
      await GR.UI.fade(false);
    },

    /* ---------------- script API */
    say(id, ctx) { return GR.Dialogue.run(id, ctx); },
    narrate(text) {
      GR.DATA.dialogue._narrate = { start: { l: [['n', text]] } };
      return GR.Dialogue.run('_narrate');
    },
    give(id, n = 1) { GR.Inv.add(id, n); },
    take(id, n = 1) { GR.Inv.remove(id, n); },
    gold(n) { GR.Inv.gold(n); },
    quest(id, stage) { GR.Quests.set(id, stage); },
    /* a new piece joins: recruit(type, name) */
    recruit(type, name) { const p = GR.Army.add(GR.S, type, name); GR.UI.toast(GR.Army.label(p) + ' joins your army', 'good'); GR.Audio.sfx('level'); GR.UI.updateHUD(); return p; },
    heal() { GR.Army.heal(GR.S); GR.UI.updateHUD(); },
    rest() { GR.S.flags.sleeps = (GR.S.flags.sleeps || 0) + 1; const n = GR.Army.heal(GR.S); GR.S.lastRest = { map: GR.S.map, x: GR.S.x, y: GR.S.y }; GR.Audio.sfx('heal'); if (GR.WorldFX) GR.WorldFX.sleep(); GR.UI.toast(n ? n + (n === 1 ? ' hurt piece is' : ' hurt pieces are') + ' ready again' : 'You rest. Your army is ready.', 'good'); GR.UI.updateHUD(); },
    shop(id) { return GR.UI.shop(id); },
    xpReq(l) { return GR.Army.heroNeed(l); },
    fx(kind) {
      if (kind === 'bell') { GR.Audio.sfx('bell'); GR.UI.flash('violet'); GR.World.shake = 0.6; }
      else if (kind === 'shake') GR.World.shake = 0.4;
    },
    async warp(map, x, y, dir, style) {
      GR.World.busy = true;
      const fx = GR.WorldFX;
      if (fx) await fx.iris(true, style); else await GR.UI.fade(true);
      GR.World.load(map, x, y, dir);
      if (fx) await fx.iris(false, style); else await GR.UI.fade(false);
      GR.World.busy = false;
      if (GR.Story && GR.Story.onMap) GR.Story.onMap(map);
      GR.World.checkTrigger();
    },
    openChest(e) {
      if (GR.S.gone[e.id + ':open']) { this.narrate('Empty. Someone — you — has already been through it.'); return; }
      GR.S.gone[e.id + ':open'] = true;
      GR.Audio.sfx('door');
      if (GR.WorldFX) { GR.WorldFX.chest(e); if (e.item) GR.WorldFX.itemRise(e.x, e.y - 1, e.item); }
      const run = async () => {
        if (e.text) await this.narrate(e.text);
        if (e.gold) this.gold(e.gold);
        if (e.item) this.give(e.item, e.n || 1);
        if (e.after) e.after(this);
        GR.UI.updateHUD();
      };
      run();
    },

    /* a Chess Wars battle against a group; resolves 'win' | 'lose' */
    async startBattle(groupId, opts = {}) {
      const W = GR.World; W.busy = true;
      const S = GR.S, g = GR.DATA.groups[groupId];
      await GR.UI.fade(true);
      const prevScene = this.scene; this.scene = 'battle';
      const pending = GR.Battle.start(groupId, opts);
      await GR.UI.fade(false);
      const r = await pending;
      this.scene = prevScene === 'battle' ? 'world' : prevScene;
      W.busy = false;
      if (opts.onEnd) opts.onEnd(r.result);
      if (r.result === 'flee' || r.result === 'draw') {
        GR.Music.playMap(W.id); W.grace = 2.5;
        if (r.result === 'draw') { GR.Army.afterBattle(S, r.deployed, r.captured, 0); await this.narrate('Neither army can win. The grey pieces fall back to where they stood.'); }
        GR.UI.updateHUD(); return r.result;
      }
      if (r.result !== 'win') {
        S.stats.lost = (S.stats.lost || 0) + 1;
        if (opts.practice) { GR.Music.playMap(W.id); await this.narrate('The drill ends. Nobody is hurt in practice. Try again whenever you like.'); return r.result; }
        await GR.UI.fade(true);
        const lost = GR.Army.defeat(S), rest = S.lastRest;
        W.load(rest.map, rest.x, rest.y, 'down');
        if (GR.Cine) GR.Cine.wake();
        await GR.UI.fade(false);
        await this.narrate('You wake at the inn. Your pieces were carried home and tended through the night.' + (lost ? ' The innkeeper kept ' + lost + ' crowns for the trouble.' : ''));
        if (S.stats.lost >= 2 && !S.flags.tip_lost) { S.flags.tip_lost = true; GR.UI.toast('Tip: hire more pieces at the Muster Hall, or win practice drills to level up before trying again.', 'lore'); }
        return r.result;
      }
      S.stats.won = (S.stats.won || 0) + 1;
      if (opts.entity) W.removeId(opts.entity);
      GR.Music.playMap(W.id);
      const msgs = GR.Army.afterBattle(S, r.deployed, r.captured, g.xp);
      if (r.promoted && r.promoted.length) r.promoted.forEach(id => { const x = S.army.find(y => y.id === id); if (x) { x.xp += 15; msgs.push(x.name + ' reached the far edge: +15 xp.'); } });
      const up = GR.Army.heroXp(S, g.xp);
      if (!opts.practice && g.gold) GR.Inv.gold(g.gold);
      if (up) { GR.Audio.sfx('level'); if (GR.WorldFX) GR.WorldFX.levelUp(); msgs.unshift('You reached level ' + S.p.lvl + '. Command is now ' + GR.Army.cap(S) + '.'); }
      for (const m of msgs) GR.UI.toast(m, 'good');
      if (g.joins && !opts.practice && !S.flags['joined_' + groupId + (opts.entity || '')]) {
        S.flags['joined_' + groupId + (opts.entity || '')] = true;
        const j = g.joins; await this.narrate(j.text || 'Colour floods back into one of the grey pieces. It shakes itself, remembers its name, and asks to march with you.');
        this.recruit(j.type, j.name);
      }
      if (g.after) await g.after(this, S, opts);
      GR.UI.updateHUD();
      return 'win';
    },
    /* an 8x8 duel of ordinary chess; resolves 'win' | 'lose' | 'draw' */
    async startDuel(duelId, opts = {}) {
      const W = GR.World; W.busy = true;
      await GR.UI.fade(true);
      const prevScene = this.scene; this.scene = 'battle';
      const pending = GR.Duel.start(duelId, opts);
      await GR.UI.fade(false);
      const r = await pending;
      this.scene = prevScene === 'battle' ? 'world' : prevScene;
      W.busy = false;
      GR.Music.playMap(W.id);
      const d = GR.DATA.duels[duelId];
      if (r === 'win') {
        GR.S.stats.duels = (GR.S.stats.duels || 0) + 1;
        const first = !GR.S.flags['duel_' + duelId]; GR.S.flags['duel_' + duelId] = true;
        if (first && d.gold) GR.Inv.gold(d.gold);
        if (first && d.xp) { const up = GR.Army.heroXp(GR.S, d.xp); if (up) { GR.Audio.sfx('level'); GR.UI.toast('You reached level ' + GR.S.p.lvl + '. Command is now ' + GR.Army.cap(GR.S) + '.', 'good'); } }
        if (d.after) await d.after(this, GR.S, first);
      }
      GR.UI.updateHUD();
      return r;
    },

    /* ---------------- input routing */
    handle(a) {
      if (this.scene === 'title') {
        this._code = (this._code || []).concat(a).slice(-10);
        if (this._code.join() === 'left,right,left,right,up,up,down,down,ok,ok' && !GR.State.settings.gambit) {
          GR.State.settings.gambit = true; GR.State.saveSettings();
          GR.Audio.sfx('level'); GR.UI.flash('white');
          GR.UI.toast('The Queen\'s Gambit is accepted. New heirs will start with an extra knight.', 'lore');
        }
      }
      if (GR.UI.key(a)) return;
      if (this.scene !== 'world') return;
      // a quick tap turns you in place (holding the key walks, as before)
      if (a === 'up' || a === 'down' || a === 'left' || a === 'right') { const W = GR.World; if (!W.pl.moving && !W.busy && !GR.UI.modal()) { W.pl.dir = a; GR.S.dir = a; } return; }
      if (a === 'ok') {
        // talking to the follower
        const W = GR.World, D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[W.pl.dir];
        if (W.fol && W.fol.x === W.pl.x + D[0] && W.fol.y === W.pl.y + D[1] && !W.pl.moving && GR.DATA.dialogue[W.fol.speaker]) { this.say(W.fol.speaker, { npc: true }); return; }
        W.interact();
      } else if (a === 'menu' || a === 'back') GR.UI.pause();
    }
  };
  GR.Game = Game;

  /* ---------------- canvas sizing: internal res keeps 240px height, width follows aspect */
  function resize() {
    const stage = $('#stage');
    const r = stage.getBoundingClientRect();
    const aspect = Math.max(0.6, Math.min(1.9, r.width / Math.max(1, r.height)));
    const h = 240, w = Math.round(h * aspect / 2) * 2;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; ctx.imageSmoothingEnabled = false; }
    GR.view.w = w; GR.view.h = h;
  }
  window.addEventListener('resize', resize);

  /* ---------------- title scene backdrop */
  function drawTitle(t) {
    const V = GR.view, P = GR.PAL;
    const g = ctx.createLinearGradient(0, 0, 0, V.h);
    g.addColorStop(0, P.violet0); g.addColorStop(0.6, P.violet1); g.addColorStop(1, P.slate1);
    ctx.fillStyle = g; ctx.fillRect(0, 0, V.w, V.h);
    for (let i = 0; i < 50; i++) { const x = (i * 97) % V.w, y = (i * 53) % (V.h * 0.5); ctx.fillStyle = (i + Math.floor(t * 2)) % 7 === 0 ? P.parch3 : P.violet3; ctx.fillRect(x, y, 1, 1); }
    ctx.fillStyle = P.parch2; ctx.beginPath(); ctx.arc(V.w * 0.8, 40, 16, 0, Math.PI * 2); ctx.fill();
    /* a chessboard plain in perspective */
    const hz = V.h * 0.58, rows = 9;
    for (let r = 0; r < rows; r++) {
      const y0 = hz + (V.h - hz) * Math.pow(r / rows, 1.6), y1 = hz + (V.h - hz) * Math.pow((r + 1) / rows, 1.6);
      const s0 = 0.25 + 0.75 * r / rows, s1 = 0.25 + 0.75 * (r + 1) / rows, cols = 12;
      for (let c = 0; c < cols; c++) {
        const xa = V.w / 2 + (c - cols / 2) * (V.w / cols) * s0 * 1.6, xb = V.w / 2 + (c + 1 - cols / 2) * (V.w / cols) * s0 * 1.6;
        const xc = V.w / 2 + (c + 1 - cols / 2) * (V.w / cols) * s1 * 1.6, xd = V.w / 2 + (c - cols / 2) * (V.w / cols) * s1 * 1.6;
        ctx.fillStyle = (r + c) % 2 ? P.slate1 : P.violet2; ctx.beginPath(); ctx.moveTo(xa, y0); ctx.lineTo(xb, y0); ctx.lineTo(xc, y1); ctx.lineTo(xd, y1); ctx.fill();
      }
    }
    /* the Mirror Keep on the horizon */
    const kx = V.w * 0.5; ctx.fillStyle = P.violet0;
    ctx.fillRect(kx - 30, hz - 40, 60, 40); for (let i = 0; i < 6; i++) ctx.fillRect(kx - 30 + i * 11, hz - 46, 6, 6);
    ctx.fillRect(kx - 8, hz - 70, 16, 30); ctx.fillRect(kx - 10, hz - 76, 4, 6); ctx.fillRect(kx + 6, hz - 76, 4, 6);
    // the keep stays dark: a lit window here showed through the logo
    /* two statues, one bright and one grey */
    const A = GR.Art; if (A && A.echoes && A.echoes.g6) { const f = Math.floor(t * 2) % 2; ctx.drawImage(A.echoes.g6[f], V.w * 0.2, V.h * 0.72, 32, 32); ctx.drawImage(A.echoes.g2[f], V.w * 0.72, V.h * 0.74, 32, 32); }
  }

  /* ---------------- loop */
  let last = performance.now(), tt = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; tt += dt;
    resize();
    for (const a of GR.Input.take()) Game.handle(a);
    if (GR.S && (Game.scene === 'world' || Game.scene === 'battle')) GR.S.stats.time += dt;
    if (Game.scene === 'world') { GR.World.update(dt); GR.World.render(ctx); GR.UI.compass(); GR.Tutorial.update(dt); }
    else if (Game.scene === 'battle') { /* the board is drawn by GR.Battle / GR.Duel in their own overlay */ }
    else drawTitle(tt);
    requestAnimationFrame(frame);
  }

  /* ---------------- boot */
  function boot() {
    GR.State.loadSettings();
    GR.Art.build();
    GR.UI.init();
    resize();
    GR.UI.title();
    $('#loading') && $('#loading').remove();
    requestAnimationFrame(frame);
    GR.UI.fade(false);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  // debug / test hook
  window.GR_DEBUG = { Game, get S() { return GR.S; } };
})();

