// Play real Lichess opponents on Fianchetto's board (Lichess Board API, OAuth PKCE public client, browser only; no server.js needed, but the page must be on http(s) for the login redirect).
//   LichessPlay.card()   html for the Online tab card (log in, seek, challenge a user, log out); clicks are handled here
//   LichessPlay.speed(minutes, inc) / allowed(minutes, inc, direct)   Board API time-control rule (pure, tested by tools/lichess-test.js)
// Lichess rule (api docs, Board API): "Rapid, Classical and Correspondence only. For direct challenges ... Blitz is also possible." Speed = base + 40 x increment.
// While a game runs the screen is our own overlay with no hints, coach or engine, and ChessApp.lichessLive is true so other parts can check it.
(() => {
  let L = 'https://lichess.org'; const CID = 'fianchetto-chessapp', K = 'lichess.token';
  const speed = (min, inc) => { const s = min * 60 + 40 * inc; return s < 180 ? 'bullet' : s < 480 ? 'blitz' : s < 1500 ? 'rapid' : 'classical'; };
  const allowed = (min, inc, direct) => { const s = speed(min, inc); return s === 'rapid' || s === 'classical' || (direct && s === 'blitz'); };
  const SEEKS = [[10, 0], [10, 5], [15, 10], [30, 0], [30, 20]], CHALS = [[3, 2], [5, 0], [5, 3], [10, 0], [15, 10]];
  const S =() => window.ChessApp && ChessApp.store, get = (k, d) => { try { return S() ? S().get(k, d) : d; } catch (e) { return d; } }, set = (k, v) => { try { S() && S().set(k, v); } catch (e) { } };
  const tok = () => get(K, ''), web = typeof location !== 'undefined' && /^https?:$/.test(location.protocol);
  const ask = (m, yes, label) => { A.confirm(m, yes, label); if (window.ChessApp && ChessApp.liftDlg) ChessApp.liftDlg(); };   // in-page yes/no, above the full-screen game
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const api = (path, o = {}) => fetch(L + path, Object.assign({}, o, { headers: Object.assign({ Authorization: 'Bearer ' + tok() }, o.headers || {}) }));
  const form = (path, data, signal) => api(path, { method: 'POST', signal, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(data) });
  const stream = async (path, onLine, signal) => {                // ndjson reader: one JSON object per line, blank lines are keep-alives
    const r = await api(path, { signal }); if (!r.ok) throw new Error('Lichess said ' + r.status);
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
    for (;;) { const { value, done } = await rd.read(); if (done) return; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l) { try { onLine(JSON.parse(l)); } catch (e) { } } } }
  };
  if (typeof window === 'undefined' || !window.Chess) { if (typeof module !== 'undefined') module.exports = { speed, allowed, SEEKS, CHALS, _stream: stream, _base: u => { L = u; } }; return; }   // _stream/_base: tools/lichess-speed-test.js points the reader at a fake server
  const b64 = a => btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const redirect = () => location.origin + location.pathname;

  const login = async () => {
    const v = b64(crypto.getRandomValues(new Uint8Array(32))), st = b64(crypto.getRandomValues(new Uint8Array(12)));
    sessionStorage.setItem('lichess.pkce', JSON.stringify({ v, st }));
    const ch = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
    location.href = L + '/oauth?' + new URLSearchParams({ response_type: 'code', client_id: CID, redirect_uri: redirect(), scope: 'board:play', code_challenge_method: 'S256', code_challenge: ch, state: st });
  };
  const finishLogin = async () => {                              // back from lichess.org/oauth with ?code=..&state=..
    const q = new URLSearchParams(location.search), code = q.get('code'); let p = null; try { p = JSON.parse(sessionStorage.getItem('lichess.pkce')); } catch (e) { }
    if (!code || !p) return; sessionStorage.removeItem('lichess.pkce'); history.replaceState(null, '', redirect() + location.hash);
    if (q.get('state') !== p.st) return A.toast('Lichess login failed (state did not match). Try again.', 6000);
    try {
      const r = await fetch(L + '/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: p.v, redirect_uri: redirect(), client_id: CID }) });
      const j = await r.json(); if (!j.access_token) throw new Error(j.error_description || j.error || r.status);
      set(K, j.access_token); const a = await (await api('/api/account')).json(); set('lichess.user', a.username || '');
      const IM = window.ChessApp && ChessApp.importer; if (IM && a.username && IM.link('lichess', a.username)) IM.sync().catch(() => { });   // one login also links the account for game import
    } catch (e) { A.toast('Lichess login failed. Try again.', 6000); }
  };
  const logout = async () => { try { await api('/api/token', { method: 'DELETE' }); } catch (e) { } set(K, ''); set('lichess.user', ''); redraw(); };

  const tc = ([m, i]) => m + '+' + i;
  const card = () => {
    if (!web) return '<div class="card lx-card" style="margin:0 0 10px"><b>Play on Lichess</b><div class="row" style="margin-top:8px;gap:8px;flex-wrap:wrap"><button class="pri" data-lx="guest">Play as guest</button></div><div class="small mute" style="margin-top:6px">Guest opens Lichess in its own window, no account needed. Signing in needs the app opened from a web address.</div></div>';   // file:// page: the login redirect cannot come back, so guest only
    const u = get('lichess.user', '');
    if (!tok()) return '<div class="card lx-card" style="margin:0 0 10px"><b>Play on Lichess</b><div class="row" style="margin-top:8px;gap:8px;flex-wrap:wrap"><button class="pri" data-lx="guest">Play as guest</button><button class="pri" data-lx="login">Sign in with Lichess</button></div><div class="small mute" style="margin-top:6px">Guest opens Lichess in its own window, no account needed. Sign in to play on this board: you log in on lichess.org, Fianchetto never sees your password.</div></div>';
    return '<div class="card lx-card" style="margin:0 0 10px"><b>Play Lichess on this board</b> <span class="small mute">as ' + esc(u) + ' · no hints, coach or engine during the game</span>' +
      '<div class="small mute" style="margin-top:6px">Find an opponent (Lichess allows only rapid and classical here):</div><div class="row" style="gap:6px;flex-wrap:wrap">' + SEEKS.filter(t => allowed(t[0], t[1], false)).map(t => '<button class="ib" data-lx="seek" data-tc="' + tc(t) + '">' + t[0] + '+' + t[1] + '</button>').join('') + '</div>' +
      '<div class="small mute" style="margin-top:6px">Or challenge a Lichess user (blitz allowed too):</div><div class="row" style="gap:6px;flex-wrap:wrap"><input data-lx-user placeholder="username" style="width:140px">' + CHALS.filter(t => allowed(t[0], t[1], true)).map(t => '<button class="ib" data-lx="chal" data-tc="' + tc(t) + '">' + t[0] + '+' + t[1] + '</button>').join('') + '</div>' +
      '<label class="small" style="display:block;margin-top:6px"><input type="checkbox" data-lx-rated> Rated</label><div class="small" data-lx-msg style="margin-top:4px"></div><div class="row" style="margin-top:6px"><button class="ib" data-lx="logout">Log out of Lichess</button></div></div>';
  };
  const redraw = () => document.querySelectorAll('.lx-card').forEach(c => { c.outerHTML = card() || '<span></span>'; });
  const msg = t => document.querySelectorAll('[data-lx-msg]').forEach(e => { e.innerHTML = t; });

  let waiting = null, events = null, game = null;               // waiting = AbortController of a seek/challenge
  const listen = () => {                                         // one event stream: a gameStart opens the board
    if (events) return; events = new AbortController();
    stream('/api/stream/event', ev => { if (ev.type === 'gameStart' && ev.game && !game) { if (waiting) { waiting.abort(); waiting = null; } open(ev.game.gameId || ev.game.id); } }, events.signal)
      .catch(() => { }).finally(() => { events = null; });
  };
  const seek = async (t, rated) => {
    listen(); if (waiting) waiting.abort(); waiting = new AbortController(); const [m, i] = t.split('+').map(Number);
    msg('Looking for an opponent at ' + t + '... <button class="ib" data-lx="cancel">Cancel</button>');
    try { const r = await form('/api/board/seek', { rated, time: m, increment: i }, waiting.signal); if (!r.ok) msg('Lichess did not accept that. Try another time control.'); } catch (e) { }   // the seek stays open until paired
  };
  const chal = async (user, t, rated) => {
    if (!/^[\w-]{2,30}$/.test(user)) return msg('Type a Lichess username first.');
    listen(); const [m, i] = t.split('+').map(Number);
    const r = await form('/api/challenge/' + encodeURIComponent(user), { rated, 'clock.limit': m * 60, 'clock.increment': i });
    msg(r.ok ? 'Challenge sent to ' + esc(user) + '. The game opens here when they accept.' : 'Lichess did not accept that challenge. Check the username and try again.');
  };

  const fmt = ms => { const s = Math.max(0, Math.round(ms / 1000)); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };
  const open = id => {
    const UI = window.ChessUI; if (!UI) return; const C = Chess, ac = new AbortController();
    const ov = document.createElement('div'); ov.className = 'lx-ov';
    ov.style.cssText = 'position:fixed;inset:0;z-index:9000;background:var(--bg,#222);display:flex;align-items:center;justify-content:center;padding:12px;overflow:auto';
    ov.innerHTML = '<div class="acw" style="align-items:flex-start"><div><div class="small" data-lx-top></div><div id="lxbd"></div><div class="small" data-lx-bot></div></div><div class="acside" style="width:260px"><b>Lichess game</b><div class="acmsg" data-lx-st style="min-height:50px"></div><div class="row" style="gap:6px"><button class="ib dang" data-lx="resign">Resign</button><button class="ib" data-lx="close">Close</button><button class="ib" data-lx="analyze" style="display:none">Analyze</button></div><div class="small mute" style="margin-top:8px">Hints, coach and engine are off while you play. <a href="' + L + '/' + esc(id) + '" target="_blank" rel="noopener">Open on lichess.org</a></div></div></div>';
    document.body.appendChild(ov); const q = s => ov.querySelector(s);
    const board = new UI.Board(q('#lxbd')); let me = 1, start = 'startpos', clocks = { w: 0, b: 0, at: Date.now() }, over = false, info = {};
    game = { id, ac, ov, board }; if (window.ChessApp) ChessApp.lichessLive = true;
    const pos = moves => { const p = new C.Pos().setFen(start === 'startpos' ? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' : start); let last = null; for (const u of moves) { const m = p.fromUci(u); if (!m) break; p.make(m); last = [m & 63, (m >> 6) & 63]; } return { p, last }; };
    const paint = () => {
      const run = !over && board.pos ? (board.pos.side > 0 ? 'w' : 'b') : '', t = c => fmt(clocks[c] - (c === run ? Date.now() - clocks.at : 0));
      const name = c => { const x = info[c] || {}; return esc(x.name || x.id || (x.aiLevel ? 'Lichess AI ' + x.aiLevel : '?')) + (x.rating ? ' (' + x.rating + ')' : ''); };
      const top = me > 0 ? 'b' : 'w', bot = me > 0 ? 'w' : 'b';
      const CB = window.ChessBots, ti = info[top] || {}, tp = q('[data-lx-top]'), key = name(top) + top;   // the opponent strip above the board (Leif, Nov 10); built once, then only the clock text changes (a rebuild twice a second made it flicker and cost time)
      if (tp._k !== key) { tp._k = key; tp.innerHTML = CB && CB.strip ? CB.strip({ name: ti.name || ti.id || (ti.aiLevel ? 'Lichess AI ' + ti.aiLevel : '?'), rating: ti.rating, extra: '<b class="ostclk">' + t(top) + '</b>' }) : name(top) + ' · <b class="ostclk">' + t(top) + '</b>'; }
      else { const ck = tp.querySelector('.ostclk'); if (ck) ck.textContent = t(top); }
      q('[data-lx-bot]').innerHTML = name(bot) + ' · <b>' + t(bot) + '</b>';
    };
    let lastS = null, tries = 0;
    const state = s => {
      lastS = s; tries = 0;
      const mv = s.moves ? s.moves.split(' ') : [], { p, last } = pos(mv);
      clocks = { w: s.wtime || 0, b: s.btime || 0, at: Date.now() }; over = s.status && !/^(created|started)$/.test(s.status);
      if (over || !board.pos || board.pos.fen() !== p.fen()) board.set(p.fen(), { who: over ? 0 : me, flipped: me < 0, last, anim: true });   // the echo of our own move is already on the board: no second redraw
      q('[data-lx-st]').textContent = over ? 'Game over: ' + s.status + (s.winner ? ', ' + s.winner + ' wins' : '') + '.' : (board.pos.side === me ? 'Your move.' : 'Waiting for the opponent...');
      if (over) { q('[data-lx="resign"]').disabled = true; if (window.ChessApp) ChessApp.lichessLive = false; if (!game.gid && mv.length && window.ChessAna) try { const h = n => info[n] || {}, nm = n => h(n).name || h(n).id || (h(n).aiLevel ? 'Lichess AI ' + h(n).aiLevel : '?'); game.gid = ChessAna.GS.add({ white: nm('w'), black: nm('b'), result: s.winner === 'white' ? '1-0' : s.winner === 'black' ? '0-1' : s.status === 'aborted' ? '*' : '1/2-1/2', moves: mv.slice(), human: me, src: 'lichess', startFen: start === 'startpos' ? undefined : start, event: 'Lichess game', date: new Date().toISOString(), reason: s.status }).id; q('[data-lx="analyze"]').style.display = ''; } catch (e) { } }
      paint();
    };
    board.onmove = m => {
      if (over || board.pos.side !== me) return; const u = board.pos.uci(m); board.play(m); board.who = 0;
      const undo = t => { if (lastS && !over) state(lastS); q('[data-lx-st]').textContent = t; };   // put the board back to the last position Lichess confirmed
      form('/api/board/game/' + id + '/move/' + u, {}).then(r => { if (!r.ok) undo('Lichess refused that move.'); }).catch(() => undo('Move not sent: connection lost. Try again.'));
    };
    const tick = setInterval(() => { if (!over) paint(); }, 500);
    game.close = () => { clearInterval(tick); ac.abort(); try { board.destroy(); } catch (e) { } ov.remove(); game = null; if (window.ChessApp) ChessApp.lichessLive = false; };
    const run = () => stream('/api/board/game/stream/' + id, ev => {
      if (ev.type === 'gameFull') { info = { w: ev.white, b: ev.black }; const u = (get('lichess.user', '') || '').toLowerCase(); me = ev.black && (ev.black.id === u || (ev.black.name || '').toLowerCase() === u) ? -1 : 1; start = ev.initialFen || 'startpos'; state(ev.state); }
      else if (ev.type === 'gameState') state(ev);
    }, ac.signal).then(() => { if (!ac.signal.aborted && !over && ++tries <= 8) setTimeout(run, 500 * tries); })   // a dropped stream reopens (Lichess sends gameFull again) instead of freezing the board
      .catch(e => {
        if (ac.signal.aborted || over) return; const st = +((/Lichess said (\d+)/.exec(e && e.message) || [])[1] || 0);
        if ((st >= 400 && st < 500 && st !== 408) || ++tries > 8) { q('[data-lx-st]').textContent = st ? 'Lichess could not send this game here. Open the game on lichess.org.' : 'Could not reconnect. Open the game on lichess.org.'; return; }   // 4xx (bad id, token, rate limit) will not fix itself
        q('[data-lx-st]').textContent = 'Connection dropped, reconnecting...'; setTimeout(run, Math.min(15000, 1500 * 2 ** (tries - 1)));
      });
    run();
  };

  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-lx]'); if (!b) return; const a = b.dataset.lx, c = b.closest('.lx-card'), rated = !!(c && c.querySelector('[data-lx-rated]:checked'));
    if (a === 'login') login(); else if (a === 'logout') logout();
    else if (a === 'guest') { if (window.PlaySites) PlaySites.open('lichess', false); else window.open('https://lichess.org/', '_blank', 'noopener'); }   // Lichess has no guest API: guests play on the site itself
    else if (a === 'seek') seek(b.dataset.tc, rated);
    else if (a === 'chal') chal(((c && c.querySelector('[data-lx-user]')) || {}).value || '', b.dataset.tc, rated).catch(() => msg('Could not reach Lichess.'));
    else if (a === 'cancel') { if (waiting) waiting.abort(); waiting = null; msg('Seek cancelled.'); }
    else if (a === 'resign' && game) { const g = game; ask('Resign this game?', () => form('/api/board/game/' + g.id + '/resign', {}), 'Resign'); }
    else if (a === 'analyze' && game && game.gid) { const id = game.gid; game.close(); window.ChessUI.pending = { id }; window.ChessUI.show('analysis'); }
    else if (a === 'close' && game) game.close();
  });
  if (web) finishLogin();
  window.LichessPlay = { card, speed, allowed, open, SEEKS, CHALS, login: web ? login : null };
})();
