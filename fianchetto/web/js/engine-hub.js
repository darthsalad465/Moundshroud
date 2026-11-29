// One door to "an engine that analyses": the built-in one (chess-engine.js in a worker), Stockfish in the browser (web/vendor/stockfish/, tools/get-browser-stockfish.js; no server) or an installed UCI engine through the server (/api/sf/analyse in lib/chess-sf.js).
// API: EngineHub.list() -> Promise<[{id,name,kind:'builtin'|'wasm'|'uci'}]>, current() (the global analysis id), set(id), name(), ready() (list loaded), resolve(id) ('auto' / an id -> the id that will really play now),
//      search(fen, {multipv, ms, depth, engine, nopv}) -> { promise -> { engine, depth, lines:[{uci, cp, mate?, pv}], raw? }, stop() }, release() (free the workers).
//      bot = a bot move (the server queues it on that engine's own bot process). engine = this call only ('auto' = best available: a server engine, else browser Stockfish, else built-in; none = current()). nopv = no extra pv lines (bots need cp only).
//      Any failure or hang (ms*3 + T.slack) falls back requested -> sf-wasm -> builtin (a bot move: no builtin, it throws and the bot plays its own built-in engine, T.botOwn) and marks that engine down for T.failMs (down[id]); the global choice never changes.
//      ready() lists again when ChessApp.env.caps.server changes; a check with no answer in T.listMs counts as "not there", so nothing waits forever.
// cp is for the side to move; for a UCI mate, cp is also set to +-(MATE-(2n-1)) so EngineTerm.scoreWords reads it either way. Pure: pickDefault.
(() => {
  const KEY = 'enginehub', WASM = 'sf-wasm', VEND = '/web/vendor/stockfish/', pretty = id => id.charAt(0).toUpperCase() + id.slice(1);
  const store = () => (window.ChessApp && ChessApp.store) || (window.ls ? window.ls : null);
  const srv = () => !!(window.ChessApp && ChessApp.env && ChessApp.env.caps && ChessApp.env.caps.server);
  /* the saved id if it is still there, else an installed engine called stockfish, else the built-in one */
  const pickDefault = (saved, ids) => (saved && (saved === 'builtin' || ids.includes(saved))) ? saved : (ids.find(i => /stockfish/i.test(i)) || 'builtin');
  /* the engine an older Settings > Connections picked (first one switched on), used only until the Analysis engine is chosen once */
  const legacy = () => { try { const K = window.Connections, c = store() && store().get('connections', null), e = K && c && K.activeEngine(K.norm(c)); return e ? K.engineFolder(e) : null; } catch (e) { return null; } };
  let cache = null, cacheSrv = null, cur = 'builtin', lastName = {}, man = null;
  /* T: failMs = an engine that failed is skipped this long; slack = a search may run ms*3 + slack; listMs = a server or vendor-file check that has not answered by then counts as "not there" (as BotMove's 4 s book load);
     botOwn = a bot move (bot: 1) whose engines all fail gets no hub built-in lines: it throws, so BotMove.play plays the bot's own built-in engine (Chess.thinkOff, its BRAIN.eng.builtin rows), not built-in lines read with the Stockfish rows (false = as before Nov 17) */
  const H = { T: { failMs: 20000, slack: 3000, listMs: 4000, botOwn: true }, down: {} };
  const post = (u, b, sig) => fetch(u, { method: 'POST', body: JSON.stringify(b), signal: sig }).then(r => r.json());
  const within = p => { let t; return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error('no answer')), H.T.listMs); })]).finally(() => clearTimeout(t)); };
  const kindOf = id => id === 'builtin' ? 'builtin' : id === WASM ? 'wasm' : 'uci';
  async function list() {
    let on = null; const out = [{ id: 'builtin', name: 'Built-in engine', kind: 'builtin' }], sv = srv();
    if (sv) try { const j = await within(fetch('/api/sf/status').then(r => r.json())); if (j && j.available) { on = j.engine; for (const id of j.engines || []) out.push({ id, name: lastName[id] || pretty(id), kind: 'uci' }); } } catch (e) { }
    if (typeof WebAssembly === 'object' && typeof Worker === 'function') try { man = await within(fetch(VEND + 'manifest.json').then(r => r.ok ? r.json() : null)); if (man && man.js) out.splice(1, 0, { id: WASM, name: 'Stockfish (in the browser)', kind: 'wasm' }); } catch (e) { man = null; }
    cache = out; cacheSrv = sv; const S = store(); cur = pickDefault(S && S.get(KEY, null) || legacy(), out.map(e => e.id)); if (kindOf(cur) === 'uci' && cur !== on) post('/api/sf/engine', { id: cur }).catch(() => { }); return out;   // the server's choice is the one for bots and Engine Lab too
  }
  const ready = () => cache && cacheSrv === srv() ? Promise.resolve(cache) : list();   // listed again when the server comes or goes (ChessApp.env.caps.server: its ping may answer after the first list)
  const set = id => { cur = id; if (kindOf(id) === 'uci' && srv()) post('/api/sf/engine', { id }).catch(() => { }); const S = store(); if (S) try { S.set(KEY, id); } catch (e) { } };
  const name = () => { const e = (cache || []).find(x => x.id === cur); return e ? (lastName[cur] || e.name) : 'Built-in engine'; };
  /* the id that plays: the asked one while listed and not down, else (and for 'auto' / unknown) the best up: the global one if it is a server engine, another server engine, browser Stockfish, built-in */
  const up = id => id === 'builtin' || ((cache || []).some(e => e.id === id) && !(H.down[id] > Date.now()));
  function resolve(id) {
    if (id === undefined || id === null) id = cur; if (id !== 'auto' && up(id)) return id;
    const known = (cache || []).some(e => e.id === id), u = (cache || []).filter(e => e.kind === 'uci' && up(e.id)).map(e => e.id);
    return (id === 'auto' || !known) && u.length ? (u.includes(cur) ? cur : u[0]) : up(WASM) ? WASM : 'builtin';   // a down server engine tries the other server engines only through 'auto'
  }

  /* ---------- built-in backend: the worker's 'multi' and 'pv' commands ---------- */
  let w = null, uid = 0, pend = {}; const pvc = new Map();
  const worker = () => { if (!w) { w = new Worker('/web/js/chess-engine.js'); w.onmessage = e => { const f = e.data && pend[e.data.id]; if (f) { delete pend[e.data.id]; f(e.data); } }; w.onerror = () => { const p = pend; w = null; pend = {}; for (const k in p) p[k]({ error: 1 }); }; } return w; };
  const ask = msg => new Promise((res, rej) => { const id = ++uid; pend[id] = r => r.error ? rej(new Error('Engine not available here.')) : res(r); try { worker().postMessage(Object.assign({ id }, msg)); } catch (e) { rej(e); } });
  function builtin(fen, o) {
    let dead = false;
    const promise = (async () => {
      const r = await ask({ cmd: 'multi', fen, depth: o.depth || 5, ms: o.ms || 1000, n: o.multipv || 1 }), C = window.Chess, lines = [];
      for (const [uci, cp] of r.lines) {
        let pv = o.nopv ? [uci] : pvc.get(fen + uci);
        if (!pv) { if (dead) throw new Error('stopped'); const p = new C.Pos().setFen(fen); p.make(p.fromUci(uci)); pv = [uci].concat((await ask({ cmd: 'pv', fen: p.fen(), len: 5, depth: 3, ms: 300 })).pv || []); pvc.set(fen + uci, pv); }
        lines.push({ uci, cp, pv });
      }
      return { engine: 'Built-in engine', depth: r.depth, lines };
    })();
    return { promise, stop() { dead = true; release(); } };
  }

  /* ---------- UCI backend: the server, that engine's own process (/api/sf/analyse engine=id) ---------- */
  const mateCp = l => { const C = window.Chess; if (l.mate != null && C) l.cp = Math.sign(l.mate) * (C.MATE - (2 * Math.abs(l.mate) - 1)); return l; };
  function uci(fen, o, id) {
    const ac = new AbortController();
    const promise = (async () => {
      const r = await post('/api/sf/analyse', { fen, engine: id, multipv: o.multipv || 1, ms: o.ms || 1000, depth: o.depth, bot: o.bot ? 1 : undefined }, ac.signal);
      if (r.error || !r.lines || !r.lines.length) throw new Error(r.error || 'no lines');
      lastName[id] = r.engine; r.lines.forEach(mateCp); return { engine: r.engine, depth: r.depth, lines: r.lines, raw: r.raw };
    })();
    return { promise, stop() { ac.abort(); } };
  }

  /* ---------- browser Stockfish backend: one Worker per page (lite single-threaded build, UCI by postMessage), made on first use, one search at a time ---------- */
  // shortcut: no warm-up, so a bot's first move on browser Stockfish waits for the worker to start (its ms*3 + slack hang guard, then the built-in engine); start it at game start if the first move feels slow

  let sw = null, swq = Promise.resolve(), swOn = null, swFail = null, swCur = null;
  const wasmWorker = () => sw || (sw = new Promise((res, rej) => {
    let x; try { x = new Worker(VEND + man.js); } catch (e) { sw = null; return rej(e); }
    const t = setTimeout(() => { swFail && swFail(new Error('browser Stockfish did not start')); }, 20000);
    swFail = e => { clearTimeout(t); sw = null; swOn = null; try { x.terminate(); } catch (er) { } rej(e); };
    x.onerror = () => { const f = swFail; if (f) f(new Error('browser Stockfish failed')); };
    x.onmessage = e => { if (swOn) swOn(String(e.data)); };
    swOn = l => { if (l === 'uciok') { x.postMessage('setoption name Threads value 1'); x.postMessage('setoption name Hash value 16'); x.postMessage('isready'); } else if (l === 'readyok') { clearTimeout(t); swOn = null; res(x); } };
    x.postMessage('uci');
  }));
  const info = l => { const t = l.split(' '), r = { mpv: 1 }; for (let i = 1; i < t.length; i++) { const k = t[i]; if (k === 'depth') r.depth = +t[++i]; else if (k === 'multipv') r.mpv = +t[++i]; else if (k === 'score') { const ty = t[++i], v = +t[++i]; if (ty === 'cp') r.cp = v; else if (ty === 'mate') r.mate = v; } else if (k === 'pv') { r.pv = t.slice(i + 1); break; } } return r; };   // the rules of lib/chess-sf.js parseInfo
  function wasm(fen, o) {
    let stopped = false, wk = null; const me = {};
    const promise = swq = swq.catch(() => { }).then(async () => {
      if (stopped) throw new Error('stopped'); wk = await wasmWorker(); if (stopped) throw new Error('stopped');
      return new Promise((res, rej) => {
        const L = {}; let dep = 0; swCur = me; swFail = e => { swOn = null; sw = null; try { wk.terminate(); } catch (er) { } rej(e); };
        swOn = l => {
          if (l.startsWith('info') && l.includes(' score ') && l.includes(' pv ')) { const r = info(l); if (r.cp === undefined && r.mate === undefined) return; if (!L[r.mpv] || r.depth >= L[r.mpv].depth) L[r.mpv] = r; if (r.depth > dep) dep = r.depth; }
          else if (l.startsWith('bestmove')) { swOn = null; const lines = Object.keys(L).sort((a, b) => a - b).map(k => mateCp({ uci: L[k].pv[0], cp: L[k].cp, mate: L[k].mate, pv: L[k].pv })); lines.length ? res({ engine: 'Stockfish ' + (man.version || '') + ' (browser)', depth: dep, lines }) : rej(new Error('no lines')); }
        };
        wk.postMessage('setoption name MultiPV value ' + (o.multipv || 1)); wk.postMessage('position fen ' + fen); wk.postMessage('go ' + (o.depth ? 'depth ' + o.depth + ' ' : '') + 'movetime ' + (o.ms || 1000));
      });
    });
    return { promise, stop() { stopped = true; if (wk && swOn && swCur === me) wk.postMessage('stop'); } };   // only its own running search
  }
  const release = () => { if (w) { try { w.terminate(); } catch (e) { } w = null; } pend = {}; if (sw) sw.then(x => { try { x.terminate(); } catch (e) { } }, () => { }); sw = null; swOn = null; };
  H._be = { builtin, uci, wasm };

  /* ---------- search: the resolved engine, then the fallbacks; a hang counts as a failure ---------- */
  function search(fen, o) {
    o = o || {}; let h = null, stopped = false, kill = null;
    const promise = ready().then(async () => {
      const first = resolve(o.engine), ids = [first, WASM, 'builtin'].filter((x, i, a) => a.indexOf(x) === i && (x === first || up(x)) && !(first === 'builtin' && x !== 'builtin') && !(o.bot && H.T.botOwn && x === 'builtin' && first !== 'builtin')); let err;
      for (const id of ids) {
        if (stopped) throw new Error('stopped');
        let t; h = H._be[kindOf(id)](fen, o, id);
        try { return await Promise.race([h.promise, new Promise((_, rej) => { kill = rej; t = setTimeout(() => { h.stop(); rej(new Error('timeout')); }, (o.ms || 1000) * 3 + H.T.slack); })]); }
        catch (e) { err = e; if (stopped) throw e; if (id !== 'builtin') H.down[id] = Date.now() + H.T.failMs; }
        finally { clearTimeout(t); }
      }
      throw err;
    });
    return { promise, stop() { stopped = true; if (h) h.stop(); if (kill) kill(new Error('stopped')); } };
  }
  window.EngineHub = Object.assign(H, { list, ready, current: () => cur, set, name, search, release, resolve, pickDefault });
})();
