// Chess > ⚔ Wars: big chess battles on boards from 6x6 (36 squares) to 32x32 (1,024 squares) with any armies.
//   Sandbox: pick the board by its total squares, how many of each piece each side gets (uneven is fine), and the opponent.
//   Campaign: ten battles with growing armies and boards; won battles and the next unlocked one are saved.
//   Every battle starts with a setup phase: each side places its own army on its home rows in any formation.
// Rules and the search live in chess-wars-engine.js (window.ChessWars); the computer thinks in a Web Worker so the board never freezes.
// Saved in localStorage: 'chwars' { won: { battleId: true }, cfg: last sandbox settings }, 'chwars_game' the battle in progress (resume).
(() => {
  const UI = window.ChessUI, W = window.ChessWars; if (!UI || !W) return;
  const rd = (k, d) => { try { return JSON.parse(ls.get(k, JSON.stringify(d))) || d; } catch (e) { return d; } };
  const wr = (k, v) => { try { ls.set(k, JSON.stringify(v)); } catch (e) { } };
  const e2 = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TYPES = [6, 5, 4, 3, 2, 1], GLY = { 1: '♟', 2: '♞', 3: '♝', 4: '♜', 5: '♛', 6: '♚' }, TN = { 1: 'Pawns', 2: 'Knights', 3: 'Bishops', 4: 'Rooks', 5: 'Queens', 6: 'Kings' };
  const SIZES = [36, 64, 100, 144, 196, 256, 324, 400, 576, 784, 1024];
  const LEVELS = [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']];
  const sideName = s => s > 0 ? 'White' : 'Black';
  const pieceHtml = p => { try { if (window.ChessSet && ChessSet.html) return ChessSet.html(p); } catch (e) { } return '<span class="pc ' + (p > 0 ? 'w' : 'b') + '">' + GLY[Math.abs(p)] + '</span>'; };
  const armyLine = a => TYPES.filter(t => +a[t]).map(t => a[t] + GLY[t]).join(' ') || 'no pieces';
  const RULES = 'Pieces move as in chess. Pawns step one square (two on their first move) and capture one square diagonally; no castling or en passant. ' +
    'A pawn reaching the far edge becomes a queen. Kings are captured, not checkmated: an army that started with kings loses when its last king is taken; an army without kings loses when every piece is gone. ' +
    'Each side sets up on its own home rows (its half of the board less one row). No legal move, only kings left, or a long quiet spell with no capture or pawn move is a draw.';

  const CSS = '.cww{display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start}.cwb{display:grid;user-select:none;width:max-content;box-shadow:0 2px 10px rgba(0,0,0,.25);overflow:hidden}' +
    '.cws{width:var(--sz);height:var(--sz);display:flex;align-items:center;justify-content:center;position:relative;cursor:pointer}.cws.l{background:var(--sqL,#eeeed2)}.cws.d{background:var(--sqD,#769656)}' +
    '.cws.z::after{content:"";position:absolute;inset:0;background:rgba(80,160,255,.22);pointer-events:none}.cws.lm::after{content:"";position:absolute;inset:0;background:var(--hlast,rgba(255,220,0,.4));pointer-events:none}' +
    '.cws.sel{box-shadow:inset 0 0 0 3px var(--acc,#3a7)}.cws.tg::before{content:"";position:absolute;width:30%;height:30%;border-radius:50%;background:rgba(0,0,0,.28);z-index:2;pointer-events:none}.cws.tg.cap::before{width:86%;height:86%;background:none;border:3px solid rgba(200,40,40,.6)}' +
    '.cws.chk{background:radial-gradient(circle,rgba(230,40,40,.75),transparent 72%)}.cws .pc{position:relative;z-index:1;pointer-events:none}.cws .pc:not(.svg){font-size:calc(var(--sz)*.8);line-height:1}' +
    '.cwpal{display:flex;gap:6px;flex-wrap:wrap}.cwpal button{min-width:64px}.cwnum{width:58px}.cwtab td{padding:3px 6px}.cwbig{font-size:22px}';

  UI.sections.wars = function (host) {
    if (!document.getElementById('cwstyle')) { const s = document.createElement('style'); s.id = 'cwstyle'; s.textContent = CSS; document.head.appendChild(s); }
    let G = null, meta = null, sel = -1, targets = [], worker = null, wid = 0, thinking = false, dead = false, flipped = false, armed = '';
    const store = () => { const o = rd('chwars', {}); o.won = o.won || {}; return o; };
    const q = id => host.querySelector('#' + id);
    const stopWorker = () => { if (worker) { try { worker.terminate(); } catch (e) { } worker = null; } thinking = false; wid++; };

    /* ---------- home ---------- */
    function home() {
      stopWorker(); G = null; meta = null;
      const st = store(), saved = rd('chwars_game', null), won = W.CAMPAIGN.filter(c => st.won[c.id]).length;
      host.innerHTML = '<div style="max-width:980px"><h3 style="margin:0 0 4px">⚔ Chess Wars</h3><p class="small mute" style="margin:0 0 10px">Big battles: any number of pieces against any number, on boards from 36 up to 1,024 squares. Each side places its own army in a formation of its choice before the fight.</p>' +
        (saved && saved.meta && !saved.game.over ? '<div class="card" style="margin:0 0 10px"><b>Battle in progress</b><div class="small mute">' + e2(saved.meta.title) + ' · ' + saved.game.w + '×' + saved.game.h + ' · move ' + (Math.floor(saved.game.ply / 2) + 1) + '</div><div class="row" style="gap:6px;margin-top:6px"><button class="ib on" id="cwres">▶ Resume</button><button class="ib" id="cwdrop">Abandon</button></div></div>' : '') +
        '<div class="acg"><div class="card" data-go="sandbox"><div class="cwbig">🧪</div><b>Sandbox</b><div class="small">Choose the board size, how many of each piece each side has, and who plays Black: the computer or a second player on this PC.</div></div>' +
        '<div class="card" data-go="campaign"><div class="cwbig">🗺</div><b>Campaign</b><div class="small">Ten battles against the computer, from an 8×8 skirmish to a 24×24 war. Win one to unlock the next.</div><div class="small mute" style="margin-top:4px">' + won + ' of ' + W.CAMPAIGN.length + ' won</div></div></div>' +
        '<div class="card small" style="margin-top:10px"><b>Rules of Chess Wars</b><div style="margin-top:4px">' + RULES + '</div></div></div>';
      host.onclick = ev => {
        const go = ev.target.closest('[data-go]'); if (go) return go.dataset.go === 'sandbox' ? sandbox() : campaign();
        if (ev.target.closest('#cwres')) return resume(saved);
        if (ev.target.closest('#cwdrop')) { wr('chwars_game', null); return home(); }
      };
    }

    /* ---------- sandbox settings ---------- */
    function sandbox() {
      const st = store(), c = Object.assign({ n: 64, a: Object.assign({}, W.CLASSIC), b: Object.assign({}, W.CLASSIC), vs: 'ai', level: 'normal', hide: true }, st.cfg || {});
      const draw = () => {
        const d = W.dims(c.n), cap = W.zone(d.w, d.h, 1).length, na = W.armySize(c.a), nb = W.armySize(c.b);
        const num = (s, t) => '<input type="number" class="cwnum" min="0" max="' + cap + '" data-s="' + s + '" data-t="' + t + '" value="' + (+c[s][t] || 0) + '">';
        host.innerHTML = '<div style="max-width:980px"><button class="ib" id="cwback">← Wars</button> <b style="margin-left:6px">🧪 Sandbox</b>' +
          '<div class="card" style="margin-top:10px"><b>Board size (total squares)</b><div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0">' + SIZES.map(n => { const x = W.dims(n); return '<button class="ib' + (x.n === d.n ? ' on' : '') + '" data-n="' + n + '">' + n + ' <span class="small mute">' + x.w + '×' + x.h + '</span></button>'; }).join('') + '</div>' +
          '<label class="row" style="gap:8px">Or type a total: <input type="number" id="cwn" min="36" max="1024" step="1" value="' + c.n + '" style="width:90px"> <span class="small">→ <b>' + d.w + ' × ' + d.h + ' = ' + d.n + ' squares</b>, ' + cap + ' setup squares per side</span></label></div>' +
          '<div class="card"><b>Armies</b> <span class="small mute">(uneven is fine; each army must fit its ' + cap + ' setup squares)</span><table class="cwtab" style="margin-top:6px"><tr><td></td><td><b>White</b></td><td><b>Black</b></td></tr>' +
          TYPES.map(t => '<tr><td>' + GLY[t] + ' ' + TN[t] + '</td><td>' + num('a', t) + '</td><td>' + num('b', t) + '</td></tr>').join('') +
          '<tr><td>Total</td><td><b style="color:' + (na > cap || !na ? 'var(--bad,#d33)' : 'inherit') + '">' + na + '</b></td><td><b style="color:' + (nb > cap || !nb ? 'var(--bad,#d33)' : 'inherit') + '">' + nb + '</b></td></tr></table>' +
          '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><button class="ib" data-pre="classic">Classic army each</button><button class="ib" data-pre="fill">Fill both zones</button><button class="ib" data-pre="copy">Copy White → Black</button><button class="ib" data-pre="horde">Pawn horde vs pieces</button></div>' +
          '<div class="small mute" style="margin-top:6px">An army with no king loses when every piece is gone; one with kings loses when its last king is captured.</div></div>' +
          '<div class="card"><b>Opponent</b><div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0"><button class="ib' + (c.vs === 'ai' ? ' on' : '') + '" data-vs="ai">🤖 Computer plays Black</button><button class="ib' + (c.vs === '2p' ? ' on' : '') + '" data-vs="2p">👥 Two players on this PC</button></div>' +
          (c.vs === 'ai' ? '<div class="row" style="gap:6px">Strength: ' + LEVELS.map(l => '<button class="ib' + (c.level === l[0] ? ' on' : '') + '" data-lv="' + l[0] + '">' + l[1] + '</button>').join('') + '</div>'
            : '<label class="chk"><input type="checkbox" id="cwhide"' + (c.hide ? ' checked' : '') + '> Hide each army while the other side sets up</label>') + '</div>' +
          '<div class="row" style="gap:8px;margin-top:4px"><button class="ib on" id="cwgo"' + (na > cap || nb > cap || !na || !nb ? ' disabled' : '') + '>⚔ To the setup</button>' + (na > cap || nb > cap ? '<span class="small" style="color:var(--bad,#d33)">Too many pieces for the setup rows: pick a bigger board.</span>' : !na || !nb ? '<span class="small" style="color:var(--bad,#d33)">Each side needs at least one piece.</span>' : '') + '</div></div>';
      };
      const keep = () => { const s2 = store(); s2.cfg = c; wr('chwars', s2); };
      draw();
      host.onclick = ev => {
        const t = ev.target.closest('button'); if (!t || t.disabled) return;
        if (t.id === 'cwback') return home();
        if (t.dataset.n) c.n = +t.dataset.n;
        else if (t.dataset.vs) c.vs = t.dataset.vs;
        else if (t.dataset.lv) c.level = t.dataset.lv;
        else if (t.dataset.pre) {
          const d = W.dims(c.n), cap = W.zone(d.w, d.h, 1).length, p = t.dataset.pre;
          if (p === 'classic') { c.a = Object.assign({}, W.CLASSIC); c.b = Object.assign({}, W.CLASSIC); }
          else if (p === 'copy') c.b = Object.assign({}, c.a);
          else if (p === 'fill') { const rows = cap / d.w, back = Math.max(1, Math.floor(rows / 2)), pieces = back * d.w, k = Math.max(1, Math.floor((pieces - 1) / 7)); /* the classic back rank: per queen, two rooks, two bishops, two knights */ const a = { 6: 1, 5: k, 4: 2 * k, 3: 2 * k, 2: 2 * k }; a[2] += Math.max(0, pieces - 1 - 7 * k); a[1] = cap - W.armySize(a); c.a = a; c.b = Object.assign({}, a); }
          else if (p === 'horde') { c.a = Object.assign({}, W.CLASSIC); c.b = { 1: Math.min(cap, Math.max(16, Math.round(cap * 0.8))), 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }; }
        }
        else if (t.id === 'cwgo') { keep(); const d = W.dims(c.n); return startSetup({ mode: 'sandbox', title: 'Sandbox ' + d.w + '×' + d.h, w: d.w, h: d.h, a: c.a, b: c.b, vs: c.vs, level: c.level, hide: c.vs === '2p' && c.hide }); }
        keep(); draw();
      };
      host.onchange = ev => {
        const t = ev.target;
        if (t.id === 'cwn') c.n = W.dims(+t.value).n;
        else if (t.id === 'cwhide') c.hide = t.checked;
        else if (t.dataset.s) c[t.dataset.s][t.dataset.t] = Math.max(0, Math.min(999, Math.round(+t.value) || 0));
        keep(); draw();
      };
    }

    /* ---------- campaign list ---------- */
    function campaign() {
      armed = '';
      const st = store();
      const open = i => i === 0 || st.won[W.CAMPAIGN[i - 1].id];
      host.innerHTML = '<div style="max-width:980px"><button class="ib" id="cwback">← Wars</button> <b style="margin-left:6px">🗺 Campaign</b> <span class="small mute">You are White. Your progress is saved on this PC.</span>' +
        '<div class="acg" style="margin-top:10px">' + W.CAMPAIGN.map((c, i) => { const d = W.dims(c.n), ok = open(i), won = st.won[c.id];
          return '<div class="card"' + (ok ? ' data-b="' + i + '"' : ' style="opacity:.55"') + '><div class="cwbig">' + (won ? '🏆' : ok ? '⚔' : '🔒') + '</div><b>' + (i + 1) + '. ' + e2(c.name) + '</b><div class="small mute">' + d.w + '×' + d.h + ' board · computer: ' + c.ai + '</div><div class="small" style="margin:4px 0">' + e2(c.story) + '</div><div class="small">You: ' + armyLine(c.you) + '<br>Enemy: ' + armyLine(c.foe) + '</div>' + (won ? '<div class="small" style="color:var(--good,#3a7)">Won</div>' : '') + '</div>'; }).join('') + '</div>' +
        '<div class="row" style="margin-top:8px"><button class="ib" id="cwreset">Reset campaign progress</button></div></div>';
      host.onclick = ev => {
        if (ev.target.closest('#cwback')) return home();
        const rs = ev.target.closest('#cwreset'); if (rs) { if (armed !== 'reset') { armed = 'reset'; rs.textContent = 'Click again to forget every won battle'; return; } armed = ''; const s2 = store(); s2.won = {}; wr('chwars', s2); return campaign(); }
        const b = ev.target.closest('[data-b]'); if (!b) return; const i = +b.dataset.b, c = W.CAMPAIGN[i], d = W.dims(c.n);
        startSetup({ mode: 'campaign', camp: c.id, title: 'Campaign ' + (i + 1) + ': ' + c.name, w: d.w, h: d.h, a: c.you, b: c.foe, vs: 'ai', level: c.ai, hide: false });
      };
      host.onchange = null;
    }

    /* ---------- board drawing ---------- */
    /* the nearest scrolling box around the tab, so the board fits what is actually visible */
    const scroller = () => { let el = host.parentElement; while (el && el !== document.body) { const o = getComputedStyle(el).overflowY; if (/auto|scroll/.test(o) && el.clientHeight > 100) return el; el = el.parentElement; } return null; };
    const toTop = () => { try { host.scrollIntoView({ block: 'start' }); } catch (e) { } };
    function cellSize() {
      const sp = scroller(), hw = host.clientWidth || 800, wAvail = Math.max(220, hw < 760 ? hw - 8 : Math.min(hw - 290, 980)), hAvail = Math.max(260, (sp ? sp.clientHeight : (window.innerHeight || 800) - 200) - 24);
      return Math.max(12, Math.min(60, Math.floor(Math.min(wAvail / G.w, hAvail / G.h))));
    }
    function boardHtml(opts) {
      const { w, h, sq } = G, sz = cellSize(), zoneSet = opts.zone ? new Set(opts.zone) : null, tg = new Set(targets.map(W.to));
      const last = G.hist.length ? G.hist[G.hist.length - 1] : null, chk = new Set();
      if (opts.play && !G.over) [1, -1].forEach(s => { if (W.kingAttacked(G, s)) sq.forEach((p, i) => { if (p === W.K * s) chk.add(i); }); });
      let out = '<div class="cwb acb" id="cwboard" style="--sz:' + sz + 'px;grid-template-columns:repeat(' + w + ',' + sz + 'px)">';
      for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
        const y = flipped ? h - 1 - r : r, x = flipped ? w - 1 - c : c, i = y * w + x, p = sq[i];
        const hidden = p && opts.hideSide && (p > 0) === (opts.hideSide > 0);
        let cls = 'cws ' + ((x + y) % 2 ? 'd' : 'l');
        if (zoneSet && zoneSet.has(i)) cls += ' z';
        if (last !== null && (W.from(last) === i || W.to(last) === i)) cls += ' lm';
        if (i === sel) cls += ' sel'; if (tg.has(i)) cls += ' tg' + (p ? ' cap' : ''); if (chk.has(i)) cls += ' chk';
        out += '<div class="' + cls + '" data-i="' + i + '">' + (p && !hidden ? pieceHtml(p) : '') + '</div>';
      }
      return out + '</div>';
    }
    const coord = i => { const x = i % G.w, y = (i / G.w) | 0; return (x < 26 ? String.fromCharCode(97 + x) : 'a' + String.fromCharCode(71 + x)) + (G.h - y); };

    /* ---------- setup phase ---------- */
    function startSetup(m) {
      stopWorker(); toTop(); meta = Object.assign({}, m); G = W.create(m.w, m.h); flipped = false; sel = -1; targets = [];
      setupSide(1);
    }
    function setupSide(side) {
      const army = side > 0 ? meta.a : meta.b, zone = W.zone(G.w, G.h, side), cap = zone.length;
      if (side < 0 && meta.vs === 'ai') { W.autoPlace(G, -1, army, meta.mode === 'campaign' && /cavalry|kingless|final/.test(meta.camp || '') ? 'random' : 'lines'); return beginBattle(); }
      if (side < 0 && meta.hide) { host.innerHTML = '<div class="card" style="max-width:520px;margin:30px auto;text-align:center"><div class="cwbig">🙈</div><b>White has placed its army.</b><p>Pass the PC to Black. White\'s formation stays hidden until the battle starts.</p><button class="ib on" id="cwready">I am Black: show my setup</button></div>'; host.onclick = ev => { if (ev.target.closest('#cwready')) paintSetup(side, army, zone, cap); }; return; }
      paintSetup(side, army, zone, cap);
    }
    function paintSetup(side, army, zone, cap) {
      flipped = meta.vs === '2p' && side < 0;
      let pick = TYPES.find(t => +army[t]) || 1;
      const placed = t => G.sq.reduce((n, p) => n + (p === t * side ? 1 : 0), 0);
      const left = t => Math.max(0, (+army[t] || 0) - placed(t));
      const total = () => TYPES.reduce((n, t) => n + left(t), 0);
      const draw = () => {
        if (!left(pick)) pick = TYPES.find(t => left(t)) || pick;
        host.innerHTML = '<div class="cww"><div>' + boardHtml({ zone, hideSide: meta.hide ? -side : 0 }) + '</div><div style="flex:1;min-width:250px;max-width:360px">' +
          '<b>' + e2(meta.title) + '</b><div class="acmsg" style="margin:6px 0"><b>' + sideName(side) + ': place your army.</b> Click a piece type, then click squares in your blue setup area. Click one of your placed pieces to take it back.</div>' +
          '<div class="cwpal">' + TYPES.filter(t => +army[t]).map(t => '<button class="ib' + (t === pick ? ' on' : '') + '" data-pk="' + t + '"' + (left(t) ? '' : ' disabled') + '>' + GLY[t] + ' ' + left(t) + '</button>').join('') + '</div>' +
          '<div class="small mute" style="margin:6px 0">' + total() + ' left to place · ' + cap + ' setup squares</div>' +
          '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="ib" id="cwauto">Auto: lines</button><button class="ib" id="cwrand">Auto: random</button><button class="ib" id="cwfill">Place the rest</button><button class="ib" id="cwclear">Clear</button></div>' +
          '<div class="row" style="gap:6px;margin-top:10px"><button class="ib on" id="cwdone">' + (total() ? 'Done (leave ' + total() + ' out)' : '✓ Done') + '</button><button class="ib" id="cwquit">← Wars</button></div>' +
          '<div class="small mute" style="margin-top:10px">' + RULES + '</div></div></div>';
      };
      draw();
      host.onchange = null;
      host.onclick = ev => {
        const b = ev.target.closest('button');
        if (b) {
          if (b.dataset.pk) { pick = +b.dataset.pk; return draw(); }
          if (b.id === 'cwquit') return home();
          if (b.id === 'cwauto' || b.id === 'cwrand') { W.autoPlace(G, side, army, b.id === 'cwrand' ? 'random' : 'lines'); return draw(); }
          if (b.id === 'cwclear') { zone.forEach(i => { G.sq[i] = 0; }); return draw(); }
          if (b.id === 'cwfill') { const free = zone.filter(i => !G.sq[i]); /* zone runs top to bottom: White's back row is at the end, Black's at the start */ TYPES.forEach(t => { const fromEnd = (t === W.P) !== (side > 0); let n = left(t); while (n-- > 0 && free.length) G.sq[free.splice(fromEnd ? free.length - 1 : 0, 1)[0]] = t * side; }); return draw(); }
          if (b.id === 'cwdone') {
            if (!G.sq.some(p => p && (p > 0) === (side > 0))) { A.toast('Place at least one piece.', 2500); return; }
            return side > 0 ? setupSide(-1) : beginBattle();
          }
          return;
        }
        const c = ev.target.closest('[data-i]'); if (!c) return; const i = +c.dataset.i;
        if (!zone.includes(i)) { A.toast(sideName(side) + ' sets up only in the blue area.', 2000); return; }
        if (G.sq[i] && (G.sq[i] > 0) === (side > 0)) { G.sq[i] = 0; return draw(); }
        if (G.sq[i]) return;
        if (!left(pick)) { A.toast('No ' + TN[pick].toLowerCase() + ' left. Pick another piece type.', 2000); return; }
        G.sq[i] = pick * side; draw();
      };
    }

    /* ---------- battle ---------- */
    function beginBattle() { toTop(); W.begin(G); flipped = false; sel = -1; targets = []; save(); battle(); }
    function save() { if (G && meta) wr('chwars_game', { meta, game: W.save(G) }); }
    function resume(saved) { stopWorker(); toTop(); meta = saved.meta; G = W.load(saved.game); sel = -1; targets = []; flipped = false; battle(); }
    const humanSide = s => meta.vs === '2p' || s > 0;
    function status() {
      if (G.over) return G.over.draw ? '🤝 Draw: ' + G.over.txt + '.' : (meta.vs === 'ai' ? (G.over.winner > 0 ? '🏆 You win! ' : '💀 You lose. ') : '🏆 ' + sideName(G.over.winner) + ' wins! ') + G.over.txt + '.';
      const att = W.kingAttacked(G, G.side) ? ' Your king is under attack!' : '';
      if (thinking) return '🤖 The computer is thinking...';
      return sideName(G.side) + ' to move.' + att;
    }
    function battle() {
      armed = '';
      const a = W.count(G, 1), b = W.count(G, -1);
      host.innerHTML = '<div class="cww"><div>' + boardHtml({ play: true }) + '</div><div style="flex:1;min-width:250px;max-width:360px">' +
        '<b>' + e2(meta.title) + '</b>' + (meta.mode === 'campaign' ? ' <span class="small mute">' + G.w + '×' + G.h + '</span>' : '') + '<div class="acmsg' + (G.over ? (G.over.winner > 0 || (meta.vs === '2p' && !G.over.draw) ? ' ok' : G.over.draw ? '' : ' no') : '') + '" id="cwmsg" style="margin:6px 0">' + status() + '</div>' +
        '<div class="small">⬜ White: ' + a.n + ' pieces' + (G.royal[1] ? ', ' + a.k + ' king' + (a.k === 1 ? '' : 's') : ', no king') + '<br>⬛ Black: ' + b.n + ' pieces' + (G.royal[-1] ? ', ' + b.k + ' king' + (b.k === 1 ? '' : 's') : ', no king') + '</div>' +
        '<div class="small mute" style="margin:4px 0">Move ' + (Math.floor(G.ply / 2) + 1) + (G.hist.length ? ' · last: ' + coord(W.from(G.hist[G.hist.length - 1])) + '→' + coord(W.to(G.hist[G.hist.length - 1])) : '') + ' · quiet ' + G.quiet + '/' + W.quietLimit(G) + '</div>' +
        '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">' + (G.over ? '<button class="ib on" id="cwagain">↺ Play again</button>' + (meta.mode === 'campaign' && G.over.winner > 0 ? '<button class="ib" id="cwnext">Campaign →</button>' : '') : '<button class="ib" id="cwresign">🏳 Resign</button>' + (meta.vs === '2p' ? '<button class="ib" id="cwdraw">🤝 Agree a draw</button><button class="ib" id="cwflip">⇅ Flip</button>' : '')) + '<button class="ib" id="cwquit">← Wars</button></div>' +
        '<details class="small mute" style="margin-top:10px"><summary>Rules</summary>' + RULES + '</details></div></div>';
      host.onchange = null;
      host.onclick = onBattleClick;
      if (!G.over && !humanSide(G.side) && !thinking) aiMove();
    }
    function finish() {
      save();
      if (G.over && meta.mode === 'campaign' && G.over.winner > 0) { const s2 = store(); s2.won[meta.camp] = true; wr('chwars', s2); try { ChessFx.confetti({ n: 60 }); } catch (e) { } }
      try { ChessSet.sound(G.over ? (G.over.draw ? 'draw' : (meta.vs === 'ai' && G.over.winner < 0 ? 'lose' : 'win')) : 'move'); } catch (e) { }
    }
    function doMove(m) { sel = -1; targets = []; W.play(G, m); finish(); battle(); }
    function onBattleClick(ev) {
      const b = ev.target.closest('button');
      if (b) {
        if (b.id === 'cwquit') { save(); return home(); }
        if (b.id === 'cwagain') { const m = Object.assign({}, meta); wr('chwars_game', null); return startSetup(m); }
        if (b.id === 'cwnext') { wr('chwars_game', null); return campaign(); }
        if (b.id === 'cwflip') { flipped = !flipped; return battle(); }
        if (b.id === 'cwresign') { if (armed !== 'resign') { armed = 'resign'; b.textContent = '🏳 Click again to resign'; return; } armed = ''; stopWorker(); const loser = meta.vs === 'ai' ? 1 : G.side; G.over = { winner: -loser, txt: sideName(loser) + ' resigned' }; finish(); return battle(); }
        if (b.id === 'cwdraw') { G.over = { draw: true, txt: 'agreed' }; finish(); return battle(); }
        return;
      }
      if (G.over || thinking || !humanSide(G.side)) return;
      const c = ev.target.closest('[data-i]'); if (!c) return; const i = +c.dataset.i, p = G.sq[i];
      const hit = targets.find(m => W.to(m) === i);
      if (hit !== undefined) return doMove(hit);
      if (p && (p > 0) === (G.side > 0)) { sel = i; targets = W.gen(G).filter(m => W.from(m) === i); }
      else { sel = -1; targets = []; }
      const bd = q('cwboard'); if (bd) bd.outerHTML = boardHtml({ play: true });
    }
    function aiMove() {
      thinking = true; const my = ++wid, opt = W.AI[meta.level] || W.AI.normal; const m0 = q('cwmsg'); if (m0) m0.textContent = status();
      const done = r => { if (dead || my !== wid) return; thinking = false; const legal = W.gen(G); const mv = r && legal.includes(r.move) ? r.move : legal[0]; if (mv === undefined) { G.over = W.result(G) || { draw: true, txt: 'Black has no move' }; finish(); return battle(); } doMove(mv); };
      try {
        if (!worker) { worker = new Worker('/web/js/chess-wars-engine.js'); worker.onerror = () => { worker = null; if (my === wid) setTimeout(() => done(W.think(G, opt)), 20); }; }
        worker.onmessage = e => { if (e.data && e.data.id === my) done(e.data); };
        worker.postMessage({ id: my, game: W.save(G), opt });
      } catch (e) { worker = null; setTimeout(() => done(W.think(G, opt)), 30); }
    }

    home();
    return () => { dead = true; stopWorker(); if (G && meta && !G.over) save(); };
  };
})();
