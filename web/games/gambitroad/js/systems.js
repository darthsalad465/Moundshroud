/* Gambit Road (forked from Middle Watch's engine). */
/* Gambit Road has no random battles: grey pieces roam the map and a battle starts when you touch one. */
GR.DATA.encounters = {};

/* Gambit Road — dialogue runner.
 * Walks a tree from GR.DATA.dialogue, showing lines (portrait, name, typewriter)
 * and choices, running node scripts. Returns a Promise that resolves when the
 * conversation (and any queued 'then' actions) are finished. */
(function () {
  const Dialogue = {
    running: false,
    async run(id, ctx = {}) {
      const T = GR.DATA.dialogue;
      let [tree, node] = id.split('.');
      node = node || 'start';
      if (!T[tree]) { console.warn('Missing dialogue', id); return; }
      const S = GR.S, G = GR.Game;
      const thens = [];
      this.running = true;
      GR.UI.dialogueOpen();
      let guard = 0, aborted = false;
      const ABORT = Dialogue.ABORT;
      outer:
      while (node && guard++ < 200) {
        if (node.includes('.')) { [tree, node] = node.split('.'); }
        const n = T[tree] && T[tree][node];
        if (!n) { console.warn('Missing node', tree, node); break; }
        GR.UI._dlgLock = !!(n.lock || T[tree].lock);
        for (const line of (n.l || [])) {
          if (line[2] && !line[2](S)) continue;
          const txt = typeof line[1] === 'function' ? line[1](S) : line[1];
          if (!txt) continue;
          const who = typeof line[0] === 'function' ? line[0](S) : line[0];
          if (await GR.UI.showLine(who, fill(txt)) === ABORT) { aborted = true; break outer; }
        }
        if (n.do) await n.do(G, S);
        if (n.then) thens.push(n.then);
        const choices = (n.c || []).filter(c => !c.if || c.if(S));
        if (choices.length) {
          const ch = await GR.UI.showChoices(choices.map(c => Object.assign({}, c, { t: fill(c.t) })));
          if (ch === ABORT) { aborted = true; break; }
          if (ch.do) await ch.do(G, S);
          node = ch.n;
        } else node = n.n;
      }
      GR.UI._dlgLock = false;
      GR.UI.dialogueClose();
      this.running = false;
      if (ctx.npc) GR.Tutorial && GR.Tutorial.event('talked', tree);
      if (aborted) { GR.UI.updateHUD(); return 'left'; }
      for (const t of thens) await t(G, S);
      GR.UI.updateHUD();
    }
  };
  function fill(s) {
    const S = GR.S;
    const fac = { wardens: 'the Wardens', accord: 'the Ashen Accord' }[S.faction] || 'nobody';
    return String(s).replace(/\{name\}/g, S.name).replace(/\{faction\}/g, fac);
  }
  Dialogue.fill = fill;
  Dialogue.ABORT = { abort: true };
  GR.Dialogue = Dialogue;
})();

/* Gambit Road — quest log. Stages only move forward; each change toasts and refreshes the tracker. */
(function () {
  const Quests = {
    stage(id) { const v = GR.S.quests[id]; return v === undefined ? -1 : v; },
    set(id, stage) {
      const def = GR.DATA.quests[id]; if (!def) return;
      const prev = this.stage(id);
      if (stage <= prev) return;
      GR.S.quests[id] = stage;
      GR.S.flags.clock = (GR.S.flags.clock || 0) + 1;
      if (prev < 0) { GR.UI.toast('New quest: ' + def.title, 'quest'); GR.Audio.sfx('quest'); }
      else if (stage >= def.done) { GR.UI.toast('Quest complete: ' + def.title, 'quest'); GR.Audio.sfx('quest'); GR.State.requestAutosave(def.title + ' complete'); }
      else GR.UI.toast(def.title + ' — updated', 'quest');
      GR.UI.updateHUD();
      if (GR.World && GR.World.refreshEnts) GR.World.refreshEnts();
    },
    text(id) {
      const def = GR.DATA.quests[id], st = this.stage(id);
      if (!def || st < 0) return '';
      const s = def.stages[Math.min(st, def.stages.length - 1)];
      return typeof s === 'function' ? s(GR.S) : s;
    },
    done(id) { const def = GR.DATA.quests[id]; return this.stage(id) >= def.done; },
    /* the quest the compass follows: the one the player tracked, else the main quest, else any active */
    tracked() {
      const S = GR.S, act = id => this.stage(id) >= 0 && !this.done(id);
      if (S.track && act(S.track)) return S.track;
      const main = ['main'].find(act); if (main) return main;
      return Object.keys(GR.DATA.quests).find(act) || null;
    },
    track(id) { GR.S.track = id; GR.UI.toast('Tracking: ' + GR.DATA.quests[id].title, 'quest'); GR.UI.updateHUD(); },
    /* { map, x, y, label } for the tracked quest's current step */
    target() {
      const id = this.tracked(); if (!id) return null;
      const def = GR.DATA.quests[id];
      const t = def.where ? def.where(this.stage(id), GR.S) : null;
      return t ? Object.assign({ quest: id }, t) : null;
    },
    /* Where to walk on the CURRENT map: the target itself, or the exit that leads toward it. */
    guide() {
      const t = this.target(); if (!t) return null;
      const here = GR.World.id;
      if (t.map === here) return { x: t.x, y: t.y, label: t.label, final: true };
      // breadth-first search across the map graph built from warp entities
      const E = GR.DATA.entities, prev = { [here]: null }, q = [here];
      while (q.length) {
        const m = q.shift(); if (m === t.map) break;
        (E[m] || []).filter(e => e.type === 'warp').forEach(w => { if (!(w.to in prev)) { prev[w.to] = m; q.push(w.to); } });
      }
      if (!(t.map in prev)) return null;
      let step = t.map; while (prev[step] !== here) step = prev[step];
      const warps = (E[here] || []).filter(w => w.type === 'warp' && w.to === step);
      const pl = GR.World.pl;
      const w = warps.sort((a, b) => (Math.abs(a.x - pl.x) + Math.abs(a.y - pl.y)) - (Math.abs(b.x - pl.x) + Math.abs(b.y - pl.y)))[0];
      return w ? { x: w.x, y: w.y, label: 'To ' + GR.DATA.maps[step].name, final: false, goal: t.label } : null;
    },
    list() {
      return Object.keys(GR.DATA.quests).filter(id => this.stage(id) >= 0)
        .map(id => ({ id, def: GR.DATA.quests[id], text: this.text(id), done: this.done(id) }))
        .sort((a, b) => (a.done - b.done) || (a.def.type === 'Main' ? -1 : 1));
    }
  };
  GR.Quests = Quests;
})();

/* Gambit Road — inventory, gold, charms and the shop. */
(function () {
  const Inv = {
    count(id) { return GR.S.inv[id] || 0; },
    has(id) { return this.count(id) > 0; },
    add(id, n = 1, toast = true) {
      const it = GR.DATA.items[id]; if (!it) return;
      GR.S.inv[id] = this.count(id) + n;
      if (toast) { GR.UI.toast('Got ' + it.name + (n > 1 ? ' ×' + n : ''), 'item', it.icon); GR.Audio.sfx('item'); }
    },
    remove(id, n = 1) {
      GR.S.inv[id] = Math.max(0, this.count(id) - n);
      if (!GR.S.inv[id]) delete GR.S.inv[id];
      if (GR.S.charm === id && !this.has(id)) GR.S.charm = null;
    },
    gold(n) {
      GR.S.gold = Math.max(0, GR.S.gold + n);
      if (n > 0) { GR.UI.toast('+' + n + ' crowns', 'item', 'coin'); GR.Audio.sfx('coin'); }
      GR.UI.updateHUD();
    },
    /* Use outside battle. Returns a message. */
    useField(id) {
      const it = GR.DATA.items[id], p = GR.S.p;
      if (!it || !this.has(id)) return '';
      if (it.type === 'charm') { GR.S.charm = GR.S.charm === id ? null : id; return GR.S.charm ? it.name + ' equipped.' : it.name + ' unequipped.'; }
      if (it.type === 'key') return it.desc;
      if (it.battle) return id === 'turnip' ? 'You consider eating the turnip raw. You decide some things are better offered than eaten.' : 'Better save that for a fight.';
      const fx = it.fx; const parts = [];
      if (fx.mend) { const n = GR.Army.heal(GR.S); if (!n) return 'No one in your army is hurt.'; this.remove(id, 1); GR.Audio.sfx('heal'); GR.UI.updateHUD(); return 'Used ' + it.name + '. ' + n + (n === 1 ? ' piece is' : ' pieces are') + ' ready to fight again.'; }
      if (fx.incense) { GR.S.flags.incense = fx.incense; this.remove(id, 1); GR.Audio.sfx('magic'); return 'You light the incense. Grey pieces will keep their distance for a while.'; }
      if (fx.heal) { if (p.hp >= p.maxHp && !fx.fp) return 'You are already at full health.'; p.hp = Math.min(p.maxHp, p.hp + fx.heal); parts.push('+' + fx.heal + ' HP'); }
      if (fx.fp) { p.fp = Math.min(p.maxFp, p.fp + fx.fp); parts.push('+' + fx.fp + ' Focus'); }
      if (fx.cure) parts.push('You feel clear-headed');
      this.remove(id, 1);
      GR.Audio.sfx('heal');
      GR.UI.updateHUD();
      return 'Used ' + it.name + '. ' + parts.join(', ') + '.';
    },
    sellPrice(id) { const it = GR.DATA.items[id]; return it && it.price ? Math.max(1, Math.floor(it.price / 2)) : 0; }
  };
  GR.Inv = Inv;
})();

/* Gambit Road — the Watcher's Primer (guided tutorial) and one-time contextual tips.
 * The primer is a short checklist of steps that complete themselves as you play.
 * Tips appear once each, the first time something new happens.
 * Both can be switched off in Settings ("Tutorial tips") and replayed from How to Play. */
(function () {
  const $ = s => document.querySelector(s);
  const touch = () => window.matchMedia && matchMedia('(pointer: coarse)').matches;
  const F = k => GR.State.flag(k);

  const STEPS = [
    { id: 'move', title: 'Move',
      text: () => touch() ? 'Walk with the D-pad at the bottom of the screen.' : 'Walk with the Arrow keys or W A S D.',
      done: t => t.walked >= 4 },
    { id: 'run', title: 'Run',
      text: () => 'Hold Shift while walking to run.', skip: () => touch(),
      done: t => t.ran || t.walked > 40 },
    { id: 'talk', title: 'Talk',
      text: () => (touch() ? 'Face someone and tap Z to talk.' : 'Face someone and press Z (or Enter / Space) to talk.') +
        ' A gold ! means they have something for you. Try Reeve Marrow, just up the path. ' +
        (touch() ? 'Tap X' : 'Press X or Esc') + ' to leave any conversation early.',
      done: t => t.talked },
    { id: 'menu', title: 'Your menu',
      text: () => (touch() ? 'Tap ≡' : 'Press Esc (or M)') + ' to open your menu: your army, quests, items, settings and saving. ' + (touch() ? 'Tap X' : 'Press Esc') + ' again to close it.',
      done: t => t.menu },
    { id: 'compass', title: 'Follow the goal',
      text: () => 'The panel at the top names your current goal and the area it is in. (Want an arrow and an exact marker? Settings, Quest guidance, Full.) Elder Wynn waits at the long house, north end of the village.',
      done: () => F('met_wynn') },
    { id: 'end', title: 'You\'re ready',
      text: () => 'That\'s the basics. Your army is in the menu. You can replay these tips any time from the menu under How to Play.',
      done: t => t.endT > 9 }
  ];

  const T = {
    walked: 0, ran: false, talked: false, menu: false, endT: 0, tipT: 0, _shown: null,

    active() { return GR.S && GR.State.settings.tips && typeof GR.S.flags.tut === 'number' && GR.S.flags.tut < STEPS.length; },
    start() { GR.S.flags.tut = 0; this.walked = 0; this.ran = false; this.talked = false; this.menu = false; this.endT = 0; this._shown = null; this.render(); },
    skip() { if (GR.S) GR.S.flags.tut = STEPS.length; this.hide(); GR.UI.toast('Primer skipped. Replay it from the menu: How to Play.'); },

    event(name) {
      if (name === 'step') this.walked++;
      if (name === 'ran') this.ran = true;
      if (name === 'talked') this.talked = true;
      if (name === 'menu') this.menu = true;
    },

    update(dt) {
      if (!GR.S) return;
      if (this.active()) {
        let i = GR.S.flags.tut;
        let st = STEPS[i];
        while (st && st.skip && st.skip()) { i++; st = STEPS[i]; }
        GR.S.flags.tut = i;
        if (!st) { this.hide(); return; }
        if (st.id === 'end') this.endT += dt;
        if (st.done(this)) {
          GR.S.flags.tut = i + 1;
          if (st.id !== 'end') GR.Audio.sfx('ok');
          this._shown = null;
        }
        this.render();
        return;
      }
      // contextual tips once the primer is over
      if (this.tipT > 0) { this.tipT -= dt; if (this.tipT <= 0) this.hide(); return; }
      if (!GR.State.settings.tips || GR.UI.modal()) return;
      const W = GR.World, pl = W.pl;
      const near = (type, r) => W.ents.some(e => e.type === type && Math.abs(e.x - pl.x) + Math.abs(e.y - pl.y) <= r);
      if (near('enemy', 6)) this.tip('echo', 'Grey pieces', 'Those grey statues are blanked pieces. Walk into one to start a battle on a chessboard. They come after you if you get close, so you can also steer around them.');
      else if (near('chest', 3)) this.tip('chest', 'Chests', 'Face a chest and press Z to open it. Glinting items on the ground are picked up just by walking over them.');
      
      else if (W.id !== 'fileford' && !W.map.interior) this.tip('save', 'Saving', 'You can save any time: open the menu and choose Save. Resting at an inn heals every hurt piece in your army.');
    },

    /* one-time tip in the coach card */
    tip(id, title, text) {
      if (!GR.S || GR.S.flags['tip_' + id] || !GR.State.settings.tips) return false;
      GR.S.flags['tip_' + id] = true;
      this.show('Tip', title, text, false);
      this.tipT = 9;
      return true;
    },

    render() {
      const i = GR.S.flags.tut, st = STEPS[i];
      if (!st) return this.hide();
      if (this._shown === st.id) return;
      this._shown = st.id;
      const n = STEPS.filter(s => !(s.skip && s.skip())).length;
      const idx = STEPS.slice(0, i + 1).filter(s => !(s.skip && s.skip())).length;
      this.show("First Moves · " + idx + '/' + n, st.title, st.text(), true);
    },
    show(kicker, title, text, primer) {
      const el = $('#coach'); if (!el) return;
      el.innerHTML = `<small>${kicker}</small><b>${title}</b><p>${text}</p>` + (primer ? '<div class="coach-btns"><button type="button" class="next">Next ›</button><button type="button" class="skip">Skip primer</button></div>' : '<button type="button" class="skip">Got it</button>');
      const nx = el.querySelector('.next'); if (nx) nx.onclick = () => { GR.S.flags.tut++; this._shown = null; this.render(); };
      el.hidden = false;
      el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
      el.querySelector('.skip').onclick = () => primer ? this.skip() : (this.tipT = 0, this.hide());
    },
    hide() { const el = $('#coach'); if (el) el.hidden = true; this._shown = null; }
  };
  GR.Tutorial = T;
})();

/* Gambit Road — world effects (Stage 2).
 * Soft shadows, lantern light pools, weather, footstep dust, and the small
 * everyday animations: chests, pickups, doors, rest, fast travel, level-up.
 * Everything honours the reduced-motion setting and never blocks gameplay. */
(function () {
  const TS = 16;
  const reduce = () => GR.State.settings.reducedMotion;
  const list = [];                    /* world-space effects: {type,x,y,t,dur,...} in pixels */
  const glowCache = {};
  function glowSprite(rgb, r) {       /* cached soft radial light */
    const k = rgb + '|' + r; if (glowCache[k]) return glowCache[k];
    const c = document.createElement('canvas'); c.width = c.height = r * 2; const g = c.getContext('2d');
    const gr = g.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, `rgba(${rgb},0.55)`); gr.addColorStop(0.5, `rgba(${rgb},0.18)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2); return (glowCache[k] = c);
  }
  const CYC = 420;   /* seconds per day */
  const NIGHTISH = new Set(['dark', 'fog', 'forest', 'mist', 'dusk', 'forge', 'gilded', 'ash']);
  const LIGHT_OBJ = { watchfire: ['255,170,70', 34], lantern_lit: ['190,150,255', 26], lantern_attuned: ['255,190,90', 28], bell: ['255,150,60', 40], datespot: ['255,190,110', 24], fissure: ['201,163,235', 24] };

  const pick = a => a[Math.floor(Math.random() * a.length)];
  const EMO = {
    heart: ['.#.#.', '#####', '#####', '.###.', '..#..'], note: ['..###', '..#.#', '..#..', '###..', '##...'], dots: ['.....', '.....', '#.#.#', '.....', '.....'],
    excl: ['..#..', '..#..', '..#..', '.....', '..#..'], zzz: ['####.', '..#..', '.#...', '####.', '.....'], spark: ['..#..', '..#..', '#####', '..#..', '..#..']
  };
  const EMOC = { heart: '#e8466e', note: '#6aa8ff', dots: '#555', excl: '#e08a1e', zzz: '#7a86d9', spark: '#d9a21e' };
  const WorldFX = {
    list,
    clear() { list.length = 0; this.drops = null; },

    /* ---- spawners (pixel coords in world space) */
    add(o) { if (!reduce() || o.always) list.push(Object.assign({ t: 0, dur: 1 }, o)); },
    dust(tx, ty, dir) {                 /* puffs, leaves or snow at the feet, by what you walk on */
      if (reduce()) return;
      const x = tx * TS + 8, y = ty * TS + 14, c = GR.World.tile(tx, ty);
      if (c === '"' || c === 'y') { for (let i = 0; i < 5; i++) this.add({ type: 'spark', x: x + (Math.random() - .5) * 8, y: y - 2, vx: (Math.random() - .5) * 18, vy: -8 - Math.random() * 12, g: 30, dur: 0.5 + Math.random() * .3, col: Math.random() < .5 ? '#7da35a' : '#a8c46b' }); return; }
      const col = c === ':' ? '#f4f8ff' : c === '_' || c === 'o' ? '#9a98a8' : c === 'F' ? '#b9a07a' : '#cfc7b5';
      for (let i = 0; i < 3; i++) this.add({ type: 'puff', x: x + (Math.random() - .5) * 5, y, vx: (Math.random() - .5) * 8, vy: -4 - Math.random() * 5, dur: 0.35 + Math.random() * .2, col });
    },
    sparkle(tx, ty, n, col) {
      for (let i = 0; i < (n || 14); i++) { const a = Math.random() * 6.28, s = 14 + Math.random() * 26; this.add({ type: 'spark', x: tx * TS + 8, y: ty * TS + 6, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 14, dur: 0.6 + Math.random() * .5, col: col || (Math.random() < .5 ? '#ffd27a' : '#fff4c7') }); }
    },
    chest(e) {                          /* lid-pop burst; the item icon rises out of it */
      this.sparkle(e.x, e.y, 18);
      this.add({ type: 'ring', x: e.x * TS + 8, y: e.y * TS + 8, dur: 0.5, col: '255,210,120', r: 16 });
    },
    itemRise(tx, ty, item) {            /* an icon floats up from a tile, then fades */
      const ic = (GR.DATA.items[item] || {}).icon || 'charm';
      this.add({ type: 'icon', x: tx * TS + 8, y: ty * TS, icon: ic, dur: 1.1 });
      this.sparkle(tx, ty, 8, '#fff4c7');
    },
    levelUp() {                         /* golden column and ring around the player */
      const p = GR.World.pl; if (!p) return;
      this.add({ type: 'column', x: p.fx * TS + 8, y: p.fy * TS + 14, dur: 1.4 });
      for (let i = 0; i < 3; i++) this.add({ type: 'ring', x: p.fx * TS + 8, y: p.fy * TS + 12, dur: 0.7 + i * .25, col: '255,215,110', r: 26 + i * 6 });
      this.sparkle(p.fx, p.fy, 22);
    },

    /* ---- per-frame */
    critters: [], _t: { fish: 4, emote: 3, bell: 5, glint: 1, smoke: 0, bolt: 18, bird: 6, ripple: 0, boltA: 0 }, night: 0, flashK: 0,
    update(dt, W) {
      for (let i = list.length - 1; i >= 0; i--) {
        const f = list[i]; f.t += dt;
        if (f.vx !== undefined) { f.x += f.vx * dt; f.y += f.vy * dt; if (f.type === 'spark') f.vy += (f.g === undefined ? 40 : f.g) * dt; }
        if (f.type === 'smoke') f.r += dt * 4;
        if (f.t >= f.dur) list.splice(i, 1);
      }
      if (!W || !W.map || reduce()) { this.critters.length = 0; return; }
      const T = this._t, amb = W.map.ambient, V = GR.view, cam = W.cam, pl = W.pl;
      for (const k in T) if (k !== 'boltA') T[k] -= dt;
      /* ---- critters keep to the part of the world you can see */
      const want = (() => {
        const n = this.night;
        if (amb === 'day') return n > 0.4 ? { firefly: 6 } : { butterfly: 4 };
        if (amb === 'forest') return n > 0.4 ? { firefly: 12 } : { butterfly: 3, firefly: 3 };
        if (amb === 'mist') return n > 0.4 ? { firefly: 8 } : { firefly: 2, butterfly: 1 };
        if (amb === 'fog') return { wisp: 6 };
        if (amb === 'dusk') return { bat: 3, firefly: 3 };
        if (amb === 'dark') return W.id === 'vault' || W.id === 'stair' ? { bat: 2 } : {};
        if (amb === 'sea') return {};
        return {};
      })();
      const have = {}; for (const c of this.critters) have[c.k] = (have[c.k] || 0) + 1;
      for (let i = this.critters.length - 1; i >= 0; i--) { const c = this.critters[i]; if (c.k !== 'bird' && !(c.k in want) && Math.random() < dt * 0.8) this.critters.splice(i, 1); }
      for (const k in want) if ((have[k] || 0) < want[k] && Math.random() < dt * 2) this.critters.push(this._newCritter(k, cam, V));
      for (let i = this.critters.length - 1; i >= 0; i--) {
        const c = this.critters[i]; c.t += dt;
        if (c.k === 'bird') { c.x += c.vx * dt; c.y += c.vy * dt; if (c.x < cam.x - 60 || c.x > cam.x + V.w + 60) this.critters.splice(i, 1); continue; }
        c.ang += (Math.random() - 0.5) * (c.k === 'bat' ? 9 : 5) * dt; if (c.k === 'butterfly' || c.k === 'bat') c.ang += Math.sin(c.t * 3 + c.ph) * dt * 2;
        c.x += Math.cos(c.ang) * c.sp * dt; c.y += Math.sin(c.ang) * c.sp * dt * (c.k === 'butterfly' ? 0.7 : 1);
        if (c.x < cam.x - 40 || c.x > cam.x + V.w + 40 || c.y < cam.y - 40 || c.y > cam.y + V.h + 40) { if (Math.random() < 0.5 || c.t > 20) this.critters.splice(i, 1); else c.ang = Math.atan2(cam.y + V.h / 2 - c.y, cam.x + V.w / 2 - c.x); }
      }
      /* flyovers */
      if (T.bird <= 0) {
        T.bird = 9 + Math.random() * 12;
        const k = amb === 'sea' ? 'gull' : amb === 'fog' || amb === 'dusk' ? 'crow' : amb === 'day' || amb === 'forest' || amb === 'mist' ? (this.night > 0.4 ? null : 'bird') : null;
        if (k) { const dir = Math.random() < 0.5 ? 1 : -1, n = k === 'crow' ? 1 : 1 + Math.floor(Math.random() * 3), y0 = cam.y + 10 + Math.random() * V.h * 0.5; for (let i = 0; i < n; i++) this.critters.push({ k: 'bird', kind: k, x: dir > 0 ? cam.x - 20 - i * 14 : cam.x + V.w + 20 + i * 14, y: y0 + i * 6 + Math.random() * 6, vx: dir * (34 + Math.random() * 10), vy: -2 + Math.random() * 4, t: Math.random() * 3, ph: Math.random() * 6 }); }
      }
      const E = W.ents, px = pl.fx, py = pl.fy;
      /* ---- npcs: turn to face you, notice you, small moods */
      for (const e of E) {
        if (e.type !== 'npc' || e.moving) continue;
        const dx = px - e.fx, dy = py - e.fy, d = Math.hypot(dx, dy);
        if (d <= 3.2 && !e.noTurn && W.time - (e._turnT || 0) > 0.8 && !pl.moving) {
          const nd = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
          if (nd !== e.dir) { e.dir = nd; e._turnT = W.time; }
        }
        if (d <= 4.2 && !e._noticed) { e._noticed = true; if (T.emote < 1.5 && Math.random() < 0.6) { this.emote(e, 'excl'); T.emote = 1.2; } }
        else if (d > 7) e._noticed = false;
        const S = GR.S, loved = S && (e.speaker === S.spouse || /^kid_/.test(e.speaker || '') || e.speaker === 'nettle');
        if (loved && d <= 2.6 && (e._heartT || 0) < W.time) { e._heartT = W.time + 7 + Math.random() * 5; this.emote(e, 'heart'); }
      }
      if (T.emote <= 0) {
        T.emote = 4 + Math.random() * 6;
        const vis = E.filter(e => e.type === 'npc' && !e.moving && Math.abs(e.fx * TS - cam.x - V.w / 2) < V.w / 2 && Math.abs(e.fy * TS - cam.y - V.h / 2) < V.h / 2);
        if (vis.length) { const e = vis[Math.floor(Math.random() * vis.length)]; this.emote(e, this.night > 0.5 ? 'zzz' : pick(['note', 'dots', 'note', 'spark'])); }
      }
      /* ---- water: ripples where you walk, fish that leap */
      const wt = (x, y) => W.tile(x, y) === '~';
      if (T.ripple <= 0) {
        T.ripple = 0.55; const tx = Math.round(px), ty = Math.round(py);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (wt(tx + dx, ty + dy) && (dx || dy) && Math.random() < 0.5) { this.add({ type: 'ring', x: (tx + dx) * TS + 8, y: (ty + dy) * TS + 8, dur: 0.9, col: '210,230,255', r: 9 }); dx = dy = 2; }
      }
      if (T.fish <= 0) {
        T.fish = 3 + Math.random() * 6; const x0 = Math.floor(cam.x / TS), y0 = Math.floor(cam.y / TS), spots = [];
        for (let y = y0; y < y0 + Math.ceil(V.h / TS); y++) for (let x = x0; x < x0 + Math.ceil(V.w / TS); x++) if (wt(x, y) && wt(x + 1, y) && wt(x, y + 1)) spots.push([x, y]);
        if (spots.length > 4) { const [x, y] = pick(spots); this.add({ type: 'fish', x: x * TS + 8, y: y * TS + 8, dur: 0.7, dir: Math.random() < 0.5 ? 1 : -1 }); }
      }
      /* ---- objects that live: fires smoulder, bells hum, chests glint */
      if (T.smoke <= 0) { T.smoke = 0.14; for (const e of E) { const k = typeof e.sprite === 'function' ? e.sprite(GR.S) : e.sprite; if (k === 'watchfire' && Math.abs(e.fx * TS - cam.x - V.w / 2) < V.w) { this.add({ type: 'smoke', x: e.fx * TS + 8 + (Math.random() - 0.5) * 3, y: e.fy * TS + 2, vx: (Math.random() - 0.3) * 4, vy: -14 - Math.random() * 6, r: 1, dur: 1.4 }); if (Math.random() < 0.6) this.add({ type: 'spark', x: e.fx * TS + 8 + (Math.random() - 0.5) * 4, y: e.fy * TS + 4, vx: (Math.random() - 0.5) * 12, vy: -18 - Math.random() * 12, g: -1, dur: 0.8 + Math.random() * 0.5, col: Math.random() < 0.5 ? '#ffb84a' : '#ff8a3a' }); } } }
      if (T.bell <= 0) { T.bell = 5 + Math.random() * 3; for (const e of E) if (e.sprite === 'bell') { for (let i = 0; i < 2; i++) this.add({ type: 'ring', x: e.fx * TS + 8, y: e.fy * TS - 4, dur: 1.3 + i * 0.4, col: '201,163,235', r: 40 + i * 14 }); } }
      if (T.glint <= 0) { T.glint = 0.9 + Math.random(); const pool = E.filter(e => (e.type === 'chest' && !GR.S.gone[e.id + ':open']) || e.type === 'pickup'); if (pool.length) { const e = pick(pool); this.add({ type: 'glint', x: e.fx * TS + 4 + Math.random() * 8, y: e.fy * TS + 3 + Math.random() * 8, dur: 0.5 }); } }
      /* ---- storms: lightning in the fog and at dusk */
      if (amb === 'fog' || amb === 'dusk') {
        if (T.bolt <= 0) { T.bolt = 28 + Math.random() * 35; T.boltA = 1; this.flashK = 1; setTimeout(() => { this.flashK = 0.8; }, 140); if (GR.Ambience && GR.Ambience.thunder) setTimeout(() => GR.Ambience.thunder(), 500 + Math.random() * 900); }
      }
      if (this.flashK > 0) this.flashK = Math.max(0, this.flashK - dt * 2.4);
    },
    _newCritter(k, cam, V) {
      const x = cam.x + Math.random() * V.w, y = cam.y + Math.random() * V.h;
      return { k, x, y, ang: Math.random() * 6.28, sp: k === 'butterfly' ? 9 + Math.random() * 5 : k === 'bat' ? 28 + Math.random() * 12 : 5 + Math.random() * 5, t: 0, ph: Math.random() * 6.28, col: pick(['#ff9ec1', '#ffd36b', '#8fd0ff', '#c9a3eb', '#fff'].slice(0, 5)) };
    },
    emote(e, kind) { this.add({ type: 'emote', e, kind, dur: kind === 'excl' ? 0.9 : 1.6 }); },

    breath(o, t) { if (reduce() || o.moving) return 0; return Math.sin(t * 2.2 + ((o.x * 5 + o.y * 3) % 7)) > 0.84 ? -1 : 0; },

    /* soft blob shadows under characters and enemies (drawn under the sprites) */
    shadows(ctx, ents, ox, oy, extra) {
      ctx.fillStyle = 'rgba(8,6,16,0.28)';
      const blob = (cx, cy, w) => { ctx.fillRect(Math.round(cx - w / 2 + 1), Math.round(cy), w - 2, 1); ctx.fillRect(Math.round(cx - w / 2), Math.round(cy + 1), w, 2); ctx.fillRect(Math.round(cx - w / 2 + 1), Math.round(cy + 3), w - 2, 1); };
      for (const e of ents) {
        if (e.type === 'npc' || e.type === 'enemy') blob(e.fx * TS + 8 - ox, e.fy * TS + 13 - oy, 10);
      }
      if (extra) for (const o of extra) blob(o.fx * TS + 8 - ox, o.fy * TS + 13 - oy, 10);
    },

    /* time of day: dawn, day, dusk and night wash over the open-air places */
    tod(ctx, W) {
      const amb = W.map.ambient, V = GR.view; this.night = 0;
      if (!reduce() && (amb === 'day' || amb === 'forest' || amb === 'sea' || amb === 'mist')) {
        const ph = ((W.time + 40) / CYC) % 1;
        const K = [[0, 255, 170, 140, .10, 0.1], [.08, 255, 200, 160, 0, 0], [.5, 255, 255, 255, 0, 0], [.62, 255, 120, 60, .14, 0.1], [.7, 70, 45, 120, .24, 0.5], [.78, 12, 22, 70, .36, 1], [.9, 12, 22, 70, .36, 1], [.97, 255, 170, 140, .12, 0.3], [1, 255, 170, 140, .10, 0.1]];
        let i = 0; while (i < K.length - 2 && ph > K[i + 1][0]) i++;
        const A = K[i], B = K[i + 1], u = Math.max(0, Math.min(1, (ph - A[0]) / (B[0] - A[0] || 1))), L = j => A[j] + (B[j] - A[j]) * u;
        if (L(4) > 0.005) { ctx.fillStyle = `rgba(${Math.round(L(1))},${Math.round(L(2))},${Math.round(L(3))},${L(4).toFixed(3)})`; ctx.fillRect(0, 0, V.w, V.h); }
        this.night = L(5);
      }
      if (this.flashK > 0.02) { ctx.fillStyle = `rgba(235,240,255,${(this.flashK * 0.55).toFixed(3)})`; ctx.fillRect(0, 0, V.w, V.h); }
    },

    /* additive light pools; the player's own lantern warms the dark places */
    lights(ctx, W, ox, oy) {
      const amb = W.map.ambient, V = GR.view, rm = reduce();
      const fl = rm ? 0 : Math.sin(W.time * 7) * 1.5 + Math.sin(W.time * 13.3) * 1;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const pool = (x, y, rgb, r, a) => {
        if (x < -r || y < -r || x > V.w + r || y > V.h + r) return;
        ctx.globalAlpha = a; const s = glowSprite(rgb, r); ctx.drawImage(s, Math.round(x - r), Math.round(y - r));
      };
      const nite = this.night > 0.3;
      if (NIGHTISH.has(amb) || amb === 'indoor' || nite) {
        for (const e of W.ents) {
          let k = typeof e.sprite === 'function' ? e.sprite(GR.S) : e.sprite;
          const L = LIGHT_OBJ[k]; if (!L) continue;
          const sx = e.fx * TS + 8 - ox, sy = e.fy * TS + (k === 'bell' ? -4 : 6) - oy;
          pool(sx, sy, L[0], Math.round(L[1] + fl), amb === 'indoor' ? 0.5 : 0.8);
        }
      }
      if ((NIGHTISH.has(amb) || nite) && amb !== 'forge') {   /* the player's lantern */
        const px = W.pl.fx * TS + 8 - ox, py = W.pl.fy * TS + 6 - oy;
        pool(px, py, '255,200,120', Math.round(38 + fl), amb === 'dark' ? 0.55 : nite ? 0.3 + 0.4 * this.night : 0.35);
      }
      ctx.restore();
    },

    /* weather by ambient: drizzle and splashes in fog/mist, drifting leaves in forest/day */
    weather(ctx, W) {
      if (reduce()) return;
      const V = GR.view, amb = W.map.ambient, t = W.time;
      if (amb === 'fog' || amb === 'mist') {
        ctx.fillStyle = 'rgba(190,205,225,0.45)';
        const n = amb === 'fog' ? 34 : 22;
        for (let i = 0; i < n; i++) {
          const sp = 90 + (i % 5) * 18, x = ((i * 47 + t * 18) % (V.w + 20)) - 6, y = ((i * 89 + t * sp) % (V.h + 10)) - 4;
          ctx.fillRect(Math.round(x), Math.round(y), 1, 3);
        }
      } else if (amb === 'forest' || amb === 'day') {
        const n = amb === 'forest' ? 10 : 5;
        for (let i = 0; i < n; i++) {
          const x = ((i * 61 + t * (14 + i % 3 * 5) + Math.sin(t * 1.2 + i) * 14) % (V.w + 20)) - 10, y = ((i * 37 + t * (9 + i % 4 * 3)) % (V.h + 10)) - 4;
          ctx.fillStyle = i % 3 ? (amb === 'forest' ? '#7da35a' : '#a8c46b') : '#d9a24a';
          const f = Math.floor(t * 4 + i) % 2;
          ctx.fillRect(Math.round(x), Math.round(y), 2, 1); ctx.fillRect(Math.round(x) + f, Math.round(y) + 1, 1, 1);
        }
      } else if (amb === 'sea') {
        ctx.fillStyle = 'rgba(240,244,250,0.18)';
        for (let i = 0; i < 4; i++) { const x = ((i * 90 + t * 24) % (V.w + 80)) - 60; ctx.fillRect(Math.round(x), 20 + i * 52, 60, 1); }
      }
    },

    /* water glints on the animated water tiles in view */
    water(ctx, W, ox, oy, x0, y0, x1, y1) {
      if (reduce()) return;
      const t = W.time;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const c = W.tile(x, y); if (c !== '~' && c !== 'z') continue;
        const h = ((x * 73856093) ^ (y * 19349663)) >>> 0;
        const ph = (t * 0.9 + (h % 97) / 17) % 3;
        if (ph < 0.35) { ctx.fillStyle = ph < 0.18 ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.35)'; ctx.fillRect(x * TS - ox + (h >> 4) % 12 + 2, y * TS - oy + (h >> 8) % 12 + 2, 2, 1); }
      }
    },

    /* world-space effects, drawn over the sprites */
    draw(ctx, ox, oy) {
      for (const f of list) {
        const k = f.t / f.dur, x = Math.round(f.x - ox), y = Math.round(f.y - oy);
        if (f.type === 'puff') { ctx.globalAlpha = (1 - k) * 0.55; ctx.fillStyle = f.col || '#cfc7b5'; const s = k < .5 ? 2 : 1; ctx.fillRect(x, y, s, s); }
        else if (f.type === 'spark') { ctx.globalAlpha = 1 - k; ctx.fillStyle = f.col; ctx.fillRect(x, y, 1, 1); if (k < .5) ctx.fillRect(x - 1, y, 3, 1), ctx.fillRect(x, y - 1, 1, 3); }
        else if (f.type === 'smoke') { ctx.globalAlpha = (1 - k) * 0.3; ctx.fillStyle = '#9a96a6'; ctx.beginPath(); ctx.arc(x, y, f.r, 0, 6.283); ctx.fill(); }
        else if (f.type === 'glint') { const a = k < .5 ? k * 2 : (1 - k) * 2; ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.fillRect(x, y - 1, 1, 3); ctx.fillRect(x - 1, y, 3, 1); }
        else if (f.type === 'fish') { const yy = y - Math.round(Math.sin(k * Math.PI) * 11), xx = x + Math.round(f.dir * (k - 0.5) * 12); ctx.globalAlpha = 1; ctx.fillStyle = '#c8d8e8'; ctx.fillRect(xx - 2, yy, 4, 2); ctx.fillStyle = '#7fa0bf'; ctx.fillRect(xx - 2 - f.dir * 2, yy, 1, 2); if (k > 0.9 && !f.sp) { f.sp = 1; WorldFX.add({ type: 'ring', x: f.x + f.dir * 6, y: f.y, dur: 0.7, col: '230,240,255', r: 11 }); } }
        else if (f.type === 'emote') {
          const e = f.e, ex = Math.round(e.fx * TS - ox) + 8, ey = Math.round(e.fy * TS - oy) - 13 - Math.round(Math.min(1, k * 6) * 2 + Math.sin(k * 6) * 0.8), a = k > 0.8 ? (1 - k) / 0.2 : 1, pat = EMO[f.kind]; if (!pat) continue;
          ctx.globalAlpha = a; ctx.fillStyle = '#111'; ctx.fillRect(ex - 5, ey - 1, 11, 9); ctx.fillRect(ex - 1, ey + 8, 3, 2); ctx.fillStyle = '#fff'; ctx.fillRect(ex - 4, ey, 9, 7); ctx.fillRect(ex, ey + 7, 1, 2);
          ctx.fillStyle = EMOC[f.kind]; pat.forEach((row, ry) => { for (let rx = 0; rx < 5; rx++) if (row[rx] === '#') ctx.fillRect(ex - 2 + rx, ey + 1 + ry, 1, 1); });
        }
        else if (f.type === 'ring') { ctx.globalAlpha = (1 - k) * 0.8; ctx.strokeStyle = `rgb(${f.col})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, f.r * k + 2, (f.r * k + 2) * 0.55, 0, 0, 6.283); ctx.stroke(); }
        else if (f.type === 'column') {
          const a = k < .2 ? k / .2 : 1 - (k - .2) / .8, w = 10 * (1 - k * .6);
          const gr = ctx.createLinearGradient(0, y - 70, 0, y); gr.addColorStop(0, 'rgba(255,225,140,0)'); gr.addColorStop(1, 'rgba(255,235,170,0.85)');
          ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = gr; ctx.fillRect(Math.round(x - w / 2), y - 70, Math.round(w), 70);
        }
        else if (f.type === 'icon') {
          const ic = GR.World._pickIcon ? GR.World._pickIcons[f.icon] || (GR.World._pickIcons[f.icon] = GR.Art.icon(f.icon)) : null;
          const a = k < .7 ? 1 : 1 - (k - .7) / .3, yy = y - Math.round(10 + k * 16);
          ctx.globalAlpha = a; if (ic) ctx.drawImage(ic, x - 6, yy, 12, 12);
        }
      }
      ctx.globalAlpha = 1;
      this.drawLife(ctx, ox, oy);
    },
    drawLife(ctx, ox, oy) {
      for (const c of this.critters) {
        const x = Math.round(c.x - ox), y = Math.round(c.y - oy), fl = Math.floor(c.t * (c.k === 'bat' ? 14 : c.k === 'bird' ? 6 : 9)) % 2;
        if (c.k === 'butterfly') { ctx.fillStyle = c.col; if (fl) { ctx.fillRect(x - 2, y - 1, 2, 2); ctx.fillRect(x + 1, y - 1, 2, 2); } else { ctx.fillRect(x - 1, y - 1, 1, 2); ctx.fillRect(x + 1, y - 1, 1, 2); } ctx.fillStyle = '#2a1f2e'; ctx.fillRect(x, y - 1, 1, 2); }
        else if (c.k === 'bat') { ctx.fillStyle = '#2b1f3a'; ctx.fillRect(x, y, 1, 2); if (fl) { ctx.fillRect(x - 3, y - 1, 3, 1); ctx.fillRect(x + 1, y - 1, 3, 1); } else { ctx.fillRect(x - 3, y + 1, 3, 1); ctx.fillRect(x + 1, y + 1, 3, 1); } }
        else if (c.k === 'bird') { ctx.fillStyle = c.kind === 'gull' ? '#f2f2f2' : c.kind === 'crow' ? '#1b1722' : '#4a3f4f'; if (fl) { ctx.fillRect(x - 2, y, 1, 1); ctx.fillRect(x - 1, y - 1, 1, 1); ctx.fillRect(x, y, 1, 1); ctx.fillRect(x + 1, y - 1, 1, 1); ctx.fillRect(x + 2, y, 1, 1); } else { ctx.fillRect(x - 2, y - 1, 1, 1); ctx.fillRect(x - 1, y, 1, 1); ctx.fillRect(x, y, 1, 1); ctx.fillRect(x + 1, y, 1, 1); ctx.fillRect(x + 2, y - 1, 1, 1); } }
      }
      /* glowing critters, added light */
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const c of this.critters) if (c.k === 'firefly' || c.k === 'wisp') {
        const pulse = 0.5 + 0.5 * Math.sin(c.t * 2.4 + c.ph); if (pulse < 0.15) continue;
        const x = Math.round(c.x - ox), y = Math.round(c.y - oy + Math.sin(c.t * 1.7 + c.ph) * 2), r = c.k === 'wisp' ? 12 : 7, rgb = c.k === 'wisp' ? '150,200,255' : '255,240,140';
        ctx.globalAlpha = pulse * (c.k === 'wisp' ? 0.6 : 0.8); ctx.drawImage(glowSprite(rgb, r), x - r, y - r); ctx.globalAlpha = Math.min(1, pulse + 0.2); ctx.fillStyle = c.k === 'wisp' ? '#dff0ff' : '#fff9c0'; ctx.fillRect(x, y, 1, 1);
      }
      ctx.restore(); ctx.globalAlpha = 1;
    },

    /* ================= DOM / full-screen transitions ================= */
    _host() { const f = document.getElementById('fade'); return f && f.parentElement; },
    _playerXY() {
      const W = GR.World, scr = document.getElementById('screen'), host = this._host(); if (!scr || !host) return null;
      const hr = host.getBoundingClientRect(), sr = scr.getBoundingClientRect(), V = GR.view;
      const px = W.pl.fx * TS + 8 - Math.round(W.cam.x), py = W.pl.fy * TS + 8 - Math.round(W.cam.y);
      return { x: sr.left - hr.left + px * sr.width / V.w, y: sr.top - hr.top + py * sr.height / V.h, w: hr.width, h: hr.height };
    },
    /* iris over the player: close (to black) or open (from black) */
    iris(close, style) {
      return new Promise(res => {
        const fade = document.getElementById('fade'), host = this._host(), P = this._playerXY();
        if (reduce() || !fade || !host || !P) return res(GR.UI.fade(close));
        const cv = document.createElement('canvas'); cv.width = Math.round(P.w); cv.height = Math.round(P.h);
        cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:59;pointer-events:none';
        host.appendChild(cv); const g = cv.getContext('2d');
        const maxR = Math.hypot(Math.max(P.x, P.w - P.x), Math.max(P.y, P.h - P.y)) + 8;
        const dur = style === 'travel' ? 650 : 380, t0 = performance.now(), travel = style === 'travel';
        if (!close) { fade.style.transitionDuration = '0ms'; fade.classList.remove('on'); }
        const step = now => {
          const k = Math.min(1, (now - t0) / dur), e = k * k * (3 - 2 * k), r = maxR * (close ? 1 - e : e);
          g.clearRect(0, 0, cv.width, cv.height);
          g.fillStyle = travel ? '#0b0814' : '#000'; g.fillRect(0, 0, cv.width, cv.height);
          g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(P.x, P.y, Math.max(0, r), 0, 6.283); g.fill();
          g.globalCompositeOperation = 'source-over';
          if (travel) {                               /* fast travel: a bright rim and converging motes */
            g.strokeStyle = `rgba(210,180,255,${0.9 * Math.sin(k * Math.PI)})`; g.lineWidth = 3; g.beginPath(); g.arc(P.x, P.y, Math.max(0, r), 0, 6.283); g.stroke();
            for (let i = 0; i < 26; i++) { const a = i * 2.4 + k * 5, rr = (close ? 1 - e : e) * maxR * (0.5 + (i % 5) / 8) + 6; g.fillStyle = i % 3 ? '#e6d4ff' : '#ffd27a'; g.fillRect(Math.round(P.x + Math.cos(a) * rr), Math.round(P.y + Math.sin(a) * rr * .8), 2, 2); }
          }
          if (k < 1) requestAnimationFrame(step);
          else { if (close) { fade.style.transitionDuration = '0ms'; fade.classList.add('on'); } cv.remove(); res(); }
        };
        step(t0);
      });
    },

    /* the night passes: stars, a moon, drifting Zs, then morning light. Non-blocking. */
    sleep() {
      if (reduce()) return;
      const host = this._host(); if (!host) return;
      const el = document.createElement('div'); el.className = 'w-sleep';
      let stars = ''; for (let i = 0; i < 28; i++) stars += `<i style="left:${(i * 37) % 100}%;top:${(i * 53) % 70}%;animation-delay:${(i % 7) * .2}s"></i>`;
      el.innerHTML = stars + '<b class="moon"></b><span class="z z1">z</span><span class="z z2">Z</span><span class="z z3">z</span>';
      host.appendChild(el); setTimeout(() => el.remove(), 3400);
    }
  };
  GR.WorldFX = WorldFX;
})();

/* Gambit Road — the overworld.
 * Grid-based movement with smooth tweening, collision, warps, NPC wandering,
 * roaming Veil-echoes (visible encounters), a follower companion, camera,
 * quest markers and ambient effects. Rendering is done to the main canvas. */
(function () {
  const TS = 16;
  const NO_CHECKER = new Set(['H', 'R', 'W', 'W_top', 'D', 'd', '~', 'L', 'l', ' ', '#', 'X', '^', 'g', 'O', 'O_front', 'h']);   // walls, roofs, water and the void keep their own look
  const SOLID = new Set('TBr~RHdfwmsG#Xpnkb CtWhOqa%zgPJLYQx'.split(''));
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const UNDER_BY_BIOME = { village: '.', wilds: '.', ruins: '_', dungeon: 'o', interior: 'F', coast: '.', mountain: ':', gilded: '_' };
  const BUMP_TEXT = {
    '~': 'The river is cold, fast, and entirely uninterested in you.',
    'z': 'The mire burps. You decide not to argue with it.',
    'd': ['Locked. Someone inside is snoring in a tone that clearly means "go away".', 'The door is shut. A sign reads: OUT. GONE TO BE FORGOTTEN. BACK SOON.', 'Locked. You hear a cat that sounds like it is judging you.'],
    'g': 'The portcullis is down. Old Vigil keeps its secrets the old-fashioned way: with iron.',
    'q': 'A riveted iron door. The keyhole is shaped like a small bell.',
    'w': 'The well is deep. Somewhere at the bottom, a coin someone wished on is still waiting.',
    'k': 'Shelves of almanacs. Several have had whole chapters go blank.',
    'h': 'The hearth crackles. It is the most dependable thing in Greyhollow.',
    'G': 'The name on this grave has been worn smooth. Or forgotten. Hard to tell anymore.',
    'a': 'A dais of old Hegemony stone. The runes pulse like a slow heartbeat.'
  };

  const World = {
    id: null, map: null, w: 0, h: 0, tiles: [], ents: [],
    pl: { x: 0, y: 0, fx: 0, fy: 0, dir: 'down', moving: false, t: 0, dur: 0.2, sx: 0, sy: 0, frame: 0, step: 0 },
    fol: null, cam: { x: 0, y: 0 }, time: 0, grace: 0, motes: [], fogs: [], shake: 0, busy: false,
    objSprites: {},

    load(id, x, y, dir) {
      if (GR.WorldFX) GR.WorldFX.clear();
      const m = GR.DATA.maps[id];
      const sameMap = this.id === id;
      this.id = id; this.map = m; this.w = m.tiles[0].length; this.h = m.tiles.length;
      this.tiles = m.tiles.map(r => r.split(''));
      this.under = UNDER_BY_BIOME[m.biome] || '.';
      const S = GR.S;
      S.map = id; S.x = x; S.y = y; S.dir = dir || S.dir || 'down';
      (S.visited = S.visited || {})[id] = true;
      if (m.checkpoint && S.lastRest.map !== id) S.lastRest = { map: id, x: m.checkpoint.x, y: m.checkpoint.y };
      Object.assign(this.pl, { x, y, fx: x, fy: y, dir: S.dir, moving: false, t: 0 });
      this.ents = (GR.DATA.entities[id] || [])
        .filter(e => !(e.id && S.gone[e.id]))
        .filter(e => !e.when || e.when(S))
        .map(e => this.spawn(e));
      // companion follower
      const folId = S.follower || null;
      if (folId && GR.Art.chars[folId]) {
        const [dx, dy] = DIRS[this.pl.dir];
        let fx = x - dx, fy = y - dy;
        if (this.solid(fx, fy) || this.entAt(fx, fy)) { fx = x; fy = y; }
        this.fol = { x: fx, y: fy, fx, fy, dir: this.pl.dir, moving: false, t: 0, sx: fx, sy: fy, speaker: folId, frame: 0 };
      } else this.fol = null;
      this.grace = 1.2;
      this.motes = []; this.fogs = [];
      if (m.ambient === 'fog' || m.ambient === 'mist') for (let i = 0; i < 9; i++) this.fogs.push({ x: Math.random() * this.w * TS, y: Math.random() * this.h * TS, r: 40 + Math.random() * 60, v: 4 + Math.random() * 6 });
      this.snapCam();
      if (!sameMap) GR.UI.banner(m.name, m.sub);
      if (GR.Game.scene === 'world') GR.Music.playMap(id);
      GR.UI.updateHUD();
    },

    spawn(e) { return Object.assign({}, e, { src: e, hx: e.x, hy: e.y, fx: e.x, fy: e.y, dir: e.dir || 'down', moving: false, t: 0, timer: 1 + Math.random() * 2, frame: 0 }); },
    /* Re-check which entities belong on this map (after a quest or flag changes mid-visit):
     * people who should now be here appear, people who should have left go. */
    refreshEnts() {
      if (!this.id || !GR.S) return;
      const S = GR.S, defs = (GR.DATA.entities[this.id] || []).filter(e => e.id && e.when);
      for (const d of defs) {
        const want = !S.gone[d.id] && d.when(S);
        const cur = this.ents.find(x => x.src === d);
        if (want && !cur) { if (!(this.pl.x === d.x && this.pl.y === d.y) && !(this.fol && this.fol.x === d.x && this.fol.y === d.y)) this.ents.push(this.spawn(d)); }
        else if (!want && cur && cur.type !== 'trigger') this.ents = this.ents.filter(x => x !== cur);
      }
      // entities added by systems (dates, outings) leave when their own condition stops holding
      const stat = GR.DATA.entities[this.id] || [];
      this.ents = this.ents.filter(x => !(x.src && x.src.when && x.type !== 'trigger' && !stat.includes(x.src) && !x.src.when(S)));
    },

    /* ---------------- tiles */
    tile(x, y) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this.map.border;
      const t = this.tiles[y][x];
      if (t === 'g' && GR.State.flag('gate_open')) return '_';
      if (t === 'q' && GR.State.flag('iron_open')) return 'o';
      if (t === 'J' && GR.State.flag('thorn_burnt')) return ':';
      if (t === 'Y' && GR.State.flag('vault_open')) return 'o';
      if (t === 'Q' && GR.State.flag('reading_open')) return 'F';
      const sw = GR.DATA.tileSwaps && GR.DATA.tileSwaps[t];
      if (sw && GR.State.flag(sw[0])) return sw[1];
      return t;
    },
    solidTile(t) { return SOLID.has(t) || (GR.DATA.solidExtra || '').includes(t); },
    solid(x, y) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return !this.warpAt(x, y);
      const t = this.tile(x, y);
      return SOLID.has(t) || (GR.DATA.solidExtra || '').includes(t);
    },
    entAt(x, y, ignore) {
      return this.ents.find(e => e !== ignore && e.type !== 'warp' && e.type !== 'trigger' && e.type !== 'pickup' && e.type !== 'hidden' && e.x === x && e.y === y);
    },
    warpAt(x, y) { return this.ents.find(e => e.type === 'warp' && e.x === x && e.y === y); },
    blocked(x, y, who) {
      if (this.solid(x, y) && !this.warpAt(x, y)) return true;
      const e = this.entAt(x, y, who);
      if (e && !e.ghost) return true;
      if (who && who !== this.pl && this.pl.x === x && this.pl.y === y) return true;
      return false;
    },

    /* ---------------- update */
    update(dt) {
      this.time += dt;
      if (GR.WorldFX) GR.WorldFX.update(dt, this);
      if (this.grace > 0) this.grace -= dt;
      const pl = this.pl;
      // player movement. The follower is tweened on exactly the same clock as the
      // player (same t, same duration), so the two always move in lock-step.
      const f = this.fol;
      const lerp = o => { o.fx = o.sx + (o.x - o.sx) * o.t; o.fy = o.sy + (o.y - o.sy) * o.t; };
      let carry = 0;
      if (pl.moving) {
        pl.t += dt / pl.dur;
        if (pl.t >= 1) {
          carry = (pl.t - 1) * pl.dur;            // leftover time, so continuous walking never hitches
          pl.moving = false; pl.fx = pl.x; pl.fy = pl.y;
          if (GR.WorldFX && !this.busy) GR.WorldFX.dust(pl.x, pl.y, pl.dir);
          if (f && f.moving) { f.moving = false; f.fx = f.x; f.fy = f.y; }
          this.arrive();
        } else { lerp(pl); if (f && f.moving) { f.t = pl.t; lerp(f); } }
      }
      if (!pl.moving && !this.busy && !GR.UI.modal()) {
        const d = GR.Input.dir();
        if (d) {
          this.tryMove(d);
          if (pl.moving && carry > 0) {
            pl.t = Math.min(0.9, carry / pl.dur); lerp(pl);
            if (f && f.moving) { f.t = pl.t; lerp(f); }
          }
        }
      }
      // entities
      const paused = GR.UI.modal() || this.busy;
      if (!paused) GR.State.pollAutosave();
      for (const e of this.ents) {
        if (e.moving) {
          e.t += dt / (e.type === 'enemy' ? 0.32 : 0.4);
          if (e.t >= 1) { e.moving = false; e.fx = e.x; e.fy = e.y; }
          else { e.fx = e.sx + (e.x - e.sx) * e.t; e.fy = e.sy + (e.y - e.sy) * e.t; }
          continue;
        }
        if (paused) continue;
        if (e.type === 'npc' && e.wander) this.npcWander(e, dt);
        if (e.type === 'enemy') this.enemyThink(e, dt);
      }
      this.updateCam(dt);
      // motes from veil cracks
      if (!GR.State.settings.reducedMotion) {
        if (Math.random() < 0.25) this.spawnMote();
        this.motes.forEach(m => { m.y -= m.v * dt; m.x += Math.sin(this.time * 2 + m.s) * 6 * dt; m.life -= dt; });
        this.motes = this.motes.filter(m => m.life > 0);
        this.fogs.forEach(g => { g.x += g.v * dt; if (g.x - g.r > this.w * TS) g.x = -g.r; });
      }
      if (this.shake > 0) this.shake -= dt;
    },

    spawnMote() {
      const vx = Math.floor(this.cam.x / TS), vy = Math.floor(this.cam.y / TS);
      for (let k = 0; k < 4; k++) {
        const x = vx + Math.floor(Math.random() * (GR.view.w / TS + 1)), y = vy + Math.floor(Math.random() * (GR.view.h / TS + 1));
        if (this.tile(x, y) === 'v' || (this.map.ambient === 'dark' && Math.random() < 0.08)) {
          this.motes.push({ x: x * TS + Math.random() * 16, y: y * TS + 8, v: 8 + Math.random() * 10, life: 1.5 + Math.random(), s: Math.random() * 6 });
          return;
        }
      }
    },

    tryMove(d) {
      const pl = this.pl;
      const [dx, dy] = DIRS[d];
      if (pl.dir !== d) { pl.dir = d; GR.S.dir = d; }
      const nx = pl.x + dx, ny = pl.y + dy;
      const e = this.entAt(nx, ny);
      if (e && e.type === 'enemy' && this.grace <= 0) { this.encounter(e); return; }
      if (this.blocked(nx, ny, pl)) {
        if (!this._bumpT || this.time - this._bumpT > 0.3) { GR.Audio.sfx('bump'); this._bumpT = this.time; }
        return;
      }
      // follower steps into player's old tile
      if (this.fol) {
        const f = this.fol;
        if (!(f.x === pl.x && f.y === pl.y)) { f.sx = f.x; f.sy = f.y; f.fx = f.x; f.fy = f.y; f.x = pl.x; f.y = pl.y; f.dir = this.dirTo(f.sx, f.sy, f.x, f.y) || f.dir; f.moving = true; f.t = 0; }
      }
      pl.sx = pl.x; pl.sy = pl.y; pl.x = nx; pl.y = ny;
      pl.moving = true; pl.t = 0; pl.step++;
      pl.dur = GR.Input.held('run') ? 0.15 : 0.27;   // seconds per tile, close to a classic handheld's walk and run
      GR.Tutorial.event('step'); if (GR.Input.held('run')) GR.Tutorial.event('ran');
    },
    dirTo(ax, ay, bx, by) { if (bx > ax) return 'right'; if (bx < ax) return 'left'; if (by > ay) return 'down'; if (by < ay) return 'up'; return null; },

    arrive() {
      const pl = this.pl, S = GR.S;
      S.x = pl.x; S.y = pl.y;
      // pickups
      const pk = this.ents.find(e => e.type === 'pickup' && e.x === pl.x && e.y === pl.y);
      if (pk) { if (GR.WorldFX) GR.WorldFX.itemRise(pk.x, pk.y, pk.item); this.remove(pk); GR.Inv.add(pk.item, pk.n || 1, true); if (pk.after) pk.after(GR.Game, S); }
      // triggers
      const tr = this.ents.find(e => e.type === 'trigger' && e.x === pl.x && e.y === pl.y);
      if (tr && (!tr.when || tr.when(S))) { tr.run(GR.Game, S); if (tr.once) this.remove(tr); }
      // warps
      const w = this.warpAt(pl.x, pl.y);
      if (w && (!w.cond || w.cond(S))) {
        GR.Audio.sfx('door');
        GR.Game.warp(w.to, w.tx, w.ty, w.dir || pl.dir);
        return;
      } else if (w && w.cond && w.deny) { this.pushBack(); GR.Game.say(w.deny); return; }
      this.randomEncounter();
    },
    /* random encounters: see data/encounters.js */
    randomEncounter() {
      const S = GR.S, enc = GR.DATA.encounters[this.id];
      this.stepsSince = (this.stepsSince || 0) + 1;
      if (S.flags.incense > 0) { S.flags.incense--; if (!S.flags.incense) GR.UI.toast('The Ward Incense has burned out.'); return; }
      if (!enc || this.busy || GR.UI.modal() || this.grace > 0 || this.stepsSince < 6) return;
      const rate = enc.tiles[this.tile(this.pl.x, this.pl.y)];
      if (!rate || Math.random() >= rate) return;
      const total = enc.table.reduce((a, e) => a + e[1], 0);
      let r = Math.random() * total, pick = enc.table[0][0];
      for (const [id, w] of enc.table) { if ((r -= w) < 0) { pick = id; break; } }
      this.stepsSince = 0;
      this.busy = true;
      GR.Audio.sfx('encounter');
      GR.Game.startBattle(pick, { random: true, onEnd: () => { this.busy = false; } });
    },
    checkTrigger() {
      const pl = this.pl, S = GR.S;
      const tr = this.ents.find(e => e.type === 'trigger' && e.x === pl.x && e.y === pl.y && e.onLoad);
      if (tr && (!tr.when || tr.when(S))) { tr.run(GR.Game, S); if (tr.once) this.remove(tr); }
    },
    pushBack() {
      const pl = this.pl;
      const [dx, dy] = DIRS[pl.dir];
      pl.x -= dx; pl.y -= dy; pl.fx = pl.x; pl.fy = pl.y; GR.S.x = pl.x; GR.S.y = pl.y;
      if (this.fol) { /* keep follower where it is */ }
    },

    npcWander(e, dt) {
      e.timer -= dt;
      if (e.timer > 0) return;
      e.timer = 1.6 + Math.random() * 2.4;
      const ds = Object.keys(DIRS), d = ds[Math.floor(Math.random() * 4)], [dx, dy] = DIRS[d];
      e.dir = d;
      const nx = e.x + dx, ny = e.y + dy;
      if (Math.abs(nx - e.hx) + Math.abs(ny - e.hy) > e.wander) return;
      if (this.blocked(nx, ny, e) || this.warpAt(nx, ny) || (this.fol && this.fol.x === nx && this.fol.y === ny)) return;
      this.stepEnt(e, nx, ny);
    },
    stepEnt(e, nx, ny) { e.sx = e.x; e.sy = e.y; e.x = nx; e.y = ny; e.moving = true; e.t = 0; },

    enemyThink(e, dt) {
      e.timer -= dt;
      if (e.timer > 0) return;
      const pl = this.pl;
      const dist = Math.abs(pl.x - e.x) + Math.abs(pl.y - e.y);
      const chase = dist <= 4 && this.grace <= 0 && !e.passive;
      if (e.wander === 0 && !chase) { e.timer = 1; return; }
      e.timer = chase ? 0.42 : 1.2 + Math.random() * 1.5;
      let d;
      if (chase) {
        const opts = [];
        if (pl.x > e.x) opts.push('right'); if (pl.x < e.x) opts.push('left');
        if (pl.y > e.y) opts.push('down'); if (pl.y < e.y) opts.push('up');
        d = opts[Math.floor(Math.random() * opts.length)];
      } else d = Object.keys(DIRS)[Math.floor(Math.random() * 4)];
      if (!d) return;
      const [dx, dy] = DIRS[d]; const nx = e.x + dx, ny = e.y + dy;
      e.dir = d;
      if (nx === pl.x && ny === pl.y && this.grace <= 0) { this.encounter(e); return; }
      if (!chase && Math.abs(nx - e.hx) + Math.abs(ny - e.hy) > (e.wander || 3)) return;
      if (this.blocked(nx, ny, e) || this.warpAt(nx, ny) || (this.fol && this.fol.x === nx && this.fol.y === ny)) return;
      this.stepEnt(e, nx, ny);
    },

    encounter(e) {
      if (this.busy || GR.UI.modal()) return;
      this.busy = true;
      GR.Audio.sfx('encounter');
      GR.Game.startBattle(e.group, { entity: e.id, onEnd: () => { this.busy = false; } });
    },

    remove(e) { if (e.id) GR.S.gone[e.id] = true; this.ents = this.ents.filter(x => x !== e); },
    removeId(id) { GR.S.gone[id] = true; this.ents = this.ents.filter(x => x.id !== id); },

    /* ---------------- interaction */
    interact() {
      if (this.pl.moving || this.busy) return;
      const [dx, dy] = DIRS[this.pl.dir];
      const tx = this.pl.x + dx, ty = this.pl.y + dy;
      const e = this.entAt(tx, ty);
      if (e) {
        if (e.type === 'npc') {
          const back = { up: 'down', down: 'up', left: 'right', right: 'left' };
          e.dir = back[this.pl.dir];
          const id = typeof e.talk === 'function' ? e.talk(GR.S) : e.talk;
          if (id) GR.Game.say(id, { npc: e });
          return;
        }
        if (e.type === 'chest') { GR.Game.openChest(e); return; }
        if (e.type === 'object' || e.type === 'enemy') {
          if (e.type === 'enemy') { this.encounter(e); return; }
          const r = typeof e.use === 'function' ? e.use(GR.Game, GR.S, e) : e.use;
          if (typeof r === 'string') GR.Game.say(r, { npc: e });
          return;
        }
      }
      const t = this.tile(tx, ty);
      if (GR.Story && GR.Story.tileUse && GR.Story.tileUse(this.id, tx, ty, t)) return;
      const signKey = this.id + ':' + tx + ',' + ty;
      if (t === 's' || (GR.DATA.signs || {})[signKey]) {
        let txt = (GR.DATA.signs || {})[signKey] || 'The sign has been scrubbed blank by weather, or by something hungrier.';
        if (typeof txt === 'function') txt = txt(GR.S);
        GR.Game.narrate(txt);
        return;
      }
      const b = BUMP_TEXT[t] || (GR.DATA.bumpText && GR.DATA.bumpText[t]);
      if (b) GR.Game.narrate(Array.isArray(b) ? b[(tx * 7 + ty) % b.length] : b);
    },

    /* ---------------- camera */
    snapCam() { this.updateCam(1, true); },
    updateCam(dt, snap) {
      const V = GR.view;
      const tx = this.pl.fx * TS + 8 - V.w / 2, ty = this.pl.fy * TS + 8 - V.h / 2;
      const mw = this.w * TS, mh = this.h * TS;
      let cx = mw <= V.w ? (mw - V.w) / 2 : Math.max(0, Math.min(mw - V.w, tx));
      let cy = mh <= V.h ? (mh - V.h) / 2 : Math.max(0, Math.min(mh - V.h, ty));
      this.cam.x = cx; this.cam.y = cy;
    },

    /* ---------------- rendering */
    objSprite(kind, frame) {
      const key = kind + frame;
      if (this.objSprites[key]) return this.objSprites[key];
      const P = GR.PAL, p = GR.Art.Painter(kind === 'bell' ? 64 : 16, kind === 'bell' ? 48 : 16);
      switch (kind) {
        case 'chest': p.rect(2, 5, 12, 9, P.wood1).rect(2, 5, 12, 3, P.wood3).rect(2, 8, 12, 1, P.ember3).rect(7, 7, 2, 3, P.ember3).rect(2, 13, 12, 1, P.wood0); break;
        case 'chestOpen': p.rect(2, 7, 12, 7, P.wood1).rect(2, 2, 12, 4, P.wood2).rect(3, 7, 10, 2, P.ink2).rect(2, 13, 12, 1, P.wood0); break;
        case 'lantern_lit': case 'lantern_doused': case 'lantern_attuned': {
          const col = { lantern_lit: [P.violet3, P.violet4], lantern_doused: [P.stone1, P.stone2], lantern_attuned: [P.ember2, P.ember4] }[kind];
          p.rect(7, 6, 2, 9, P.stone1).rect(5, 14, 6, 2, P.stone0).rect(4, 0, 8, 7, P.stone0).rect(5, 1, 6, 5, col[0]).rect(7, 2 + (frame % 2), 2, 3, col[1]);
          break;
        }
        case 'cairn': p.ell(8, 12, 7, 3, P.stone1).ell(8, 9, 5, 3, P.stone2).ell(8, 6, 3.5, 2.5, P.stone3).ell(8, 3, 2, 2, P.stone2).px(10, 9, P.violet4); break;
        case 'watchfire': p.rect(3, 11, 10, 4, P.stone1).rect(4, 10, 8, 2, P.stone2).ell(8, 8 - (frame % 2), 3, 4, P.ember2).ell(8, 9, 1.6, 2.5, P.ember4); break;
        case 'note': p.rect(4, 6, 9, 7, P.parch2).rect(5, 8, 6, 1, P.slate2).rect(5, 10, 4, 1, P.slate2).px(12, 6, P.parch0); break;
        case 'fissure': p.ell(8, 8, 6, 7, 'rgba(201,163,235,.25)').ell(8, 8, 2, 5, P.violet4).ell(8, 8, 1, 3, P.white); break;
        case 'shrine': p.rect(3, 10, 10, 5, P.stone1).rect(4, 9, 8, 2, P.stone2).rect(5, 4, 6, 5, P.stone2).rect(5, 3, 6, 1, P.stone3).px(5, 1 + (frame % 2), P.ember3).px(8, 0 + (frame % 2), P.ember3).px(10, 1 + (frame % 2), P.ember3).rect(5, 2 + (frame % 2), 6, 1, P.ember3).rect(7, 5, 2, 3, P.ember2); break;
        case 'board': {
          p.rect(1, 12, 2, 3, P.wood0).rect(13, 12, 2, 3, P.wood0).rect(0, 4, 16, 8, P.wood1);
          for (let yy = 0; yy < 3; yy++) for (let xx = 0; xx < 7; xx++) p.rect(1 + xx * 2, 5 + yy * 2, 2, 2, (xx + yy) % 2 ? P.ink2 : P.parch2);
          p.rect(3, 2, 2, 3, P.white).rect(11, 2, 2, 3, P.ink).px(3, 1, P.white).px(12, 1, P.ink);
          break;
        }
        case 'stall': break;
        case 'bell': {
          p.rect(30, 0, 4, 4, P.stone2).rect(10, 2, 44, 3, P.wood1);
          for (let y = 4; y < 42; y++) { const half = 10 + Math.floor(Math.pow((y - 4) / 38, 2) * 16); p.rect(32 - half, y, half * 2, 1, y % 6 === 0 ? P.ember1 : (y < 20 ? P.ember2 : '#b8692a')); }
          p.rect(5, 41, 54, 3, P.ember1).ell(26, 18, 3, 9, P.ember3);
          const g = frame % 2 ? P.violet4 : P.violet3; p.line(20, 24, 28, 34, g).line(36, 14, 42, 30, g).px(32, 22, g);
          break;
        }
        default: if (GR.Art.extraObj && GR.Art.extraObj[kind]) GR.Art.extraObj[kind](p, frame);
      }
      p.outline(P.ink);
      this.objSprites[key] = p.c;
      return p.c;
    },

    render(ctx) {
      const V = GR.view, cam = this.cam, A = GR.Art;
      let ox = Math.round(cam.x), oy = Math.round(cam.y);
      if (this.shake > 0 && !GR.State.settings.reducedMotion) { ox += Math.round((Math.random() - .5) * 4); oy += Math.round((Math.random() - .5) * 4); }
      ctx.fillStyle = GR.PAL.ink; ctx.fillRect(0, 0, V.w, V.h);
      const x0 = Math.floor(ox / TS) - 1, y0 = Math.floor(oy / TS) - 1, x1 = x0 + Math.ceil(V.w / TS) + 2, y1 = y0 + Math.ceil(V.h / TS) + 2;
      const af = Math.floor(this.time * 3);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        let t = this.tile(x, y);
        let variant = ((x * 73856093) ^ (y * 19349663)) >>> 0; variant %= 3;
        const frames = A.ANIM[t] || 1;
        const fr = frames > 1 ? (af + ((x + y) % 2)) % frames : 0;
        if (t === 'O' && this.tile(x, y + 1) !== 'O' && y + 1 < this.h) t = 'O_front';
        if (t === 'W' && (y + 1 >= this.h || 'WD45*'.includes(this.tile(x, y + 1)))) t = 'W_top';
        const under = (t === 'v' || t === '%') ? this.under : (this.under === 'o' ? 'o' : (this.under === '_' ? '_' : '.'));
        ctx.drawImage(A.getTile(t, variant, fr, under), x * TS - ox, y * TS - oy);
        if (!NO_CHECKER.has(t)) { ctx.fillStyle = (x + y) & 1 ? 'rgba(0,0,0,.17)' : 'rgba(255,248,225,.05)'; ctx.fillRect(x * TS - ox, y * TS - oy, TS, TS); }   // the whole world is a board
      }
      if (GR.WorldFX) { GR.WorldFX.water(ctx, this, ox, oy, x0, y0, x1, y1); GR.WorldFX.shadows(ctx, this.ents, ox, oy, [this.pl].concat(this.fol ? [this.fol] : [])); }
      // collect drawables
      const list = [];
      for (const e of this.ents) {
        if (e.type === 'warp' || e.type === 'trigger') continue;
        list.push({ y: e.fy, e });
      }
      list.push({ y: this.pl.fy, player: true });
      if (this.fol) list.push({ y: this.fol.fy - 0.01, fol: true });
      list.sort((a, b) => a.y - b.y);
      const bobF = Math.floor(this.time * 2) % 2;
      for (const it of list) {
        if (it.player) { this.drawChar(ctx, 'player', this.pl, ox, oy); continue; }
        if (it.fol) { this.drawChar(ctx, this.fol.speaker, this.fol, ox, oy); continue; }
        const e = it.e, sx = Math.round(e.fx * TS - ox), sy = Math.round(e.fy * TS - oy);
        if (sx < -64 || sy < -64 || sx > V.w + 64 || sy > V.h + 64) continue;
        if (e.type === 'npc') { this.drawChar(ctx, e.speaker, e, ox, oy); this.drawMarker(ctx, e, sx, sy); }
        else if (e.type === 'enemy') {
          const fr = A.echoes[e.enemySprite || GR.Army.groupSprite(e.group)];
          if (fr) ctx.drawImage(fr[bobF], sx, sy - 2);
          else if (A.chars[e.enemySprite]) ctx.drawImage(A.chars[e.enemySprite][e.dir][bobF], sx, sy - 2);
        }
        else if (e.type === 'chest') ctx.drawImage(this.objSprite(GR.S.gone[e.id + ':open'] ? 'chestOpen' : 'chest', 0), sx, sy);
        else if (e.type === 'pickup') {
          const ic = A.icon ? this._pickIcon(e.item) : null;
          const b = GR.State.settings.reducedMotion ? 0 : Math.round(Math.sin(this.time * 4 + e.x) * 1.5);
          ctx.globalAlpha = 0.35; ctx.fillStyle = GR.PAL.ember4; ctx.fillRect(sx + 6, sy + 13, 4, 1); ctx.globalAlpha = 1;
          if (ic) ctx.drawImage(ic, sx + 2, sy + b, 12, 12);
        }
        else if (e.type === 'object') {
          const kind = typeof e.sprite === 'function' ? e.sprite(GR.S) : e.sprite;
          if (!kind) continue;
          if (kind === 'bell') ctx.drawImage(this.objSprite('bell', bobF), sx - 16, sy - 22);
          else if (A.chars[kind]) ctx.drawImage(A.chars[kind][e.dir || 'down'][0], sx, sy - 2);
          else ctx.drawImage(this.objSprite(kind, bobF), sx, sy);
          if (e.marker) this.drawMarker(ctx, e, sx, sy);
        }
      }
      // particles
      ctx.fillStyle = GR.PAL.violet4;
      for (const m of this.motes) { ctx.globalAlpha = Math.min(1, m.life); ctx.fillRect(Math.round(m.x - ox), Math.round(m.y - oy), 1, 1); }
      ctx.globalAlpha = 1;
      if (GR.WorldFX) GR.WorldFX.draw(ctx, ox, oy);
      this.drawAmbient(ctx, ox, oy);
      if (GR.WorldFX) { GR.WorldFX.tod(ctx, this); GR.WorldFX.lights(ctx, this, ox, oy); GR.WorldFX.weather(ctx, this); }
      // glowing objects punch through darkness and fog
      if (this.map.ambient === 'dark' || this.map.ambient === 'fog') {
        ctx.globalAlpha = 0.85;
        for (const e of this.ents) {
          if (!e.glow) continue;
          const sx = Math.round(e.fx * TS - ox), sy = Math.round(e.fy * TS - oy);
          if (e.sprite === 'bell') ctx.drawImage(this.objSprite('bell', bobF), sx - 16, sy - 22);
          else ctx.drawImage(this.objSprite(e.sprite, bobF), sx, sy);
        }
        ctx.globalAlpha = 1;
      }
      this.drawBeacon(ctx, ox, oy);
    },

    /* gold diamond over the quest target (or the exit toward it); an edge arrow when off-screen */
    drawBeacon(ctx, ox, oy) {
      const g = GR.UI._guide; if (!g || GR.State.settings.guidance !== 'full') return;
      const V = GR.view, P = GR.PAL, reduce = GR.State.settings.reducedMotion;
      const cx = g.x * TS + 8 - ox, cy = g.y * TS - oy;
      const bob = reduce ? 0 : Math.sin(this.time * 4) * 2;
      const onScreen = cx > -4 && cx < V.w + 4 && cy > -4 && cy < V.h + 4;
      if (onScreen) {
        const y = Math.round(cy - 10 + bob), x = Math.round(cx);
        if (!g.final) { ctx.fillStyle = 'rgba(242,165,65,0.18)'; ctx.fillRect(x - 8, Math.round(cy), 16, 16); }
        ctx.fillStyle = P.ink;
        for (let i = -4; i <= 4; i++) { const w = 5 - Math.abs(i); ctx.fillRect(x - w - 1, y + i, (w + 1) * 2, 1); }
        ctx.fillStyle = g.final ? P.ember3 : P.ember4;
        for (let i = -3; i <= 3; i++) { const w = 4 - Math.abs(i); ctx.fillRect(x - w, y + i, w * 2, 1); }
        ctx.fillStyle = P.white; ctx.fillRect(x - 1, y - 2, 1, 1);
        return;
      }
      // off-screen: arrow on the screen edge pointing at it
      const px = this.pl.fx * TS + 8 - ox, py = this.pl.fy * TS + 8 - oy;
      const ang = Math.atan2(cy - py, cx - px);
      const m = 14, hw = V.w / 2 - m, hh = V.h / 2 - m;
      const k = Math.min(Math.abs(hw / Math.cos(ang)), Math.abs(hh / Math.sin(ang)));
      const ex = V.w / 2 + Math.cos(ang) * k, ey = V.h / 2 + Math.sin(ang) * k;
      ctx.save(); ctx.translate(Math.round(ex), Math.round(ey)); ctx.rotate(ang);
      const pulse = reduce ? 0 : Math.sin(this.time * 5);
      ctx.fillStyle = P.ink; ctx.beginPath(); ctx.moveTo(9 + pulse, 0); ctx.lineTo(-6, -7); ctx.lineTo(-3, 0); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = P.ember3; ctx.beginPath(); ctx.moveTo(7 + pulse, 0); ctx.lineTo(-4, -5); ctx.lineTo(-1, 0); ctx.lineTo(-4, 5); ctx.closePath(); ctx.fill();
      ctx.restore();
    },
    _pickIcons: {},
    _pickIcon(item) { const k = (GR.DATA.items[item] || {}).icon || 'charm'; if (!this._pickIcons[k]) this._pickIcons[k] = GR.Art.icon(k); return this._pickIcons[k]; },

    drawChar(ctx, who, o, ox, oy) {
      const set = GR.Art.chars[who]; if (!set) return;
      const moving = o.moving;
      let fr = 0;
      if (moving) fr = (o.t < 0.5) ? ((this.pl.step + (who === 'player' ? 0 : 1)) % 2 ? 1 : 2) : 0;
      else if (o === this.pl) fr = 0;
      ctx.drawImage(set[o.dir || 'down'][fr], Math.round(o.fx * TS - ox), Math.round(o.fy * TS - oy) - 3 + (GR.WorldFX ? GR.WorldFX.breath(o, this.time) : 0));
    },
    drawMarker(ctx, e, sx, sy) {
      const m = typeof e.marker === 'function' ? e.marker(GR.S) : e.marker;
      if (!m) return;
      const b = GR.State.settings.reducedMotion ? 0 : Math.round(Math.sin(this.time * 5) * 1.5);
      const P = GR.PAL, X = sx + 5, Y = sy - 14 + b;
      ctx.fillStyle = P.ink; ctx.fillRect(X - 1, Y - 1, 8, 10);
      ctx.fillStyle = m === '!' ? P.ember3 : (m === '?' ? P.slate4 : P.violet4); ctx.fillRect(X, Y, 6, 8);
      ctx.fillStyle = P.ink;
      if (m === '!') { ctx.fillRect(X + 2, Y + 1, 2, 4); ctx.fillRect(X + 2, Y + 6, 2, 1); }
      else if (m === '?') { ctx.fillRect(X + 1, Y + 1, 4, 1); ctx.fillRect(X + 4, Y + 2, 1, 2); ctx.fillRect(X + 2, Y + 3, 2, 1); ctx.fillRect(X + 2, Y + 4, 1, 1); ctx.fillRect(X + 2, Y + 6, 1, 1); }
      else { ctx.fillRect(X + 1, Y + 3, 4, 2); }
    },

    drawAmbient(ctx, ox, oy) {
      const V = GR.view, amb = this.map.ambient, P = GR.PAL;
      if (amb === 'fog') {
        for (const g of this.fogs) {
          const gr = ctx.createRadialGradient(g.x - ox, g.y - oy, 0, g.x - ox, g.y - oy, g.r);
          gr.addColorStop(0, 'rgba(200,210,220,0.22)'); gr.addColorStop(1, 'rgba(200,210,220,0)');
          ctx.fillStyle = gr; ctx.fillRect(g.x - ox - g.r, g.y - oy - g.r, g.r * 2, g.r * 2);
        }
        ctx.fillStyle = 'rgba(60,79,107,0.12)'; ctx.fillRect(0, 0, V.w, V.h);
      } else if (amb === 'dusk') {
        ctx.fillStyle = 'rgba(94,55,111,0.16)'; ctx.fillRect(0, 0, V.w, V.h);
        ctx.fillStyle = 'rgba(217,119,43,0.07)'; ctx.fillRect(0, 0, V.w, V.h / 3);
      } else if (amb === 'forest') {
        ctx.fillStyle = 'rgba(37,54,32,0.22)'; ctx.fillRect(0, 0, V.w, V.h);
        if (!GR.State.settings.reducedMotion) { ctx.fillStyle = 'rgba(242,217,138,0.07)'; for (let i = 0; i < 4; i++) { const x = ((i * 97 + this.time * 6) % (V.w + 60)) - 30; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 26, 0); ctx.lineTo(x - 30, V.h); ctx.lineTo(x - 56, V.h); ctx.fill(); } }
      } else if (amb === 'mist') {
        for (const g of this.fogs) {
          const gr = ctx.createRadialGradient(g.x - ox, g.y - oy, 0, g.x - ox, g.y - oy, g.r);
          gr.addColorStop(0, 'rgba(225,230,240,0.16)'); gr.addColorStop(1, 'rgba(225,230,240,0)');
          ctx.fillStyle = gr; ctx.fillRect(g.x - ox - g.r, g.y - oy - g.r, g.r * 2, g.r * 2);
        }
        ctx.fillStyle = 'rgba(143,168,198,0.10)'; ctx.fillRect(0, 0, V.w, V.h);
      } else if (amb === 'sea') {
        ctx.fillStyle = 'rgba(90,115,148,0.10)'; ctx.fillRect(0, 0, V.w, V.h);
        if (!GR.State.settings.reducedMotion) { ctx.fillStyle = 'rgba(246,241,228,0.5)'; for (let i = 0; i < 14; i++) { const x = ((i * 53 + this.time * (10 + i % 4 * 4)) % (V.w + 20)) - 10, y = (i * 71) % V.h; ctx.fillRect(Math.round(x), Math.round(y + Math.sin(this.time + i) * 3), 2, 1); } }
      } else if (amb === 'ash') {
        ctx.fillStyle = 'rgba(160,162,168,0.12)'; ctx.fillRect(0, 0, V.w, V.h);
        if (!GR.State.settings.reducedMotion) for (let i = 0; i < 40; i++) { const x = ((i * 37 + Math.sin(this.time * 0.7 + i) * 12 - this.time * 5) % V.w + V.w) % V.w, y = ((i * 59 + this.time * (8 + i % 5 * 3)) % V.h); ctx.fillStyle = i % 6 ? 'rgba(202,203,207,0.6)' : 'rgba(242,165,65,0.7)'; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }
      } else if (amb === 'gilded') {
        ctx.fillStyle = 'rgba(242,165,65,0.08)'; ctx.fillRect(0, 0, V.w, V.h);
        ctx.fillStyle = 'rgba(91,55,111,0.12)'; ctx.fillRect(0, 0, V.w, V.h);
        if (!GR.State.settings.reducedMotion) for (let i = 0; i < 26; i++) { const x = (i * 83 + Math.sin(this.time * 0.5 + i) * 20) % V.w, y = V.h - ((i * 41 + this.time * (4 + i % 3 * 2)) % V.h); ctx.globalAlpha = 0.4 + 0.4 * Math.sin(this.time * 2 + i); ctx.fillStyle = i % 3 ? P.ember4 : P.violet4; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }
        ctx.globalAlpha = 1;
      } else if (amb === 'forge') {
        const px = this.pl.fx * TS + 8 - ox, py = this.pl.fy * TS + 6 - oy;
        const gr = ctx.createRadialGradient(px, py, 30, px, py, 140);
        gr.addColorStop(0, 'rgba(40,10,6,0)'); gr.addColorStop(1, 'rgba(40,10,6,0.7)');
        ctx.fillStyle = gr; ctx.fillRect(0, 0, V.w, V.h);
        ctx.fillStyle = 'rgba(217,119,43,0.08)'; ctx.fillRect(0, 0, V.w, V.h);
        if (!GR.State.settings.reducedMotion) for (let i = 0; i < 20; i++) { const x = (i * 67 + Math.sin(this.time + i) * 8) % V.w, y = V.h - ((i * 29 + this.time * (14 + i % 4 * 5)) % V.h); ctx.fillStyle = i % 2 ? P.ember3 : P.ember4; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }
      } else if (amb === 'indoor') {
        ctx.fillStyle = 'rgba(242,165,65,0.07)'; ctx.fillRect(0, 0, V.w, V.h);
      } else if (amb === 'dark') {
        const px = this.pl.fx * TS + 8 - ox, py = this.pl.fy * TS + 6 - oy;
        const flick = GR.State.settings.reducedMotion ? 0 : Math.sin(this.time * 9) * 2;
        const gr = ctx.createRadialGradient(px, py, 18, px, py, 92 + flick);
        gr.addColorStop(0, 'rgba(10,8,16,0)'); gr.addColorStop(1, 'rgba(10,8,16,0.82)');
        ctx.fillStyle = gr; ctx.fillRect(0, 0, V.w, V.h);
        ctx.fillStyle = 'rgba(242,165,65,0.05)'; ctx.fillRect(0, 0, V.w, V.h);
      }
    }
  };
  GR.World = World;
})();

