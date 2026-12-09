/* Gambit Road (forked from Middle Watch's engine). */

/* Gambit Road — cinematics: title cards with letterbox bars, full-screen particle
 * showers (hearts, petals, confetti, sparkles, embers, fireflies), screen shake and
 * the "waking up" eyelid. Used for chapters, dates, weddings, babies, endings.
 * Everything is skipped under reduced motion and never blocks input. */
(function () {
  const reduce = () => GR.State.settings.reducedMotion;
  const stage = () => document.getElementById('stage') || document.body;
  const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  const KINDS = {
    hearts: { n: 46, col: ['#ff7f9e', '#ff5c85', '#ffc2d1', '#e8466e'], rise: 1, size: [2, 3.5], life: [2.2, 3.6], shape: 'heart' },
    petals: { n: 90, col: ['#ffd1dc', '#fff0f4', '#ffb3c6', '#fff'], rise: -1, size: [2, 4], life: [3, 5], shape: 'petal' },
    confetti: { n: 110, col: ['#f2a541', '#c9a3eb', '#8fd694', '#7fb8ff', '#ff7f9e', '#fff4c7'], rise: -1.4, size: [2, 4], life: [2.4, 4], shape: 'rect' },
    sparkle: { n: 70, col: ['#fff4c7', '#ffd27a', '#ffe9a8', '#fff'], rise: 0.4, size: [1, 3], life: [1.6, 3.2], shape: 'star' },
    embers: { n: 60, col: ['#f2a541', '#ffd27a', '#d9772b', '#ffb84a'], rise: 1.4, size: [1.5, 3], life: [2, 3.4], shape: 'dot' },
    fireflies: { n: 40, col: ['#fff4a8', '#d8ff9a', '#c9a3eb'], rise: 0.15, size: [1.5, 3], life: [3, 6], shape: 'glow' },
    snow: { n: 80, col: ['#fff', '#e8f1ff', '#cfe0ff'], rise: -0.7, size: [1.5, 3], life: [3, 5], shape: 'dot' }
  };
  const rnd = (a, b) => a + Math.random() * (b - a);

  const Cine = {
    /* a lettered title card over the game; resolves when it has faded out */
    card(title, sub, kind, ms) {
      return new Promise(res => {
        if (reduce()) return res();
        const el = document.createElement('div'); el.className = 'cine ' + (kind || 'chapter');
        el.innerHTML = '<i class="bar t"></i><i class="bar b"></i><div class="card"><small></small><b></b><em></em></div>';
        el.querySelector('b').textContent = title || ''; el.querySelector('small').textContent = sub || '';
        stage().appendChild(el);
        const dur = ms || 2800;
        setTimeout(() => el.classList.add('out'), dur - 500);
        setTimeout(() => { el.remove(); res(); }, dur);
      });
    },
    /* a shower of particles over everything */
    burst(kind, secs) {
      if (reduce()) return;
      const K = KINDS[kind]; if (!K) return;
      const host = stage(), r = host.getBoundingClientRect();
      const cv = document.createElement('canvas'); cv.width = Math.round(r.width); cv.height = Math.round(r.height);
      cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:57;pointer-events:none';
      host.appendChild(cv); const g = cv.getContext('2d'), W = cv.width, H = cv.height, S = Math.max(1, Math.round(W / 480));
      const total = secs || 3.5, parts = [];
      const spawn = () => ({
        x: rnd(0, W), y: K.rise > 0 ? H + 10 : -10, vx: rnd(-14, 14) * S * 0.5, vy: -K.rise * rnd(30, 70) * S, t: 0, life: rnd(...K.life), sz: rnd(...K.size) * S,
        c: K.col[Math.floor(Math.random() * K.col.length)], ph: rnd(0, 6.28), rot: rnd(0, 6.28), vr: rnd(-4, 4)
      });
      let t0 = performance.now(), last = t0, spawned = 0;
      const step = now => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now; const el = (now - t0) / 1000;
        while (spawned < K.n * Math.min(1, el / (total * 0.6))) { parts.push(spawn()); spawned++; }
        g.clearRect(0, 0, W, H);
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i]; p.t += dt; p.x += (p.vx + Math.sin(p.t * 2 + p.ph) * 12 * S) * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
          const k = p.t / p.life; if (k >= 1) { parts.splice(i, 1); continue; }
          g.globalAlpha = k < 0.15 ? k / 0.15 : k > 0.7 ? (1 - k) / 0.3 : 1; g.fillStyle = p.c;
          const x = Math.round(p.x), y = Math.round(p.y);
          if (K.shape === 'heart') { const u = Math.max(1, Math.round(p.sz / 2)); HEART.forEach((row, ry) => { for (let rx = 0; rx < 7; rx++) if (row[rx] === '#') g.fillRect(x + rx * u, y + ry * u, u, u); }); }
          else if (K.shape === 'rect') { g.save(); g.translate(x, y); g.rotate(p.rot); g.fillRect(-p.sz, -p.sz / 2, p.sz * 2, p.sz); g.restore(); }
          else if (K.shape === 'petal') { g.save(); g.translate(x, y); g.rotate(p.rot); g.beginPath(); g.ellipse(0, 0, p.sz * 1.6, p.sz * 0.8, 0, 0, 6.283); g.fill(); g.restore(); }
          else if (K.shape === 'star') { const s = Math.round(p.sz * (0.6 + 0.4 * Math.sin(p.t * 8 + p.ph))); g.fillRect(x - s, y, s * 2 + 1, 1); g.fillRect(x, y - s, 1, s * 2 + 1); }
          else if (K.shape === 'glow') { const gr = g.createRadialGradient(x, y, 0, x, y, p.sz * 4); gr.addColorStop(0, p.c); gr.addColorStop(1, 'rgba(255,255,200,0)'); g.globalAlpha *= 0.5 + 0.5 * Math.sin(p.t * 3 + p.ph); g.fillStyle = gr; g.fillRect(x - p.sz * 4, y - p.sz * 4, p.sz * 8, p.sz * 8); }
          else g.fillRect(x, y, Math.max(1, Math.round(p.sz / 1.5)), Math.max(1, Math.round(p.sz / 1.5)));
        }
        g.globalAlpha = 1;
        if (el < total || parts.length) requestAnimationFrame(step); else cv.remove();
      };
      requestAnimationFrame(step);
    },
    shake(ms) {
      if (reduce()) return; const el = stage(); el.classList.remove('cine-shake'); void el.offsetWidth; el.classList.add('cine-shake');
      setTimeout(() => el.classList.remove('cine-shake'), ms || 500);
    },
    flash(color, ms) {
      if (reduce()) return; const f = document.createElement('div'); f.className = 'cine-flash'; f.style.background = color || '#fff'; f.style.animationDuration = (ms || 600) + 'ms';
      stage().appendChild(f); setTimeout(() => f.remove(), (ms || 600) + 50);
    },
    /* waking up: the eyelids lift and the world swims into focus */
    wake() {
      if (reduce()) return Promise.resolve();
      return new Promise(res => {
        const el = document.createElement('div'); el.className = 'cine-wake'; el.innerHTML = '<i class="t"></i><i class="b"></i>';
        stage().appendChild(el); setTimeout(() => { el.remove(); res(); }, 1900);
      });
    },
    /* ready-made moments */
    wedding(name) { GR.Audio.sfx('bell'); this.burst('petals', 6); setTimeout(() => this.burst('confetti', 3), 700); setTimeout(() => GR.Audio.sfx('level'), 500); return this.card('Wedded', name ? 'Together, ' + name : 'Together', 'love', 3200); },
    baby(name) { this.burst('sparkle', 4.5); setTimeout(() => this.burst('hearts', 3), 500); return this.card(name || 'A New Lantern', 'Welcome to the world', 'family', 3000); },
    date(who) { this.burst('fireflies', 4); return this.card('A Date', 'with ' + who, 'love', 2400); },
    dateDone(who) { this.burst('hearts', 4); GR.Audio.sfx('quest'); return this.card('A Memory Made', who ? 'with ' + who : '', 'love', 2600); },
    chapter(num, name) { this.burst('embers', 4); GR.Audio.sfx('bell'); return this.card(name, 'Chapter ' + num, 'chapter', 3400); },
    birthday(name) { this.burst('confetti', 3.5); GR.Audio.sfx('level'); this.flash('#fff4c7', 500); return this.card(name ? name + ' grew up!' : 'Another year', 'Happy day', 'family', 2400); }
  };
  GR.Cine = Cine;
})();

/* Gambit Road — interface layer (DOM over the canvas).
 * A modal stack routes input: the topmost handler gets every key.
 * Contains: list widget, dialogue box, HUD, toasts, title/name/prologue,
 * pause menu (status, items, kindred, quests, factions, codex, settings,
 * save/load), shop, and the epilogue. */
(function () {
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const stack = [];

  const UI = {
    init() {
      GR.Input.bindTouch($('#touchpad'));
      $('#touchpad').hidden = false;
    },

    /* ---------------- modal stack */
    push(h) { stack.push(h); },
    pop(h) { const i = stack.lastIndexOf(h); if (i >= 0) stack.splice(i, 1); },
    top() { return stack[stack.length - 1]; },
    modal() { return stack.length > 0 || GR.Game.scene !== 'world'; },
    key(a) { const t = this.top(); if (t && t.onKey) { t.onKey(a); return true; } return false; },

    /* ---------------- list widget
     * items: [{label, sub, icon, tag, disabled, cls, value, desc}]
     * opts: {onPick, onBack, onFocus, onSide(dir,item), cls, start} -> handler */
    makeList(el, items, opts = {}) {
      el.innerHTML = '';
      el.setAttribute('role', 'listbox');
      let idx = Math.min(opts.start || 0, Math.max(0, items.length - 1));
      const btns = items.map((it, i) => {
        const li = document.createElement('li'); li.style.setProperty('--i', Math.min(i, 12));
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'opt ' + (it.cls || '') + (it.disabled ? ' disabled' : '');
        b.setAttribute('role', 'option');
        b.innerHTML = (it.icon ? `<img class="ic" src="${GR.Art.iconSrc(it.icon)}" alt="">` : '') +
          `<span class="lb">${it.tag ? `<em class="tag t-${esc(it.tag.toLowerCase())}">${esc(it.tag)}</em> ` : ''}${esc(it.label)}</span>` +
          (it.sub ? `<span class="sub">${esc(it.sub)}</span>` : '');
        b.addEventListener('mouseenter', () => sel(i));
        b.addEventListener('click', e => { e.preventDefault(); sel(i); pick(); });
        li.appendChild(b); el.appendChild(li);
        return b;
      });
      const sel = i => {
        if (!btns.length) return;
        idx = (i + btns.length) % btns.length;
        btns.forEach((b, j) => { b.classList.toggle('sel', j === idx); b.setAttribute('aria-selected', j === idx); });
        btns[idx].scrollIntoView({ block: 'nearest' });
        opts.onFocus && opts.onFocus(items[idx], idx);
      };
      const pick = () => {
        const it = items[idx]; if (!it) return;
        if (it.disabled) { GR.Audio.sfx('bump'); opts.onFocus && opts.onFocus(it, idx); return; }
        GR.Audio.sfx('ok'); opts.onPick && opts.onPick(it, idx);
      };
      sel(idx);
      return {
        el, items,
        get index() { return idx; },
        onKey(a) {
          if (a === 'up') { sel(idx - 1); GR.Audio.sfx('move'); }
          else if (a === 'down') { sel(idx + 1); GR.Audio.sfx('move'); }
          else if ((a === 'left' || a === 'right') && opts.onSide) opts.onSide(a, items[idx], idx);
          else if (a === 'ok') pick();
          else if ((a === 'back' || a === 'menu') && opts.onBack) { GR.Audio.sfx('back'); opts.onBack(); }
        },
        select: sel
      };
    },

    /* ---------------- dialogue box */
    dialogueOpen() { $('#dialogue').hidden = false; $('#dialogue .d-choices').innerHTML = ''; document.body.classList.add('dialog-open'); },
    dialogueClose() { $('#dialogue').hidden = true; document.body.classList.remove('dialog-open'); },
    showLine(spk, text) {
      return new Promise(res => {
        const box = $('#dialogue'), sp = GR.DATA.speakers[spk] || { name: spk };
        const pimg = box.querySelector('.portrait');
        const portrait = GR.Art.portraits[spk];
        box.classList.toggle('narration', spk === 'n');
        box.classList.toggle('noportrait', !portrait);
        if (portrait) { pimg.src = portrait; pimg.alt = sp.name; if (this._lastSpk !== spk || box.hidden) { pimg.classList.remove('pin'); void pimg.offsetWidth; pimg.classList.add('pin'); } }
        this._lastSpk = spk;
        box.querySelector('.d-name').innerHTML = spk === 'n' ? '' : esc(GR.Dialogue.fill(sp.name)) + (sp.title ? ` <small>${esc(sp.title)}</small>` : '');
        box.querySelector('.d-choices').innerHTML = '';
        const tEl = box.querySelector('.d-text');
        const more = box.querySelector('.d-more');
        more.hidden = true;
        const speed = { slow: 30, normal: 16, fast: 6, instant: 0 }[GR.State.settings.textSpeed] ?? 16;
        let i = 0, done = false, timer = null;
        const finish = () => { done = true; clearInterval(timer); box.classList.remove('talking'); tEl.textContent = text; more.hidden = false; };
        const leave = () => { if (this._dlgLock) return; clearInterval(timer); box.classList.remove('talking'); GR.UI.pop(h); GR.Audio.sfx('back'); res(GR.Dialogue.ABORT); };
        const h = { onKey: a => {
          if (a === 'back' || a === 'menu') return leave();
          if (a !== 'ok') return;
          if (!done) finish(); else { GR.UI.pop(h); GR.Audio.sfx('move'); res(); }
        } };
        box.onclick = () => h.onKey('ok');
        box.querySelector('.d-leave').onclick = e => { e.stopPropagation(); leave(); };
        box.querySelector('.d-leave').hidden = !!this._dlgLock;
        this.push(h);
        if (!speed) finish();
        else {
          tEl.textContent = ''; if (spk !== 'n') box.classList.add('talking');
          timer = setInterval(() => {
            i++; tEl.textContent = text.slice(0, i);
            if (spk !== 'n' && i % 3 === 0) GR.Audio.sfx('talk');
            if (i >= text.length) finish();
          }, speed);
        }
      });
    },
    showChoices(choices) {
      return new Promise(res => {
        const box = $('#dialogue'); box.onclick = null;
        box.querySelector('.d-more').hidden = true;
        const ul = box.querySelector('.d-choices');
        const leave = () => { if (this._dlgLock) return; this.pop(h); ul.innerHTML = ''; res(GR.Dialogue.ABORT); };
        const h = this.makeList(ul, choices.map(c => ({ label: c.t, tag: c.tag, value: c })), {
          onPick: it => { this.pop(h); ul.innerHTML = ''; res(it.value); },
          onBack: leave
        });
        box.querySelector('.d-leave').onclick = e => { e.stopPropagation(); leave(); };
        box.querySelector('.d-leave').hidden = !!this._dlgLock;
        this.push(h);
      });
    },

    /* ---------------- HUD */
    updateHUD() {
      if (!GR.S) return;
      const S = GR.S;
      const tr = $('#tracker');
      const tid = GR.Quests.tracked();
      const others = Object.keys(GR.DATA.quests).filter(q => q !== tid && GR.Quests.stage(q) >= 0 && !GR.Quests.done(q));
      tr.innerHTML = (tid ? `<div class="q main"><b>★</b> <em>${esc(GR.DATA.quests[tid].title)}</em> ${esc(GR.Quests.text(tid))}</div>` : '') +
        others.slice(0, 2).map(q => `<div class="q"><b>◇</b> ${esc(GR.Quests.text(q))}</div>`).join('');
      tr.hidden = !tid;
      this._compassKey = null;
      const pv = this._hud || {}, cur = { hp: S.p.lvl, fp: S.army.filter(x => !x.hurt).length, gold: S.gold };
      $('#hud-stats').innerHTML = `<span class="hp" title="Level">Lv ${S.p.lvl}</span><span class="fp" title="Pieces ready / army">♟ ${S.army.filter(x => !x.hurt).length}/${S.army.length}</span><span class="gold" title="Crowns"><img src="${GR.Art.iconSrc('coin')}" alt="">${S.gold}</span>`;
      if (pv.hp !== undefined && !GR.State.settings.reducedMotion) for (const k of ['hp', 'fp', 'gold']) if (pv[k] !== cur[k]) { const el = $('#hud-stats .' + k); if (el) el.classList.add(cur[k] > pv[k] ? 'up' : 'dn'); }
      this._hud = cur;
    },
    showHUD(on) { $('#hud').hidden = !on; },
    /* compass: called every frame from the world loop; only touches the DOM when something changed */
    compass() {
      const el = $('#compass'); if (!el) return;
      const mode = GR.State.settings.guidance;
      const g = mode !== 'off' && GR.S ? GR.Quests.guide() : null;
      if (!g) { if (!el.hidden) el.hidden = true; this._guide = null; return; }
      if (mode === 'light') {
        this._guide = null;
        const t = GR.Quests.target(); if (!t) return;
        const key = 'L|' + t.label + '|' + t.map + '|' + GR.World.id;
        if (key === this._compassKey) return;
        this._compassKey = key; el.hidden = false; el.classList.remove('near');
        el.querySelector('.arrow').style.transform = 'none'; el.querySelector('.arrow').textContent = '◇';
        el.querySelector('.c-label').textContent = t.label;
        el.querySelector('.c-sub').textContent = t.map === GR.World.id ? 'Somewhere in ' + GR.DATA.maps[t.map].name : 'In ' + GR.DATA.maps[t.map].name;
        return;
      }
      this._guide = g;
      const pl = GR.World.pl, dx = g.x - pl.x, dy = g.y - pl.y, dist = Math.abs(dx) + Math.abs(dy);
      const near = dist <= 1;
      const ang = Math.round(Math.atan2(dy, dx) * 180 / Math.PI / 15) * 15;
      const key = g.label + '|' + dist + '|' + ang;
      if (key === this._compassKey) return;
      this._compassKey = key;
      el.hidden = false;
      el.classList.toggle('near', near);
      el.querySelector('.arrow').style.transform = near ? 'none' : 'rotate(' + ang + 'deg)';
      el.querySelector('.arrow').textContent = near ? '◆' : '➤';
      el.querySelector('.c-label').textContent = g.label;
      el.querySelector('.c-sub').textContent = near ? (g.final ? 'Right here — press Z' : 'Walk through') : (g.final ? dist + ' steps' : dist + ' steps · then: ' + g.goal);
    },
    banner(name, sub) {
      const b = $('#banner');
      b.innerHTML = `<b>${esc(name)}</b><small>${esc(sub || '')}</small>`;
      b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
      clearTimeout(this._bannerT); this._bannerT = setTimeout(() => b.classList.remove('show'), 2900);
    },
    toast(text, kind = '', icon) {
      const t = document.createElement('div');
      t.className = 'toast ' + kind;
      t.innerHTML = (icon ? `<img src="${GR.Art.iconSrc(icon)}" alt="">` : '') + esc(text);
      $('#toasts').appendChild(t);
      setTimeout(() => t.classList.add('out'), 2600);
      setTimeout(() => t.remove(), 3200);
    },
    fade(out) {
      const f = $('#fade');
      const ms = GR.State.settings.reducedMotion ? 120 : 320;
      f.style.transitionDuration = ms + 'ms';
      f.classList.toggle('on', out);
      return wait(ms + 20);
    },
    flash(kind) {
      if (GR.State.settings.reducedMotion && kind !== 'hurt') return;
      const f = $('#flash'); f.className = ''; void f.offsetWidth; f.className = 'go ' + kind;
    },

    /* ---------------- title / new game */
    title() {
      GR.Game.scene = 'title';
      GR.Music.play('title');
      this.showHUD(false);
      const el = $('#title'); el.hidden = false;
      const hasSave = GR.State.latestSlot() !== null;
      el.innerHTML = `
        <div class="logo"><span class="pre">A Chronicle of Rankmoor</span><h1>GAMBIT<br>ROAD</h1><span class="post">Every square remembers who crossed it.</span></div>
        <ul class="list title-menu"></ul>
        <p class="sound-hint">♪ Tap, click or press any key to turn on sound</p>
        <p class="keys">Arrows / WASD move · Z / Enter / Space confirm · X / Esc back &amp; menu · Shift run</p>`;
      const items = [
        { label: 'New Game', value: 'new' },
        { label: 'Continue', value: 'cont', disabled: !hasSave },
        { label: 'Load Game', value: 'load', disabled: !hasSave },
        { label: 'How to Play', value: 'help' },
        { label: 'Settings', value: 'settings' },
        { label: 'About', value: 'about' }
      ];
      const h = this.makeList(el.querySelector('.title-menu'), items, {
        start: hasSave ? 1 : 0,
        onPick: async it => {
          if (it.value === 'new') { this.pop(h); const name = await this.nameEntry(); if (name === null) { this.push(h); return; } el.hidden = true; GR.Game.newGame(name); }
          else if (it.value === 'cont') { const bi = GR.State.latestSlot(); this.pop(h); el.hidden = true; GR.Game.loadSlot(bi); }
          else if (it.value === 'load') { this.pop(h); this.saveLoad('load', () => this.push(h), () => { el.hidden = true; }); }
          else if (it.value === 'settings') { this.pop(h); this.settingsPanel(() => this.push(h)); }
          else if (it.value === 'about') { this.pop(h); this.about(() => this.push(h)); }
          else if (it.value === 'help') { this.pop(h); this.howTo(() => this.push(h)); }
        }
      });
      this._titleH = h;
      this.push(h);
    },
    nameEntry(prompt, def) {
      const child = !!prompt;
      return new Promise(res => {
        const m = this.panel(child ? 'A new arrival' : 'Who will be king?', `
          <p>${child ? esc(prompt) + '.' : 'Name the heir of Fileford.'}</p>
          <input id="nameinput" maxlength="14" value="${esc(def || 'Rowan')}" autocomplete="off" aria-label="Name">
          <div class="row"><button type="button" class="opt" id="name-ok">${child ? 'Welcome them' : 'Begin'}</button>${child ? '' : '<button type="button" class="opt" id="name-cancel">Back</button>'}</div>`);
        const inp = m.querySelector('#nameinput');
        setTimeout(() => { inp.focus(); inp.select(); }, 30);
        const done = v => { this.pop(h); this.closePanel(m); res(v); };
        const ok = () => done((inp.value.trim() || def || 'Rowan').slice(0, 14));
        const h = { onKey: a => { if (a === 'ok') ok(); else if ((a === 'back' || a === 'menu') && !child) done(null); } };
        this.push(h);
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ok(); } if (e.key === 'Escape' && !child) { e.preventDefault(); done(null); } });
        m.querySelector('#name-ok').onclick = ok;
        if (!child) m.querySelector('#name-cancel').onclick = () => done(null);
      });
    },
    /* Ask the player to type an answer (riddles, names, codes). Resolves to the text, or null if they step back. */
    askText(title, prompt, placeholder) {
      return new Promise(res => {
        const m = this.panel(title, `
          <p>${esc(prompt)}</p>
          <input id="nameinput" class="answer" maxlength="40" value="" placeholder="${esc(placeholder || '')}" autocomplete="off" aria-label="Your answer">
          <div class="row"><button type="button" class="opt" id="name-ok">Speak</button><button type="button" class="opt" id="name-cancel">Step back</button></div>`);
        const inp = m.querySelector('#nameinput');
        setTimeout(() => inp.focus(), 30);
        const done = v => { this.pop(h); this.closePanel(m); res(v); };
        const ok = () => done(inp.value.trim());
        const h = { onKey: a => { if (a === 'ok') ok(); else if (a === 'back' || a === 'menu') done(null); } };
        this.push(h);
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ok(); } if (e.key === 'Escape') { e.preventDefault(); done(null); } e.stopPropagation(); });
        m.querySelector('#name-ok').onclick = ok;
        m.querySelector('#name-cancel').onclick = () => done(null);
      });
    },
    prologue(cards) {
      return new Promise(res => {
        const el = $('#prologue'); el.hidden = false;
        let i = 0;
        const show = () => {
          el.innerHTML = `<div class="card"><p>${esc(GR.Dialogue.fill(cards[i]))}</p><small>${i + 1} / ${cards.length} · Z / tap to continue · Esc to skip</small></div>`;
          el.querySelector('.card').classList.add('in');
        };
        const next = () => { i++; if (i >= cards.length) end(); else { GR.Audio.sfx('move'); show(); } };
        const end = () => { this.pop(h); el.hidden = true; el.onclick = null; res(); };
        const h = { onKey: a => { if (a === 'ok') next(); else if (a === 'menu' || a === 'back') end(); } };
        el.onclick = next;
        this.push(h); show();
      });
    },
    /* How to Play: a readable guide, plus "Replay the Primer" when in a game */
    howTo(back, onReplay) {
      const k = (a, b) => `<kbd>${a}</kbd>` + (b ? ` / <kbd>${b}</kbd>` : '');
      const m = this.panel('How to Play', `
        <div class="howto" tabindex="0">
          <h3>Controls</h3>
          <table class="keys-table"><tbody>
            <tr><td>Move</td><td>${k('Arrows', 'WASD')} · D-pad on touch</td></tr>
            <tr><td>Run</td><td>Hold ${k('Shift')}</td></tr>
            <tr><td>Talk, open, confirm</td><td>${k('Z', 'Enter')} or ${k('Space')} · Z button</td></tr>
            <tr><td>Leave a conversation</td><td>${k('X', 'Esc')} at any time · ✕ Leave button</td></tr>
            <tr><td>Menu / back</td><td>${k('Esc', 'M')} · ≡ button</td></tr>
          </tbody></table>
          <h3>Finding your way</h3>
          <p>The panel at the top of the screen names your current goal and the region it's in. For more help, set <b>Settings → Quest guidance → Full</b>: you'll get an arrow, a step count and a gold <b>◆</b> on the exact spot.</p>
          <p>Some <b>rocks and bushes hide things</b>. They look like any other — face one and press Z to search it. Some puzzles want an answer in your own words: read signs, notes and plaques carefully, and talk to everyone.</p>
          <p>People with a gold <b>!</b> have something new for you; a blue <b>?</b> means you have something to report. To follow a different quest, open the menu → <b>Quests</b> and press Z on it.</p>
          <h3>Your army</h3>
          <p>You are the king. Every battle is a real chess game: you always take the field, and the pieces you bring stand in front of you. Recruit pieces from people you help, from the Muster Hall in each town, and from grey pieces you free in battle.</p>
          <p><b>Command</b> is how many pieces (you included) you can bring to one board. It grows with your level.</p>
          <p>A piece that is captured is <b>hurt</b> and sits out until you rest at an inn or use a Mending Tonic. Pieces that survive a battle gain experience. At a <b>Promotion Shrine</b>, a pawn at level 3 can become a knight or bishop, a knight or bishop at level 5 a rook, and a rook at level 7 a queen.</p>
          <h3>Battles</h3>
          <p>Grey pieces roam the roads. Touch one and a battle begins on a board sized for the fight, from 6x6 to 16x16. Pieces move as in chess, but there is no check: <b>kings are captured</b>. Take the enemy king (or every piece of an army with no king) to win. Pawns that reach the far edge become queens.</p>
          <p>Before a battle you can choose which pieces to bring and swap two of your squares to change the formation. Click a piece, then click where it should go. <b>Resign</b> asks for a second click.</p>
          <h3>Duels</h3>
          <p>Each chapter ends with a duel: a full game of ordinary chess on an 8x8 board, with check, checkmate, castling and en passant. Some townsfolk will also play you for a purse. A lost duel can always be tried again.</p>
          <h3>Resting and saving</h3>
          <p>Rest at an inn to heal your army. The game <b>autosaves</b> whenever you finish a quest or start a chapter, and you have ten manual save slots in the menu. If you lose a battle you wake at the last inn with half your crowns.</p>
        </div>
        <ul class="list howto-btns"></ul>`, 'howto-m');
      const items = [{ label: 'Back', value: 'back' }];
      if (GR.S && GR.Game.scene === 'world' && onReplay) items.unshift({ label: "Replay the tips", value: 'replay' });
      const box = m.querySelector('.howto');
      const close = () => { this.pop(h); this.closePanel(m); back && back(); };
      const h = this.makeList(m.querySelector('.howto-btns'), items, {
        onPick: it => { if (it.value === 'replay') { this.pop(h); this.closePanel(m); onReplay && onReplay(); GR.Tutorial.start(); } else close(); },
        onBack: close,
        onSide: (d) => { box.scrollTop += d === 'right' ? 120 : -120; }
      });
      const base = h.onKey;
      h.onKey = a => { if (a === 'up' && box.scrollTop > 0 && h.index === 0) { box.scrollTop -= 80; return; } if (a === 'down' && box.scrollTop + box.clientHeight < box.scrollHeight - 2) { box.scrollTop += 80; return; } base(a); };
      this.push(h);
    },
    about(back) {
      const m = this.panel('About Gambit Road', `
        <p>An original top-down chess RPG in four chapters: the Pawn's Oath, the Long Diagonal, the Tower Siege and the Endgame Crown.</p>
        <p>Every sprite, tile, portrait and sound is generated in code at startup — no external assets.</p>
        <p>Every battle is a real game of chess. Battles on boards up to 16x16 use the Chess Wars rules (kings are captured); chapter duels are ordinary 8x8 chess. The engine runs in the background so the board never freezes.</p>
        <div class="row"><button type="button" class="opt sel">Back</button></div>`);
      const close = () => { this.pop(h); this.closePanel(m); back && back(); };
      const h = { onKey: a => { if (['ok', 'back', 'menu'].includes(a)) close(); } };
      m.querySelector('button').onclick = close;
      this.push(h);
    },

    /* ---------------- generic panel */
    panel(title, html, cls = '') {
      const m = document.createElement('div');
      m.className = 'modal ' + cls;
      m.innerHTML = `<div class="panel box" role="dialog" aria-label="${esc(title)}"><h2>${esc(title)}</h2>${html}</div>`;
      $('#stage').appendChild(m);
      return m;
    },
    closePanel(m) { m && m.remove(); },

    /* ---------------- settings */
    settingsPanel(back) {
      const st = GR.State.settings;
      const m = this.panel('Settings', `<ul class="list settings"></ul><p class="help small">Left/Right or Z to change · X / Esc to close</p>`);
      const ul = m.querySelector('ul');
      const OPTS = [
        { key: 'textSize', label: 'Text size', vals: ['s', 'm', 'l', 'xl'], names: { s: 'Small', m: 'Medium', l: 'Large', xl: 'Extra large' } },
        { key: 'font', label: 'Font', vals: ['book', 'clear'], names: { book: 'Book (serif)', clear: 'Clear (easiest to read)' } },
        { key: 'textSpeed', label: 'Text speed', vals: ['slow', 'normal', 'fast', 'instant'], names: { slow: 'Slow', normal: 'Normal', fast: 'Fast', instant: 'Instant' } },
        { key: 'reducedMotion', label: 'Reduced motion', vals: [false, true], names: { false: 'Off', true: 'On' } },
        { key: 'highContrast', label: 'High contrast UI', vals: [false, true], names: { false: 'Off', true: 'On' } },
        { key: 'difficulty', label: 'Difficulty', vals: ['story', 'standard', 'harsh'], names: { story: 'Story (gentle)', standard: 'Standard', harsh: 'Harsh' } },
        { key: 'music', label: 'Music', vals: ['off', 'low', 'medium', 'high'], names: { off: 'Off', low: 'Low', medium: 'Medium', high: 'High' } },
        { key: 'sound', label: 'Sound effects', vals: [true, false], names: { true: 'On', false: 'Off' } },
        { key: 'guidance', label: 'Quest guidance', vals: ['off', 'light', 'full'], names: { off: 'Off (journal only)', light: 'Light (compass names the goal)', full: 'Full (arrow, steps & beacon)' } },
        { key: 'tips', label: 'Tutorial tips', vals: [true, false], names: { true: 'On', false: 'Off' } },
        { key: '_close', label: 'Done' }
      ];
      let h;
      const render = (start) => {
        if (h) this.pop(h);
        h = this.makeList(ul, OPTS.map(o => ({ label: o.label, sub: o.names ? o.names[st[o.key]] : '', value: o })), {
          start,
          onPick: (it, i) => { if (it.value.key === '_close') return close(); cycle(it.value, 1); render(i); },
          onSide: (d, it, i) => { if (it.value.key === '_close') return; cycle(it.value, d === 'left' ? -1 : 1); render(i); },
          onBack: () => close()
        });
        this.push(h);
      };
      const cycle = (o, d) => { const i = o.vals.indexOf(st[o.key]); st[o.key] = o.vals[(i + d + o.vals.length) % o.vals.length]; GR.State.saveSettings(); GR.Audio.sfx('move'); };
      const close = () => { this.pop(h); this.closePanel(m); back && back(); };
      render(0);
    },

    /* ---------------- save / load */
    saveLoad(mode, back, onLoaded) {
      const m = this.panel(mode === 'save' ? 'Save Game' : 'Load Game', `<ul class="list slots"></ul><p class="help small">Saves are stored in this browser.</p>`);
      const ul = m.querySelector('ul');
      let h;
      const fmtT = s => { s = Math.floor(s); return Math.floor(s / 3600) + 'h ' + String(Math.floor(s / 60) % 60).padStart(2, '0') + 'm'; };
      const render = () => {
        if (h) this.pop(h);
        const fmtD = w => { const d = new Date(w); return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); };
        const items = GR.State.slotIds().filter(i => !(mode === 'save' && i === 'auto')).map(i => {
          const s = GR.State.slotInfo(i);
          const nm = i === 'auto' ? 'Autosave' : 'Slot ' + i;
          return { label: nm + (s ? ' — ' + s.name + ', Lv ' + s.lvl + ', Ch ' + s.chapter : ' — empty'), sub: s ? (GR.DATA.maps[s.map] ? GR.DATA.maps[s.map].name : s.map) + ' · ' + fmtT(s.time) + ' · ' + fmtD(s.when) : '', value: i, disabled: mode === 'load' && !s };
        });
        items.push({ label: 'Back', value: 0 });
        h = this.makeList(ul, items, {
          onPick: it => {
            if (!it.value) return close();
            if (mode === 'save') {
              const ok = GR.State.save(it.value, 'Manual save');
              this.toast(ok ? 'Saved to slot ' + it.value : 'Saved for this session only (browser storage is blocked)', ok ? 'good' : 'bad');
              render();
            } else { this.pop(h); this.closePanel(m); onLoaded && onLoaded(); GR.Game.loadSlot(it.value); }
          },
          onBack: () => close()
        });
        this.push(h);
      };
      const close = () => { this.pop(h); this.closePanel(m); back && back(); };
      render();
    },

    /* ---------------- pause menu */
    pause() {
      if (this.modal()) return;
      GR.Audio.sfx('ok');
      GR.Tutorial.event('menu');
      const m = this.panel('', `
        <div class="pm">
          <ul class="list tabs"></ul>
          <div class="pane"><div class="pane-body"></div><ul class="list pane-list"></ul><p class="pane-help"></p></div>
        </div>`, 'pause');
      m.querySelector('h2').remove();
      const tabsEl = m.querySelector('.tabs'), body = m.querySelector('.pane-body'), plist = m.querySelector('.pane-list'), help = m.querySelector('.pane-help');
      const TABS = [
        { label: 'Status', value: 'status' }, { label: 'Army', value: 'army' }, { label: 'Items', value: 'items' }, { label: 'Quests', value: 'quests' },
        { label: 'Save', value: 'save' }, { label: 'Load', value: 'load' }, { label: 'Settings', value: 'settings' }, { label: 'How to Play', value: 'help' },
        { label: 'Quit to Title', value: 'quit' }, { label: 'Close', value: 'close' }
      ];
      let th, ph = null;
      const close = () => { if (ph) this.pop(ph); this.pop(th); this.closePanel(m); GR.UI.updateHUD(); };
      const clearPane = () => { if (ph) { this.pop(ph); ph = null; } plist.innerHTML = ''; help.textContent = ''; };
      const render = (v, enter) => {
        clearPane();
        const S = GR.S, p = S.p;
        if (v === 'status') {
          const A = GR.Army, ready = S.army.filter(x => !x.hurt).length;
          body.innerHTML = `<div class="status-card"><img class="big-portrait" src="${GR.Art.portraits.player}" alt="">
            <div><h3>${esc(S.name)} <small>Heir of Fileford</small></h3>
            <p>Level ${p.lvl} · XP ${p.xp}/${GR.Game.xpReq(p.lvl)}</p>
            <p>Army ${S.army.length} pieces (${ready} ready) · Command ${A.cap(S)} on a board</p>
            <p>Chapter ${S.chapter || 1}</p>
            <p class="small">Battles won ${S.stats.won || 0} · lost ${S.stats.lost || 0} · Duels won ${S.stats.duels || 0}</p></div></div>`;
        } else if (v === 'items') {
          body.innerHTML = `<p class="gold-line"><img src="${GR.Art.iconSrc('coin')}" alt=""> ${S.gold} crowns</p>`;
          const ids = Object.keys(S.inv).filter(id => S.inv[id] > 0);
          if (!ids.length) { body.innerHTML += '<p>Your pack is empty.</p>'; return; }
          const order = { use: 0, charm: 1, key: 2 };
          ids.sort((a, b) => order[GR.DATA.items[a].type] - order[GR.DATA.items[b].type]);
          const items = ids.map(id => { const it = GR.DATA.items[id]; return { label: it.name + (S.charm === id ? ' (equipped)' : ''), sub: it.type === 'key' ? (S.inv[id] > 1 ? 'Key ×' + S.inv[id] : (it.gift ? 'Gift' : 'Key')) : '×' + S.inv[id], icon: it.icon, value: id }; });
          ph = this.makeList(plist, items, {
            onFocus: it => { help.textContent = GR.DATA.items[it.value].desc; },
            onPick: it => { const msg = GR.Inv.useField(it.value); this.toast(msg); render('items', true); },
            onBack: () => { render('items'); this.push(th); }
          });
          if (enter) { this.pop(th); this.push(ph); } else help.textContent = 'Press Z to browse and use items.';
          return;
        } else if (v === 'army') {
          const A = GR.Army;
          body.innerHTML = '<p class="small">Your pieces. Captured pieces are hurt until you rest at an inn or use a Mending Tonic. Experienced pieces can be promoted at a Promotion Shrine.</p>';
          const items = A.sorted(S).map(x => ({ label: A.label(x), sub: (x.hero ? 'You' : 'Lv ' + x.lvl + ' · ' + x.xp + '/' + A.xpNeed(x.lvl) + ' xp') + (x.hurt ? ' · hurt' : '') + (A.canPromote(x).length ? ' · can promote' : ''), value: x.id }));
          ph = this.makeList(plist, items, {
            onFocus: it => { const x = S.army.find(y => y.id === it.value); help.textContent = A.describe(x); },
            onBack: () => { render('army'); this.push(th); }
          });
          if (enter) { this.pop(th); this.push(ph); } else help.textContent = 'Press Z to look over your army.';
          return;
        } else if (v === 'quests') {
          const list = GR.Quests.list();
          if (!list.length) { body.innerHTML = '<p>No quests yet.</p>'; return; }
          const tid = GR.Quests.tracked();
          body.innerHTML = '<p class="small">Press Z on a quest to follow it with the compass.</p>';
          ph = this.makeList(plist, list.map(q => ({ label: (q.id === tid ? '★ ' : '') + q.def.title, sub: q.done ? 'Done' : q.def.type, value: q.id, disabled: q.done })), {
            onFocus: it => { const q = list.find(x => x.id === it.value); const t = GR.Quests.stage(q.id) >= 0 && !q.done && GR.DATA.quests[q.id].where ? GR.DATA.quests[q.id].where(GR.Quests.stage(q.id), S) : null; help.textContent = q.text + (t ? '  ·  Where: ' + t.label + ' (' + GR.DATA.maps[t.map].name + ')' : ''); },
            onPick: it => { GR.Quests.track(it.value); render('quests', true); },
            onBack: () => { render('quests'); this.push(th); }
          });
          if (enter) { this.pop(th); this.push(ph); }
          return;
        } else body.innerHTML = '';
      };
      th = this.makeList(tabsEl, TABS, {
        onFocus: it => render(it.value),
        onPick: it => {
          const v = it.value;
          if (v === 'close') return close();
          if (v === 'save') { this.pop(th); m.hidden = true; this.saveLoad('save', () => { m.hidden = false; this.push(th); }); return; }
          if (v === 'load') { this.pop(th); m.hidden = true; this.saveLoad('load', () => { m.hidden = false; this.push(th); }, () => { this.closePanel(m); }); return; }
          if (v === 'settings') { this.pop(th); m.hidden = true; this.settingsPanel(() => { m.hidden = false; this.push(th); }); return; }
          if (v === 'quit') { close(); GR.Game.toTitle(); return; }
          if (v === 'help') { this.pop(th); m.hidden = true; this.howTo(() => { m.hidden = false; this.push(th); }, () => { this.closePanel(m); }); return; }
          render(v, true);
        },
        onBack: () => close()
      });
      this.push(th);
    },

    /* ---------------- shop */
    shop(id) {
      return new Promise(res => {
        const sh = GR.DATA.shops[id], S = GR.S;
        const m = this.panel(sh.name, `<div class="shop"><img class="big-portrait" src="${GR.Art.portraits[sh.keeper]}" alt=""><div class="shop-main"><p class="gold-line"></p><div class="row tabs-row"><button class="opt tabb" data-m="buy">Buy</button><button class="opt tabb" data-m="sell">Sell</button></div><ul class="list shop-list"></ul><p class="pane-help"></p></div></div>`, 'shopm');
        const ul = m.querySelector('.shop-list'), help = m.querySelector('.pane-help'), gl = m.querySelector('.gold-line');
        let mode = 'buy', h;
        const LINES = ['"An excellent choice. I say that about everything, but this time I mean it."', '"Sold! No refunds. Well — refunds in spirit."', '"You have a good eye. Or a desperate one. Both are welcome."'];
        const render = (start = 0) => {
          if (h) this.pop(h);
          gl.innerHTML = `<img src="${GR.Art.iconSrc('coin')}" alt=""> ${S.gold} crowns · <b>${mode === 'buy' ? 'Buying' : 'Selling'}</b> <small>(←/→ to switch)</small>`;
          m.querySelectorAll('.tabb').forEach(b => b.classList.toggle('sel', b.dataset.m === mode));
          let items;
          if (mode === 'buy') items = sh.stock.map(k => { const it = GR.DATA.items[k], pr = it.price; return { label: it.name, sub: pr + 'c' + ' · have ' + GR.Inv.count(k), icon: it.icon, value: k, disabled: S.gold < pr }; });
          else { items = Object.keys(S.inv).filter(k => S.inv[k] > 0 && GR.DATA.items[k].type !== 'key' && GR.Inv.sellPrice(k) > 0).map(k => { const it = GR.DATA.items[k]; return { label: it.name, sub: '+' + GR.Inv.sellPrice(k) + 'c · ×' + S.inv[k], icon: it.icon, value: k }; }); if (!items.length) items = [{ label: 'Nothing to sell', value: null, disabled: true }]; }
          items.push({ label: 'Leave', value: '_leave' });
          h = this.makeList(ul, items, {
            start,
            onFocus: it => { help.textContent = it.value && it.value !== '_leave' ? GR.DATA.items[it.value].desc : (it.value === '_leave' ? '"Come back when you\'ve forgotten what you bought!"' : ''); },
            onPick: (it, i) => {
              if (it.value === '_leave') return close();
              if (!it.value) return;
              if (mode === 'buy') { const pr = GR.DATA.items[it.value].price; S.gold -= pr; GR.Inv.add(it.value, 1, false); GR.Audio.sfx('coin'); help.textContent = GR.DATA.speakers[sh.keeper].name.split(' ')[0] + ': ' + LINES[Math.floor(Math.random() * LINES.length)]; }
              else { S.gold += GR.Inv.sellPrice(it.value); GR.Inv.remove(it.value, 1); GR.Audio.sfx('coin'); }
              GR.UI.updateHUD(); render(i);
            },
            onSide: () => { mode = mode === 'buy' ? 'sell' : 'buy'; GR.Audio.sfx('move'); render(0); },
            onBack: () => close()
          });
          this.push(h);
        };
        m.querySelectorAll('.tabb').forEach(b => b.onclick = () => { mode = b.dataset.m; render(0); });
        const close = () => { this.pop(h); this.closePanel(m); res(); };
        render();
      });
    },

    /* ---------------- epilogue */
    epilogue(pages, onDone) {
      GR.Game.scene = 'ending';
      GR.Music.play('ending');
      this.showHUD(false);
      const el = $('#prologue'); el.hidden = false; el.classList.add('ending');
      let i = 0;
      const show = () => {
        const pg = pages[i];
        if (GR.Cine && i % 2 === 0) GR.Cine.burst(i === 0 ? 'fireflies' : 'sparkle', 7);
        el.innerHTML = `<div class="card end"><h2>${esc(pg.title)}</h2>${pg.text.map(t => `<p>${esc(t)}</p>`).join('')}<small>${i + 1} / ${pages.length} · Z / tap to continue</small></div>`;
      };
      const next = () => { i++; GR.Audio.sfx('move'); if (i >= pages.length) end(); else show(); };
      const end = () => { this.pop(h); el.hidden = true; el.classList.remove('ending'); el.onclick = null; if (onDone) onDone(); else GR.Game.toTitle(); };
      const h = { onKey: a => { if (a === 'ok') next(); } };
      el.onclick = next;
      this.push(h); show();
    }
  };
  GR.UI = UI;
})();

