// Same-network play (B5). Off by default. Switched on from Settings > Connections (POST /api/lan/config from this PC only).
// When on: a second HTTP listener on the network (LAN port) + a UDP broadcast "I am here" so other Fianchetto servers find each other.
// SECURITY: from any non-localhost address only the web files and /api/lan/* (without config) answer; every other path is 403. See remoteAllowed().
// A "player" is a browser registered at a server (hello). Servers relay challenge/accept/decline/move/resign to each other over HTTP; every message is validated here.
'use strict';
const http = require('http'), dgram = require('dgram'), crypto = require('crypto'), vm = require('vm'), fs = require('fs'), path = require('path');

const MAX_BODY = 4096, PEER_TTL = 12000, PLAYER_TTL = 15000, PENDING_TTL = 90000, GAME_TTL = 6 * 3600e3, MAX_GAMES = 60, MAX_INBOX = 100, MAX_PLAYERS = 200;
const rid = n => crypto.randomBytes(n).toString('hex');
const clean = (s, n = 24) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>&"']/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

let Chess = null;                                    // the app's own rules (web/js/chess-engine.js), loaded once
function chess() {
  if (Chess) return Chess;
  const ctx = { console }; ctx.self = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'web', 'js', 'chess-engine.js'), 'utf8'), ctx);
  return Chess = ctx.Chess;
}

const isLocal = a => a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
// Only private / link-local / loopback IPv4 may be a peer (the UDP source is not trusted: never make requests to the internet).
const privateIp = a => { const m = /^(?:::ffff:)?(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(String(a)); if (!m) return false; const [x, y] = [+m[1], +m[2]]; return x === 10 || x === 127 || (x === 192 && y === 168) || (x === 172 && y >= 16 && y <= 31) || (x === 169 && y === 254); };

const LAN_API = new Set(['hello', 'poll', 'send', 'bye', 'status', 'local', 'relay']);      // reachable from the network; 'config' is not in this list
function remoteAllowed(method, url) {
  const p = String(url).split('?')[0];
  if (/^\/api\/lan\/[a-z]+$/.test(p)) return LAN_API.has(p.slice(9));
  if (method !== 'GET' && method !== 'HEAD') return false;
  return p === '/' || p === '/index.html' || p === '/sw.js' || p === '/api/ping' || (p.startsWith('/web/') && !p.includes('..'));
}

const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/, GID = /^[0-9a-f]{16}$/, PID = /^[0-9a-f]{8}$/, GLOBAL = /^[0-9a-f]{8}:[0-9a-f]{8}$/;
const tcOf = (r, m) => { if (typeof m.tc === 'string' && /^\d{1,3}\+\d{1,2}$/.test(m.tc)) r.tc = m.tc; return r; };   // optional time control "minutes+increment"
// Shape check of one game message (what travels between servers and from browsers). Returns the clean message or null.
function validMsg(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.type !== 'string' || typeof m.gid !== 'string' || !GID.test(m.gid)) return null;
  switch (m.type) {
    case 'challenge': return m.color === 'w' || m.color === 'b' ? tcOf({ type: 'challenge', gid: m.gid, color: m.color }, m) : null;
    case 'accept': return tcOf({ type: 'accept', gid: m.gid }, m);
    case 'decline': case 'resign': case 'draw': case 'drawyes': case 'drawno': case 'flag': return { type: m.type, gid: m.gid };
    case 'move': if (typeof m.uci !== 'string' || !UCI.test(m.uci)) return null; { const r = { type: 'move', gid: m.gid, uci: m.uci }; if (Number.isInteger(m.ms) && m.ms >= 0 && m.ms <= 3.6e7) r.ms = m.ms; return r; }
  }
  return null;
}

function create(opt = {}) {
  const o = Object.assign({ port: 47261, udp: 47262, name: 'Fianchetto', handler: null, broadcast: '255.255.255.255', fetchTimeout: 2500, pollHold: 20000 }, opt);
  const L = { on: false, sid: rid(4), name: clean(o.name), port: o.port, players: new Map(), byId: new Map(), peers: new Map(), games: new Map(), peerPlayers: new Map(), manual: [] };
  let server = null, sock = null, timers = [];

  const sweep = (now = Date.now()) => {
    for (const [t, p] of L.players) if (now - p.seen > PLAYER_TTL) { L.players.delete(t); L.byId.delete(p.id); }
    for (const [k, p] of L.peers) if (now - p.seen > PEER_TTL && !p.manual) { L.peers.delete(k); L.peerPlayers.delete(k); }
    for (const [g, x] of L.games) if (now - x.at > (x.status === 'pending' ? PENDING_TTL : GAME_TTL)) L.games.delete(g);
  };
  const hello = (name, token) => {
    sweep(); let p = token && L.players.get(token);
    if (!p) { if (L.players.size >= MAX_PLAYERS) return null; p = { id: rid(4), token: rid(16), name: '', seen: 0, inbox: [], n: 0 }; L.players.set(p.token, p); L.byId.set(p.id, p); }
    p.name = clean(name) || 'Player'; p.seen = Date.now(); return p;
  };
  const undo = msg => {           // the other server did not get it: take our own copy back one step
    const g = L.games.get(msg.gid); if (!g) return;
    if (msg.type === 'challenge') L.games.delete(msg.gid);
    else if (msg.type === 'accept') { g.status = 'pending'; g.pos = null; }
    else if (msg.type === 'move') { g.pos.unmake(); g.moves.pop(); g.status = 'active'; }
    else if (msg.type === 'resign' || msg.type === 'drawyes' || msg.type === 'flag') g.status = 'active';
  };
  const deliver = (toId, from, msg) => {           // into a local player's inbox
    const p = L.byId.get(toId.split(':')[1]); if (!p) return false;
    p.inbox.push({ n: ++p.n, from, msg }); if (p.inbox.length > MAX_INBOX) p.inbox.shift(); if (p.wake) p.wake(); return true;
  };

  // Game rules on this server's copy of the game. Returns an error string or '' when the message is fine (and has been applied).
  function apply(from, to, msg, now = Date.now()) {
    sweep(now); const C = chess(); let g = L.games.get(msg.gid);
    if (msg.type === 'challenge') {
      if (g || L.games.size >= MAX_GAMES || from === to) return 'not allowed';
      const w = msg.color === 'w' ? from : to, b = msg.color === 'w' ? to : from;
      L.games.set(msg.gid, { gid: msg.gid, white: w, black: b, challenger: from, status: 'pending', pos: null, moves: [], at: now }); return '';
    }
    if (!g || (from !== g.white && from !== g.black)) return 'unknown game';
    g.at = now;
    if (msg.type === 'accept' || msg.type === 'decline') {
      if (g.status !== 'pending' || from === g.challenger) return 'not allowed';
      if (msg.type === 'decline') { L.games.delete(g.gid); return ''; }
      g.status = 'active'; g.pos = new C.Pos().setFen(C.START); return '';
    }
    if (g.status !== 'active') return 'game is not active';
    if (msg.type === 'drawyes' && (!g.drawFrom || g.drawFrom === from)) return 'no draw offer';       // accept only the other side's open offer
    if (msg.type === 'resign' || msg.type === 'drawyes' || msg.type === 'flag') { g.status = 'over'; return ''; }       // flag: the clock is on the players' devices, so it is trusted like resign
    if (msg.type === 'draw') { g.drawFrom = from; return ''; }
    if (msg.type === 'drawno') { g.drawFrom = null; return ''; }
    if ((g.pos.side > 0 ? g.white : g.black) !== from) return 'not your turn';
    const m = g.pos.fromUci(msg.uci); if (!m) return 'illegal move';       // the app's own legal move check
    g.drawFrom = null; g.pos.make(m); g.moves.push(msg.uci); if (!g.pos.legal().length) g.status = 'over'; return '';
  }

  // A message from one of OUR players (token proves who) to a global id "sid:pid".
  async function send(token, to, raw) {
    const me = L.players.get(token); if (!me) return { error: 'unknown player' }; me.seen = Date.now();
    if (typeof to !== 'string' || !GLOBAL.test(to)) return { error: 'bad address' };
    const msg = validMsg(raw); if (!msg) return { error: 'bad message' };
    const from = L.sid + ':' + me.id, [sid] = to.split(':');
    if (sid === L.sid) { if (!L.byId.has(to.split(':')[1])) return { error: 'player left' }; const e = apply(from, to, msg); if (e) return { error: e }; deliver(to, { id: from, name: me.name }, msg); return { ok: true }; }
    const peer = L.peers.get(sid); if (!peer) return { error: 'player left' };
    const e = apply(from, to, msg); if (e) return { error: e };
    try { const r = await post(peer, '/api/lan/relay', { from: { id: from, name: me.name }, to, msg }); if (!r || !r.ok) { undo(msg); return { error: (r && r.error) || 'peer refused' }; } } catch (x) { undo(msg); return { error: 'peer not reachable' }; }
    return { ok: true };
  }
  // A message that arrived from another server: validate everything again.
  function relayIn(j, now) {
    if (!j || typeof j !== 'object' || !j.from || typeof j.from.id !== 'string' || !GLOBAL.test(j.from.id) || !GLOBAL.test(String(j.to))) return { error: 'bad message' };
    const msg = validMsg(j.msg); if (!msg) return { error: 'bad message' };
    const [fs_] = j.from.id.split(':'), [ts, tp] = j.to.split(':');
    if (ts !== L.sid || fs_ === L.sid || !L.byId.has(tp)) return { error: 'unknown player' };
    const e = apply(j.from.id, j.to, msg, now); if (e) return { error: e };
    deliver(j.to, { id: j.from.id, name: clean(j.from.name) || '?' }, msg); return { ok: true };
  }
  const addrs = () => { const r = []; try { for (const l of Object.values(require('os').networkInterfaces())) for (const a of l || []) if (a.family === 'IPv4' && !a.internal && privateIp(a.address)) r.push(a.address); } catch (e) { } return r; };
  const localList = () => { sweep(); return [...L.players.values()].map(p => ({ id: L.sid + ':' + p.id, name: p.name })); };
  const everyone = () => localList().map(p => Object.assign(p, { server: L.name })).concat([...L.peerPlayers.values()].flat());

  const req = (peer, p, body) => new Promise((ok, no) => {
    const data = body ? JSON.stringify(body) : null;
    const r = http.request({ host: peer.host, port: peer.port, path: p, method: data ? 'POST' : 'GET', timeout: o.fetchTimeout, headers: data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {} }, res => {
      let t = '', n = 0; res.on('data', c => { n += c.length; if (n > 65536) { r.destroy(); no(new Error('too big')); } else t += c; }); res.on('end', () => { try { ok(JSON.parse(t)); } catch (e) { no(e); } });
    });
    r.on('error', no); r.on('timeout', () => r.destroy(new Error('timeout'))); r.end(data);
  });
  const post = (peer, p, body) => req(peer, p, body);

  async function refreshPeers() {
    for (const [k, p] of L.peers) {
      try {
        const j = await req(p, '/api/lan/local'); if (!j || j.sid !== k || !Array.isArray(j.players)) continue;
        p.name = clean(j.name) || p.name; p.seen = Date.now();
        L.peerPlayers.set(k, j.players.slice(0, MAX_PLAYERS).filter(x => x && GLOBAL.test(String(x.id)) && String(x.id).startsWith(k + ':')).map(x => ({ id: x.id, name: clean(x.name), server: p.name })));
      } catch (e) { L.peerPlayers.delete(k); }
    }
  }
  // What the UDP packet said. src is the sender's address from the socket (never from the packet).
  function heard(buf, src) {
    let j; try { j = JSON.parse(String(buf).slice(0, 512)); } catch (e) { return false; }
    if (!j || j.app !== 'fianchetto-lan' || !PID.test(String(j.sid)) || j.sid === L.sid || !Number.isInteger(j.port) || j.port < 1 || j.port > 65535 || !privateIp(src)) return false;
    const old = L.peers.get(j.sid); L.peers.set(j.sid, { sid: j.sid, host: String(src).replace(/^::ffff:/, ''), port: j.port, name: clean(j.name) || 'Fianchetto', seen: Date.now(), manual: old && old.manual });
    return true;
  }
  const addPeer = (host, port) => { if (!privateIp(host)) return false; L.manual.push({ host, port }); return true; };   // known address (env CHESSAPP_LAN_PEERS), used when broadcast is blocked

  function start() {
    if (L.on) return Promise.resolve(L);
    L.on = true;
    return new Promise(ok => {
      server = http.createServer(o.handler);
      server.on('error', e => { console.log('LAN play could not start: ' + e.message); stop(); ok(L); });
      server.listen(o.port, '0.0.0.0', () => {
        console.log('LAN play is ON: other devices can open http://<this PC address>:' + o.port + '  (name: ' + L.name + ')');
        try {
          sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
          sock.on('error', () => { }); sock.on('message', (m, r) => heard(m, r.address));
          sock.bind(o.udp, () => { try { sock.setBroadcast(true); } catch (e) { } });
        } catch (e) { }
        const announce = () => { if (!sock) return; const m = Buffer.from(JSON.stringify({ app: 'fianchetto-lan', sid: L.sid, port: o.port, name: L.name })); try { sock.send(m, o.udp, o.broadcast); } catch (e) { } };
        const probe = async () => { for (const m of L.manual) { try { const j = await req(m, '/api/lan/local'); if (j && PID.test(String(j.sid)) && j.sid !== L.sid) { const old = L.peers.get(j.sid); L.peers.set(j.sid, { sid: j.sid, host: m.host, port: m.port, name: clean(j.name) || 'Fianchetto', seen: Date.now(), manual: true }); } } catch (e) { } } };
        timers.push(setInterval(announce, 3000), setInterval(() => { sweep(); probe().then(refreshPeers).catch(() => { }); }, 3000)); announce(); probe();
        ok(L);
      });
    });
  }
  function stop() {
    L.on = false; timers.forEach(clearInterval); timers = []; L.peers.clear(); L.peerPlayers.clear(); L.players.clear(); L.byId.clear();
    try { sock && sock.close(); } catch (e) { } sock = null; try { server && server.close(); server.closeAllConnections && server.closeAllConnections(); } catch (e) { } server = null;
  }

  // Called first for every request by server.js. Returns true when it answered (or refused) the request itself.
  function gate(rq, res, json, jbody) {
    const url = rq.url || '', p = url.split('?')[0], local = isLocal(rq.socket.remoteAddress);
    if (!local && !remoteAllowed(rq.method, url)) { res.writeHead(403, { 'Content-Type': 'text/plain' }); res.end('forbidden'); return true; }
    if (!local && p === '/api/ping') { json(res, 200, { ok: true }); return true; }          // a phone only asks "is there a server?"; it must not keep the PC's server alive
    if (!local && !L.on) { res.writeHead(403); res.end('forbidden'); return true; }          // listener is closed when LAN is off; belt and braces
    if (!/^\/api\/lan\/[a-z]+$/.test(p)) return false;
    handle(rq, res, p.slice(9), local, json, jbody).catch(() => { if (!res.headersSent) json(res, 400, { error: 'bad request' }); else res.end(); });
    return true;
  }
  async function handle(rq, res, act, local, json, jbody) {
    const q = new URL(rq.url, 'http://x').searchParams, post_ = rq.method === 'POST';
    if (act === 'status') return json(res, 200, { on: L.on, local, name: L.name, sid: L.sid, port: L.port, addrs: addrs() });
    if (act === 'config') {
      if (!local || !post_) return json(res, 403, { error: 'forbidden' });
      const j = await jbody(rq, MAX_BODY); if (j.name) L.name = clean(j.name) || L.name;
      if (j.on === true) await start(); else if (j.on === false) stop();
      return json(res, 200, { on: L.on, name: L.name, port: L.port });
    }
    if (!L.on) return json(res, 403, { error: 'LAN play is off' });
    if (act === 'local') return json(res, 200, { sid: L.sid, name: L.name, players: localList() });
    if (act === 'hello' && post_) { const j = await jbody(rq, MAX_BODY), p = hello(j.name, typeof j.token === 'string' ? j.token : ''); return json(res, p ? 200 : 503, p ? { id: L.sid + ':' + p.id, token: p.token } : { error: 'full' }); }
    if (act === 'poll') {
      const p = L.players.get(String(q.get('token') || '')); if (!p) return json(res, 200, { gone: true });
      p.seen = Date.now(); const after = +q.get('after') || 0;
      if (q.get('wait') === '1' && !p.inbox.some(m => m.n > after)) {          // long poll: hold until a message arrives or o.pollHold ms pass
        let tm, iv, mine; if (p.wake) p.wake();       // an older held poll (retry, second tab) answers now; only the newest holds
        await new Promise(ok => { mine = ok; p.wake = ok; tm = setTimeout(ok, o.pollHold); iv = setInterval(() => { p.seen = Date.now(); }, 5000); rq.on('close', ok); });   // keep seen fresh: the hold is longer than PLAYER_TTL
        clearTimeout(tm); clearInterval(iv); if (p.wake === mine) p.wake = null; p.seen = Date.now(); if (!L.on) return json(res, 200, { gone: true });
      }
      return json(res, 200, { msgs: p.inbox.filter(m => m.n > after), players: everyone().filter(x => x.id !== L.sid + ':' + p.id) });
    }
    if (act === 'send' && post_) { const j = await jbody(rq, MAX_BODY); return json(res, 200, await send(String(j.token || ''), j.to, j.msg)); }
    if (act === 'bye' && post_) { const j = await jbody(rq, MAX_BODY), p = L.players.get(String(j.token || '')); if (p) { L.players.delete(p.token); L.byId.delete(p.id); } return json(res, 200, { ok: true }); }
    if (act === 'relay' && post_) { const j = await jbody(rq, MAX_BODY); return json(res, 200, relayIn(j)); }
    json(res, 404, { error: 'not found' });
  }

  Object.assign(L, { hello, send, relayIn, apply, heard, addPeer, start, stop, gate, handle, sweep, localList, everyone, refreshPeers });
  return L;
}
module.exports = { create, validMsg, remoteAllowed, isLocal, privateIp, clean };
// server.js entry: settings from the environment (CHESSAPP_LAN=1 starts it switched on; _PORT, _UDP, _NAME, _PEERS="host:port,host:port").
function fromEnv(handler, env = process.env) {
  const L = create({ port: +env.CHESSAPP_LAN_PORT || 47261, udp: +env.CHESSAPP_LAN_UDP || 47262, name: env.CHESSAPP_LAN_NAME || require('os').hostname(), handler });
  String(env.CHESSAPP_LAN_PEERS || '').split(',').forEach(s => { const m = /^([\d.]+):(\d+)$/.exec(s.trim()); if (m) L.addPeer(m[1], +m[2]); });
  if (env.CHESSAPP_LAN === '1') L.start();
  return L;
}
module.exports.fromEnv = fromEnv;
