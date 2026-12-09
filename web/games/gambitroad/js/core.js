/* Gambit Road (forked from Middle Watch's engine). */
/* Gambit Road — game state, settings, save/load.
 * GR.S is the single live save-able state object. Everything that should
 * survive a save lives here; everything else is derived at runtime. */
(function () {
  const SAVE_KEY = 'gambitroad.save.';
  const SET_KEY = 'gambitroad.settings';

  function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function safeSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function safeDel(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }

  const memorySlots = {}; // fallback when localStorage is blocked (e.g. some file:// setups)

  const State = {
    newGame(name) {
      return {
        version: 1,
        name: name || 'Rowan',
        map: 'fileford', x: 17, y: 22, dir: 'up',
        chapter: 1,
        p: { lvl: 1, xp: 0 },
        gold: 40,
        inv: { mend: 1 },
        charm: null,
        flags: {},
        quests: {},
        army: GR.Army ? GR.Army.starting() : [],
        nextId: 10,
        follower: null,
        gone: {},          // removed world entities (opened chests, beaten grey pieces)
        stats: { won: 0, lost: 0, duels: 0, time: 0 },
        lastRest: { map: 'fileford', x: 7, y: 12 }
      };
    },

    /* ---------------- settings (persist separately from saves) */
    settings: { textSize: 'm', reducedMotion: false, textSpeed: 'normal', difficulty: 'standard', sound: true, highContrast: false, guidance: 'light', tips: true, music: 'medium', font: 'book' },
    loadSettings() {
      try { Object.assign(this.settings, JSON.parse(safeGet(SET_KEY) || '{}')); } catch (e) { /* defaults */ }
      if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches && safeGet(SET_KEY) === null) this.settings.reducedMotion = true;
      if (this.settings.guidance === true) this.settings.guidance = 'light';
      if (this.settings.guidance === false) this.settings.guidance = 'off';
      this.applySettings();
    },
    saveSettings() { safeSet(SET_KEY, JSON.stringify(this.settings)); this.applySettings(); GR.Music && GR.Music.applyVolume(); },
    applySettings() {
      const b = document.body;
      b.dataset.text = this.settings.textSize;
      b.classList.toggle('reduced-motion', !!this.settings.reducedMotion);
      b.classList.toggle('high-contrast', !!this.settings.highContrast);
      b.classList.toggle('font-clear', this.settings.font === 'clear');
    },

    /* ---------------- save slots: 'auto' plus SLOTS manual slots */
    SLOTS: 10,
    slotIds() { const a = ['auto']; for (let i = 1; i <= this.SLOTS; i++) a.push(i); return a; },
    slotInfo(i) {
      const raw = safeGet(SAVE_KEY + i) || memorySlots[i];
      if (!raw) return null;
      try { const d = JSON.parse(raw); return { name: d.s.name, lvl: d.s.p.lvl, map: d.s.map, when: d.when, time: d.s.stats.time, chapter: d.s.chapter || (d.s.flags.ch2 ? 2 : 1), note: d.note || '' }; } catch (e) { return null; }
    },
    latestSlot() { let best = null, bi = null; this.slotIds().forEach(i => { const s = this.slotInfo(i); if (s && (!best || s.when > best.when)) { best = s; bi = i; } }); return bi; },
    /* autosave: requested by quest/chapter events, written once the world is idle */
    requestAutosave(note) { this._autoNote = note || 'Autosave'; },
    pollAutosave() {
      if (!this._autoNote || !GR.S || !GR.Game || GR.Game.scene !== 'world') return;
      if (GR.World.busy || GR.UI.modal() || GR.World.pl.moving) return;
      const note = this._autoNote; this._autoNote = null;
      GR.S.map = GR.World.id; GR.S.x = GR.World.pl.x; GR.S.y = GR.World.pl.y; GR.S.dir = GR.World.pl.dir;
      this.save('auto', note);
      GR.UI.toast('Autosaved — ' + note, 'good');
    },
    save(i, note) {
      const payload = JSON.stringify({ when: Date.now(), note: note || '', s: GR.S });
      memorySlots[i] = payload;
      return safeSet(SAVE_KEY + i, payload);
    },
    load(i) {
      const raw = safeGet(SAVE_KEY + i) || memorySlots[i];
      if (!raw) return false;
      try {
        const d = JSON.parse(raw);
        GR.S = Object.assign(this.newGame(), d.s); if (!Array.isArray(GR.S.army) || !GR.S.army.some(x => x.hero)) GR.S.army = (GR.S.army || []).filter(x => x && !x.hero).concat(GR.Army.starting().filter(x => x.hero));
        return true;
      } catch (e) { return false; }
    },
    remove(i) { delete memorySlots[i]; safeDel(SAVE_KEY + i); },

    /* ---------------- helpers used everywhere */
    flag(k, v) { if (v === undefined) return !!GR.S.flags[k]; GR.S.flags[k] = v; return v; },
    count(k, d = 1) { GR.S.flags[k] = (GR.S.flags[k] || 0) + d; return GR.S.flags[k]; },
    rep(f, d) {
      if (d === undefined) return GR.S.rep[f];
      GR.S.rep[f] = Math.max(-100, Math.min(100, GR.S.rep[f] + d));
      const names = { wardens: 'Wardens of the Grey Oath', accord: 'the Ashen Accord', choir: 'the Lantern Choir' };
      GR.UI && GR.UI.toast((d > 0 ? '▲ ' : '▼ ') + names[f] + ' ' + (d > 0 ? '+' : '') + d, d > 0 ? 'good' : 'bad');
      return GR.S.rep[f];
    },
    addCodex(id) {
      if (!GR.S.codex.includes(id)) {
        GR.S.codex.push(id);
        const e = GR.DATA.lore[id];
        GR.UI && GR.UI.toast('Codex: ' + (e ? e.title : id), 'lore');
      }
    }
  };
  GR.State = State;
})();

/* Gambit Road — input. Keyboard + on-screen touch pad, mapped to actions:
 * up/down/left/right, ok (confirm/interact), back (cancel), menu (pause), run. */
(function () {
  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    KeyZ: 'ok', Enter: 'ok', Space: 'ok', KeyE: 'ok', NumpadEnter: 'ok',
    KeyX: 'back', Backspace: 'back',
    Escape: 'menu', KeyM: 'menu', KeyP: 'menu',
    ShiftLeft: 'run', ShiftRight: 'run'
  };
  const held = new Set();
  const queue = [];
  let lastDir = null; // most recent direction pressed, so diagonals resolve sensibly

  function typingInField(e) {
    const t = e.target;
    return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  }

  window.addEventListener('keydown', e => {
    if (typingInField(e)) return;
    const a = KEYMAP[e.code];
    if (!a) return;
    e.preventDefault();
    if (['up', 'down', 'left', 'right'].includes(a)) lastDir = a;
    if (!held.has(a) || ['up', 'down', 'left', 'right'].includes(a)) queue.push(a);
    held.add(a);
    GR.Audio && GR.Audio.unlock();
  });
  // any click, tap or key unlocks audio (browsers only allow sound after a gesture)
  ['pointerdown', 'touchstart', 'keydown'].forEach(ev => window.addEventListener(ev, () => GR.Audio && GR.Audio.unlock(), { passive: true }));
  window.addEventListener('keyup', e => { const a = KEYMAP[e.code]; if (a) held.delete(a); });
  window.addEventListener('blur', () => held.clear());

  const Input = {
    held: a => held.has(a),
    dir() {
      const dirs = ['up', 'down', 'left', 'right'].filter(d => held.has(d));
      if (!dirs.length) return null;
      return dirs.includes(lastDir) ? lastDir : dirs[0];
    },
    take() { return queue.splice(0, queue.length); },
    clear() { queue.length = 0; },
    /* wire the on-screen pad (buttons with data-act) */
    bindTouch(root) {
      root.querySelectorAll('[data-act]').forEach(btn => {
        const a = btn.dataset.act;
        const down = e => { e.preventDefault(); held.add(a); queue.push(a); if (['up', 'down', 'left', 'right'].includes(a)) lastDir = a; btn.classList.add('on'); GR.Audio && GR.Audio.unlock(); };
        const up = e => { e.preventDefault(); held.delete(a); btn.classList.remove('on'); };
        btn.addEventListener('pointerdown', down);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointerleave', up);
        btn.addEventListener('pointercancel', up);
      });
    }
  };
  GR.Input = Input;
})();

/* Gambit Road — tiny synthesized sound effects (WebAudio, no files).
 * Every sound is a short square/triangle/noise blip. Muted via Settings. */
(function () {
  let ctx = null;
  const Audio = {
    unlock() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
      if (ctx) document.body.classList.add('audio-on');
      if (ctx && GR.Music) GR.Music.unlocked();
    },
    context() { return ctx; },
    tone(freq, dur = 0.08, type = 'square', vol = 0.05, slide = 0, delay = 0) {
      if (!ctx || !GR.State.settings.sound) return;
      const t = ctx.currentTime + delay;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.linearRampToValueAtTime(Math.max(30, freq + slide), t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
    },
    noise(dur = 0.12, vol = 0.06, delay = 0) {
      if (!ctx || !GR.State.settings.sound) return;
      const t = ctx.currentTime + delay;
      const len = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = buf; g.gain.value = vol; s.connect(g).connect(ctx.destination); s.start(t);
    },
    sfx(name) {
      const A = this;
      switch (name) {
        case 'move': A.tone(520, 0.03, 'square', 0.025); break;
        case 'ok': A.tone(660, 0.05); A.tone(990, 0.06, 'square', 0.04, 0, 0.05); break;
        case 'back': A.tone(440, 0.06, 'square', 0.04, -120); break;
        case 'talk': A.tone(300 + Math.random() * 80, 0.025, 'triangle', 0.03); break;
        case 'hit': A.noise(0.12, 0.09); A.tone(180, 0.1, 'square', 0.05, -80); break;
        case 'crit': A.noise(0.18, 0.12); A.tone(880, 0.12, 'square', 0.05, -500); break;
        case 'hurt': A.tone(220, 0.15, 'sawtooth', 0.05, -120); break;
        case 'heal': [523, 659, 784].forEach((f, i) => A.tone(f, 0.1, 'triangle', 0.05, 0, i * 0.07)); break;
        case 'magic': [392, 523, 698, 932].forEach((f, i) => A.tone(f, 0.09, 'triangle', 0.045, 40, i * 0.05)); break;
        case 'calm': [784, 659, 523].forEach((f, i) => A.tone(f, 0.16, 'sine', 0.06, 0, i * 0.1)); break;
        case 'anger': A.tone(120, 0.25, 'sawtooth', 0.05, 60); break;
        case 'item': A.tone(880, 0.06); A.tone(1175, 0.1, 'square', 0.04, 0, 0.07); break;
        case 'quest': [523, 659, 784, 1046].forEach((f, i) => A.tone(f, 0.12, 'square', 0.04, 0, i * 0.09)); break;
        case 'door': A.noise(0.08, 0.05); A.tone(160, 0.1, 'triangle', 0.05); break;
        case 'bump': A.tone(110, 0.05, 'square', 0.03); break;
        case 'bell': [196, 392, 294].forEach((f, i) => A.tone(f, 1.2, 'sine', 0.07, -4, i * 0.02)); break;
        case 'encounter': [330, 294, 262, 392].forEach((f, i) => A.tone(f, 0.08, 'square', 0.05, 0, i * 0.06)); break;
        case 'level': [523, 659, 784, 1046, 1318].forEach((f, i) => A.tone(f, 0.12, 'square', 0.05, 0, i * 0.08)); break;
        case 'coin': A.tone(1318, 0.05); A.tone(1760, 0.08, 'square', 0.04, 0, 0.05); break;
      }
    }
  };
  GR.Audio = Audio;
})();

/* Gambit Road — ambient sound beds. Every place gets its own living background
 * (wind, water, birds, crickets, drips, fire, voices, bells…) synthesized live and
 * crossfaded when you change area. Silent in battles; follows the music volume. */
(function () {
  const LEVELS = { off: 0, low: 0.35, medium: 0.6, high: 0.9 };
  const AMB = {
    greyhollow: ['wind:.5', 'birds:.9'], inn: ['murmur:1', 'fire:.5', 'clink:.8'], cottage: ['fire:.7', 'tick:.6'], lakehouse: ['water:.8', 'fire:.35'],
    loft: ['wind:.25', 'pages:.8', 'tick:.4'], harbour: ['waves:.9', 'gulls:.7'], lodge: ['wind:.5', 'fire:.7'], manor: ['wind:.3', 'chimes:.7'],
    mirefen: ['frogs:.9', 'crickets:.7', 'wind:.4'], oldvigil: ['howl:.6', 'creak:.6'], belfry: ['howl:.5', 'chimes:.45', 'creak:.5'],
    thornwood: ['wind:.55', 'birds:.7', 'crickets:.35'], lowmere: ['water:.8', 'birds:.6', 'wind:.3'], quillhaven: ['pages:.8', 'tick:.7', 'hum:.5'],
    vault: ['drips:1', 'rumble:.6'], heath: ['howl:.5', 'wind:.8'], saltmarrow: ['waves:1', 'gulls:.9', 'wind:.3'], lighthouse: ['waves:.8', 'howl:.45', 'gulls:.35'],
    stair: ['drips:1', 'water:.55', 'rumble:.45'], steps: ['howl:1', 'wind:.7'], aurelis: ['chimes:1', 'hum:.55', 'wind:.2'], forge: ['fire:1', 'rumble:.55', 'hammer:.9']
  };
  const EVT = { birds: [5, 13], crickets: [1.5, 4], frogs: [1, 3.5], drips: [1.2, 4.5], gulls: [6, 15], chimes: [3, 8], clink: [4, 11], hammer: [1.3, 3.2], creak: [8, 20], tick: [1, 1], pages: [6, 15], crackle: [0.15, 0.6] };
  const BED = new Set(['wind', 'howl', 'water', 'waves', 'rumble', 'fire', 'murmur', 'hum']);
  let ctx = null, master = null, noise = null, layers = [], timer = null, want = undefined, cur = null;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function ensure() {
    if (ctx) return true;
    ctx = GR.Audio.context && GR.Audio.context(); if (!ctx) return false;
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  const level = () => (LEVELS[GR.State.settings.music] ?? 0.6) * (GR.State.settings.sound === false ? 0 : 1);
  function src() { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.loopStart = Math.random() * 2; s.start(); return s; }
  function lfo(rate, depth, target) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = rate; g.gain.value = depth; o.connect(g).connect(target); o.start(); return o; }
  const filt = (type, f, q) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q || 0.7; return n; };

  /* continuous beds: return {nodes:[...stoppable], out: GainNode} */
  function bed(name, lv) {
    const out = ctx.createGain(); out.gain.value = 0; const stop = [];
    const s = name === 'hum' ? null : src(); if (s) stop.push(s);
    if (name === 'wind') { const f = filt('bandpass', 500, 0.8), g = ctx.createGain(); g.gain.value = 0.06 * lv; s.connect(f).connect(g).connect(out); stop.push(lfo(0.07, 220, f.frequency), lfo(0.11, 0.03 * lv, g.gain)); }
    else if (name === 'howl') { const f = filt('bandpass', 700, 6), g = ctx.createGain(); g.gain.value = 0.05 * lv; s.connect(f).connect(g).connect(out); stop.push(lfo(0.05, 350, f.frequency), lfo(0.09, 0.025 * lv, g.gain)); }
    else if (name === 'water') { const f = filt('lowpass', 1100), g = ctx.createGain(); g.gain.value = 0.05 * lv; s.connect(f).connect(g).connect(out); stop.push(lfo(0.55, 0.02 * lv, g.gain), lfo(0.2, 300, f.frequency)); }
    else if (name === 'waves') { const f = filt('lowpass', 800), g = ctx.createGain(); g.gain.value = 0.045 * lv; s.connect(f).connect(g).connect(out); stop.push(lfo(0.11, 0.04 * lv, g.gain), lfo(0.11, 350, f.frequency)); }
    else if (name === 'rumble') { const f = filt('lowpass', 130), g = ctx.createGain(); g.gain.value = 0.16 * lv; s.connect(f).connect(g).connect(out); stop.push(lfo(0.08, 0.05 * lv, g.gain)); }
    else if (name === 'fire') { const f = filt('lowpass', 320), g = ctx.createGain(); g.gain.value = 0.09 * lv; s.connect(f).connect(g).connect(out); stop.push(lfo(0.9, 0.025 * lv, g.gain)); }
    else if (name === 'murmur') { const f = filt('bandpass', 650, 1.1), g = ctx.createGain(); g.gain.value = 0.045 * lv; s.connect(f).connect(g).connect(out); stop.push(lfo(0.37, 0.02 * lv, g.gain), lfo(0.83, 0.015 * lv, g.gain), lfo(0.23, 120, f.frequency)); }
    else if (name === 'hum') { const g = ctx.createGain(); g.gain.value = 0.014 * lv; [98, 147, 196.4].forEach(fq => { const o = ctx.createOscillator(); o.frequency.value = fq; o.connect(g); o.start(); stop.push(o); }); g.connect(out); stop.push(lfo(0.2, 0.006 * lv, g.gain)); }
    return { out, stop };
  }

  /* one-shot events */
  function ping(t, f0, f1, dur, vol, type, filtF) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.01, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let n = o; if (filtF) { const f = filt('lowpass', filtF); o.connect(f); n = f; }
    n.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function burst(t, dur, vol, type, f, q) {
    const s = ctx.createBufferSource(), g = ctx.createGain(), fl = filt(type, f, q); s.buffer = noise;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl).connect(g).connect(master); s.start(t, Math.random() * 3); s.stop(t + dur + 0.02);
  }
  const FIRE = {
    birds(t, lv) { const n = 2 + Math.floor(Math.random() * 3), f = rnd(2200, 3400); for (let i = 0; i < n; i++) ping(t + i * 0.11, f, f * rnd(1.15, 1.45), 0.07, 0.025 * lv, 'sine'); },
    crickets(t, lv) { const f = rnd(4000, 4600); for (let i = 0; i < 6; i++) ping(t + i * 0.045, f, f * 0.98, 0.03, 0.012 * lv, 'sine'); },
    frogs(t, lv) { const f = rnd(130, 190); ping(t, f, f * 1.5, 0.12, 0.05 * lv, 'triangle', 700); ping(t + 0.16, f * 1.1, f * 1.7, 0.1, 0.045 * lv, 'triangle', 700); },
    drips(t, lv) { const f = rnd(900, 1500); ping(t, f * 1.2, f * 0.7, 0.14, 0.05 * lv); ping(t + 0.2, f, f * 0.6, 0.14, 0.02 * lv); },
    gulls(t, lv) { const f = rnd(1500, 1900); ping(t, f, f * 0.6, 0.18, 0.02 * lv, 'sine'); ping(t + 0.2, f * 0.75, f * 1.05, 0.2, 0.022 * lv, 'sine'); ping(t + 0.45, f, f * 0.55, 0.25, 0.018 * lv, 'sine'); },
    chimes(t, lv) { const f = [523, 587, 659, 784, 880, 1046][Math.floor(Math.random() * 6)]; [[1, 1], [2.76, 0.3]].forEach(([m, a]) => ping(t, f * m, f * m * 0.999, 2.4, 0.03 * lv * a, 'sine')); },
    clink(t, lv) { ping(t, 3300, 3280, 0.1, 0.02 * lv); ping(t + 0.04, 4900, 4880, 0.08, 0.012 * lv); },
    hammer(t, lv) { burst(t, 0.05, 0.05 * lv, 'highpass', 2000); ping(t, 950, 930, 0.3, 0.035 * lv); ping(t, 1470, 1450, 0.25, 0.02 * lv); },
    creak(t, lv) { ping(t, 190, 130, 0.6, 0.02 * lv, 'sawtooth', 500); },
    tick(t, lv) { burst(t, 0.012, 0.025 * lv, 'highpass', 3500); },
    pages(t, lv) { burst(t, 0.2, 0.02 * lv, 'bandpass', 3800, 0.8); },
    crackle(t, lv) { burst(t, 0.02 + Math.random() * 0.03, 0.03 * lv * Math.random(), 'highpass', 2500); }
  };

  function pump() {
    if (!ctx || !cur) return;
    const now = ctx.currentTime;
    for (const L of layers) if (!L.bed && now >= L.next) { FIRE[L.name](now + 0.02, L.lv); const r = EVT[L.name]; L.next = now + rnd(r[0], r[1]); }
  }
  function applyLevel() { if (ctx) master.gain.setTargetAtTime(cur ? level() : 0, ctx.currentTime, 0.4); }

  const Ambience = {
    set(map) {
      want = map;
      if (!ensure()) return;
      if (map === cur) { applyLevel(); return; }
      const old = layers; layers = []; cur = map;
      const t = ctx.currentTime;
      old.forEach(L => { if (L.bed) { L.out.gain.setTargetAtTime(0, t, 0.5); setTimeout(() => L.stop.forEach(n => { try { n.stop(); } catch (e) { /* already stopped */ } try { L.out.disconnect(); } catch (e) { /* ok */ } }), 2500); } });
      const defs = map && AMB[map];
      if (defs) for (const d of defs) {
        let [name, lv] = d.split(':'); lv = parseFloat(lv);
        if (BED.has(name)) { const b = bed(name, lv); b.out.connect(master); b.out.gain.setTargetAtTime(1, t + 0.2, 0.9); layers.push({ bed: true, name, out: b.out, stop: b.stop }); }
        else layers.push({ name, lv, next: t + rnd(0.3, 2.5) });
        if (name === 'fire') layers.push({ name: 'crackle', lv, next: t + 0.5 });
      }
      if (!timer) timer = setInterval(pump, 120);
      applyLevel();
    },
    thunder() { if (!ensure() || !cur) return; const t = ctx.currentTime, s = ctx.createBufferSource(), f = filt('lowpass', 180), g = ctx.createGain(); s.buffer = noise; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35 * level(), t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2); s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 3); s.stop(t + 3.3); },
    refresh() { if (ctx) applyLevel(); else if (want !== undefined) this.set(want); }
  };
  GR.Ambience = Ambience;
})();

/* Gambit Road — original soundtrack, synthesized live with WebAudio.
 * v2: a small "orchestra" instead of raw chip waves. Each area theme is
 * composed at load time from a spec (key, mode, chord progressions, form) into
 * long multi-section pieces: lead melody, counter-melody, arpeggio, string pad,
 * bass and soft percussion, with a reverb bus and a gentle master filter.
 * Notation (internal): one token per eighth-note step. 'C#5' plays a note,
 * 'C4+E4+G4' a chord, '-' holds, '.' rests. Drums: k kick, s snare, h hat. */
(function () {
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const freqOf = tok => {
    const m = /^([A-G])([#b]?)(\d)$/.exec(tok); if (!m) return 0;
    const n = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (parseInt(m[3], 10) + 1) * 12;
    return 440 * Math.pow(2, (n - 69) / 12);
  };
  const seq = s => s.trim().split(/\s+/);
  const bars = (...b) => seq(b.join(' '));
  const rep = (s, n) => seq(Array(n).fill(s).join(' '));

  /* ======================================================== hand-written themes
   * (title, jingles) — kept as written, played with the new instruments */
  const TRACKS = {
    title: { bpm: 92, mood: 'wistful', echo: 0.3,
      lead: bars('A4 - C5 - E5 - - D5', 'C5 - - - A4 - - .', 'G4 - C5 - E5 - G5 -', 'F5 - E5 - D5 - - .',
                 'E5 - A5 - - - G5 E5', 'F5 - E5 - C5 - A4 -', 'B4 - - - G#4 - B4 -', 'E5 - - - - - . .',
                 'A5 - - G5 F5 - E5 -', 'D5 - - E5 F5 - G5 -', 'E5 - - D5 B4 - G4 -', 'A4 - C5 - E5 - A5 -',
                 'F5 - - E5 D5 - F5 -', 'G5 - - F5 E5 - D5 -', 'E5 - G5 - C6 - - B5', 'G#5 - - - E5 - . .'),
      harm: bars('A3 E4 A4 E4 C4 E4 A4 E4', 'F3 C4 F4 C4 A3 C4 F4 C4', 'C4 G4 C5 G4 E4 G4 C5 G4', 'G3 D4 G4 D4 B3 D4 G4 D4',
                 'A3 E4 A4 E4 C4 E4 A4 E4', 'F3 C4 F4 C4 A3 C4 F4 C4', 'E3 B3 E4 B3 G#3 B3 E4 B3', 'E3 B3 E4 B3 G#3 B3 E4 B3',
                 'F3 C4 F4 C4 A3 C4 F4 C4', 'G3 D4 G4 D4 B3 D4 G4 D4', 'E3 B3 E4 B3 G3 B3 E4 B3', 'A3 E4 A4 E4 C4 E4 A4 E4',
                 'D3 A3 D4 A3 F3 A3 D4 A3', 'G3 D4 G4 D4 B3 D4 G4 D4', 'C4 G4 C5 G4 E4 G4 C5 G4', 'E3 B3 E4 B3 G#3 B3 E4 B3'),
      bass: bars('A2 - - - A2 - E2 -', 'F2 - - - F2 - C3 -', 'C3 - - - C3 - G2 -', 'G2 - - - G2 - D2 -',
                 'A2 - - - A2 - E2 -', 'F2 - - - F2 - C3 -', 'E2 - - - E2 - B1 -', 'E2 - - - E2 - G#2 -',
                 'F2 - - - F2 - C3 -', 'G2 - - - G2 - D3 -', 'E2 - - - E2 - B1 -', 'A2 - - - A2 - E2 -',
                 'D2 - - - D2 - A2 -', 'G2 - - - G2 - D2 -', 'C3 - - - C3 - G2 -', 'E2 - - - E2 - E3 -'),
      drums: rep('k . . h s . . h', 16), drumVol: 0.35, harmVol: 0.022, leadVol: 0.05 },

    victory: { bpm: 160, loop: false,
      lead: seq('C5 E5 G5 C6 - G5 C6 - E6 - - - - - . .'),
      harm: seq('E4 G4 C5 E5 - C5 E5 - G5 - - - - - . .'),
      bass: seq('C3 . . C3 - G2 C3 - C2 - - - - - . .'),
      drums: seq('k . . k . . s . k . . . . . . .'), drumVol: 0.6 },

    defeat: { bpm: 70, loop: false, echo: 0.4,
      lead: seq('E5 - D5 - C5 - B4 - A4 - - - - - . .'),
      bass: seq('A2 - - - F2 - - - E2 - - - A1 - . .') },

    ending: { bpm: 70, mood: 'gentle', echo: 0.3,
      lead: bars('C5 - E5 - G5 - - .', 'A5 - G5 - E5 - - .', 'F5 - A5 - C6 - B5 A5', 'G5 - - - - - . .', 'E5 - G5 - C6 - B5 -', 'A5 - F5 - D5 - E5 F5', 'G5 - E5 - D5 - B4 -', 'C5 - - - - - . .'),
      harm: bars('. E4 . G4 . E4 . G4', '. C4 . E4 . C4 . E4', '. F4 . A4 . F4 . A4', '. D4 . G4 . B4 . .', '. E4 . G4 . E4 . G4', '. D4 . F4 . D4 . F4', '. C4 . E4 . D4 . F4', '. E4 . G4 . C5 . .'),
      bass: bars('C3 - - - G2 - - -', 'A2 - - - E2 - - -', 'F2 - - - C3 - - -', 'G2 - - - D2 - - -', 'C3 - - - G2 - - -', 'D2 - - - A2 - - -', 'F2 - - - G2 - - -', 'C2 - - - - - . .') }
  };

  /* ======================================================== composition
   * Every area theme is a spec; compile() turns it into step arrays. */
  const KEY = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
  const MODES = {
    major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11], mixo: [0, 2, 4, 5, 7, 9, 10], harmonic: [0, 2, 3, 5, 7, 8, 11]
  };
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const tokOf = m => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  function rngOf(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
    let a = h >>> 0;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  /* chord progressions by degree (0 = tonic), 8 bars per section */
  const PR = {
    major1: { A: [0, 4, 5, 2, 3, 0, 3, 4], B: [5, 3, 0, 4, 5, 3, 4, 0], C: [3, 4, 2, 5, 3, 4, 0, 0] },
    major2: { A: [0, 3, 0, 4, 5, 3, 0, 4], B: [3, 4, 0, 5, 3, 4, 0, 0], C: [5, 2, 3, 0, 5, 2, 4, 4] },
    soft: { A: [0, 2, 3, 0, 5, 3, 4, 0], B: [3, 0, 2, 5, 3, 4, 0, 0], C: [5, 4, 3, 2, 3, 4, 0, 0] },
    minor1: { A: [0, 5, 2, 6, 0, 5, 3, 4], B: [5, 3, 0, 4, 5, 6, 0, 0], C: [3, 6, 2, 5, 3, 4, 4, 4] },
    minor2: { A: [0, 6, 5, 6, 0, 6, 5, 4], B: [0, 3, 5, 6, 0, 3, 4, 4], C: [5, 6, 4, 0, 5, 6, 4, 4] },
    dark: { A: [0, 0, 1, 1, 0, 0, 5, 4], B: [0, 5, 1, 0, 3, 1, 0, 0], C: [0, 1, 0, 1, 4, 1, 0, 0] },
    still: { A: [0, 0, 5, 5, 3, 3, 4, 4], B: [0, 5, 3, 4, 0, 5, 6, 4], C: [3, 3, 0, 0, 5, 5, 4, 4] }
  };
  const FORM = {
    long: ['A:apb', 'A:lpab', 'A:lcpabd', 'B:lcpabd', 'A:lpabd', 'C:apb', 'B:lcpabd', 'A:lcpabd'],
    calm: ['A:apb', 'A:lpab', 'B:lpab', 'A:lcpab', 'C:apb', 'B:lcpab', 'A:lcpab'],
    fight: ['A:lpabD', 'A:lcpabD', 'B:lcpabD', 'A:lpabD', 'C:lpbD', 'B:lcpabD', 'A:lcpabD'],
    boss: ['A:lpabD', 'B:lcpabD', 'A:lcpabD', 'C:lpb', 'B:lcpabD', 'A:lcpabD', 'C:lcpabD'],
    sparse: ['A:pb', 'A:lpab', 'B:lpb', 'A:lpab', 'C:pa', 'B:lpab']
  };
  const spec = (key, mode, bpm, prog, o) => Object.assign({ key, mode, bpm, secs: (pr => ({ A: { p: pr.A, motif: true }, B: { p: pr.B }, C: { p: pr.C, sparse: true } }))(typeof prog === 'string' ? PR[prog] : Object.assign({}, PR[prog.base || 'major1'], prog)), form: FORM.long }, o);

  const SPECS = {
    /* each place has its own key, tempo, band and a signature phrase (motif) */
    village: spec('C', 'major', 112, { A: [0, 4, 5, 3, 0, 4, 3, 4] }, { mood: 'peaceful', arp: 'pick', bassPat: 'groove', drums: 'pop', drumVol: 0.42, rev: 0.2, dense: 0.55, inst: { lead: 'flute', ctr: 'piano', arp: 'guitar', bass: 'pickbass', pad: 'strings' }, vol: { lead: 1.05, arp: 1.1, pad: 0.7 }, motif: { r: [2, 2, 2, 2], iv: [2, -1, 2], o: 4 }, hook: { A: ['E5 - G5 - A5 G5 E5 C5', 'D5 - D5 E5 D5 - B4 -', 'C5 - E5 - A5 - G5 E5', 'F5 - E5 C5 D5 - C5 -', 'E5 - G5 - C6 - B5 G5', 'A5 - G5 - D5 - B4 D5', 'A5 - G5 F5 E5 - C5 D5', 'D5 - - - B4 - D5 -'], B: ['A5 - C6 - B5 A5 G5 -', 'F5 - A5 - G5 F5 E5 -', 'E5 - G5 - E5 - D5 C5', 'D5 - G5 - B5 - A5 G5', 'A5 - C6 - E6 - D6 C6', 'C6 - A5 - F5 - A5 C6', 'B5 - - A5 G5 - D5 -', 'C6 - - - G5 - E5 C5'] }}),
    home: spec('G', 'major', 72, 'soft', { mood: 'cozy', arp: 'pick', bassPat: 'half', drums: 'none', form: FORM.calm, rev: 0.34, dense: 0.3, ext: [6], inst: { lead: 'piano', ctr: 'flute', arp: 'guitar', bass: 'pickbass' }, vol: { lead: 0.95, arp: 0.9 }, motif: { r: [4, 2, 2], iv: [-1, -1], o: 6 } }),
    wilds: spec('D', 'minor', 60, 'still', { mood: 'eerie', arp: 'bell', bassPat: 'pedal', drums: 'none', form: FORM.calm, rev: 0.55, echo: 0.35, dense: 0.2, loM: 60, hiM: 79, inst: { pad: 'glass', lead: 'cello', arp: 'piano', bass: 'pickbass' }, ext: [6], vol: { lead: 0.9, arp: 0.8 }, motif: { r: [6, 2], iv: [-1], o: 5 } }),
    ruins: spec('E', 'minor', 66, 'minor1', { mood: 'somber', arp: 'sparse', bassPat: 'half', drums: 'sparse', drumVol: 0.3, form: FORM.calm, rev: 0.5, echo: 0.2, dense: 0.25, loM: 60, hiM: 79, inst: { lead: 'cello', arp: 'piano', pad: 'choir', ctr: 'horn', bass: 'pickbass' }, vol: { lead: 1 }, motif: { r: [4, 4], iv: [4], o: 2 } }),
    dungeon: spec('C', 'phrygian', 54, 'dark', { mood: 'creepy', arp: 'bell', bassPat: 'pedal', drums: 'heart', drumVol: 0.45, form: FORM.sparse, rev: 0.6, echo: 0.35, dense: 0.1, loM: 66, hiM: 86, inst: { pad: 'strings', arp: 'piano', lead: 'cello', bass: 'pickbass' }, vol: { lead: 0.9, pad: 0.8, arp: 0.8 }, motif: { r: [2, 2, 2, 2], iv: [0, 0, -1], o: 4 } }),
    library: spec('A', 'harmonic', 76, 'minor1', { mood: 'creepy', arp: 'wave', bassPat: 'walk', drums: 'hats', drumVol: 0.25, form: FORM.calm, rev: 0.3, dense: 0.55, inst: { lead: 'piano', ctr: 'harpsi', arp: 'harpsi', pad: 'organ', bass: 'pickbass' }, vol: { pad: 0.7, arp: 0.8 }, motif: { r: [1, 1, 2, 1, 1, 2], iv: [1, 1, -2, 1, 1], o: 2 } }),
    forest: spec('D', 'dorian', 124, { base: 'major2', A: [0, 6, 3, 0, 0, 2, 6, 3] }, { mood: 'adventurous', arp: 'strum', bassPat: 'drive8', drums: 'tribal', drumVol: 0.55, rev: 0.22, dense: 0.7, inst: { lead: 'steel', ctr: 'flute', arp: 'guitar', bass: 'pickbass', pad: 'strings' }, vol: { lead: 1.05, arp: 0.9, pad: 0.6 }, motif: { r: [2, 1, 1, 2, 2], iv: [2, -1, 1, -2], o: 3 }, hook: { A: ['A5 - F5 A5 D6 - C6 A5', 'G5 - E5 G5 C6 - A5 G5', 'D5 - G5 - B5 - A5 G5', 'F5 - A5 - D6 - - -', 'A5 - D6 - E6 - F6 E6', 'D6 - C6 A5 F5 - A5 C6', 'G5 - A5 G5 E5 - G5 C6', 'B5 - A5 G5 D5 - - -'] }}),
    lake: spec('F', 'major', 62, 'soft', { mood: 'melancholy', arp: 'pick', bassPat: 'half', drums: 'none', form: FORM.calm, rev: 0.45, echo: 0.2, dense: 0.35, ext: [6], inst: { lead: 'piano', ctr: 'flute', arp: 'guitar', bass: 'pickbass' }, motif: { r: [4, 2, 2], iv: [2, -1], o: 5 } }),
    heath: spec('E', 'dorian', 90, 'soft', { mood: 'windswept', arp: 'strum', bassPat: 'half', drums: 'pop', drumVol: 0.35, rev: 0.4, dense: 0.45, loM: 66, hiM: 88, inst: { lead: 'steel', ctr: 'flute', arp: 'guitar', bass: 'pickbass' }, vol: { lead: 1, arp: 0.9 }, motif: { r: [4, 4], iv: [4], o: 3 } }),
    coast: spec('Bb', 'major', 96, 'major2', { mood: 'peaceful', meter: 6, arp: 'strum', bassPat: 'half', drums: 'waltz', drumVol: 0.3, rev: 0.28, dense: 0.5, inst: { lead: 'accordion', ctr: 'whistle', arp: 'guitar', bass: 'pickbass' }, motif: { r: [2, 1, 3], iv: [1, -1], o: 4 } }),
    seacave: spec('Ab', 'phrygian', 56, 'dark', { mood: 'creepy', arp: 'bell', bassPat: 'pedal', drums: 'heart', drumVol: 0.4, form: FORM.sparse, rev: 0.65, echo: 0.4, dense: 0.1, loM: 64, hiM: 84, inst: { pad: 'choir', arp: 'piano', lead: 'cello', bass: 'pickbass' }, vol: { lead: 0.9, arp: 0.8 }, motif: { r: [2, 6], iv: [-1], o: 5 } }),
    ash: spec('F#', 'minor', 80, 'minor1', { mood: 'determined', arp: 'chug', bassPat: 'rock', drums: 'rock', drumVol: 0.6, rev: 0.3, dense: 0.4, inst: { lead: 'eguitar', ctr: 'cello', arp: 'chug', pad: 'choir', bass: 'pickbass' }, vol: { lead: 0.9, ctr: 0.9, arp: 0.8 }, motif: { r: [2, 2, 4], iv: [0, 2], o: 3 } }),
    aurelis: spec('C', 'lydian', 66, 'still', { mood: 'eerie', arp: 'wave', bassPat: 'pedal', drums: 'none', form: FORM.calm, rev: 0.6, echo: 0.3, dense: 0.25, loM: 67, hiM: 91, inst: { lead: 'piano', pad: 'choir', arp: 'kalimba', ctr: 'glass', bass: 'pickbass' }, ext: [6], vol: { lead: 0.9 }, motif: { r: [4, 2, 2], iv: [1, 1], o: 5 } }),
    forge: spec('C#', 'phrygian', 112, 'minor2', { mood: 'intense', arp: 'chug', bassPat: 'drive8', drums: 'rockfast', drumVol: 0.62, form: FORM.fight, rev: 0.2, dense: 0.6, inst: { lead: 'eguitar', ctr: 'cello', arp: 'chug', bass: 'pickbass' }, vol: { lead: 0.9, ctr: 0.9, arp: 0.8 }, motif: { r: [2, 2, 2, 2], iv: [0, 0, 3], o: 2 } }),
    tavern: spec('D', 'mixo', 152, 'major2', { mood: 'lively', meter: 6, arp: 'strum', bassPat: 'half', drums: 'jig', drumVol: 0.5, rev: 0.12, dense: 0.85, inst: { lead: 'fiddle', ctr: 'accordion', arp: 'guitar', pad: 'organ', bass: 'pickbass' }, vol: { pad: 0.5, ctr: 1.1, lead: 0.9, arp: 1 }, motif: { r: [1, 1, 1, 3], iv: [1, 1, -3], o: 4 } }),
    lighthouse: spec('Eb', 'dorian', 68, 'soft', { mood: 'lonely', arp: 'pick', bassPat: 'pedal', drums: 'none', form: FORM.calm, rev: 0.55, echo: 0.3, dense: 0.2, loM: 62, hiM: 84, inst: { lead: 'piano', pad: 'glass', arp: 'guitar', bass: 'pickbass' }, ext: [6], motif: { r: [6, 2], iv: [3], o: 3 } }),
    belfry: spec('B', 'minor', 72, 'still', { mood: 'tolling', arp: 'bell', bassPat: 'half', drums: 'heart', drumVol: 0.35, form: FORM.calm, rev: 0.6, echo: 0.3, dense: 0.2, inst: { lead: 'bell', pad: 'choir', arp: 'bell', ctr: 'organ' }, vol: { lead: 0.9, pad: 0.9 }, motif: { r: [2, 2, 2, 2], iv: [-1, -1, -1], o: 7 } }),
    battle: spec('A', 'minor', 150, 'minor2', { mood: 'intense', arp: 'chug', bassPat: 'drive8', drums: 'rock', drumVol: 0.62, form: FORM.fight, rev: 0.18, dense: 0.75, inst: { lead: 'eguitar', ctr: 'cello', arp: 'chug', bass: 'pickbass', pad: 'strings' }, vol: { lead: 0.85, ctr: 0.7, arp: 0.8, pad: 0.8 }, motif: { r: [1, 1, 2, 2, 2], iv: [0, 0, 2, -1], o: 4 }, hook: { A: ['A5 - C6 - B5 A5 E5 -', 'G5 - B5 - A5 G5 D5 -', 'F5 - A5 - G5 F5 C5 -', 'G5 - A5 - B5 - D6 -', 'E6 - C6 - A5 - C6 E6', 'D6 - B5 - G5 - B5 D6', 'C6 - A5 - F5 - A5 C6', 'B5 - G5 B5 E6 - - -'] }}),
    battle_sea: spec('D', 'dorian', 144, 'minor2', { mood: 'intense', arp: 'chug', bassPat: 'rock', drums: 'rockfast', drumVol: 0.62, form: FORM.fight, rev: 0.25, dense: 0.75, inst: { lead: 'fiddle', ctr: 'eguitar', arp: 'chug', bass: 'pickbass' }, vol: { lead: 0.9, ctr: 0.6, arp: 0.8 }, motif: { r: [2, 1, 1, 2, 2], iv: [2, 0, -1, -2], o: 4 } }),
    battle_ash: spec('E', 'phrygian', 156, 'minor2', { mood: 'grim', arp: 'chug', bassPat: 'drive8', drums: 'rockfast', drumVol: 0.65, form: FORM.fight, rev: 0.2, dense: 0.7, inst: { lead: 'eguitar', ctr: 'horn', arp: 'chug', pad: 'choir', bass: 'pickbass' }, vol: { lead: 0.9, ctr: 0.6, arp: 0.85 }, motif: { r: [2, 2, 2, 2], iv: [0, 1, -1], o: 3 } }),
    boss: spec('E', 'phrygian', 160, 'dark', { mood: 'boss', arp: 'chug', bassPat: 'drive8', drums: 'rockfast', drumVol: 0.72, form: FORM.boss, rev: 0.22, dense: 0.7, leap: 0.3, inst: { lead: 'eguitar', ctr: 'horn', arp: 'chug', pad: 'choir', bass: 'pickbass' }, vol: { lead: 0.95, ctr: 0.65, pad: 1.1, arp: 0.9 }, motif: { r: [2, 2, 4], iv: [1, -3], o: 4 }, hook: { A: ['E5 - E5 G5 - E5 B5 -', 'G5 - E5 G5 B5 - A5 G5', 'A5 - F5 A5 C6 - B5 A5', 'C6 - A5 - F5 - - -', 'E6 - D6 B5 G5 - B5 D6', 'E6 - - F6 E6 - B5 -', 'C6 - E6 - D6 - C6 B5', 'B5 - A5 - G5 - F5 -'] }}),
    boss_deep: spec('Bb', 'minor', 148, 'minor2', { mood: 'boss', arp: 'chug', bassPat: 'rock', drums: 'stomp', drumVol: 0.7, form: FORM.boss, rev: 0.35, echo: 0.2, dense: 0.7, leap: 0.3, inst: { lead: 'eguitar', ctr: 'cello', arp: 'chug', pad: 'choir', bass: 'pickbass' }, vol: { lead: 0.95, pad: 1.1, arp: 0.9 }, motif: { r: [1, 1, 1, 1, 4], iv: [1, 1, 1, -4], o: 3 } }),
    boss_ink: spec('D', 'harmonic', 152, 'minor1', { mood: 'boss', meter: 6, arp: 'broken', bassPat: 'half', drums: 'waltz', drumVol: 0.6, form: FORM.boss, rev: 0.22, dense: 0.8, leap: 0.25, inst: { lead: 'piano', ctr: 'harpsi', arp: 'guitar', pad: 'organ', bass: 'pickbass' }, vol: { lead: 1.1, pad: 0.8 }, motif: { r: [2, 1, 3], iv: [2, -1], o: 4 } }),
    boss_comic: spec('C', 'major', 156, 'major2', { mood: 'silly', arp: 'strum', bassPat: 'walk', drums: 'pop', drumVol: 0.62, form: FORM.boss, rev: 0.15, dense: 0.8, inst: { lead: 'whistle', ctr: 'accordion', arp: 'steel', pad: 'organ', bass: 'pickbass' }, vol: { pad: 0.6, ctr: 0.8 }, motif: { r: [2, 2, 2, 2], iv: [1, 1, -2], o: 4 } }),
    finalboss: spec('A', 'harmonic', 164, { base: 'minor2', A: [0, 5, 3, 4, 0, 2, 5, 4], B: [0, 3, 5, 4, 0, 3, 4, 4], C: [5, 3, 2, 0, 5, 3, 4, 4] }, { mood: 'finale', arp: 'chug', bassPat: 'drive8', drums: 'ride', drumVol: 0.75, form: FORM.boss, rev: 0.3, echo: 0.15, dense: 0.8, leap: 0.3, inst: { lead: 'eguitar', ctr: 'horn', arp: 'chug', pad: 'choir', bass: 'pickbass' }, vol: { lead: 1, ctr: 0.7, pad: 1.3, arp: 0.9 }, motif: { r: [2, 2, 4], iv: [2, 2], o: 4 }, hook: { A: ['E6 - A5 C6 E6 - D6 C6', 'C6 - F5 A5 C6 - B5 A5', 'A5 - D6 - F6 - E6 D6', 'E6 - - D6 B5 - G#5 B5', 'E6 - A5 C6 E6 - F6 E6', 'D6 - E6 - G6 - E6 C6', 'A5 - C6 - F6 - E6 C6', 'B5 - G#5 - E5 - G#5 B5'] }})
  };

  const R8 = [[2, 2, 2, 2], [3, 1, 2, 2], [2, 2, 3, 1], [4, 2, 2], [2, 1, 1, 2, 2], [1, 1, 2, 4], [2, 2, 4], [3, 1, 4], [2, 1, 1, 4], [4, 4], [6, 2], [1, 1, 1, 1, 2, 2], [2, 2, 1, 1, 2], [1, 1, 2, 2, 2]];
  const R6 = [[3, 3], [2, 1, 3], [1, 2, 3], [2, 2, 2], [1, 1, 1, 3], [3, 2, 1], [6], [3, 1, 1, 1], [1, 1, 1, 1, 1, 1], [2, 1, 2, 1]];
  const C8 = [[4, 2, 2], [6, 2], [4, 4], [2, 2, 4]], C6 = [[3, 3], [6], [4, 2]];
  const S8 = [[4, 4], [6, 2], [8], [4, 2, 2]], S6 = [[6], [3, 3], [4, 2]];
  const BASS = {
    half: m => ({ 8: [m.r, '-', '-', '-', m.f, '-', '-', '-'], 6: [m.r, '-', '-', m.f, '-', '-'] }),
    walk: m => ({ 8: [m.r, '-', m.t, '-', m.f, '-', m.t, '-'], 6: [m.r, '-', m.t, '-', m.f, '-'] }),
    pulse: m => ({ 8: [m.r, m.r, m.o, m.r, m.r, m.r, m.o, m.r], 6: [m.r, '-', m.f, m.r, '-', m.f] }),
    rock: m => ({ 8: [m.r, '.', m.r, m.r, '.', m.r, m.o, m.f], 6: [m.r, '.', m.r, m.f, '.', m.o] }),
    drive8: m => ({ 8: [m.r, m.r, m.o, m.r, m.f, m.r, m.o, m.t], 6: [m.r, m.r, m.o, m.f, m.r, m.t] }),
    groove: m => ({ 8: [m.r, '.', '.', m.r, '.', m.t, m.f, '.'], 6: [m.r, '.', m.t, m.f, '.', m.t] }),
    pedal: m => ({ 8: [m.r, '-', '-', '-', '-', '-', '-', '-'], 6: [m.r, '-', '-', '-', '-', '-'] })
  };
  const N = null;
  const ARP = {
    up: { 8: [0, 1, 2, 3, 2, 1, 2, 1], 6: [0, 1, 2, 3, 2, 1] }, broken: { 8: [0, 2, 1, 2, 0, 2, 1, 2], 6: [0, 2, 1, 2, 1, 2] },
    wave: { 8: [0, 1, 2, 1, 3, 2, 1, 2], 6: [0, 1, 2, 1, 2, 1] }, sparse: { 8: [0, N, 2, N, 1, N, 2, N], 6: [0, N, 2, N, 1, N] },
    bell: { 8: [0, N, N, 2, N, 1, N, N], 6: [0, N, N, 2, N, N] },
    gallop: { 8: [0, N, 1, 2, 0, N, 1, 2], 6: [0, 1, 2, 0, 1, 2] },
    strum: { 8: [[0, 1, 2], N, [1, 2], N, [0, 1, 2], N, [1, 2], [2]], 6: [[0, 1, 2], N, [1, 2], [0, 1, 2], N, [1, 2]] },
    pick: { 8: [0, 2, 1, 2, 3, 2, 1, 2], 6: [0, 2, 1, 3, 1, 2] },
    chug: { 8: ['P', 'P', N, 'P', 'P', N, 'P', 'P'], 6: ['P', 'P', N, 'P', 'P', N] },
    power: { 8: ['P', N, N, N, 'P', N, N, 'P'], 6: ['P', N, N, 'P', N, N] }
  };
  const DRUM = {
    none: { 8: null, 6: null }, soft: { 8: 'k . . . s . . .', 6: 'k . . . . h' }, folk: { 8: 'k . h . s . h .', 6: 'k . h s . h' },
    march: { 8: 'k . h . s . h h', 6: 'k . h s . h' }, drive: { 8: 'k . h k s . h .', 6: 'k . h s . h' }, boss: { 8: 'k k s . k k s h', 6: 'k . s k . s' },
    sparse: { 8: 'k . . . . . . .', 6: 'k . . . . .' }, hats: { 8: 'h . . . h . . .', 6: 'h . . h . .' }, heart: { 8: 'k . . k . . . .', 6: 'k . . k . .' },
    waltz: { 8: 'k . . s . h . .', 6: 'k . . s . h' }, forge: { 8: 'k . a . s a a .', 6: 'k . a s . a' }, jig: { 8: 'k . h s . h . .', 6: 'k . h s . h' },
    pop: { 8: 'k h s h k h s h', 6: 'k h h s h h' }, rock: { 8: 'k h s h k k s o', 6: 'k h h s h o' }, rockfast: { 8: 'k h s k k h s h', 6: 'k h s k h s' },
    stomp: { 8: 'k . s . k k s .', 6: 'k . s k . s' }, ride: { 8: 'k r s r k r s r', 6: 'k r s k r s' }, tribal: { 8: 'k t . t k . T t', 6: 'k t . T . t' }
  };

  function compile(name, S) {
    const rng = rngOf(name), meter = S.meter || 8, SC = MODES[S.mode], base = 60 + KEY[S.key];
    const dm = d => base + SC[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
    const pick = a => a[Math.floor(rng() * a.length)];
    const loM = S.loM ?? 64, hiM = S.hiM ?? 83;
    let lo = -7; while (dm(lo) < loM) lo++;
    let hi = lo; while (dm(hi + 1) <= hiM) hi++;
    const dense = S.dense ?? 0.5, leap = S.leap ?? 0.15, ext = S.ext || [];
    const T = {
      gen: true, bpm: S.bpm, mood: S.mood, echo: S.echo || 0, rev: S.rev ?? 0.25, meter, drumVol: S.drumVol ?? 0.45, vol: S.vol || {},
      inst: Object.assign({ lead: 'flute', ctr: 'harp', arp: 'harp', pad: 'strings', bass: 'bass' }, S.inst),
      lead: [], ctr: [], arp: [], pad: [], bass: [], drums: []
    };
    const chordsOf = e => Array.isArray(e) ? [[e[0], meter / 2], [e[1], meter / 2]] : [[e, meter]];
    const firstChord = (p, b) => { const e = p[b]; return Array.isArray(e) ? e[0] : e; };
    const tones = r => [r, r + 2, r + 4];
    const snap = (d, cd, avoid) => {
      let best = d, bd = 99;
      for (const c of cd) for (let k = -4; k <= 4; k++) { const cand = ((c % 7) + 7) % 7 + 7 * k; if (cand === avoid || cand < lo || cand > hi) continue; const dist = Math.abs(cand - d) + (cand < d ? 0.01 : 0); if (dist < bd) { bd = dist; best = cand; } }
      return best;
    };
    const clampD = d => { if (d > hi) d = 2 * hi - d; if (d < lo) d = 2 * lo - d; return Math.max(lo, Math.min(hi, d)); };
    const cell = kind => {
      const pool = kind === 'cad' ? (meter === 6 ? C6 : C8) : kind === 'sparse' ? (meter === 6 ? S6 : S8) : (meter === 6 ? R6 : R8);
      const f = kind ? pool : pool.filter(c => dense < 0.4 ? c.length <= 3 : dense > 0.7 ? c.length >= 3 : true);
      return pick(f.length ? f : pool);
    };
    const ivs = (n, d0) => {
      const out = []; let dir = d0 || (rng() < 0.5 ? 1 : -1), forced = 0;
      for (let j = 0; j < n; j++) {
        if (forced) { out.push(forced); forced = 0; continue; }
        const r = rng();
        if (r < leap) { const sz = 2 + Math.floor(rng() * 3); const s = rng() < 0.5 ? 1 : -1; out.push(s * sz); forced = -s; dir = -s; }
        else if (r < leap + 0.03) out.push(0);
        else { if (rng() < 0.3) dir = -dir; out.push(dir); }
      }
      return out;
    };
    const strong = pos => pos % (meter === 6 ? 3 : 4) === 0;
    const realize = (cd, cl, iv, start) => {
      let d = clampD(snap(start, cd)), pos = 0; const notes = [];
      cl.forEach((len, j) => {
        if (j > 0) { const pv = d; d = clampD(d + iv[j - 1]); if (strong(pos)) d = clampD(snap(d, cd, pv)); else if (d === pv && iv[j - 1] !== 0) d = clampD(d + (rng() < 0.5 ? 1 : -1)); }
        notes.push({ pos, len, d }); pos += len;
      });
      return notes;
    };
    const melody = sec => {
      const p = sec.p, nb = p.length, out = [];
      let prev = Math.round((lo + hi) / 2) - 1, cl0 = null;
      for (let pi = 0; pi * 4 < nb; pi++) {
        const b0 = pi * 4, last = b0 + 4 >= nb, kind = sec.sparse ? 'sparse' : null;
        const cd = b => tones(firstChord(p, Math.min(b, nb - 1)));
        const c0 = (cl0 && rng() < 0.5) ? cl0 : cell(kind); cl0 = c0;
        const mo = S.motif && sec.motif ? S.motif : null;
        const c0m = mo ? mo.r : c0, i0 = mo ? mo.iv : ivs(c0.length - 1, 1);
        const m0 = realize(cd(b0), c0m, i0, mo && pi === 0 ? lo + mo.o : prev);
        const c1 = cell(kind), m1 = realize(cd(b0 + 1), c1, ivs(c1.length - 1, -1), m0[m0.length - 1].d - 1);
        const shift = firstChord(p, Math.min(b0 + 2, nb - 1)) - firstChord(p, b0);
        const m2 = realize(cd(b0 + 2), c0m, i0, m0[0].d + shift);
        const cc = cell('cad'); let target = snap(m2[m2.length - 1].d, cd(b0 + 3));
        if (last && firstChord(p, nb - 1) === 0) target = snap(m2[m2.length - 1].d, [0]);
        target = clampD(target);
        const n = cc.length; let sg = rng() < 0.6 ? 1 : -1; if (target + sg * (n - 1) > hi) sg = -1; if (target + sg * (n - 1) < lo) sg = 1; const from = target + sg * (n - 1);
        const m3 = cc.map((len, j) => ({ pos: cc.slice(0, j).reduce((a, b) => a + b, 0), len, d: j === n - 1 ? target : Math.round(from + (target - from) * j / Math.max(1, n - 1)) }));
        [m0, m1, m2, m3].forEach((m, k) => { if (b0 + k < nb) out[b0 + k] = { notes: m, breath: k === 1 || (k === 3 && !last) }; });
        prev = target;
      }
      return out;
    };
    const barTokens = (b, key) => {
      const arr = Array(meter).fill('.');
      b.notes.forEach((n, j) => {
        const isLast = j === b.notes.length - 1; let len = n.len;
        if (key === 'lead' && isLast && b.breath && len >= 2) len -= 1;
        if (key === 'ctr' && n.len < 3) return;
        const dd = key === 'ctr' ? n.d - 2 : n.d;
        arr[n.pos] = tokOf(dm(dd)); for (let s = 1; s < len && n.pos + s < meter; s++) arr[n.pos + s] = '-';
      });
      return arr;
    };
    const hookBar = str => { const a = str.trim().split(/\s+/); while (a.length < meter) a.push('.'); return a.slice(0, meter); };
    const padVoice = (degs, prev) => {
      const pcs = degs.map(dm), cands = pcs.map(m => { const o = []; for (let x = m % 12 + 12 * 3; x <= 74; x += 12) if (x >= 50) o.push(x); return o; });
      let best = null, bs = 1e9;
      const rec = (i, cur) => {
        if (i === cands.length) {
          const s = [...cur].sort((a, b) => a - b); let cost = 0;
          for (let k = 0; k < s.length; k++) cost += prev ? Math.abs(s[k] - prev[Math.min(k, prev.length - 1)]) : Math.abs(s[k] - (54 + k * 4));
          for (let k = 1; k < s.length; k++) if (s[k] - s[k - 1] < 3) cost += 12;
          if (cost < bs) { bs = cost; best = s; } return;
        }
        for (const c of cands[i]) rec(i + 1, cur.concat(c));
      };
      rec(0, []); return best;
    };
    const cache = {}; let padPrev = null, lastPad = null;
    const dr = DRUM[S.drums || 'none'][meter];
    for (const ft of S.form) {
      const [sk, ly] = ft.split(':'), sec = S.secs[sk], nb = sec.p.length, L = c => ly.includes(c);
      const mel = cache[sk] || (cache[sk] = melody(sec));
      for (let b = 0; b < nb; b++) {
        const spans = chordsOf(sec.p[b]);
        const hk = S.hook && S.hook[sk];
        T.lead.push(...(L('l') ? (hk ? hookBar(hk[b]) : barTokens(mel[b], 'lead')) : Array(meter).fill('.')));
        T.ctr.push(...(L('c') && !hk ? barTokens(mel[b], 'ctr') : Array(meter).fill('.')));
        for (const [r, len] of spans) {
          const degs = tones(r), key = r + '|' + len;
          if (L('p')) {
            const pv = padVoice(degs.concat(ext.map(e => r + e)), padPrev); padPrev = pv;
            if (lastPad === r && b > 0 && T.pad[T.pad.length - 1] !== '.') T.pad.push(...Array(len).fill('-'));
            else T.pad.push(pv.map(tokOf).join('+'), ...Array(len - 1).fill('-'));
            lastPad = r;
          } else { T.pad.push(...Array(len).fill('.')); lastPad = null; }
          if (L('b')) {
            const rb = 36 + (((dm(r) % 12) + 12) % 12), up = d => rb + ((dm(r + d) - dm(r)) % 12 + 12) % 12;
            const m = { r: tokOf(rb), f: tokOf(up(4)), t: tokOf(up(2)), o: tokOf(rb + 12) };
            T.bass.push(...BASS[S.bassPat || 'half'](m)[meter].slice(0, len));
          } else T.bass.push(...Array(len).fill('.'));
          if (L('a')) {
            const x = pcs => pcs.map(m => m + 12 * Math.ceil((60 - m) / 12)).sort((a, c) => a - c);
            const a = x(degs.map(dm)), tn = [a[0], a[1], a[2], a[0] + 12], pr = 45 + ((((dm(r) % 12) - 45) % 12) + 12) % 12, pw = [pr, pr + 7, pr + 12].map(tokOf).join('+');
            T.arp.push(...ARP[S.arp || 'up'][meter].slice(0, len).map(i => i === null ? '.' : i === 'P' ? pw : Array.isArray(i) ? i.map(x => tokOf(tn[x])).join('+') : tokOf(tn[i])));
          } else T.arp.push(...Array(len).fill('.'));
        }
        if (dr && (L('d') || L('D'))) {
          const pat = seq(dr).slice();
          if (L('D') && b === nb - 1 && ['drive', 'boss', 'folk', 'march', 'forge'].includes(S.drums)) { pat[meter - 2] = 's'; pat[meter - 1] = 's'; }
          if (L('D') && ['rock', 'rockfast', 'stomp', 'ride', 'tribal', 'pop'].includes(S.drums)) { if (b === nb - 1) { pat[meter - 3] = 's'; pat[meter - 2] = 't'; pat[meter - 1] = 'T'; } if (b === 0) pat[0] = 'c'; }
          T.drums.push(...pat);
        } else T.drums.push(...Array(meter).fill('.'));
      }
    }
    if (!T.drums.some(t => t !== '.')) delete T.drums;
    return T;
  }
  for (const k in SPECS) TRACKS[k] = compile(k, SPECS[k]);

  /* the title theme gets a string pad under its hand-written lines */
  (function () {
    const ch = ['A3+C4+E4', 'F3+A3+C4', 'C4+E4+G4', 'G3+B3+D4', 'A3+C4+E4', 'F3+A3+C4', 'E3+G#3+B3', 'E3+G#3+B3', 'F3+A3+C4', 'G3+B3+D4', 'E3+G#3+B3', 'A3+C4+E4', 'D3+F3+A3', 'G3+B3+D4', 'C4+E4+G4', 'E3+G#3+B3'];
    TRACKS.title.pad = bars(...ch.map(c => c + ' - - - - - - -'));
    TRACKS.title.vol = { pad: 0.9, lead: 0.9 }; TRACKS.title.rev = 0.3;
    TRACKS.victory.inst = { lead: 'reed', harm: 'harp' }; TRACKS.victory.vol = { lead: 0.8 };
    TRACKS.defeat.rev = 0.4; TRACKS.ending.rev = 0.4; TRACKS.ending.vol = { lead: 0.9 };
    ['title', 'victory', 'defeat', 'ending'].forEach(k => { TRACKS[k].legacy = true; });
  })();

  /* ======================================================== map & battle tracks */
  const MAP_TRACKS = { fileford: 'village', meadow: 'wilds', slantmere: 'library', glasswood: 'forest', castlemarch: 'ruins', bastion: 'heath', mirrorkeep: 'aurelis', mirrorkeep_throne: 'forge',
    fileford_inn: 'tavern', slantmere_inn: 'tavern', castlemarch_inn: 'tavern', fileford_longhouse: 'home', fileford_muster: 'home', slantmere_muster: 'home', castlemarch_muster: 'home', castlemarch_keep: 'belfry', meadow_mill: 'lake', slantmere_cathedral: 'belfry' };
  const BATTLE_TRACKS = {};

  /* ======================================================== the engine */
  let ctx = null, out = null, current = null, nextTime = 0, step = 0, pass = 0, timer = null, delay = null, revWet = null, revIn = null;
  const LEVELS = { off: 0, low: 0.35, medium: 0.6, high: 0.9 };
  const DEF = { lead: 0.11, ctr: 0.05, arp: 0.075, pad: 0.02, harm: 0.07, bass: 0.05 };

  function build(c) {      /* master chain + reverb bus for a given context */
    const o = c.createGain(); o.gain.value = 0;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500; lp.Q.value = 0.4;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
    o.connect(lp).connect(comp).connect(c.destination);
    const d = c.createDelay(1), fb = c.createGain(); fb.gain.value = 0.3;
    const dw = c.createGain(); dw.gain.value = 0.3; d.connect(fb).connect(d); d.connect(dw).connect(o); d._wet = dw;
    const len = Math.floor(c.sampleRate * 2.2), buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const dd = buf.getChannelData(ch); for (let i = 0; i < len; i++) dd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    const conv = c.createConvolver(); conv.buffer = buf;
    const ri = c.createGain(), rw = c.createGain(); rw.gain.value = 0.25;
    ri.connect(conv); conv.connect(rw); rw.connect(o);
    return { o, d, ri, rw };
  }
  function ensure() {
    if (ctx) return true;
    ctx = GR.Audio.context && GR.Audio.context();
    if (!ctx) return false;
    const b = build(ctx); out = b.o; delay = b.d; revIn = b.ri; revWet = b.rw;
    return true;
  }

  /* ---- instruments: (t, dur, freq, vol, echo) */
  const lpf = (f, q) => { const n = ctx.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = f; n.Q.value = q || 0.5; return n; };
  const osc = (type, f, t, end) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.start(t); o.stop(end); return o; };
  const wire = (g, rev, echo) => { g.connect(out); if (rev) g.connect(revIn); if (echo) g.connect(delay); };
  function adsr(g, t, dur, a, peak, sus, rel) {
    const t1 = t + a, t2 = Math.max(t1 + 0.01, t + dur * 0.5), t3 = Math.max(t2 + 0.01, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t1);
    g.gain.linearRampToValueAtTime(peak * sus, t2); g.gain.setValueAtTime(peak * sus, t3);
    g.gain.exponentialRampToValueAtTime(0.0001, t3 + rel); return t3 + rel;
  }
  function vib(o, f, t, dur, depth) {
    const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.2;
    lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * depth, t + Math.min(0.45, dur)); l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + 0.3);
  }
  const ksCache = {};
  function ksBuf(f, kind) {      /* Karplus-Strong plucked string, cached per pitch */
    const sr = ctx.sampleRate, N = Math.max(2, Math.round(sr / f)), key = sr + ':' + N + kind;
    if (ksCache[key]) return ksCache[key];
    const len = Math.floor(sr * 1.8), b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0), ring = new Float32Array(N);
    let seed = N * 7919 + 13, mx = 0;
    for (let i = 0; i < N; i++) { seed = (seed * 16807) % 2147483647; ring[i] = seed / 2147483647 * 2 - 1; }
    for (let k = 0; k < (kind === 's' ? 1 : 3); k++) for (let i = N - 1; i > 0; i--) ring[i] = (ring[i] + ring[i - 1]) * 0.5;
    for (let i = 0; i < N; i++) mx = Math.max(mx, Math.abs(ring[i])); for (let i = 0; i < N; i++) ring[i] /= mx || 1;
    const dec = kind === 's' ? 0.9972 : 0.9958; let p = 0;
    for (let i = 0; i < len; i++) { const q = (p + 1) % N; d[i] = ring[p]; ring[p] = dec * 0.5 * (ring[p] + ring[q]); p = q; }
    return (ksCache[key] = b);
  }
  let distC = null;
  function distCurve() { if (!distC) { distC = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; distC[i] = Math.tanh(3 * x) * 0.8; } } return distC; }
  const INST = {
    flute(t, dur, f, v, echo) {
      const g = ctx.createGain(), end = adsr(g, t, dur, 0.06, v, 0.85, 0.12), fl = lpf(3200);
      const a = osc('triangle', f, t, end + 0.02), b = osc('sine', f * 2, t, end + 0.02), bg = ctx.createGain(); bg.gain.value = 0.14;
      vib(a, f, t, dur, 0.006); a.connect(fl); b.connect(bg).connect(fl); fl.connect(g); wire(g, 1, echo);
    },
    harp(t, dur, f, v, echo, short) {
      const g = ctx.createGain(), fl = lpf(short ? 2600 : 3800), len = short ? 0.45 : Math.min(1.7, 0.6 + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
      const a = osc('sine', f, t, t + len + 0.05), b = osc('triangle', f * 2, t, t + len + 0.05), bg = ctx.createGain(); bg.gain.value = 0.25;
      a.connect(fl); b.connect(bg).connect(fl); fl.connect(g); wire(g, 1, echo);
    },
    pluck(t, dur, f, v, echo) { INST.harp(t, dur, f, v, echo, true); },
    bell(t, dur, f, v, echo) {
      const g = ctx.createGain(), len = 2.2; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
      [[1, 1], [2.76, 0.32], [5.4, 0.1]].forEach(([m, a]) => { const o = osc('sine', f * m, t, t + len + 0.05), pg = ctx.createGain(); pg.gain.value = a; o.connect(pg).connect(g); });
      wire(g, 1, echo);
    },
    reed(t, dur, f, v, echo) {
      const g = ctx.createGain(), end = adsr(g, t, dur, 0.03, v, 0.75, 0.09), fl = lpf(900, 0.8);
      fl.frequency.linearRampToValueAtTime(2400, t + 0.08); fl.frequency.linearRampToValueAtTime(1700, t + 0.3);
      const a = osc('sawtooth', f, t, end + 0.02), b = osc('sawtooth', f * 1.006, t, end + 0.02), ag = ctx.createGain(); ag.gain.value = 0.9;
      vib(a, f, t, dur, 0.004); a.connect(ag).connect(fl); b.connect(ag); fl.connect(g); wire(g, 1, echo);
    },
    strings(t, dur, f, v) {
      const g = ctx.createGain(), end = adsr(g, t, dur, Math.min(0.4, dur * 0.45), v, 0.9, 0.5), fl = lpf(1150, 0.3);
      const a = osc('sawtooth', f * 0.997, t, end + 0.02), b = osc('sawtooth', f * 1.003, t, end + 0.02), ag = ctx.createGain(); ag.gain.value = 1.1;
      a.connect(ag).connect(fl); b.connect(ag); fl.connect(g); wire(g, 1, false);
    },
    glass(t, dur, f, v) {
      const g = ctx.createGain(), end = adsr(g, t, dur, Math.min(0.8, dur * 0.5), v * 0.7, 0.9, 0.8);
      const a = osc('sine', f, t, end + 0.02), b = osc('sine', f * 1.004, t, end + 0.02), c = osc('sine', f * 2, t, end + 0.02), cg = ctx.createGain(); cg.gain.value = 0.15;
      a.connect(g); b.connect(g); c.connect(cg).connect(g); wire(g, 1, false);
    },
    organ(t, dur, f, v) {
      const g = ctx.createGain(), end = adsr(g, t, dur, 0.04, v * 1.2, 0.9, 0.1), fl = lpf(2500);
      [[1, 1], [2, 0.5], [3, 0.22]].forEach(([m, a]) => { const o = osc('sine', f * m, t, end + 0.02), pg = ctx.createGain(); pg.gain.value = a; o.connect(pg).connect(fl); });
      fl.connect(g); wire(g, 1, false);
    },
    accordion(t, dur, f, v, echo) {
      const g = ctx.createGain(), end = adsr(g, t, dur, 0.05, v, 0.9, 0.08), fl = lpf(2300);
      const a = osc('sawtooth', f * 0.995, t, end + 0.02), b = osc('sawtooth', f * 1.005, t, end + 0.02), ag = ctx.createGain(); ag.gain.value = 0.45;
      const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 6; lg.gain.value = 0.05; l.connect(lg).connect(ag.gain); l.start(t); l.stop(end + 0.02);
      a.connect(ag).connect(fl); b.connect(ag); fl.connect(g); wire(g, 1, echo);
    },
    fiddle(t, dur, f, v, echo) {
      const g = ctx.createGain(), end = adsr(g, t, dur, 0.04, v, 0.85, 0.07), fl = lpf(3400, 1);
      const a = osc('sawtooth', f, t, end + 0.02), ag = ctx.createGain(); ag.gain.value = 0.55; vib(a, f, t, dur, 0.008);
      a.connect(ag).connect(fl); fl.connect(g); wire(g, 1, echo);
    },
    kalimba(t, dur, f, v, echo) {
      const g = ctx.createGain(), len = 0.9; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
      [[1, 1], [5.4, 0.18]].forEach(([m, a]) => { const o = osc('sine', f * m, t, t + len + 0.05), pg = ctx.createGain(); pg.gain.value = a; o.connect(pg).connect(g); });
      wire(g, 1, echo);
    },
    whistle(t, dur, f, v, echo) {
      const g = ctx.createGain(), end = adsr(g, t, dur, 0.09, v * 0.9, 0.85, 0.15), fl = lpf(4200);
      const a = osc('sine', f, t, end + 0.02), b = osc('triangle', f * 2, t, end + 0.02), bg = ctx.createGain(); bg.gain.value = 0.06; vib(a, f, t, dur, 0.01);
      a.connect(fl); b.connect(bg).connect(fl); fl.connect(g); wire(g, 1, echo);
    },
    horn(t, dur, f, v, echo) {
      const g = ctx.createGain(), end = adsr(g, t, dur, 0.1, v, 0.85, 0.14), fl = lpf(500, 0.7);
      fl.frequency.linearRampToValueAtTime(1500, t + 0.16); fl.frequency.linearRampToValueAtTime(1100, t + Math.max(0.3, dur));
      const a = osc('sawtooth', f, t, end + 0.02), b = osc('square', f * 0.5, t, end + 0.02), bg = ctx.createGain(); bg.gain.value = 0.25;
      a.connect(fl); b.connect(bg).connect(fl); fl.connect(g); wire(g, 1, echo);
    },
    choir(t, dur, f, v) {
      const g = ctx.createGain(), end = adsr(g, t, dur, Math.min(0.7, dur * 0.5), v * 1.3, 0.9, 0.7);
      [800, 1150].forEach((fq, i) => {
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fq; bp.Q.value = 3 + i;
        const a = osc('sawtooth', f * 0.996, t, end + 0.02), b = osc('sawtooth', f * 1.004, t, end + 0.02), ig = ctx.createGain(); ig.gain.value = i ? 0.5 : 0.8;
        a.connect(bp); b.connect(bp); bp.connect(ig).connect(g);
      });
      const sb = osc('sine', f, t, end + 0.02), sg = ctx.createGain(); sg.gain.value = 0.3; sb.connect(sg).connect(g); wire(g, 1, false);
    },
    harpsi(t, dur, f, v, echo) {
      const g = ctx.createGain(), fl = lpf(4200), len = 0.5;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.8, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
      const a = osc('sawtooth', f, t, t + len + 0.05), b = osc('square', f * 2, t, t + len + 0.05), bg = ctx.createGain(); bg.gain.value = 0.15;
      a.connect(fl); b.connect(bg).connect(fl); fl.connect(g); wire(g, 1, echo);
    },

    guitar(t, dur, f, v, echo, steel) {
      const s = ctx.createBufferSource(), g = ctx.createGain(), fl = lpf(steel ? 5200 : 3500, 0.4), N = Math.max(2, Math.round(ctx.sampleRate / f));
      s.buffer = ksBuf(f, steel ? 's' : 'n'); s.playbackRate.value = f * (N + 0.5) / ctx.sampleRate;
      const len = Math.min(1.6, 0.55 + dur * 1.1);
      g.gain.setValueAtTime(v * 1.7, t); g.gain.setValueAtTime(v * 1.7, t + len * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      s.connect(fl).connect(g); wire(g, 1, echo); s.start(t); s.stop(t + len + 0.05);
    },
    steel(t, dur, f, v, echo) { INST.guitar(t, dur, f, v, echo, true); },
    eguitar(t, dur, f, v, echo, muted) {
      const g = ctx.createGain(); g.gain.value = 0; const end = adsr(g, t, dur, 0.012, v * 0.9, 0.8, 0.07), ws = ctx.createWaveShaper(), fl = lpf(muted ? 1500 : 2800, 0.7), pre = ctx.createGain();
      ws.curve = distCurve(); pre.gain.value = 2.6;
      const a = osc('sawtooth', f, t, end + 0.02), b = osc('sawtooth', f * 1.006, t, end + 0.02), q = osc('square', f * 0.5, t, end + 0.02), qg = ctx.createGain(); qg.gain.value = 0.22;
      if (!muted) vib(a, f, t, dur, 0.005);
      a.connect(pre); b.connect(pre); q.connect(qg).connect(pre); pre.connect(ws).connect(fl).connect(g); wire(g, 1, echo);
    },
    chug(t, dur, f, v, echo) { INST.eguitar(t, Math.min(dur, 0.12), f, v * 0.95, echo, true); },
    piano(t, dur, f, v, echo) {
      const len = Math.min(2.4, 0.8 + dur + (f < 300 ? 0.5 : 0)), g = ctx.createGain(), fl = lpf(Math.min(7000, f * 10), 0.3);
      fl.frequency.setValueAtTime(Math.min(7000, f * 10), t); fl.frequency.exponentialRampToValueAtTime(Math.max(700, f * 2.5), t + len * 0.7);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 1.3, t + 0.004); g.gain.exponentialRampToValueAtTime(v * 0.4, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
      [[1, 1], [2, 0.5], [3, 0.28], [4, 0.15], [5, 0.07]].forEach(([m, a], i) => { const o = osc(i ? 'sine' : 'triangle', f * m * (1 + 0.0003 * m * m), t, t + len + 0.05), pg = ctx.createGain(); pg.gain.value = a; o.connect(pg).connect(fl); });
      const o2 = osc('sine', f * 1.002, t, t + len + 0.05), p2 = ctx.createGain(); p2.gain.value = 0.5; o2.connect(p2).connect(fl);
      fl.connect(g); wire(g, 1, echo);
    },
    cello(t, dur, f, v, echo) {
      const g = ctx.createGain(), end = adsr(g, t, dur, 0.08, v, 0.9, 0.14), fl = lpf(1800, 0.6), ag = ctx.createGain(); ag.gain.value = 0.6;
      const a = osc('sawtooth', f, t, end + 0.02), b = osc('sawtooth', f * 1.004, t, end + 0.02); vib(a, f, t, dur, 0.007);
      a.connect(ag); b.connect(ag); ag.connect(fl); fl.connect(g); wire(g, 1, echo);
    },
    pickbass(t, dur, f, v) {
      const d = Math.max(0.1, Math.min(dur, 1.3)), g = ctx.createGain(), fl = lpf(900, 1), bg = ctx.createGain(); bg.gain.value = 0.9;
      fl.frequency.setValueAtTime(1800, t); fl.frequency.exponentialRampToValueAtTime(380, t + 0.12);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 1.3, t + 0.005); g.gain.exponentialRampToValueAtTime(v * 0.8, t + 0.12);
      g.gain.setValueAtTime(v * 0.8, t + Math.max(0.13, d - 0.04)); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.05);
      const a = osc('sawtooth', f, t, t + d + 0.08), b = osc('sine', f, t, t + d + 0.08); a.connect(fl); b.connect(bg).connect(fl); fl.connect(g); wire(g, 0, false);
    },
    bass(t, dur, f, v) {
      const g = ctx.createGain(), fl = lpf(700), d = Math.max(0.12, dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 1.25, t + 0.01); g.gain.exponentialRampToValueAtTime(v * 0.75, t + 0.16);
      g.gain.setValueAtTime(v * 0.75, t + Math.max(0.17, d - 0.05)); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.04);
      const a = osc('triangle', f, t, t + d + 0.06), b = osc('sine', f, t, t + d + 0.06); a.connect(fl); b.connect(fl); fl.connect(g); wire(g, 0, false);
    }
  };

  let noiseBuf = null;
  function drum(t, kind, vol) {
    if (kind === 'a') {                       /* anvil: inharmonic metal partials */
      const g = ctx.createGain(); g.gain.setValueAtTime(vol * 0.7, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      [1180, 1790, 2860].forEach((fq, i) => { const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = fq; og.gain.value = i ? 0.35 : 1; o.connect(og).connect(g); o.start(t); o.stop(t + 0.42); });
      g.connect(out); g.connect(revIn); return;
    }
    if (kind === 'k') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(115, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.1);
      g.gain.setValueAtTime(vol * 1.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(out); o.start(t); o.stop(t + 0.2); return;
    }
    if (kind === 't' || kind === 'T') {
      const o = ctx.createOscillator(), g = ctx.createGain(), hi = kind === 't' ? 175 : 118;
      o.frequency.setValueAtTime(hi, t); o.frequency.exponentialRampToValueAtTime(hi * 0.55, t + 0.2);
      g.gain.setValueAtTime(vol * 1.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      o.connect(g).connect(out); g.connect(revIn); o.start(t); o.stop(t + 0.28); return;
    }
    if (!noiseBuf || noiseBuf.sampleRate !== ctx.sampleRate) { noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.2), ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.7;
    const hat = kind === 'h' || kind === 'o' || kind === 'c' || kind === 'r';
    if (hat) { f.type = 'highpass'; f.frequency.value = kind === 'c' ? 4500 : kind === 'r' ? 6000 : 8000; }
    const len = kind === 'c' ? 1.0 : kind === 'o' ? 0.16 : kind === 'r' ? 0.3 : kind === 'h' ? 0.035 : 0.13;
    const amp = kind === 'c' ? 0.55 : kind === 'o' ? 0.35 : kind === 'r' ? 0.22 : kind === 'h' ? 0.3 : 0.9;
    g.gain.setValueAtTime(vol * amp, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(out); if (kind === 'c') g.connect(revIn); s.start(t); s.stop(t + len + 0.01);
    if (kind === 's') { const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = 190; og.gain.setValueAtTime(vol * 0.5, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.08); o.connect(og).connect(out); o.start(t); o.stop(t + 0.09); }
  }

  const STAG = { guitar: 0.014, steel: 0.014, piano: 0.006, chug: 0.004, eguitar: 0.004 };
  const FILL = ['k', 's', 'k', 's', 's', 's', 's', 's'];
  const CHANNELS = ['pad', 'bass', 'arp', 'harm', 'ctr', 'lead'];
  function scheduleStep(T, i, t) {
    const sd = 30 / T.bpm, I = T.inst || {}, V = T.vol || {}, L = length(T);
    for (const key of CHANNELS) {
      const line = T[key]; if (!line) continue;
      const tk = line[i % line.length];
      if (!tk || tk === '.' || tk === '-') continue;
      let len = 1;
      if (key !== 'arp') while (line[(i + len) % line.length] === '-' && len < line.length) len++; else len = 2;
      let vol = DEF[key] * (V[key] ?? 1);
      if (T.legacy) { if (key === 'lead') vol *= (T.leadVol || 0.055) / 0.055; if (key === 'harm') vol *= (T.harmVol || 0.03) / 0.03; }
      const name = I[key] || (key === 'lead' ? 'flute' : key === 'harm' ? 'harp' : key === 'bass' ? 'bass' : key === 'arp' ? 'harp' : key === 'pad' ? 'strings' : 'harp');
      const echo = (key === 'lead' || key === 'ctr') && T.echo;
      if (!vol) continue;
      let j = 0; for (const nt of tk.split('+')) { const f = freqOf(nt); if (f) INST[name](t + j * (STAG[name] || 0), len * sd * 0.97, f, vol, echo); j++; }
    }
    if (T.drums) {
      let d = T.drums[i % T.drums.length];
      const bar = T.meter || 8;
      if (T.legacy && T.loop !== false && T.bpm >= 96 && i >= L - bar) d = FILL[(i - (L - bar)) % FILL.length];
      if (d && d !== '.') drum(t, d, 0.14 * (T.drumVol || 0.5));
    }
  }
  function length(T) { return Math.max(...['lead', 'harm', 'bass', 'drums', 'pad', 'arp'].map(k => (T[k] ? T[k].length : 0))); }
  function pump() {
    if (!current || !ctx) return;
    const T = TRACKS[current], sd = 30 / T.bpm, L = length(T);
    while (nextTime < ctx.currentTime + 0.2) {
      if (step >= L) { if (T.loop === false) { const after = Music._after; current = null; if (after) Music.play(after); return; } step = 0; pass++; }
      scheduleStep(T, step, nextTime);
      nextTime += sd; step++;
    }
  }

  const Music = {
    tracks: TRACKS,
    current: () => current,
    level() { return songOn() ? 0 : (LEVELS[GR.State.settings.music] ?? 0.6) * 1.6; },   // a song from Moundshroud's Music tab outranks the game's music
    applyVolume() { if (GR.Ambience) GR.Ambience.refresh(); if (!ensure()) return; out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(current ? this.level() : 0, ctx.currentTime, 0.15); },
    /* play a track (no-op if it's already playing); `after` is what to resume when a one-shot ends */
    play(name, after) {
      this._want = name;
      if (!ensure() || !TRACKS[name]) return;
      if (GR.Ambience) GR.Ambience.set(/^(battle|boss|final|defeat|victory|ending|title)/.test(name) && !after ? null : (/^(defeat|victory)/.test(name) ? this._mapId || null : (this._mapId || null)));
      if (current === name && !this._pending) return;
      this._after = after || null;
      const ticket = this._ticket = (this._ticket || 0) + 1;   // only the latest request may start
      const T = TRACKS[name];
      const start = () => {
        if (ticket !== this._ticket) return;
        this._pending = false;
        delay.delayTime.value = Math.min(0.9, (30 / T.bpm) * 3);
        delay._wet.gain.value = T.echo || 0;
        revWet.gain.value = T.rev ?? 0.2;
        current = name; step = 0; pass = 0; nextTime = ctx.currentTime + 0.05;
        out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(this.level(), ctx.currentTime, 0.3);
        if (!timer) timer = setInterval(pump, 25);
        pump();
      };
      if (current || this._pending) { out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(0, ctx.currentTime, 0.18); current = null; this._pending = true; setTimeout(start, 650); }
      else start();
    },
    forMap(id) { return MAP_TRACKS[id] || 'village'; },
    /* ordinary fights sound like the region they happen in */
    battleFor(id) { return BATTLE_TRACKS[id] || 'battle'; },
    playMap(id) { this._mapId = id; this.play(this.forMap(id)); },
    stop() { if (!ctx) return; this._ticket = (this._ticket || 0) + 1; this._pending = false; current = null; out.gain.setTargetAtTime(0, ctx.currentTime, 0.2); },
    /* called on first user input: browsers only allow audio after a gesture */
    unlocked() { if (this._want && !current) { const w = this._want; this._want = null; this.play(w); } },
    /* test helper: render the first `secs` seconds offline and report levels */
    async _render(name, secs, from) {
      const T = TRACKS[name], sr = 22050, oc = new OfflineAudioContext(2, Math.floor(sr * secs), sr);
      const keep = [ctx, out, delay, revWet, revIn, noiseBuf]; ctx = oc; noiseBuf = null;
      const b = build(oc); out = b.o; delay = b.d; revIn = b.ri; revWet = b.rw; out.gain.value = 1; revWet.gain.value = T.rev ?? 0.2; delay.delayTime.value = Math.min(0.9, (30 / T.bpm) * 3); delay._wet.gain.value = T.echo || 0;
      const sd = 30 / T.bpm, L = length(T); let t = 0, st = from || 0;
      while (t < secs) { scheduleStep(T, st % L, t); t += sd; st++; }
      const buf = await oc.startRendering(); [ctx, out, delay, revWet, revIn, noiseBuf] = keep;
      const d = buf.getChannelData(0); let peak = 0, sum = 0; const per = [];
      for (let s = 0; s < secs; s++) { let e = 0; const a = s * sr, z = Math.min(d.length, a + sr); for (let i = a; i < z; i++) { const v = d[i]; if (Math.abs(v) > peak) peak = Math.abs(v); e += v * v; } per.push(Math.sqrt(e / sr)); sum += e; }
      return { peak, rms: Math.sqrt(sum / d.length), per };
    }
  };
  GR.Music = Music;
  function songOn() { try { return window.parent !== window && typeof window.parent.msSongOn === 'function' && window.parent.msSongOn(); } catch (e) { return false; } }
  { let was = songOn(); setInterval(() => { const s = songOn(); if (s !== was) { was = s; if (ctx) Music.applyVolume(); } }, 700); }
})();

