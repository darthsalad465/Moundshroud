// Online lookup of master games by position: the Lichess masters explorer. A printed game's first moves give a position; the explorer lists the master games that reached it.
//   const O = require('./games-online.js')(dir, { get? });  O.lookup({ fen, white, black, names, year }) -> Promise<{ text, requests, cached }>  (text '' = nothing found)
//   GET https://explorer.lichess.ovh/masters?fen=<fen>&topGames=15&moves=0   -> { topGames: [{ id, white: { name }, black: { name }, year }] }
//   GET https://explorer.lichess.ovh/masters/pgn/<id>                           -> the game as PGN
// Every answer is cached under <dir>/online/ (fen-<hash>.json = the game ids of a position, <id>.pgn = a game), so nothing is asked twice. Requests go one at a time with a 300 ms gap; HTTP 429 waits (Retry-After or 5 s, 15 s, 45 s) and retries.
// A token in CHESSAPP_LICHESS_TOKEN (optional) is sent as a Bearer header. The downloaded PGN is data: it is checked to look like a PGN, saved, and only ever parsed.
// CHESSAPP_ONLINE_GAMES=0 (or off / false / no) switches the lookup off; no network = nothing found, no error.
const fs = require('fs'), path = require('path'), https = require('https'), crypto = require('crypto');
const BG = require('../web/js/book-games.js');
const HOST = 'explorer.lichess.ovh', GAP = 300, MAXPGN = 10, ID = /^[A-Za-z0-9]{8}$/;
const enabled = () => !/^(0|off|false|no)$/i.test(String(process.env.CHESSAPP_ONLINE_GAMES || '1'));
const cachePath = (dir, id) => ID.test(String(id)) ? path.join(dir, 'online', id + '.pgn') : null;
const fenKey = fen => crypto.createHash('sha1').update(String(fen).split(' ').slice(0, 4).join(' ')).digest('hex').slice(0, 16);   // board, side, castling, en passant
const fenPath = (dir, fen) => path.join(dir, 'online', 'fen-' + fenKey(fen) + '.json');
const wait = ms => new Promise(r => setTimeout(r, ms));

/* the request for the explorer: kind 'masters' (arg = fen) or 'pgn' (arg = game id); token = the user's Lichess API token (Settings), else CHESSAPP_LICHESS_TOKEN; none = no Authorization header */
function explorerRequest(kind, arg, token) {
  const headers = { 'User-Agent': 'Fianchetto-book-linker', Accept: kind === 'pgn' ? 'application/x-chess-pgn' : 'application/json' }, t = String(token || process.env.CHESSAPP_LICHESS_TOKEN || '').trim();
  if (/^[\x21-\x7e]{4,200}$/.test(t)) headers.Authorization = 'Bearer ' + t;
  return { host: HOST, path: kind === 'pgn' ? '/masters/pgn/' + encodeURIComponent(arg) : '/masters?fen=' + encodeURIComponent(arg) + '&topGames=15&moves=0', headers };
}
function httpGet(p) {   // p = a request from explorerRequest -> Promise<{ status, body, retry }>
  return new Promise(resolve => {
    const headers = Object.assign({}, p.headers);
    const rq = https.get({ host: p.host, path: p.path, headers, timeout: 12000 }, res => {
      const parts = []; let n = 0;
      res.on('data', d => { n += d.length; if (n > 2e6) { rq.destroy(); } else parts.push(d); });
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(parts).toString('utf8'), retry: +res.headers['retry-after'] || 0 }));
      res.on('error', () => resolve({ status: 0, body: '' }));
    });
    rq.on('timeout', () => rq.destroy()); rq.on('error', () => resolve({ status: 0, body: '' }));
  });
}

module.exports = (dir, opt) => {
  const get = (opt && opt.get) || httpGet, gap = opt && opt.gap != null ? opt.gap : GAP, waits = opt && opt.waits || [5000, 15000, 45000];
  let chain = Promise.resolve(), last = 0; const stat = { requests: 0, cached: 0, retries: 0, failed: 0 };
  const ask = (rq0) => { const run = chain.then(async () => {   // one request at a time, GAP apart
    for (let t = 0; ; t++) {
      const d = last + gap - Date.now(); if (d > 0) await wait(d);
      stat.requests++; const r = await get(rq0); last = Date.now();
      if (r.status === 429 && t < waits.length) { stat.retries++; await wait(r.retry ? r.retry * 1000 : waits[t]); continue; }
      if (r.status !== 200) stat.failed++;
      return r;
    }
  }); chain = run.catch(() => { }); return run; };
  const save = (f, s) => { try { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); } catch (e) { } };
  return {
    enabled, stat,
    async lookup(h) {
      h = h || {}; if (!enabled() || !/^[prnbqkPRNBQK1-8\/]+ [wb] \S+ \S+/.test(String(h.fen || ''))) return { text: '', requests: 0, cached: 0 };
      const r0 = stat.requests, c0 = stat.cached; let top = null;
      try { top = JSON.parse(fs.readFileSync(fenPath(dir, h.fen), 'utf8')); stat.cached++; } catch (e) { }
      if (!top) {
        const r = await ask(explorerRequest('masters', h.fen, h.token));
        if (r.status !== 200) return { text: '', requests: stat.requests - r0, cached: 0, status: r.status };
        try { top = (JSON.parse(r.body).topGames || []).map(g => ({ id: String(g.id), white: { name: g.white && g.white.name }, black: { name: g.black && g.black.name }, year: g.year })); } catch (e) { return { text: '', requests: stat.requests - r0, cached: 0 }; }
        save(fenPath(dir, h.fen), JSON.stringify(top));
      }
      const pick = BG.pickOnline(top.filter(g => ID.test(g.id)), h).slice(0, MAXPGN), parts = [];
      for (const g of pick) {
        const f = cachePath(dir, g.id); let t = '';
        try { t = fs.readFileSync(f, 'utf8'); stat.cached++; } catch (e) { }
        if (!t) { const r = await ask(explorerRequest('pgn', g.id, h.token)); if (r.status === 200 && /^\s*\[/.test(r.body) && r.body.length < 200000) { t = r.body; save(f, t); } }
        if (t) parts.push(t.trim());
      }
      return { text: parts.join('\n\n') + (parts.length ? '\n' : ''), requests: stat.requests - r0, cached: stat.cached - c0 };
    }
  };
};
module.exports.explorerRequest = explorerRequest; module.exports.cachePath = cachePath; module.exports.fenKey = fenKey; module.exports.enabled = enabled;
