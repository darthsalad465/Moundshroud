// Engine Lab > Matches: runs tools/engine-match.js inside the server (engines are its child processes); the page polls /api/match/status.
'use strict';
const M = require('../tools/engine-match.js');
let job = null;   // the match running now or the last one: { running, players, games, live, table, ratings, error, stopped }
const status = () => job ? { running: job.running, players: job.players, games: job.games, live: job.live, table: job.table, ratings: job.ratings, error: job.error } : { running: false, games: [] };
function start(b) {
  if (job && job.running) throw new Error('A match is already running. Stop it first.');
  b = b || {}; const specs = (b.specs || []).map(String).slice(0, 8), players = M.parsePlayers(specs);   // a bad spec throws here, before anything starts
  const argv = specs.concat(['--games', String(Math.max(1, Math.min(50, +b.games || 2))), '--maxPly', String(Math.max(10, Math.min(600, +b.maxPly || 300)))]);
  const j = job = { running: true, players, games: [], live: null, table: null, ratings: null, error: '', stopped: false };
  j.done = M.run(argv, { stop: () => j.stopped, onMove: (w, bl, moves) => { j.live = { w, b: bl, moves: moves.slice() }; }, onGame: g => { j.games.push(g); j.live = null; j.table = M.table(players, j.games); j.ratings = M.ratings(players, j.games); } })
    .then(() => { }, e => { j.error = e.message; }).finally(() => { j.running = false; j.live = null; });
  return { ok: true };
}
const stop = () => { if (!job || !job.running) return false; job.stopped = true; return true; };
const opts = {};   // engine id -> its UCI option list (asked once per server run)
/* My bots games (web/js/my-bots.js): one live player per spec, kept for 10 minutes after its last move */
const livePl = new Map(); process.on('exit', () => livePl.forEach(e => { try { e.p.quit(); } catch (x) { } }));
async function move(b) {
  const spec = String((b || {}).spec || ''), fen = String((b || {}).fen || ''); if (!fen) throw new Error('no position');
  let e = livePl.get(spec); if (!e) { e = { p: await M.makePlayer(M.parseSpec(spec)) }; livePl.set(spec, e); }
  clearTimeout(e.t); e.t = setTimeout(() => { try { e.p.quit(); } catch (x) { } livePl.delete(spec); }, 600000); e.t.unref();
  return { uci: await e.p.move(fen, []) };   // shortcut: an AI player gets no move history here, only the position
}
async function handle(url, q, req, res, { json, jbody }) {
  const u = url.split('?')[0];
  if (u === '/api/match/status') return json(res, 200, status());
  if (u === '/api/match/move' && req.method === 'POST') { try { return json(res, 200, await move(await jbody(req, 2e5))); } catch (e) { return json(res, 200, { error: String(e.message || e) }); } }
  if (u === '/api/match/options') { const e = String(q.get('engine') || ''); try { return json(res, 200, { options: opts[e] || (opts[e] = await M.uciOptions(e)) }); } catch (er) { return json(res, 200, { options: [], error: String(er.message || er) }); } }
  if (u === '/api/match/start' && req.method === 'POST') { try { return json(res, 200, start(await jbody(req, 2e5))); } catch (e) { return json(res, 200, { ok: false, error: String(e.message || e) }); } }
  if (u === '/api/match/stop' && req.method === 'POST') return json(res, 200, { ok: stop() });
  return json(res, 404, { error: 'unknown' });
}
module.exports = { start, stop, status, move, handle, _job: () => job };
