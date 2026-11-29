// Two players on one device (Pl1): a local game, board fixed or flipped each turn, optional clock, move list, Take back and draw both need the other player's tap, resign, result saved to the game list (chgames).
//   TwoPlayer.Game({ fen?, tc? })  pure game logic (no page): move(m) takeBack() resign(side) drawAgreed() tick(sec) save(GS) ; fields pos, hist [{u,san,key}], result ('' | '1-0' | '0-1' | '1/2-1/2'), reason, clock { w, b, inc } | null
//   TwoPlayer.open()  the game in a full-screen layer (needs no tab);  ChessUI.sections.local2  the same game as a section, reachable by ChessUI.show('local2') once the tab list knows it.
(() => {
  const root = typeof window !== 'undefined' ? window : globalThis, C = root.Chess;
  if (!C) return;
  const TCS = [['none', 'No clock'], ['180+2', '3 min + 2 s'], ['300+0', '5 min'], ['600+0', '10 min'], ['900+10', '15 min + 10 s'], ['1800+0', '30 min']];
  const fmt = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const name = s => s > 0 ? 'White' : 'Black';

  function Game(o = {}) {
    const g = { pos: new C.Pos().setFen(o.fen || C.START), startFen: o.fen || '', hist: [], result: '', reason: '', clock: null, started: Date.now() };
    const m = /^(\d+)\+(\d+)$/.exec(o.tc || ''); if (m) g.clock = { w: +m[1], b: +m[1], inc: +m[2] };
    const startKey = g.pos.key(), done = (res, why) => { g.result = res; g.reason = why; return true; };
    const check = () => {
      const p = g.pos, mover = -p.side;
      if (!p.legal().length) return p.inCheck() ? done(mover > 0 ? '1-0' : '0-1', 'Checkmate - ' + name(mover) + ' wins.') : done('1/2-1/2', 'Stalemate - a draw.');
      if (p.insufficient()) return done('1/2-1/2', 'Draw - not enough pieces to mate.');
      if (p.half >= 100) return done('1/2-1/2', 'Draw - fifty-move rule.');
      if ([startKey].concat(g.hist.map(h => h.key)).filter(k => k === p.key()).length >= 3) return done('1/2-1/2', 'Draw - threefold repetition.');
    };
    g.move = mv => {
      if (g.result) return false; const p = g.pos, l = p.legal(); if (!l.includes(mv)) return false;
      const side = p.side, san = p.san(mv, l), u = p.uci(mv); p.make(mv); g.hist.push({ u, san, key: p.key() });
      if (g.clock) g.clock[side > 0 ? 'w' : 'b'] += g.clock.inc; check(); return true;
    };
    g.takeBack = () => { if (!g.hist.length || g.result) return false; g.pos.unmake(); g.hist.pop(); return true; };   // shortcut: the clock is not wound back, fine for friendly games
    g.resign = side => !g.result && done(side > 0 ? '0-1' : '1-0', name(side) + ' resigns.');
    g.drawAgreed = () => !g.result && done('1/2-1/2', 'Draw agreed.');
    g.tick = sec => {   // call while the page runs; the clock of the side to move runs after the first move
      if (!g.clock || g.result || !g.hist.length) return; const k = g.pos.side > 0 ? 'w' : 'b'; g.clock[k] -= sec;
      if (g.clock[k] <= 0) { g.clock[k] = 0; done(k === 'w' ? '0-1' : '1-0', name(g.pos.side) + ' ran out of time.'); }   // shortcut: a flag with only a bare king left on the other side still loses
    };
    g.save = GS => GS.add({ white: 'White', black: 'Black', result: g.result || '*', moves: g.hist.map(h => h.u), startFen: g.startFen || undefined, src: 'moundshroud', event: 'Two players, one device', date: new Date(g.started).toISOString(), reason: g.reason });
    return g;
  }

  const section = (host, api, ctx) => {
    const UI = root.ChessUI, AN = () => root.ChessAna, saved = (() => { try { return JSON.parse(root.localStorage.getItem('two-player-opt') || '{}'); } catch (e) { return {}; } })();
    let saved1 = null, opt = { flip: !!saved.flip, tc: TCS.some(t => t[0] === saved.tc) ? saved.tc : 'none' }, g = null, board = null, pending = null, tick = 0, last = 0;
    const toast = t => { try { (api || UI.api).toast ? (api || UI.api).toast(t) : 0; } catch (e) { } };
    host.innerHTML = '<style>.l2w{flex-wrap:nowrap!important;justify-content:flex-start!important}.l2w #l2col{flex:none}.l2w .acside{flex:1 1 240px;width:auto;min-width:200px}.l2w.l2n{flex-wrap:wrap!important}.l2n #l2col{width:100%}.l2n .acside{flex-basis:100%}</style><div class="acw l2w"><div id="l2col"><div class="chbar row small" id="l2top" style="min-height:30px;align-items:center"></div><div id="l2bd"></div><div class="chbar row small" id="l2bot" style="min-height:30px;align-items:center"></div></div><div class="acside" id="l2side"></div></div>';
    const $ = id => host.querySelector('#' + id);
    const fit = () => {   // squares at least 44 px; a phone gets the full width
      const w = ($('l2col').parentElement.clientWidth || innerWidth), phone = w < 570, room = phone ? w : w - 18 - 200; $('l2col').parentElement.classList.toggle('l2n', phone);
      $('l2bd').style.setProperty('--csz', Math.max(44, Math.min(88, Math.floor(Math.min(room, innerHeight * 0.8) / 8 - 1))) + 'px');
    };
    const setup = () => {
      clearInterval(tick); g = null; pending = null; saved1 = null;
      $('l2side').innerHTML = '<b>Two players, one device</b><div class="small mute">Pass the device after each move.</div>' +
        '<label class="small">Board <select id="l2flip"><option value="0"' + (opt.flip ? '' : ' selected') + '>Fixed</option><option value="1"' + (opt.flip ? ' selected' : '') + '>Flip each turn</option></select></label>' +
        '<label class="small">Clock <select id="l2tc">' + TCS.map(t => '<option value="' + t[0] + '"' + (t[0] === opt.tc ? ' selected' : '') + '>' + t[1] + '</option>').join('') + '</select></label>' +
        '<button class="pri" id="l2go" style="min-height:44px">Start game</button>';
      $('l2go').onclick = () => { opt = { flip: $('l2flip').value === '1', tc: $('l2tc').value }; try { root.localStorage.setItem('two-player-opt', JSON.stringify(opt)); } catch (e) { } start(); };
      $('l2top').textContent = $('l2bot').textContent = ''; draw();
    };
    const start = () => {
      g = new Game({ tc: opt.tc }); pending = null; last = performance.now(); clearInterval(tick);
      tick = setInterval(() => { const now = performance.now(); g.tick((now - last) / 1000); last = now; bars(); if (g.result) finish(); }, 250);
      panel(); draw();
    };
    const finish = () => {
      clearInterval(tick); pending = null; try { saved1 = g.save(AN().GS); } catch (e) { }
      try { root.ChessSet.sound('win'); } catch (e) { } panel(); draw();
    };
    const bars = () => {
      if (!g) return; const flipped = opt.flip && g.pos.side < 0, top = flipped ? 1 : -1;
      const row = s => '<b>' + name(s) + '</b>' + (g.pos.side === s && !g.result ? ' <span class="mute">to move</span>' : '') + (g.clock ? '<b style="margin-left:auto;font-family:Consolas,monospace;font-size:16px;padding:1px 8px;border-radius:8px;border:1px solid var(--line)' + (g.clock[s > 0 ? 'w' : 'b'] < 30 ? ';color:var(--bad)' : '') + '">' + fmt(g.clock[s > 0 ? 'w' : 'b']) + '</b>' : '');
      $('l2top').innerHTML = row(top); $('l2bot').innerHTML = row(-top);
    };
    const draw = () => {
      if (!board && UI && UI.Board) { board = new UI.Board($('l2bd')); board.onmove = m => { if (!g || g.result || pending) return; if (g.move(m)) { last = performance.now(); if (g.result) finish(); else { panel(); draw(); } } }; }
      fit(); if (!board) return;
      const p = g ? g.pos : new C.Pos().setFen(C.START), l = g && g.hist.length ? g.hist[g.hist.length - 1].u : '', lm = l ? [C.sqIndex(l.slice(0, 2)), C.sqIndex(l.slice(2, 4))] : null;
      board.set(p.fen(), { who: g && !g.result && !pending ? 2 : 0, flipped: !!(opt.flip && p.side < 0), last: lm }); bars();
    };
    const panel = () => {
      if (!g) return; const n = g.hist.length, rows = [];
      for (let i = 0; i < n; i += 2) rows.push('<span class="mute">' + (i / 2 + 1) + '.</span> ' + esc(g.hist[i].san) + (g.hist[i + 1] ? ' ' + esc(g.hist[i + 1].san) : ''));
      const ask = pending ? '<div class="acmsg" role="status"><b>' + esc(pending.text) + '</b><div class="row" style="gap:6px;margin-top:6px"><button class="pri" data-l2="yes" style="min-height:44px">Agree</button><button class="ib" data-l2="no" style="min-height:44px">Decline</button></div></div>' : '';
      const st = g.result ? '<div class="acmsg" role="status" style="font-weight:600">' + esc(g.reason) + ' (' + g.result + ')</div><div class="row" style="gap:6px;flex-wrap:wrap"><button class="pri" data-l2="new" style="min-height:44px">New game</button><button class="ib" data-l2="analyze" style="min-height:44px">Review</button></div>'
        : '<div class="acmsg" role="status" style="font-weight:600">' + name(g.pos.side) + (g.pos.inCheck() ? ' to move - check!' : ' to move') + '</div>' + ask +
        (pending ? '' : '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="ib" data-l2="take" style="min-height:44px"' + (n ? '' : ' disabled') + '>Take back</button><button class="ib" data-l2="drawq" style="min-height:44px">Draw</button><button class="ib" data-l2="rw" style="min-height:44px">White resigns</button><button class="ib" data-l2="rb" style="min-height:44px">Black resigns</button></div>');
      $('l2side').innerHTML = '<b>Two players, one device</b>' + st + '<div class="chml small" style="max-height:220px;overflow:auto;background:var(--panel2);border-radius:8px;padding:8px;line-height:1.7">' + (rows.join('<br>') || '<span class="mute">No moves yet.</span>') + '</div>';
    };
    $('l2side').onclick = e => {
      const b = e.target.closest('[data-l2]'); if (!b || !g) return; const k = b.dataset.l2;
      if (k === 'new') return setup();
      if (k === 'analyze') { try { const id = (saved1 || g.save(AN().GS)).id; UI.pending = { id }; const sh = ctx && ctx.show || UI.show; if (sh) sh('analysis'); } catch (er) { toast('Could not open the game.'); } return; }
      if (g.result) return;
      if (k === 'take') pending = { kind: 'take', text: 'Take back the last move? The other player taps Agree.' };
      else if (k === 'drawq') pending = { kind: 'draw', text: 'Draw? The other player taps Agree.' };
      else if (k === 'rw' || k === 'rb') pending = { kind: 'resign', side: k === 'rw' ? 1 : -1, text: name(k === 'rw' ? 1 : -1) + ' resigns? Tap Agree to confirm.' };
      else if (k === 'no') pending = null;
      else if (k === 'yes' && pending) { const p = pending; pending = null; if (p.kind === 'take') g.takeBack(); else if (p.kind === 'draw') g.drawAgreed(); else g.resign(p.side); if (g.result) return finish(); }
      panel(); draw();
    };
    const onResize = () => draw(); root.addEventListener('resize', onResize);
    setup();
    return () => { clearInterval(tick); root.removeEventListener('resize', onResize); };
  };

  const open = () => {
    const ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:9000;background:var(--bg);color:var(--text,inherit);overflow:auto;padding:12px';
    ov.innerHTML = '<div class="row" style="margin-bottom:8px"><button class="ib" data-l2x="1" style="min-height:44px">&larr; Back</button></div><div data-l2h></div>'; document.body.appendChild(ov);
    let stop = () => { };
    const close = () => { stop(); ov.remove(); };
    stop = section(ov.querySelector('[data-l2h]'), root.ChessUI && root.ChessUI.api, { show: id => { close(); root.ChessUI.show(id); } });
    ov.querySelector('[data-l2x]').onclick = close;
  };

  root.TwoPlayer = { Game, open, TCS };
  if (root.ChessUI && root.ChessUI.sections) root.ChessUI.sections.local2 = section;
})();
