// The games database on disk (tools/games-index-build.js). Only index columns are kept in memory; a game's text is read at its offset.
//   TIER 1 (shipped): <dir>/famous.pgn.gz (or a plain famous.pgn) + famous-index.json. The whole tier is gunzipped once into memory when its raw size is under 150 MB, else per request.
//   TIER 2 (next to the app, not shipped): <dir>/full/<from>-<to>.pgn.gz + <from>-<to>.idx.json per year chunk (+ plan.json). Looked up chunk by chunk: one chunk in memory at a time.
//   const G = require('./games-shipped.js')(dir, { tier2: true });
//   G.stats() -> { games, bytes, raw, byEra, tiers: { famous: {...}, full: {...} | null } } | null (no tier at all)
//   G.find(text, year?, cap?) -> { text, total, returned, tier1, tier2 } | null   (games whose two surnames both appear in text, best-ranked first: the names the text lists first rank first; a tier 2 game also in tier 1 is not repeated)
//   G.findAsync(text, year?, cap?, groups?) -> Promise of the same answer, worked out on another thread (what the server uses, so it keeps answering meanwhile)
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const WT = (() => { try { return require('worker_threads'); } catch (e) { return null; } })();
const BG = require('../web/js/book-games.js');
const eraOf = y => !y ? 'unknown' : y < 1900 ? 'before 1900' : y < 1930 ? '1900-1929' : y < 1950 ? '1930-1949' : '1950 on';
module.exports = (dir, opt) => {
  const use2 = !(opt && opt.tier2 === false), MAXCACHE = 150e6;
  let X = null, I = null, buf = null, tried = false, chunks = null;
  const f1 = () => { for (const n of ['famous.pgn.gz', 'famous.pgn']) { const f = path.join(dir, n); if (fs.existsSync(f)) return f; } return null; };
  const load = () => {
    if (tried) return !!I; tried = true;
    try { X = JSON.parse(fs.readFileSync(path.join(dir, 'famous-index.json'), 'utf8')); if (!f1()) throw new Error('no data'); I = BG.shippedIndex(X); } catch (e) { I = null; }
    return !!I;
  };
  const data1 = () => { if (buf) return buf; const f = f1(), b = /\.gz$/.test(f) ? zlib.gunzipSync(fs.readFileSync(f)) : fs.readFileSync(f); if (b.length < MAXCACHE) buf = b; return b; };
  const tier2 = () => {
    if (!use2) return []; if (chunks) return chunks;
    chunks = []; try { chunks = JSON.parse(fs.readFileSync(path.join(dir, 'full', 'plan.json'), 'utf8')).chunks.filter(c => fs.existsSync(path.join(dir, 'full', c.name + '.idx.json')) && fs.existsSync(path.join(dir, 'full', c.name + '.pgn.gz'))); } catch (e) { }
    return chunks;
  };
  /* groups = strings of surname keys (one per window of the book); returns (w, b) -> the first window holding both keys, -1 = none; no groups = null */
  const groupsOf = groups => {
    if (!groups || !groups.length) return null; const m = new Map();
    groups.forEach((g, n) => { for (const k of new Set(BG.keys(g))) (m.get(k) || m.set(k, []).get(k)).push(n); });
    const f = (w, b, all) => { const A = m.get(w), B = m.get(b); if (!A || !B) return -1; let i = 0, j = 0, c = 0, first = -1; while (i < A.length && j < B.length) { if (A[i] === B[j]) { if (first < 0) first = A[i]; c++; i++; j++; } else if (A[i] < B[j]) i++; else j++; } return all ? c : first; };
    f.count = (w, b) => f(w, b, true); return f;
  };
  const slice = (b, off, len) => b.toString('latin1', off, off + len);
  const api = {
    stats() {
      const has1 = load(), c2 = tier2(); if (!has1 && !c2.length) return null;
      const byEra = {}; if (has1) X.y.forEach(y => { const e = eraOf(y); byEra[e] = (byEra[e] || 0) + 1; });
      const size = f => { try { return fs.statSync(f).size; } catch (e) { return 0; } };
      const t1 = has1 ? { games: X.n, bytes: size(f1()), raw: X.raw || size(f1()) } : null;
      const t2 = c2.length ? { chunks: c2.length, games: c2.reduce((s, c) => s + c.games, 0), bytes: c2.reduce((s, c) => s + size(path.join(dir, 'full', c.name + '.pgn.gz')), 0), raw: c2.reduce((s, c) => s + c.raw, 0), from: c2[0].from, to: c2[c2.length - 1].to } : null;
      return { games: t1 ? t1.games : 0, bytes: t1 ? t1.bytes : 0, raw: t1 ? t1.raw : 0, byEra, tiers: { famous: t1, full: t2 } };
    },
    find(text, year, cap, groups) {
      const has1 = load(), c2 = tier2(); if (!has1 && !c2.length) return null;
      cap = cap || 10000; const order = BG.keys(text), pos = new Map(order.map((k, i) => [k, i])), G = groupsOf(groups), rank = (w, b) => G ? G(w, b) : Math.max(pos.get(w), pos.get(b)), nwin = (w, b) => G ? G.count(w, b) : 0;
      const cand = [], sig = new Set();   // { t: 0 (tier 1) or chunk number + 1, i, r }
      if (has1) for (const i of I.find(text, year)) { const r = rank(X.w[i], X.b[i]); if (r < 0) continue; cand.push({ t: 0, i, r, n: nwin(X.w[i], X.b[i]) }); sig.add(X.w[i] + '|' + X.b[i] + '|' + X.y[i] + '|' + X.len[i]); }
      c2.forEach((c, k) => {
        if (year && (year + 1 < c.from || year - 1 > c.to)) return;   // the printed year is not in this chunk
        let Y; try { Y = JSON.parse(fs.readFileSync(path.join(dir, 'full', c.name + '.idx.json'), 'utf8')); } catch (e) { return; }
        for (let i = 0; i < Y.n; i++) {
          const w = Y.w[i], b = Y.b[i]; if (!w || !b || w === b || !pos.has(w) || !pos.has(b)) continue;
          if (year && Y.y[i] && Math.abs(Y.y[i] - year) > 1) continue;
          if (sig.has(w + '|' + b + '|' + Y.y[i] + '|' + Y.len[i])) continue;   // the same game is in tier 1
          const r = rank(w, b); if (r < 0) continue; cand.push({ t: k + 1, i, r, n: nwin(w, b) });
        }
      });
      const total = cand.length, byTier = (a, b) => (a.t ? 1 : 0) - (b.t ? 1 : 0) || a.r - b.r || a.t - b.t || a.i - b.i;   // tier 1 first, then tier 2; each by the order of the names in the text
      if (total > cap) cand.sort((a, b) => (b.n + (b.t ? 0 : 1)) - (a.n + (a.t ? 0 : 1)) || byTier(a, b)).length = cap;   // over the cap: keep the pairs the book prints together most often (both tiers), then put the kept ones back in the usual order
      cand.sort(byTier);
      const take = cand.slice(0, cap), out = new Array(take.length), n1 = take.filter(c => !c.t).length;
      if (n1) { const b = data1(); take.forEach((c, j) => { if (!c.t) out[j] = slice(b, X.off[c.i], X.len[c.i]); }); }
      const byChunk = new Map(); take.forEach((c, j) => { if (c.t) (byChunk.get(c.t) || byChunk.set(c.t, []).get(c.t)).push(j); });
      for (const [t, js] of byChunk) {   // one chunk in memory at a time
        let b = null; try { b = zlib.gunzipSync(fs.readFileSync(path.join(dir, 'full', c2[t - 1].name + '.pgn.gz'))); } catch (e) { continue; }
        let Y = null; try { Y = JSON.parse(fs.readFileSync(path.join(dir, "full", c2[t - 1].name + ".idx.json"), "utf8")); } catch (e) { continue; } for (const j of js) out[j] = slice(b, Y.off[take[j].i], Y.len[take[j].i]); b = null;
      }
      const mseen = new Set(), got = out.filter(t => { if (!t) return false; const k = t.slice(t.indexOf('\n\n') + 2); if (mseen.has(k)) return false; mseen.add(k); return true; });   // the same move list under another header (tier 2 keeps duplicates) once: two copies would tie in the linker
      return { text: got.join(''), total, returned: got.length, tier1: n1, tier2: got.length - n1 };
    }
  };
  /* The same answer from another thread (Nov 18). find() holds its thread for seconds (15 s for one book's names on the laptop: every index of the big set is read), and on the
     server's own thread no page, picture or other book was answered meanwhile. The thread stays (it keeps tier 1 in memory, as this one did) but does not hold the program open;
     if it cannot start or dies, find() runs here, as before. The same question asked again gets the kept answer (the last few, 80 MB of text at most, while the program runs:
     games added on disk show after a restart), and the same question asked twice at once is worked out once. */
  const keep = new Map(), going = new Map(), wait = new Map(); let w = null, seq = 0;
  const lost = () => { w = null; const ps = [...wait.values()]; wait.clear(); ps.forEach(p => p(undefined)); };
  const ask = m => new Promise(ok => {
    try {
      if (!WT || !WT.isMainThread) return ok(undefined);
      if (!w) { w = new WT.Worker(__filename, { workerData: { gamesShipped: 1, dir, opt: opt || null } }); w.on('message', x => { const p = wait.get(x.id); if (p) { wait.delete(x.id); if (!wait.size && w) w.unref(); p(x.r); } }); w.on('error', lost); w.on('exit', lost); }
      const id = ++seq; wait.set(id, ok); w.ref(); w.postMessage(Object.assign({ id }, m));
    } catch (e) { ok(undefined); }
  });
  /* Answers are also kept on disk (<dir>/findcache/<key>.json.gz, the newest 300), so a book's first open after the program starts does not wait for the lookup again.
     The key holds the question and the size and date of the game files: games added or rebuilt = new keys, an old answer is never given for a new set. */
  const FC = path.join(dir, 'findcache'), FCKEEP = 300, pz = f => new Promise(ok => f((e, v) => ok(e ? null : v)));
  const setSig = () => ['famous-index.json', 'famous.pgn.gz', 'famous.pgn', path.join('full', 'plan.json')].map(n => { try { const s = fs.statSync(path.join(dir, n)); return n + ':' + s.size + ':' + Math.round(s.mtimeMs); } catch (e) { return n + ':-'; } }).join('|');
  const fromDisk = async key => { const z = await pz(cb => fs.readFile(path.join(FC, key + '.json.gz'), cb)); if (!z) return undefined; const t = await pz(cb => zlib.gunzip(z, cb)); if (!t) return undefined; try { const j = JSON.parse(t.toString('utf8')); return j && j.none ? null : j && typeof j.text === 'string' ? j : undefined; } catch (e) { return undefined; } };
  const toDisk = async (key, r) => {   // written beside it and swapped in; a write that fails only means the next start looks it up again
    try { if (!fs.existsSync(dir)) return; const z = await pz(cb => zlib.gzip(JSON.stringify(r || { none: true }), cb)); if (!z) return; fs.mkdirSync(FC, { recursive: true }); const f = path.join(FC, key + '.json.gz'), tmp = f + '.tmp' + process.pid;
      if (!await pz(cb => fs.writeFile(tmp, z, e => cb(e, true)))) return; fs.renameSync(tmp, f);
      const all = fs.readdirSync(FC).filter(n => /\.json\.gz$/.test(n)); if (all.length > FCKEEP) all.map(n => { try { return { n, t: fs.statSync(path.join(FC, n)).mtimeMs }; } catch (e) { return { n, t: 0 }; } }).sort((a, b) => b.t - a.t).slice(FCKEEP).forEach(x => { try { fs.unlinkSync(path.join(FC, x.n)); } catch (e) { } });
    } catch (e) { }
  };
  const remember = (key, r) => { keep.set(key, r); let sum = 0; [...keep.entries()].reverse().forEach(([k, v]) => { sum += v && v.text ? v.text.length : 0; if (sum > 80e6 && k !== key) keep.delete(k); }); return r; };
  api.findAsync = (text, year, cap, groups) => {
    const key = require('crypto').createHash('sha1').update(JSON.stringify([text, year || 0, cap || 0, groups || null, setSig()])).digest('hex');
    if (keep.has(key)) { const r = keep.get(key); keep.delete(key); keep.set(key, r); return Promise.resolve(r); }   // asked again: it is the newest now
    if (going.has(key)) return going.get(key);
    const p = (async () => {
      try {
        let r = opt && opt.disk === false ? undefined : await fromDisk(key); if (r !== undefined) return remember(key, r);
        r = await ask({ text, year, cap, groups }); if (r === undefined) r = api.find(text, year, cap, groups);
        if (!(opt && opt.disk === false)) await toDisk(key, r);
        return remember(key, r);
      } finally { going.delete(key); }
    })();
    going.set(key, p); return p;
  };
  api.end = () => { const x = w; w = null; if (x) { x.removeAllListeners('error'); x.removeAllListeners('exit'); try { x.terminate(); } catch (e) { } } };   // a test or tool that wants the other thread gone
  return api;
};
if (WT && !WT.isMainThread && WT.workerData && WT.workerData.gamesShipped) {   // this file as the other thread: one find() at a time
  const G = module.exports(WT.workerData.dir, WT.workerData.opt || undefined);
  WT.parentPort.on('message', m => { let r; try { r = G.find(m.text, m.year, m.cap, m.groups); } catch (e) { r = undefined; } WT.parentPort.postMessage({ id: m.id, r }); });
}
