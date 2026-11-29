// Same-network play (B5). Two ways, both on our own board:
//   1. Players nearby: needs server.js with LAN play switched on (Settings > Connections). The browser talks only to its own server (/api/lan/*); servers pass the moves on.
//      A phone can open another PC's address and sees that server's players too.
//   2. No server (or a network that blocks it): WebRTC with a copy-paste code, shown as a QR too when ChessApp.share.qr exists.
//   LanPlay.card()  html for the Online tab;  LanPlay.settings()  html for Settings > Connections;  clicks are handled here.
//   LanPlay.encode / decode  the code text (pure, tested in tools/lan-test.js is not needed: they only wrap base64 of JSON)
(() => {
  if (typeof window === 'undefined' || !window.Chess) return;
  const CA = () => window.ChessApp, get = (k, d) => { try { return CA().store.get(k, d); } catch (e) { return d; } }, set = (k, v) => { try { CA().store.set(k, v); } catch (e) { } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const myName = () => { try { return (localStorage.getItem('oa_chprofname') || 'Player').slice(0, 24); } catch (e) { return 'Player'; } };
  const hasServer = () => !!(CA() && CA().env && CA().env.caps.server);
  const j = async (url, body) => { const r = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}); return r.json(); };
  const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
  const enc = o => 'FIA1.' + btoa(unescape(encodeURIComponent(JSON.stringify(o)))), dec = t => { try { return JSON.parse(decodeURIComponent(escape(atob(String(t).replace(/\s+/g, '').replace(/^FIA1\./, ''))))); } catch (e) { return null; } };

  const TCS = [['', 'No clock'], ['3+0', '3 min'], ['5+0', '5 min'], ['10+0', '10 min'], ['15+10', '15 min + 10 s']], tcOk = t => /^\d{1,3}\+\d{1,2}$/.test(String(t || '')) ? String(t) : '', tcName = t => (TCS.find(x => x[0] === t) || [0, t || 'No clock'])[1];   // time control "minutes+seconds added per move"
  const fmtClk = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };
  let S = { on: false, local: false, addrs: [], port: 0, known: false }, me = null, after = 0, players = [], incoming = {}, outgoing = {}, note = '', timer = null, dropped = false;
  const games = new Map();                                       // gid -> game handle (recv)

  /* ---------- html ---------- */
  const warn = '<div class="small mute" style="margin-top:6px">Windows may ask to allow Fianchetto through the firewall: say yes for private networks. Guest or school Wi-Fi often blocks this; then use the code below.</div>';
  const settingsHtml = () => {
    if (!hasServer()) return '<div class="lan-set hint" style="margin-top:8px"><b>Play on my local network</b>: needs Fianchetto started with START-Fianchetto.bat. Without it you can still play by code (Online tab).</div>';
    return '<div class="lan-set" style="margin-top:8px"><div class="hint"><b>Play on my local network</b> (off by default). When on, other devices on this Wi-Fi or cable network can find you and play. They can only open Fianchetto and play; nothing else on this PC.</div>' +
      '<label class="small"><input type="checkbox" data-lan="toggle"' + (S.on ? ' checked' : '') + (S.known && !S.local ? ' disabled' : '') + '> Let players on my network find me</label>' +
      (S.on && S.addrs.length ? '<div class="small mute">A phone or tablet can open ' + S.addrs.map(a => '<b>http://' + esc(a) + ':' + S.port + '</b>').join(' or ') + '</div>' : '') + warn + '</div>';
  };
  const rtcHtml = () => '<details class="lan-rtc-box" style="margin-top:8px"' + (hasServer() ? '' : ' open') + '><summary><b>Play by code</b> <span class="small mute">no server needed: two devices swap a short code</span></summary><div data-lan-rtc style="margin-top:6px">' + rtcInner() + '</div></details>';
  const cardHtml = () => {
    let h = '<div class="card lan-card" style="margin:0 0 10px"><b>Play on the same network</b>';
    if (hasServer()) {
      if (!S.on) h += ' <span class="small mute">LAN play is off.</span><div class="row" style="margin-top:6px"><button class="ib" data-lan="on">Turn on LAN play</button></div>' + (S.known && !S.local ? '' : warn);
      else h += ' <span class="small mute">as ' + esc(myName()) + '</span><div data-lan-in></div><label class="small" style="display:block;margin-top:6px">Time for a game you start <select data-lan-tc>' + TCS.map(x => '<option value="' + x[0] + '">' + x[1] + '</option>').join('') + '</select></label><div class="small mute" style="margin-top:6px">Players nearby</div><div data-lan-list>' + listHtml() + '</div><div class="small" data-lan-msg style="margin-top:4px">' + esc(note) + '</div>';
    }
    return h + rtcHtml() + '</div>';
  };
  const listHtml = () => players.length ? players.map(p => '<div class="row" style="gap:8px;align-items:center;margin:3px 0"><b>' + esc(p.name) + '</b><span class="small mute">' + esc(p.server || '') + '</span><span class="sp"></span><button class="ib" data-lan="chal" data-to="' + esc(p.id) + '">Challenge</button></div>').join('') : '<div class="small mute">Nobody else yet. Others need Fianchetto open with LAN play on, on this network, or to open this PC\'s address.</div>';
  const inHtml = () => Object.keys(incoming).map(g => { const c = incoming[g]; return '<div class="row" style="gap:8px;align-items:center;margin:6px 0;padding:6px;border:1px solid var(--acc,#888);border-radius:8px"><b>' + esc(c.name) + '</b> challenges you (you play ' + (c.color === 'w' ? 'Black' : 'White') + ', ' + esc(tcName(c.tc)) + ')<span class="sp"></span><button class="ib" data-lan="accept" data-gid="' + g + '">Accept</button><button class="ib" data-lan="decline" data-gid="' + g + '">Decline</button></div>'; }).join('');
  const paintList = () => { const put = (sel, h) => document.querySelectorAll(sel).forEach(e => { if (e._h !== h) { e._h = h; e.innerHTML = h; } }); put('[data-lan-list]', listHtml()); put('[data-lan-in]', inHtml()); };   // only when changed, so a click is never lost to a redraw
  const say = t => { note = t; document.querySelectorAll('[data-lan-msg]').forEach(e => { e.textContent = t; }); };
  const redraw = () => { document.querySelectorAll('.lan-card').forEach(c => { const open = c.querySelector('.lan-rtc-box') && c.querySelector('.lan-rtc-box').open; c.outerHTML = cardHtml(); if (open) document.querySelectorAll('.lan-rtc-box').forEach(d => { d.open = true; }); }); document.querySelectorAll('.lan-set').forEach(c => { c.outerHTML = settingsHtml(); }); if (S.on) start(); };

  /* ---------- server mode ---------- */
  const status = async () => { try { const s = await j('/api/lan/status'); S = Object.assign(S, { on: !!s.on, local: !!s.local, addrs: s.addrs || [], port: s.port || 0, known: true }); } catch (e) { S.known = false; S.on = false; } return S; };
  const setOn = async on => {
    try { const r = await j('/api/lan/config', { on, name: myName() }); S.on = !!r.on; } catch (e) { S.on = false; }
    set('lan.on', S.on); if (!on) stop(); await status(); redraw();
  };
  const hello = async () => { const r = await j('/api/lan/hello', { name: myName(), token: me && me.token }); if (r.token) { me = r; } return me; };
  const send = async (to, msg) => { try { const r = await j('/api/lan/send', { token: me.token, to, msg }); return r.ok ? '' : (r.error || 'failed'); } catch (e) { return 'connection lost'; } };
  const tick = async () => {
    timer = null; if (!S.on || !me) return;
    if (!document.querySelector('.lan-card') && !games.size) return stop();            // nobody is looking: leave quietly
    try {
      const r = await j('/api/lan/poll?token=' + encodeURIComponent(me.token) + '&after=' + after + (games.size ? '&wait=1' : ''));   // in a game: long poll, the server answers at once when a message arrives
      if (r.gone) { await hello(); after = 0; games.forEach(g => g.lost()); }   // the server forgot us (a drop longer than ~15 s): the old ids are dead, so the game ends
      else { if (dropped) { dropped = false; games.forEach(g => g.net(true)); } for (const m of r.msgs || []) { after = Math.max(after, m.n); route(m); } players = r.players || []; paintList(); }
    } catch (e) { say('Lost the connection to the server.'); dropped = true; games.forEach(g => g.net(false)); }   // a short drop: keep polling, the game waits
    timer = setTimeout(tick, games.size && !dropped ? 20 : 1500);   // in a game the held request already waits; after a drop pause so it cannot spin
  };
  const start = async () => { if (timer || !S.on) return; try { if (!me) await hello(); } catch (e) { return; } timer = setTimeout(tick, 50); };
  const stop = () => { clearTimeout(timer); timer = null; if (me) { const t = me.token; me = null; after = 0; try { navigator.sendBeacon('/api/lan/bye', JSON.stringify({ token: t })); } catch (e) { } } players = []; };
  const route = ({ from, msg }) => {
    const g = games.get(msg.gid);
    if (msg.type === 'challenge') { if (games.size) return send(from.id, { type: 'decline', gid: msg.gid }); incoming[msg.gid] = { id: from.id, name: from.name, color: msg.color, tc: tcOk(msg.tc) }; paintList(); return; }
    if (msg.type === 'accept' && outgoing[msg.gid]) { const o = outgoing[msg.gid]; delete outgoing[msg.gid]; say(''); return openGame({ gid: msg.gid, me: o.color === 'w' ? 1 : -1, opp: o.name, to: o.to, tc: tcOk(msg.tc) }); }   // the time control is the one the answering side repeats, so both agree even if a server drops the field
    if (msg.type === 'decline' && outgoing[msg.gid]) { say(esc(outgoing[msg.gid].name) + ' said no.'); delete outgoing[msg.gid]; return; }
    if (g) g.recv(msg);
  };
  const challenge = async to => {
    const p = players.find(x => x.id === to); if (!p) return; const gid = hex(8), color = Math.random() < .5 ? 'w' : 'b', sel = document.querySelector('[data-lan-tc]'), tc = tcOk(sel && sel.value);
    outgoing[gid] = { to, name: p.name, color }; const e = await send(to, Object.assign({ type: 'challenge', gid, color }, tc ? { tc } : {}));
    if (e) { delete outgoing[gid]; say('Could not reach ' + p.name + '. Check you are on the same network, then try again.'); } else say('Waiting for ' + p.name + ' to answer...');
  };
  const answer = async (gid, yes) => {
    const c = incoming[gid]; if (!c) return; delete incoming[gid]; paintList();
    const e = await send(c.id, Object.assign({ type: yes ? 'accept' : 'decline', gid }, yes && c.tc ? { tc: c.tc } : {})); if (e) return say('That challenge is gone.');
    if (yes) openGame({ gid, me: c.color === 'w' ? -1 : 1, opp: c.name, to: c.id, tc: c.tc });
  };

  /* ---------- WebRTC with a code (no server) ---------- */
  let rtc = { step: '', code: '', err: '', pc: null, dc: null };
  const rtcInner = () => {
    const ta = (id, ph, ro, v) => '<textarea data-lan-ta="' + id + '" placeholder="' + ph + '" rows="3" style="width:100%;font:11px monospace"' + (ro ? ' readonly' : '') + '>' + esc(v || '') + '</textarea>';
    const e = rtc.err ? '<div class="small" style="color:var(--bad)"' + (rtc.why ? ' title="' + esc(rtc.why) + '"' : '') + '>' + esc(rtc.err) + (rtc.again ? ' <button class="ib" data-lan="rtc-retry">Retry</button>' : '') + '</div>' : '';
    if (rtc.step === 'host') return '<div class="small">1. Send this code to your friend (any chat). 2. Paste the code they send back below.</div>' + ta('out', '', true, rtc.code) + '<div data-lan-qr></div><div class="row" style="gap:6px;margin:4px 0"><button class="ib" data-lan="copy">Copy</button></div>' + ta('in', 'Paste their answer code here', false, rtc.paste) + '<div class="row" style="gap:6px;margin-top:4px"><button class="ib" data-lan="rtc-connect">Connect</button><button class="ib" data-lan="rtc-cancel">Cancel</button></div>' + e;
    if (rtc.step === 'guest') return '<div class="small">Send this answer code back to your friend. The game opens by itself when it connects.</div>' + ta('out', '', true, rtc.code) + '<div data-lan-qr></div><div class="row" style="gap:6px;margin:4px 0"><button class="ib" data-lan="copy">Copy</button><button class="ib" data-lan="rtc-cancel">Cancel</button></div>' + e;
    if (rtc.step === 'busy') return '<div class="small mute">Making the code...</div>';
    return '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="ib" data-lan="rtc-host">Start a game (I make the code)</button></div><div class="small mute" style="margin:6px 0 2px">Or got a code from a friend?</div>' + ta('join', 'Paste their code here', false, rtc.paste) + '<div class="row" style="margin-top:4px"><button class="ib" data-lan="rtc-join">Join</button></div>' + e + '<div class="small mute" style="margin-top:4px">Works on one Wi-Fi or cable network, no internet account needed.</div>';
  };
  const rtcDraw = () => document.querySelectorAll('[data-lan-rtc]').forEach(e => { e.innerHTML = rtcInner(); const q = e.querySelector('[data-lan-qr]'); if (q && rtc.code) qrShow(rtc.code, q); });
  const qrShow = async (text, el) => {                             // only when share.js has a QR maker; text-only otherwise
    const f = CA() && CA().share && CA().share.qr; if (typeof f !== 'function') return;
    try { const r = await f(text); if (typeof r === 'string') el.innerHTML = r; else if (r && r.nodeType) { el.innerHTML = ''; el.appendChild(r); } } catch (e) { }
  };
  const gathered = pc => new Promise(ok => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 4000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); });
  const rtcReset = (err, why, again) => { try { rtc.pc && rtc.pc.close(); } catch (e) { } rtc = { step: '', code: '', err: err || '', why: why ? String(why.message || why) : '', again: again || null, pc: null, dc: null }; if (why) try { console.warn('LAN code:', why); } catch (e2) { } rtcDraw(); };   // plain words on screen; the developer detail goes in the title and the console
  const wire = (dc, side) => {
    let g = null; dc.onopen = () => dc.send(JSON.stringify({ type: 'hi', name: myName() }));
    dc.onmessage = ev => {
      if (typeof ev.data !== 'string' || ev.data.length > 2000) return; let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (!m || typeof m !== 'object') return;
      if (m.type === 'hi' && !g) { const rt = rtc; rtc = { step: '', code: '', err: '', pc: rt.pc, dc }; const opp = String(m.name || 'Friend').replace(/[<>&"\u0000-\u001f]/g, '').slice(0, 24), again = nm => { g = openGame({ me: nm, opp, rtc: dc, again }); }; g = openGame({ me: side, opp, rtc: dc, again }); rtcDraw(); }
      else if (g && /^(move|resign|draw|drawyes|drawno|flag|rematch)$/.test(m.type)) g.recv(m);
    };
    dc.onclose = () => { if (g) g.lost(); };
  };
  const rtcHost = async () => {
    rtc.step = 'busy'; rtcDraw();
    try { const pc = new RTCPeerConnection({ iceServers: [] }); rtc.pc = pc; const dc = pc.createDataChannel('chess'); rtc.dc = dc; wire(dc, 1); await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); rtc.code = enc({ t: 'o', s: pc.localDescription.sdp }); rtc.step = 'host'; }
    catch (e) { return rtcReset('This browser could not make a game code.', e, rtcHost); }
    rtcDraw();
  };
  const rtcConnect = async text => {
    rtc.again = null; rtc.why = ''; rtc.paste = text;
    const o = dec(text); if (!o || o.t !== 'a' || typeof o.s !== 'string') { rtc.err = 'That is not an answer code.'; return rtcDraw(); }
    try { await rtc.pc.setRemoteDescription({ type: 'answer', sdp: o.s }); rtc.err = ''; say('Connecting...'); } catch (e) { rtc.err = 'That code did not work. Check you pasted all of it.'; rtc.why = String(e && e.message || e); rtc.again = () => rtcConnect(text); try { console.warn('LAN code:', e); } catch (e2) { } }
    rtcDraw();
  };
  const rtcJoin = async text => {
    rtc.again = null; rtc.why = ''; rtc.paste = text;
    const o = dec(text); if (!o || o.t !== 'o' || typeof o.s !== 'string' || o.s.length > 20000) { rtc.err = 'That is not a game code.'; return rtcDraw(); }
    rtc.step = 'busy'; rtc.err = ''; rtcDraw();
    try { const pc = new RTCPeerConnection({ iceServers: [] }); rtc.pc = pc; pc.ondatachannel = e => wire(e.channel, -1); await pc.setRemoteDescription({ type: 'offer', sdp: o.s }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); rtc.code = enc({ t: 'a', s: pc.localDescription.sdp }); rtc.step = 'guest'; }
    catch (e) { return rtcReset('That code did not work. Check you pasted all of it.', e, () => rtcJoin(text)); }
    rtcDraw();
  };

  /* ---------- the game, on our board (same overlay look as the Lichess game) ---------- */
  const openGame = o => {
    const UI = window.ChessUI, C = Chess; if (!UI) return null;
    const ov = document.createElement('div'); ov.className = 'lan-ov'; ov.style.cssText = 'position:fixed;inset:0;z-index:9000;background:var(--bg,#222);display:flex;align-items:center;justify-content:center;padding:12px;overflow:auto';
    const tm = /^(\d+)\+(\d+)$/.exec(tcOk(o.tc)), base = tm ? +tm[1] * 60000 : 0, inc = tm ? +tm[2] * 1000 : 0, mine = o.me > 0 ? 'w' : 'b', theirs = mine === 'w' ? 'b' : 'w';
    const clk = '<b data-lan-c="X" style="font:600 1.15em ui-monospace,Consolas,monospace;padding:2px 8px;border:1px solid currentColor;border-radius:6px' + (base ? '' : ';display:none') + '"></b>';
    /* board squares stay 44 px or more beside the panel from 600 px; under 600 px the panel goes under a full-width board */
    ov.innerHTML = '<style>.lan-ov{--csz:clamp(44px,calc((100vw - 290px)/8),56px)}.lan-ov .acside{flex:0 1 260px;min-width:190px}@media(max-width:599px){.lan-ov{--csz:calc((100vw - 24px)/8)!important;padding:8px!important}.lan-ov .acw{flex-wrap:wrap}.lan-ov .acside{flex:1 1 100%}}</style><div class="acw" style="align-items:flex-start;gap:12px"><div><div class="row" style="align-items:center;gap:8px"><div class="small" data-lan-top style="flex:1"></div>' + clk.replace('X', 'top') + '</div><div id="lanbd"></div><div class="row" style="align-items:center;gap:8px"><div class="small" data-lan-bot style="flex:1"></div>' + clk.replace('X', 'bot') + '</div></div><div class="acside"><b>Game on the same network</b> <span class="small mute">' + esc(tcName(tcOk(o.tc))) + '</span><div class="acmsg" data-lan-st style="min-height:50px" aria-live="polite"></div><div data-lan-ml class="small" aria-label="Moves" style="max-height:calc(var(--csz,56px)*8 - 190px);min-height:60px;overflow:auto;margin:4px 0"></div><div data-lan-dr style="display:none;margin:4px 0"><span data-lan-drt></span> <button class="ib" data-lan="drawyes">Accept</button> <button class="ib" data-lan="drawno">Decline</button></div><div class="row" style="gap:6px;flex-wrap:wrap"><button class="ib" data-lan="draw">Offer draw</button><button class="ib dang" data-lan="resign">Resign</button><button class="ib" data-lan="close">Close</button><button class="ib" data-lan="analyze" style="display:none">Analyze</button><button class="ib" data-lan="rematch" style="display:none">Rematch</button></div><div class="small mute" style="margin-top:8px">Hints, coach and engine are off while you play.</div></div></div>';
    document.body.appendChild(ov); const q = s => ov.querySelector(s), board = new UI.Board(q('#lanbd')), meSide = o.me, moves = []; let over = false, res = '*', gid = null, drawOut = false, drawIn = false, reOut = false, reIn = false, tk = null, clocks = { w: base, b: base }, at = Date.now();
    const ask = (m, yes, label) => { A.confirm(m, yes, label); if (window.ChessApp && ChessApp.liftDlg) ChessApp.liftDlg(); };   // in-page yes/no, above the full-screen game; the lift ends when the dialog closes
    const pos = () => { const p = new C.Pos().setFen(C.START); let last = null; const sans = []; for (const u of moves) { const m = p.fromUci(u); if (!m) break; sans.push(p.san(m)); p.make(m); last = [m & 63, (m >> 6) & 63]; } return { p, last, sans }; };
    const left = c => clocks[c] - (!over && moves.length && (c === (moves.length % 2 ? 'b' : 'w')) ? Date.now() - at : 0);   // time left; the side to move is running (White's first move is free)
    const paintClk = () => { for (const [k, c] of [['top', theirs], ['bot', mine]]) { const e = q('[data-lan-c="' + k + '"]'), ms = left(c); e.textContent = fmtClk(ms); e.style.textDecoration = ms < 10000 ? 'underline' : ''; e.style.color = ms < 10000 ? 'var(--bad)' : ''; } };   // under 10 s: underline too, not colour alone
    const paintMl = sans => { const ml = q('[data-lan-ml]'); ml.innerHTML = sans.map((s, i) => (i % 2 ? '' : '<b>' + (i / 2 + 1) + '.</b> ') + esc(s)).join(' '); ml.scrollTop = ml.scrollHeight; };   // the move list beside the board
    const stamp = (side, used) => { if (base && moves.length) clocks[side] = Math.max(0, clocks[side] - used) + inc; at = Date.now(); };   // call before the move is pushed
    const moved = () => { drawIn = drawOut = false; };                                  // a move lapses any draw offer
    const end = (r, txt) => { over = true; res = r; render(txt); };
    const ticker = () => {
      tk = null; if (over || !base) return; paintClk();
      if (moves.length) { const c = moves.length % 2 ? 'b' : 'w', ms = left(c);
        if (c === mine && ms <= 0) { tx({ type: 'flag' }); return end(meSide > 0 ? '0-1' : '1-0', 'You ran out of time.'); }
        if (c === theirs && ms <= -3000) return end(meSide > 0 ? '1-0' : '0-1', o.opp + ' ran out of time. You win!'); }   // the other side's own flag normally arrives first; 3 s grace for the network
      tk = setTimeout(ticker, 250);
    };
    const render = txt => {
      const { p, last, sans } = pos(); if (!over && !p.legal().length) { over = true; txt = p.inCheck() ? 'Checkmate. ' + (p.side === meSide ? 'You lost.' : 'You win!') : 'Stalemate. A draw.'; res = p.inCheck() ? (p.side > 0 ? '0-1' : '1-0') : '1/2-1/2'; }
      board.set(p.fen(), { who: over ? 0 : meSide, flipped: meSide < 0, last, anim: true });
      q('[data-lan-st]').textContent = txt || (over ? 'Game over.' : p.side === meSide ? 'Your move.' : 'Waiting for ' + o.opp + '...');
      const CB = window.ChessBots; if (CB && CB.strip) q('[data-lan-top]').innerHTML = CB.strip({ name: o.opp, extra: '<span class="small mute">' + (meSide > 0 ? 'Black' : 'White') + '</span>' }); else q('[data-lan-top]').textContent = o.opp;   // the opponent strip above the board (Leif, Nov 10)
      q('[data-lan-bot]').textContent = 'You (' + myName() + ')'; if (over) q('[data-lan="resign"]').disabled = true;
      paintMl(sans);
      const rm = q('[data-lan="rematch"]'); rm.style.display = over && o.again ? '' : 'none'; rm.textContent = reOut ? 'Rematch asked' : reIn ? 'Accept rematch' : 'Rematch'; rm.disabled = reOut;   // rtc games only: both sides ask, then colours swap
      q('[data-lan="draw"]').disabled = over || drawOut; q('[data-lan="draw"]').textContent = drawOut ? 'Draw offered' : 'Offer draw';
      q('[data-lan-dr]').style.display = drawIn && !over ? '' : 'none'; q('[data-lan-drt]').textContent = o.opp + ' offers a draw.';
      if (base) { paintClk(); if (!tk && !over) tk = setTimeout(ticker, 250); }
      if (over && !gid && moves.length && window.ChessAna) try { gid = ChessAna.GS.add({ white: meSide > 0 ? myName() : o.opp, black: meSide > 0 ? o.opp : myName(), result: res, moves: moves.slice(), human: meSide, src: 'lan', event: 'Game on the same network' + (base ? ' (' + tcName(tcOk(o.tc)) + ')' : ''), date: new Date().toISOString() }).id; q('[data-lan="analyze"]').style.display = ''; } catch (e) { }
    };
    const tx = msg => o.rtc ? (o.rtc.readyState === 'open' ? (o.rtc.send(JSON.stringify(msg)), Promise.resolve('')) : Promise.resolve('connection lost')) : send(o.to, Object.assign({ gid: o.gid }, msg));
    board.onmove = m => {
      if (over || board.pos.side !== meSide) return; const u = board.pos.uci(m), used = Date.now() - at, was = [clocks[mine], at]; board.play(m); board.who = 0; stamp(mine, used); moved(); moves.push(u); paintMl(pos().sans); if (base) paintClk();
      tx({ type: 'move', uci: u, ms: Math.round(used) }).then(e => { if (e) { if (moves[moves.length - 1] === u) { moves.pop(); clocks[mine] = was[0]; at = was[1]; } render('Move not sent (' + e + '). Try again.'); } else { const { p } = pos(); if (!over && !p.legal().length) render(); else if (p.side !== meSide) q('[data-lan-st]').textContent = 'Waiting for ' + o.opp + '...'; } });   // no second redraw of a move already on the board; redraw only when it ended the game
    };
    const h = {
      recv: msg => {
        if (msg.type === 'rematch') { reIn = true; if (reOut) { h.close(); o.again(-meSide); } else if (over) render(); return; }
        if (over) return;
        if (msg.type === 'resign') return end(meSide > 0 ? '1-0' : '0-1', o.opp + ' resigned. You win!');
        if (msg.type === 'draw') { drawIn = true; return render(); }
        if (msg.type === 'drawyes' && drawOut) return end('1/2-1/2', 'Draw agreed.');
        if (msg.type === 'drawno' && drawOut) { drawOut = false; return render(o.opp + ' declined the draw.'); }
        if (msg.type === 'flag') { if (base && left(theirs) <= 1500) end(meSide > 0 ? '1-0' : '0-1', o.opp + ' ran out of time. You win!'); return; }   // only believed when their clock is about out
        const { p } = pos(); if (msg.type !== 'move' || p.side === meSide || !p.fromUci(String(msg.uci))) return;     // wrong turn or illegal: ignore
        stamp(theirs, Number.isFinite(msg.ms) && msg.ms >= 0 && msg.ms < 3.6e7 ? msg.ms : Date.now() - at); moved(); moves.push(msg.uci); render();   // their own measured time when sent, else what we saw
      },
      net: ok => { if (!over) ok ? render() : q('[data-lan-st]').textContent = 'Connection trouble. Trying again...'; },
      lost: () => { if (!over) { over = true; render('The connection was lost.'); } },
      analyze: () => { if (gid) { const id = gid; h.close(); if (o.rtc) rtcReset(); window.ChessUI.pending = { id }; window.ChessUI.show('analysis'); } },
      close: () => { clearTimeout(tk); tk = null; games.delete(o.gid); try { board.destroy(); } catch (e) { } ov.remove(); }
    };
    if (o.gid) games.set(o.gid, h); ov.addEventListener('click', e => {
      const b = e.target.closest('[data-lan]'); if (!b) return;
      const resign = () => { over = true; res = meSide > 0 ? '0-1' : '1-0'; tx({ type: 'resign' }); render('You resigned.'); };
      if (b.dataset.lan === 'resign' && !over) ask('Resign this game?', resign, 'Resign');
      if (b.dataset.lan === 'draw' && !over && !drawOut) { drawOut = true; tx({ type: 'draw' }).then(e => { if (e) { drawOut = false; render('Draw offers are not available on this connection.'); } }); render('Draw offered. Waiting for ' + o.opp + '...'); }
      if (b.dataset.lan === 'drawyes' && drawIn && !over) tx({ type: 'drawyes' }).then(e => { if (e) render('Could not accept the draw on this connection.'); else if (!over) end('1/2-1/2', 'Draw agreed.'); });
      if (b.dataset.lan === 'drawno' && drawIn) { drawIn = false; tx({ type: 'drawno' }); render(); }
      if (b.dataset.lan === 'analyze') h.analyze();
      if (b.dataset.lan === 'rematch' && over && o.again && !reOut) tx({ type: 'rematch' }).then(e => { if (e) return render('Could not ask for a rematch (' + e + ').'); reOut = true; if (reIn) { h.close(); o.again(-meSide); } else render('Rematch asked. Waiting for ' + o.opp + '...'); });
      if (b.dataset.lan === 'close') { const leave = () => { h.close(); if (o.rtc) rtcReset(); }; if (over) return leave(); ask('Leave the game? That counts as resigning.', () => { tx({ type: 'resign' }); leave(); }, 'Leave'); }
    });
    render(); return h;
  };

  /* ---------- clicks ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-lan]'); if (!b || b.closest('.lan-ov')) return; const a = b.dataset.lan, ta = k => { const x = document.querySelector('[data-lan-ta="' + k + '"]'); return x ? x.value : ''; };
    if (a === 'toggle') setOn(!!b.checked); else if (a === 'on') setOn(true);
    else if (a === 'chal') challenge(b.dataset.to);
    else if (a === 'accept') answer(b.dataset.gid, true); else if (a === 'decline') answer(b.dataset.gid, false);
    else if (a === 'rtc-host') rtcHost(); else if (a === 'rtc-join') rtcJoin(ta('join')); else if (a === 'rtc-connect') rtcConnect(ta('in')); else if (a === 'rtc-cancel') rtcReset(); else if (a === 'rtc-retry') { const f = rtc.again; if (f) { rtc.err = ''; rtc.again = null; f(); } }
    else if (a === 'copy') { const t = ta('out'); try { navigator.clipboard.writeText(t); } catch (er) { const x = document.querySelector('[data-lan-ta="out"]'); if (x) { x.select(); document.execCommand('copy'); } } }
  });
  // first look: ask the server (only when there is one), switch LAN play on again if the player left it on, then show the lists
  const init = async () => {
    if (!hasServer()) { S.known = false; S.on = false; return redraw(); }
    await status();
    if (!S.on && S.local && get('lan.on', false)) { await setOn(true); return; }
    redraw();
  };
  const hook = () => { try { CA().bus.on('env', init); } catch (e) { } init(); };
  if (window.ChessApp) hook(); else document.addEventListener('DOMContentLoaded', hook);
  window.addEventListener('pagehide', () => { if (me) try { navigator.sendBeacon('/api/lan/bye', JSON.stringify({ token: me.token })); } catch (e) { } });
  let later = false; const soon = f => () => { if (!later) { later = true; setTimeout(() => { later = false; init(); }, 0); } return f(); };   // showing a card also refreshes the state
  window.LanPlay = { card: soon(cardHtml), settings: soon(settingsHtml), encode: enc, decode: dec, refresh: init };
})();
