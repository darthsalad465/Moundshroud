/* Gambit Road — chess battles.
 * GR.Board: draws any board (6x6 to 16x16 and the 8x8 duel board) on a canvas with pixel-art pieces, and maps clicks to squares.
 * GR.Battle: a Chess Wars battle (web/js/chess-wars-engine.js) between your army and a grey group.
 *   setup(S, groupId, chosenIds) is pure and testable: it builds the ChessWars game and records which army piece stands where.
 *   start(groupId, opts) shows the overlay: pick pieces, arrange (swap two of your squares), play, result.
 *   The computer always thinks in a Web Worker, so the page never freezes. Resolves { result, deployed, captured, promoted }. */
(function (root) {
  const CW = () => root.ChessWars;

  /* ---------------------------------------------------------------- pure setup */
  function setup(S, groupId, chosenIds) {
    const W = CW(), g = root.GR.DATA.groups[groupId]; if (!g) throw new Error('no group ' + groupId);
    const d = W.dims(g.n), game = W.create(d.w, d.h);
    const A = root.GR.Army;
    let chosen = (chosenIds || A.pick(S).map(x => x.id)).map(id => S.army.find(x => x.id === id)).filter(Boolean);
    if (!chosen.some(x => x.hero)) chosen = [S.army.find(x => x.hero)].concat(chosen);
    W.autoPlace(game, 1, A.toArmy(chosen), 'lines');
    W.autoPlace(game, -1, g.army, 'lines');
    W.begin(game);
    /* who stands where: the hero takes the king square, others fill squares of their type in order */
    const queue = {}; chosen.forEach(x => { (queue[x.type] = queue[x.type] || []).push(x.id); });
    const owner = new Array(game.sq.length).fill(null), deployed = [];
    for (let i = game.sq.length - 1; i >= 0; i--) {
      const p = game.sq[i]; if (p <= 0) continue;
      const id = (queue[p] || []).shift(); if (id) { owner[i] = id; deployed.push(id); }
    }
    return { game, owner, deployed, group: g };
  }
  /* apply a move and keep the owner map in step: returns { captured: id|null, promoted: id|null } */
  function track(st, m) {
    const W = CW(), f = W.from(m), t = W.to(m), side = st.game.side, out = { captured: null, promoted: null };
    if (side > 0) { st.owner[t] = st.owner[f]; st.owner[f] = null; if (m & W.PROMO) out.promoted = st.owner[t]; }
    else if (st.owner[t]) { out.captured = st.owner[t]; st.owner[t] = null; }
    W.play(st.game, m);
    return out;
  }
  /* swap two of your squares before the battle (both inside your setup zone) */
  function swap(st, a, b) {
    const W = CW(), z = W.zone(st.game.w, st.game.h, 1);
    if (a === b || !z.includes(a) || !z.includes(b)) return false;
    if (st.game.sq[a] < 0 || st.game.sq[b] < 0 || (!st.game.sq[a] && !st.game.sq[b])) return false;
    [st.game.sq[a], st.game.sq[b]] = [st.game.sq[b], st.game.sq[a]];
    [st.owner[a], st.owner[b]] = [st.owner[b], st.owner[a]];
    return true;
  }

  /* ---------------------------------------------------------------- board drawing */
  const sprites = {};
  function pieceSprite(t, side) {
    const k = t + ':' + side; if (sprites[k]) return sprites[k];
    const A = root.GR.Art, P = root.GR.PAL, p = A.Painter(16, 16);
    if (side > 0) A.chessPiece(p, t, 0, P.parch2, P.white, P.ink); else A.chessPiece(p, t, 0, P.stone1, P.stone2, P.violet4);
    p.outline(P.ink);
    return (sprites[k] = p.c);
  }
  const Board = {
    /* draw: o = { w, h, sq(i) -> piece (signed type), sel, targets[], last[from,to], zone[], hint(i) -> css colour, flip } */
    draw(cv, o) {
      const box = cv.parentElement.getBoundingClientRect();
      const s = Math.max(18, Math.floor(Math.min((box.width || 320) / o.w, (box.height || 320) / o.h)));
      const dpr = root.devicePixelRatio || 1;
      cv.style.width = s * o.w + 'px'; cv.style.height = s * o.h + 'px';
      cv.width = Math.round(s * o.w * dpr); cv.height = Math.round(s * o.h * dpr);
      const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.imageSmoothingEnabled = false;
      const P = root.GR.PAL, zone = new Set(o.zone || []), tg = new Set(o.targets || []);
      cv._s = s; cv._w = o.w; cv._h = o.h; cv._flip = !!o.flip;
      for (let i = 0; i < o.w * o.h; i++) {
        const c = i % o.w, r = (i / o.w) | 0, dc = o.flip ? o.w - 1 - c : c, dr = o.flip ? o.h - 1 - r : r;
        const px = dc * s, py = dr * s;
        x.fillStyle = (c + r) % 2 ? '#8a5a36' : '#e7d2a6'; x.fillRect(px, py, s, s);
        if (zone.has(i)) { x.fillStyle = 'rgba(216,180,94,.2)'; x.fillRect(px, py, s, s); }
        if (o.last && (o.last[0] === i || o.last[1] === i)) { x.fillStyle = 'rgba(242,200,80,.42)'; x.fillRect(px, py, s, s); }
        if (o.sel === i) { x.fillStyle = 'rgba(121,168,138,.65)'; x.fillRect(px, py, s, s); }
        const pc = o.sq(i);
        if (pc) x.drawImage(pieceSprite(Math.abs(pc), pc > 0 ? 1 : -1), px + s * 0.06, py + s * 0.02, s * 0.88, s * 0.88);
        if (o.check === i) { x.strokeStyle = '#c2453c'; x.lineWidth = Math.max(2, s / 10); x.strokeRect(px + 1, py + 1, s - 2, s - 2); }
        if (tg.has(i)) { x.fillStyle = pc ? 'rgba(194,69,60,.55)' : 'rgba(22,17,28,.45)'; x.beginPath(); x.arc(px + s / 2, py + s / 2, pc ? s * 0.42 : s * 0.14, 0, Math.PI * 2); if (pc) { x.lineWidth = Math.max(2, s / 12); x.strokeStyle = x.fillStyle; x.stroke(); } else x.fill(); }
      }
      x.strokeStyle = P.ink; x.lineWidth = 2; x.strokeRect(1, 1, s * o.w - 2, s * o.h - 2);
    },
    squareAt(cv, ev) {
      const r = cv.getBoundingClientRect(), s = cv._s; if (!s) return -1;
      let c = Math.floor((ev.clientX - r.left) / s), rr = Math.floor((ev.clientY - r.top) / s);
      if (c < 0 || rr < 0 || c >= cv._w || rr >= cv._h) return -1;
      if (cv._flip) { c = cv._w - 1 - c; rr = cv._h - 1 - rr; }
      return rr * cv._w + c;
    },
    /* the shared overlay shell: header, board area, side panel */
    open(title) {
      const el = document.createElement('div'); el.className = 'gr-battle'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title);
      el.innerHTML = '<div class="gb-head"><b class="gb-title"></b><span class="gb-msg" aria-live="polite"></span></div><div class="gb-main"><div class="gb-wrap"><canvas class="gb-board" aria-label="Chessboard"></canvas></div><div class="gb-side"></div></div>';
      el.querySelector('.gb-title').textContent = title;
      (document.getElementById('stage') || document.body).appendChild(el);
      return el;
    },
    sprite: pieceSprite
  };

  /* ---------------------------------------------------------------- the battle screen */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function start(groupId, opts = {}) {
    const GR = root.GR, S = GR.S, A = GR.Army, W = CW(), g = GR.DATA.groups[groupId];
    return new Promise(resolve => {
      const el = Board.open(g.name), side = el.querySelector('.gb-side'), msg = el.querySelector('.gb-msg'), cv = el.querySelector('.gb-board');
      let st = null, phase = 'pick', sel = -1, targets = [], last = null, worker = null, wid = 0, thinking = false, armed = false, done = false;
      const captured = [], promoted = [];
      const chosen = new Set(A.pick(S).map(x => x.id));
      try { GR.Music.play(g.boss ? 'boss' : 'battle'); } catch (e) { }
      const stopWorker = () => { if (worker) { try { worker.terminate(); } catch (e) { } worker = null; } thinking = false; wid++; };
      const finish = result => {
        if (done) return; done = true; stopWorker(); window.removeEventListener('resize', redraw); el.remove();
        resolve({ result, deployed: st ? st.deployed.slice() : [], captured: captured.slice(), promoted: promoted.slice() });
      };
      el._finish = finish;
      function redraw() {
        if (!st) { cv.style.display = 'none'; return; }
        cv.style.display = '';
        Board.draw(cv, { w: st.game.w, h: st.game.h, sq: i => st.game.sq[i], sel, targets, last, zone: phase === 'arrange' ? W.zone(st.game.w, st.game.h, 1) : null });
      }
      window.addEventListener('resize', redraw);
      const armyLine = a => [5, 4, 3, 2, 1, 6].filter(t => +a[t]).map(t => A.GLYPH[t] + '×' + a[t]).join('  ');
      function pickPhase() {
        phase = 'pick'; st = setup(S, groupId, [...chosen]); sel = -1; targets = []; last = null; redraw();
        const d = W.dims(g.n), cap = A.cap(S);
        msg.textContent = 'Choose your pieces (' + chosen.size + ' / ' + cap + ').';
        const rows = A.sorted(S).map(x => {
          const on = chosen.has(x.id), dis = x.hero || x.hurt || (!on && chosen.size >= cap);
          return '<label class="gb-pick' + (x.hurt ? ' hurt' : '') + '"><input type="checkbox" data-id="' + x.id + '"' + (on ? ' checked' : '') + (dis ? ' disabled' : '') + '> ' + esc(A.label(x)) + (x.hero ? '' : ' <small>Lv ' + x.lvl + (x.hurt ? ', hurt' : '') + '</small>') + '</label>';
        }).join('');
        side.innerHTML = '<p class="gb-info">' + esc(g.desc || '') + '</p><p class="gb-info">Board ' + d.w + 'x' + d.h + ' · Enemy: ' + armyLine(g.army) + (+g.army[6] ? '' : ' (no king: take every piece)') + '</p>' +
          '<div class="gb-list">' + rows + '</div><div class="gb-btns"><button type="button" class="opt" data-a="arrange">To the board ›</button>' + (opts.noFlee ? '' : '<button type="button" class="opt" data-a="flee">' + (opts.practice ? 'Leave the drill' : 'Withdraw') + '</button>') + '</div>';
        side.querySelectorAll('input[type=checkbox]').forEach(cb => cb.onchange = () => { if (cb.checked) chosen.add(cb.dataset.id); else chosen.delete(cb.dataset.id); pickPhase(); });
      }
      function arrangePhase() {
        phase = 'arrange'; sel = -1; targets = []; last = null;
        st = setup(S, groupId, [...chosen]);
        const left = [...chosen].filter(id => !st.deployed.includes(id)).length;
        msg.textContent = 'Arrange: click two of your squares in the gold area to swap them.' + (left ? ' ' + left + ' pieces did not fit on this board.' : '');
        side.innerHTML = '<p class="gb-info">You play the light pieces, from the bottom. Kings are captured, not checkmated: lose your king and the battle is lost.</p><div class="gb-btns"><button type="button" class="opt" data-a="begin">Begin battle ⚔</button><button type="button" class="opt" data-a="pick">‹ Change pieces</button></div>';
        redraw();
      }
      function playPhase() {
        phase = 'play'; sel = -1; targets = [];
        side.innerHTML = '<p class="gb-info gb-tally"></p><div class="gb-btns"><button type="button" class="opt" data-a="resign">🏳 Resign</button></div>';
        status(); redraw();
      }
      function status() {
        if (!st) return;
        const a = W.count(st.game, 1), b = W.count(st.game, -1);
        const t = side.querySelector('.gb-tally'); if (t) t.textContent = 'Your pieces ' + a.n + ' · Theirs ' + b.n + ' · Move ' + (Math.floor(st.game.ply / 2) + 1);
        msg.textContent = st.game.over ? '' : thinking ? 'The grey army is thinking…' : 'Your move.';
      }
      function over() {
        const o = st.game.over; phase = 'over'; stopWorker();
        const win = o.winner === 1, draw = !!o.draw;
        msg.textContent = (win ? 'Victory! ' : draw ? 'Draw. ' : 'Defeat. ') + o.txt + '.';
        side.innerHTML = '<p class="gb-info">' + (win ? 'The grey pieces crumble and colour comes back to the land.' : draw ? 'Neither army can win. The grey pieces pull back, and so do you.' : o.txt === 'You resigned' ? 'You call the retreat. Your pieces fall back with you.' : 'Your king is taken.') + '</p><div class="gb-btns"><button type="button" class="opt" data-a="done">Continue ›</button></div>';
        side.dataset.result = win ? 'win' : draw ? 'draw' : 'lose';
        try { GR.Audio.sfx(win ? 'level' : 'hurt'); } catch (e) { }
        redraw();
      }
      function after(m) {
        const r = track(st, m); last = [W.from(m), W.to(m)];
        if (r.captured) captured.push(r.captured);
        if (r.promoted) promoted.push(r.promoted);
        try { GR.Audio.sfx(r.captured ? 'hit' : 'move'); } catch (e) { }
        if (st.game.over) { redraw(); over(); return; }
        status(); redraw();
        if (st.game.side < 0) aiMove();
      }
      function aiMove() {
        thinking = true; status();
        const my = ++wid, opt = W.AI[g.ai] || W.AI.normal;
        const done2 = r => {
          if (done || my !== wid) return; thinking = false;
          const legal = W.gen(st.game); const mv = r && legal.includes(r.move) ? r.move : legal[0];
          if (mv === undefined) { st.game.over = W.result(st.game) || { draw: true, txt: 'the grey army has no move' }; over(); return; }
          after(mv);
        };
        try {
          if (!worker) { worker = new Worker('/web/js/chess-wars-engine.js'); worker.onerror = () => { worker = null; if (my === wid) setTimeout(() => done2(W.think(st.game, opt)), 20); }; }
          worker.onmessage = e => { if (e.data && e.data.id === my) done2(e.data); };
          worker.postMessage({ id: my, game: W.save(st.game), opt });
        } catch (e) { setTimeout(() => done2(W.think(st.game, opt)), 20); }
      }
      cv.addEventListener('click', ev => {
        if (!st) return;
        const i = Board.squareAt(cv, ev); if (i < 0) return;
        if (phase === 'arrange') {
          const z = W.zone(st.game.w, st.game.h, 1);
          if (!z.includes(i)) return;
          if (sel < 0) { if (st.game.sq[i] > 0) sel = i; }
          else { if (swap(st, sel, i)) { try { GR.Audio.sfx('move'); } catch (e) { } } sel = -1; }
          redraw(); return;
        }
        if (phase !== 'play' || thinking || st.game.side < 0 || st.game.over) return;
        if (sel >= 0 && targets.includes(i)) { const m = W.gen(st.game).find(x => W.from(x) === sel && W.to(x) === i); sel = -1; targets = []; if (m !== undefined) after(m); return; }
        if (st.game.sq[i] > 0) { sel = i; targets = W.gen(st.game).filter(x => W.from(x) === i).map(x => W.to(x)); }
        else { sel = -1; targets = []; }
        redraw();
      });
      side.addEventListener('click', ev => {
        const b = ev.target.closest('button[data-a]'); if (!b) return;
        const a = b.dataset.a;
        if (a === 'arrange') arrangePhase();
        else if (a === 'pick') pickPhase();
        else if (a === 'begin') playPhase();
        else if (a === 'flee') finish('flee');
        else if (a === 'done') finish(side.dataset.result || 'lose');
        else if (a === 'resign') {
          if (!armed) { armed = true; b.textContent = '🏳 Click again to resign'; setTimeout(() => { armed = false; if (b.isConnected) b.textContent = '🏳 Resign'; }, 4000); return; }
          armed = false; st.game.over = { winner: -1, txt: 'You resigned' }; over();
        }
      });
      pickPhase();
    });
  }

  const API = { setup, track, swap, start };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root && root.GR) { root.GR.Battle = API; root.GR.Board = Board; }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null));
