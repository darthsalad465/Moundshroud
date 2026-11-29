// "Scan diagrams" for a book in the Library: reads every diagram picture offline (DiagramScan), asks you to name each group of look-alike pieces once,
// reads all the diagrams, checks them against the book's own moves, learns from the ones that check out, and saves the positions.
//   BookScan.open(env)     env = { book, figs: [{ src, el }], compile(figs, alts) -> result, known: { src: fen }, save(positions, model), reload() }
(() => {
  const DS = () => window.DiagramScan, CS = () => window.ChessSet;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const GLYPH = { 1: '♙', 2: '♘', 3: '♗', 4: '♖', 5: '♕', 6: '♔', '-1': '♟', '-2': '♞', '-3': '♝', '-4': '♜', '-5': '♛', '-6': '♚' };
  const NAME = { 1: 'pawn', 2: 'knight', 3: 'bishop', 4: 'rook', 5: 'queen', 6: 'king' };
  const LET = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 };
  const cellsFromFen = f => { const a = new Array(64).fill(0); let i = 0; for (const ch of f.split(' ')[0]) { if (ch === '/') continue; if (/\d/.test(ch)) { i += +ch; continue; } a[i++] = (ch === ch.toUpperCase() ? 1 : -1) * LET[ch.toLowerCase()]; } return a; };
  const cellHtml = (p, sz) => CS() ? '<div class="acb" style="display:flex;grid-template:none;box-shadow:none!important;border-radius:0;overflow:visible;width:' + sz + 'px;height:' + sz + 'px;--sz:' + sz + 'px;align-items:center;justify-content:center;background:' + (p > 0 ? 'var(--sqL)' : 'var(--sqD)') + '"><div class="chs" style="position:relative;width:' + sz + 'px;height:' + sz + 'px">' + CS().html(p) + '</div></div>' : GLYPH[p];
  /* only positions a real game could reach are ever sent to the move checker (it can stall on impossible ones) */
  const plausible = pcs => {
    let wk = -1, bk = -1, wp = 0, bp = 0, wn = 0, bn = 0;
    for (let i = 0; i < 64; i++) { const p = pcs[i]; if (!p) continue; if (p > 0) wn++; else bn++; if (p === 6) { if (wk >= 0) return false; wk = i; } else if (p === -6) { if (bk >= 0) return false; bk = i; } else if (p === 1) { wp++; if (i < 8 || i >= 56) return false; } else if (p === -1) { bp++; if (i < 8 || i >= 56) return false; } }
    if (wk < 0 || bk < 0 || wp > 8 || bp > 8 || wn > 16 || bn > 16) return false;
    return Math.abs((wk >> 3) - (bk >> 3)) > 1 || Math.abs((wk & 7) - (bk & 7)) > 1;
  };
  /* GROUND RULE: a side never has two kings. Normally one white and one black; a few example positions in books have no kings at all, so a
     missing king only costs a little, but a second king of the same colour is almost certainly a misread. */
  const kingPen = (w, b) => (w > 1 ? (w - 1) * 3 : w === 0 ? 0.5 : 0) + (b > 1 ? (b - 1) * 3 : b === 0 ? 0.5 : 0);
  /* hands the thread back; in a background tab a timer waits a second or more (and a minute after five), a message does not */
  const tick = () => new Promise(r => { if (typeof document !== 'undefined' && document.hidden && typeof MessageChannel !== 'undefined') { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); } else setTimeout(r, 0); });
  /* checkpoint of a running scan (no pictures): { mode, f (join threshold), key (groupKey), wm, round, gi, lab, checks, pct, t }. Gone when the scan ends or is stopped with the cross. */
  const qn = (k, d) => { const m = new RegExp('[?&]' + k + '=(\d+)\b').exec(typeof location !== 'undefined' && location.search || ''); return m ? +m[1] : d; };   // bench switches ?cfsample= ?pickchecks=
  const CF_SAMPLE = qn('cfsample', 40);   // finish(): boards tried with each classifier model to choose the book's model
  const PICK_CHECKS = qn('pickchecks', 20000);   // finish(): most move checks for the text picks (DiagramScan.textPick); a count, not time, so a scan gives the same result under any load
  const CK_MS = 4000, store = () => window.ChessApp && ChessApp.store, ckKey = env => 'bookscanck:' + env.book.id;
  const ck = { save: (env, o) => { try { store().set(ckKey(env), Object.assign({ v: 1, t: Date.now() }, o)); } catch (e) { } }, load: env => { try { const c = store().get(ckKey(env), null); return c && c.v === 1 ? c : null; } catch (e) { return null; } }, clear: env => { try { store().set(ckKey(env), null); } catch (e) { } } };
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  let running = false, live = null;   // running = a scan is working now; live = the env of a scan that has not finished (the cross clears its checkpoint)
  const modelJson = model => ({ v: model.v || 1, n: model.n, ink: model.ink, empty: model.empty.map(e => e && Array.from(e).map(x => +x.toFixed(3))), cut: model.cut, temps: model.temps.map(t => ({ p: t.p, dark: t.dark, n: t.n, junk: t.junk, vec: Array.from(t.vec).map(x => +x.toFixed(3)) })) });
  /* The re-read after a typed fix keeps only better boards. Pure helpers (tested in tools/book-reread-test.js); stat = { ok, bad } of the moves under one diagram. */
  /* Which of two boards for one diagram is the better one (> 0: a). One rule for the re-read, a whole rescan and a later sync between copies (Leif, Nov 15: verified boards first):
     verified (every line plays, legal board), then more lines that play, then fewer that fail, then a legal board. legal is optional (not given = legal). */
  const verS = s => s.ok > 0 && s.bad === 0 && s.legal !== false;
  const better = (a, b) => (verS(a) - verS(b)) || (a.ok - b.ok) || (b.bad - a.bad) || ((a.legal !== false) - (b.legal !== false));
  const keepOld = (so, sn, fresh) => { if (!so) return false; if (!sn) return true; const r = better(so, sn); return r > 0 || (r === 0 && !fresh && so.ok + so.bad === 0); };   // equal -> the new reading; after a typed fix (not fresh), no lines on either side -> nothing proves the new one better
  /* drop framed text pages that passed as plain boards (DiagramScan.plainOutsized); returns how many went */
  /* a picture with no frame line strong enough: the edge of the ink (DiagramScan.board guess, Nov 17) */
  const frameOf = (D, pic) => { const bd = D.board(pic); if (bd.found || !(pic.w > 200)) return bd; const q = D.board(pic, { guess: true }); return q.found ? q : bd; };
  const dropPages = (D, diagrams) => { if (!D.plainOutsized) return 0; const drop = D.plainOutsized(diagrams.map(d => ({ kind: D.boardKind(d.cells), w: d.board.x1 - d.board.x0 }))); let n = 0; for (let i = diagrams.length; i--;) if (drop[i]) { diagrams.splice(i, 1); n++; } return n; };
  const pickKeep = (srcs, old, truth, statOld, statNew, fresh) => { const keep = {}; srcs.forEach(k => { if (!truth[k] && old[k] && old[k].fen && keepOld(statOld[k], statNew[k], fresh)) keep[k] = true; }); return keep; };
  const wholeBook = (keep, srcs, linkedOld, linkedMerged, verOld, verMerged) => { if (linkedMerged >= linkedOld && !(verMerged < verOld)) return keep; const all = {}; srcs.forEach(k => { all[k] = true; }); return all; };   // the merge links fewer lines (or has fewer verified boards) than the old boards: the old boards win as a whole
  const mergeKept = (newPos, old, keep, stat, legal) => { const out = {}; Object.keys(newPos).forEach(k => { const n = newPos[k];
    if (n.by === 'user' || !keep[k] || !old[k]) { out[k] = n; return; }
    const e = Object.assign({}, old[k]), s = stat && stat[k]; if (s) { e.verified = s.ok > 0 && s.bad === 0 && (!legal || legal(e.fen)); e.lines = s.ok + s.bad; e.bad = s.bad; } out[k] = e; }); return out; };
  /* Game proof (Leif, Nov 17): a diagram printed inside a game that the linker matched to a record of the book's game file shows one of that record's positions.
     proofOf -> { src: [the game's positions, 64 letters each] } (a list marked .soft = the record was only reached back along the text: an exact match is proof, anything else says nothing); proofDist = squares off the nearest one: 0 = proof, under PROOF_FAR = the game speaks against the
     reading, PROOF_FAR or more = another position (a side line, another game): no word. withProof adds that to the line check (compileOne), proofStat to the final count.
     The naming votes with env.nameCo = withProof(co, proof, 65): squares off at any distance, never the text (a cut there made Tal worse); the finish keeps the cut (env.compileOne) and env.proof.
     ?proof=0 = off. Test tools/scan-proof-test.js. */
  const PROOF_FAR = 9, cellsOf = f => { let s = ''; for (const ch of f.split(' ')[0]) { if (ch !== '/') s += ch >= '1' && ch <= '8' ? '.'.repeat(+ch) : ch; } return s; };
  const proofOf = (BC, blocks, games, BG) => { const r = BC.compile(blocks, {}, { games }), key = {}, own = {}, memo = {};
    const all = c => c.kind === 'game' && c.main ? c.main.fens : BG && games.games ? memo[c.record.game] || (memo[c.record.game] = BG.record(games.games[c.record.game]).fens) : null;   // a game context's main line is the whole record; any other context holds only the moves read, so the record is replayed (BG = BookGames)
    r.ctxs.forEach(c => { if (c.kind === 'fig' && c.fig) own[c.fig] = c; });   // a book whose games are not seen as games (My 60 Memorable Games): every diagram starts its own context
    r.blocks.forEach((rb, bi) => { const b = blocks[bi]; if (b.kind !== 'fig') return; let c = rb.fig && rb.fig.ctx != null ? r.ctxs[rb.fig.ctx] : own[b.src], soft = false;
      for (let i = 0; c && !c.record && i < 5000; i++) { c = c.prev; soft = true; }   // no record of its own: the game it interrupts. soft: a missed game start in between makes that the wrong game (My 60 Memorable Games: half of them), so only an exact match counts
      const f = c && c.record && all(c); if (f) { key[b.src] = [...new Set(f.map(cellsOf))]; if (soft) key[b.src].soft = true; } });
    return key; };
  const proofDist = (list, fen) => { const a = cellsOf(fen); let best = 64; for (const p of list) { let d = 0; for (let i = 0; i < 64 && d < best; i++) if (a[i] !== p[i]) d++; if (d < best) best = d; } return best; };
  /* the game names the pieces (Nov 17): a diagram whose filled squares are exactly those of a position of its game shows that position, whatever its pieces were called (My Best Games of Chess
     1908-1923: 15 diagrams, 12 with king, knight and bishop mixed up). -> { square: letter } where every such position agrees; turned = the board printed from Black's side.
     Up to PROOF_EXTRA filled squares too many are marks or shading the picture holds and the game does not: '.' there (Half a Century of Chess: one group held knights and 56 empty shaded
     squares; the game saw only the knights and named them all). The position with the fewest such squares speaks. A piece of the game on an empty square: not this position.
     Under PROOF_FILL pieces: no word (a bare ending fits by chance). openClean's fixedOf names the groups with it. */
  const PROOF_FILL = 8, PROOF_EXTRA = 3, PROOF_ONE = 0.9, proofFill = (list, filled) => { if (!list || filled.length < PROOF_FILL) return null; let best = null;
    for (const turn of [0, 1]) { const on = new Set(turn ? filled.map(i => 63 - i) : filled);
      for (const p of list) { let n = 0; for (let i = 0; i < 64 && n >= 0; i++) if (p[i] !== '.') n = on.has(i) ? n + 1 : -1; const ex = on.size - n; if (n < PROOF_FILL || ex > PROOF_EXTRA) continue;
        if (!best || ex < best.ex) best = { ex, turn, hit: [p] }; else if (ex === best.ex && turn === best.turn) best.hit.push(p); } }
    if (!best) return null; const o = {}, h = best.hit; filled.forEach(i => { const j = best.turn ? 63 - i : i; if (h.every(p => p[j] === h[0][j])) o[i] = h[0][j]; }); return o; };
  const withProof = (co, proof, far = PROOF_FAR) => (src, fen) => { const k = proof[src]; if (!k) return co(src, fen); const d = proofDist(k, fen);   // where the game file speaks the text is not read again. far = 65 (the naming): the squares off speak at any distance, so a closer board always votes better (with the cut, Tal's naming fled the game positions: exact 141 -> 114)
    if (d < far && !(k.soft && d)) return { ok: d === 0 ? 1 : 0, bad: d, n: 1, m: 0 };   // bad = the squares off, so the naming's vote has a slope
    const r = co(src, fen); return { ok: r.ok, bad: r.bad, n: (r.n || 0) + 1, m: r.m }; };   // far = another position: the text alone speaks; n + 1: the diagram has something to be checked against
  const proofStat = (stat, proof, src, fen, alt) => { const k = proof[src]; if (!k) return; const d0 = proofDist(k, fen), d1 = alt ? proofDist(k, alt) : 64, d = Math.min(d0, d1); if (d >= PROOF_FAR || (k.soft && d)) return;
    const s = stat[src] || (stat[src] = { ok: 0, bad: 0, used: d1 < d0 ? alt : fen }); if (d === 0) { s.ok++; s.bad = 0; s.used = d1 < d0 ? alt : fen; } else s.bad++; };   // equal to a position of the game = proven: text lines that fail after it are the text's faults, not the board's
  /* the saved templates, or not: the same path as the scan took (open: the cleaned-square model v2 only when EVERY picture is cleaned). A model of the other kind is never mixed in. */
  const pickModel = (m, diagrams) => !(m && m.temps && m.temps.length && diagrams.length) ? { use: false, why: 'no saved model' } : (m.v === 2) === diagrams.every(dg => dg.cells[0] && dg.cells[0].clean) ? { use: true } : { use: false, why: 'the saved model is v' + (m.v || 1) + ' but the pictures read the ' + (m.v === 2 ? 'old, not clean' : 'clean') + ' way' };

  /* a small picture of one square, taken from the book's own scan */
  const crop = (d, m, sz) => {
    if (!d._canvas) { const c = document.createElement('canvas'); c.width = d.pic.w; c.height = d.pic.h; const im = new ImageData(d.pic.w, d.pic.h); for (let i = 0; i < d.pic.g.length; i++) { const v = d.pic.g[i] * 255; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } c.getContext('2d').putImageData(im, 0, 0); d._canvas = c; }
    const b = d.board, cw = (b.x1 - b.x0) / 8, ch = (b.y1 - b.y0) / 8, o = document.createElement('canvas'); o.width = o.height = sz;
    o.getContext('2d').drawImage(d._canvas, b.x0 + m.c.c * cw, b.y0 + m.c.r * ch, cw, ch, 0, 0, sz, sz); return o.toDataURL('image/png');
  };

  /* the scan runs in a small floating box at the bottom left (not a window that blocks the book), so you can keep reading while it works */
  const floatBox = () => {
    let w = document.getElementById('bsc-wrap');
    if (!w) {
      w = document.createElement('div'); w.id = 'bsc-wrap';
      w.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9000;width:min(400px,calc(100vw - 24px));max-height:62vh;overflow:auto;box-sizing:border-box;background:var(--panel,#262626);color:var(--text,#eee);border:1px solid var(--line,#555);border-radius:12px;padding:10px 12px;box-shadow:0 8px 28px rgba(0,0,0,.45)';
      w.innerHTML = '<div id="bsc"></div>'; w.addEventListener('click', e => { if (e.target.id === 'bsc-stop') { if (live) ck.clear(live); live = null; closeW(); } else if (e.target.id === 'bsc-min') { const m = w.classList.toggle('bsc-min'); try { localStorage.setItem('bscmin', m ? '1' : ''); } catch (er) { } } }); document.body.appendChild(w);
      try { if (localStorage.getItem('bscmin')) w.classList.add('bsc-min'); } catch (e) { }
      if (!document.getElementById('bsc-css')) { const st = document.createElement('style'); st.id = 'bsc-css'; st.textContent = '#bsc-wrap.bsc-min{width:auto!important;padding:4px 10px!important;overflow:hidden!important}#bsc-wrap.bsc-min #bsc>:not(h3):not(.ib){display:none}#bsc-wrap.bsc-min h3{display:inline-block;margin:0 8px 0 0!important;font-size:13px}#bsc-wrap:not(.bsc-min) .bsc-st{display:none}.bsc-st{font-weight:normal;opacity:.75;font-size:12px}'; (document.head || document.body).appendChild(st); }
    }
    return w;
  };
  const closeW = () => { const w = document.getElementById('bsc-wrap'); if (w) w.remove(); };
  const stopBtn = '<button class="ib" id="bsc-stop" title="Stop and close" style="float:right;padding:0 8px">&#10005;</button>';
  const minBtn = '<button class="ib" id="bsc-min" title="Make this box small (or big again). The scan keeps going." style="float:right;padding:0 8px;margin-right:4px">&#8211;</button>';
  /* the box's content: a progress line keeps the small box small (title + short status); anything to answer or click opens it again */
  const paint = (title, t, inner) => { if (typeof document === 'undefined') return postMessage({ t: 'paint', title, text: t, inner });   // in the scan worker: the page paints it
    const e = document.getElementById('bsc'); if (!e) return; const s = String(inner || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    if (/<(button|input|select|img|canvas)/i.test(inner || '')) e.parentNode.classList.remove('bsc-min');
    e.innerHTML = stopBtn + minBtn + '<h3 style="margin-top:0">' + title + '<span class="bsc-st"> ' + s.slice(0, 48) + '</span></h3><div class="small mute" style="margin-bottom:8px">' + t + '</div>' + (inner || ''); };
  /* the reader's answers about single squares (entry.fixes, see DiagramScan.askList), saved with the scanned positions: env.fixes = { src: { fixes, fen } }
     when given, else the book's positions.json and the local copy (which wins). more = { src: fixes } just answered. Each diagram gets dg.fix
     (picture square -> piece); a typed position (env.known) beats them. */
  const savedEntries = async (env, every) => {   // the scanned entries that carry answers (every = all scanned entries), as saved now: { src: entry }
    if (env.entries) return env.entries(every);   // in the scan worker: the page reads them (its store, its server)
    if (env.fixes) { const o = Object.assign({}, env.fixes); if (every) Object.keys(o).forEach(k => { if (!(o[k] && o[k].by === 'scan' && o[k].fen && !o[k].interim)) delete o[k]; }); else if (Object.values(o).some(p => p && p.by)) Object.keys(o).forEach(k => { if (!(o[k] && o[k].fixes)) delete o[k]; }); return o; }   // full saved entries (by set) are told apart like the real read: answers only, unless every
    const all = {}, take = o => Object.keys(o || {}).forEach(k => { const p = o[k]; if (p && p.by === 'scan' && (every ? p.fen && !p.interim : p.fixes)) all[k] = p; }), b = env.book;
    try { if (b && b.path) take(await fetch('/books/' + b.path.split('/').slice(0, -1).map(encodeURIComponent).join('/') + (b.path.includes('/') ? '/' : '') + 'positions.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : {})); } catch (e) { }
    try { const S = window.ChessApp && ChessApp.store; if (S && b) take(S.get('bookpos:' + b.id, {})); } catch (e) { }
    return all;
  };
  const attachFixes = async (env, D, diagrams, more) => {
    const all = await savedEntries(env);
    Object.keys(more || {}).forEach(k => { all[k] = { fixes: Object.assign({}, all[k] && all[k].fixes, more[k]), fen: all[k] && all[k].fen }; });
    diagrams.forEach(dg => { const e = all[dg.src]; dg.fix = e && !(env.known && env.known[dg.src]) ? D.fixesOnPicture(dg.cells, e.fixes, e.fen) : null; });
  };
  /* opt = { auto: save without asking (and learn from env.known like recalibrate), more: answers just given } */
  /* Fast = the move check stops after DiagramScan's MOVE_MS; Deep = no limit, and rests between steps. The last choice is remembered. */
  const askMode = () => new Promise(res => { const last = lsGet('bscmode') === 'deep' ? 'deep' : 'fast', b = (id, t) => '<button class="' + (last === id ? 'pri' : 'ib') + '" id="bsc-' + id + '">' + t + '</button>';
    paint('Scan diagrams', 'How hard should it check the pieces against the book\'s moves?', '<div class="small mute" style="margin-bottom:8px">Fast stops the move check after a couple of minutes and keeps the best so far. Deep has no limit and rests so the app stays smooth; it can take much longer.</div><div class="row" style="gap:8px">' + b('fast', 'Fast') + b('deep', 'Deep') + '</div>');
    document.getElementById('bsc-fast').onclick = () => res('fast'); document.getElementById('bsc-deep').onclick = () => res('deep'); });
  /* the scan runs in a worker (book-scan-worker.js: the same openRun) so the page stays smooth; the page keeps the box, the saves and the checkpoint.
     Needs env.blocks (the reader's blocks); ?worker=0, no Worker / OffscreenCanvas, or a worker that cannot start = the scan runs here as before. */
  const useWorker = (env, opt) => !opt.auto && !!env.blocks && typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap !== 'undefined' && !/[?&]worker=0\b/.test(location.search || '');
  const viaWorker = (env, opt) => new Promise(done => {
    let w = null, heard = false, over = false; try { w = new Worker('/web/js/book-scan-worker.js' + (location.search || '')); } catch (e) { }   // the page's ?knobs reach the scanner files through the worker's own location
    if (!w) return done(openRun(env, opt));
    const quit = () => { over = true; stop.disconnect(); w.terminate(); };
    const stop = new MutationObserver(() => { if (!document.getElementById('bsc') && !over) { quit(); done(); } }); stop.observe(document.body, { childList: true });   // the cross ends the worker at once; the checkpoint stays as written
    const mode = opt.mode === 'deep' ? 'deep' : 'fast', bind = () => { const r = document.getElementById('bsc-res'), x = document.getElementById('bsc-x'); if (r) r.onclick = () => open(env, { mode, resume: ck.load(env) }); if (x) x.onclick = () => { ck.clear(env); live = null; closeW(); }; };
    const fail = msg => { paint('Scan diagrams', '', '<div class="small" style="color:var(--bad)">The scan stopped: ' + esc(msg) + '. Your work so far is saved.</div><div class="row" style="margin-top:10px;gap:8px"><button class="pri" id="bsc-res">Resume</button><button class="ib" id="bsc-x">Discard</button></div>'); bind(); };
    w.onmessage = async e => { const m = e.data; heard = true; if (over) return;
      if (m.t === 'paint') { paint(m.title, m.text, m.inner); bind(); }
      else if (m.t === 'store') { try { store().set(m.k, m.v); } catch (er) { } if (m.v == null && m.k === ckKey(env)) live = null; }   // the worker's ck.save / ck.clear
      else if (m.t === 'log') { if (env.log) env.log(m.m); } else if (m.t === 'dbg') { if (env.dbg) env.dbg(m.m); }
      else if (m.t === 'call') { let v; try { v = m.fn === 'entries' ? await savedEntries(env, m.args && m.args[0]) : await env[m.fn](...m.args); } catch (er) { console.warn('scan ' + m.fn, er); } if (!over) w.postMessage({ t: 'ret', id: m.id, v }); }
      else if (m.t === 'done' || m.t === 'error') { const D = DS(); (m.repairLog || []).forEach(x => D.repairLog.push(x)); quit(); if (m.t === 'error') fail(m.msg); done(); } };
    w.onerror = e => { if (e.preventDefault) e.preventDefault(); if (over) return; quit(); if (!heard) return done(openRun(env, opt)); fail(e.message || 'the scan worker failed'); done(); };
    const BC = window.BookCompile, plain = env.blocks.map(b => ({ kind: b.kind, text: b.text, src: b.src, fx: b.el && b.el.getAttribute ? (b.el.getAttribute('data-fx') || '').split(',').filter(Boolean).map(Number) : b.fx, alts: b.el && b.el.getAttribute && b.el.getAttribute('data-alts') ? BC.alts(b.el.getAttribute('data-alts')) : b.alts }));   // as book-reader linkBook
    w.postMessage({ t: 'start', blocks: plain, figs: env.figs.map(f => ({ src: f.src, url: f.el && f.el.src })), book: { id: env.book.id }, known: env.known, pgn: env.pgn, opt: { mode: opt.mode, resume: opt.resume, more: opt.more },
      has: { log: !!env.log, dbg: !!env.dbg, refresh: !!env.refresh }, knobs: { __CF: window.__CF, __REPAIR_MAX: window.__REPAIR_MAX, __CLF: window.__CLF, __CLFH: window.__CLFH, __READER: window.__READER } });
  });
  /* the learned piece classifier is ON when web/models/piece-clf.json exists (Nov 15: never worse on 17 shelf books, +311 lines that play, same time); ?clf=0 in the page address = off; the page and the scan worker get the same model */
  /* the piece reader (web/js/piece-reader.js + web/models/piece-reader.json): a second picture opinion; ON when the model file exists; ?reader=0 in the page address = off; the page and the scan worker get the same model */
  async function loadReader() { if (window.__READER !== undefined || typeof location === 'undefined' || /[?&]reader=0\b/.test(location.search || '')) return; window.__READER = null; if (window.PieceReader) { try { const r = await fetch('/web/models/piece-reader.json'); if (r.ok) { window.__READER = await r.json(); if (!PieceReader.set(window.__READER)) window.__READER = null; } } catch (e) { } } }
  async function loadClf() { if (window.__CLF !== undefined || typeof location === 'undefined' || /[?&]clf=0\b/.test(location.search || '')) return; window.__CLF = null; window.__CLFH = null; if (window.PieceClf) { window.__CLF = await PieceClf.load(''); window.__CLFH = await PieceClf.load('hatch'); } if (window.__CLF && window.DiagramScan && DiagramScan.setClassifier) DiagramScan.setClassifier(window.__CLF); }
  async function open(env, opt) {
    opt = Object.assign({}, opt); floatBox(); await loadClf(); await loadReader();
    if (!opt.auto && !opt.mode) { opt.mode = await askMode(); if (!document.getElementById('bsc')) return; }
    if (opt.mode) lsSet('bscmode', opt.mode); live = opt.auto ? null : env; running = true;
    try { return await (useWorker(env, opt) ? viaWorker(env, opt) : openRun(env, opt)); } finally { running = false; }
  }
  async function openRun(env, opt) {
    opt = opt || {};
    const D = DS(); if (!D) return A.toast && A.toast('The scanner is not loaded.');
    if (env.pgn && env.blocks && env.compileOne && window.BookCompile && window.BookGames && !(typeof location !== 'undefined' && /[?&]proof=0\b/.test(location.search || ''))) try {
      const k = proofOf(window.BookCompile, env.blocks, window.BookGames.index(window.BookGames.parsePgn(env.pgn)), window.BookGames);
      if (Object.keys(k).length) env = Object.assign({}, env, { proof: k, nameCo: withProof(env.compileOne, k, 65), compileOne: withProof(env.compileOne, k) });   // a copy: the caller's env must not be wrapped twice by a second scan
      if (env.log) env.log('game proof: ' + Object.keys(k).length + ' diagrams sit in a game of the game file');
    } catch (e) { if (env.log) env.log('game proof: failed (' + (e && e.message || e) + '), the scan goes on without it'); }
    const body = html => { const e = document.getElementById('bsc'); if (e) e.innerHTML = html; };
    const page = typeof document !== 'undefined'; if (page) floatBox();   // in the scan worker the page has the box, and Stop ends the worker
    let dead = false; const stop = page && new MutationObserver(() => { if (!document.getElementById('bsc')) { dead = true; stop.disconnect(); } }); if (stop) stop.observe(document.body, { childList: true });
    if (!opt.old) opt.old = await savedEntries(env, true);   // the boards saved before this scan: the finish keeps one where it is better than the new reading (the guard in finish)
    let title = opt.auto ? 'Learning from your answers' : 'Scan diagrams';
    const shell = (t, inner) => paint(title, t, inner);

    /* 1. read every picture. Pictures that are not a board (a portrait, a decoration) are left out. */
    const list = []; const seen = new Set();
    for (const f of env.figs) { if (!f.src || seen.has(f.src)) continue; seen.add(f.src); list.push(f); }
    const diagrams = []; let notBoards = 0; const tm = { read: 0, board: 0, cells: 0 };   // ms spent in each step of reading the pictures (logged for the bench)
    for (let i = 0; i < list.length && !dead; i++) {
      shell('Reading the pictures. This runs on this computer and costs nothing.', '<div class="small">' + (i + 1) + ' of ' + list.length + '</div>');
      try {
        const el = list[i].el; if (el && !el.complete) await new Promise(r => { el.onload = el.onerror = r; }); if (el && !el.naturalWidth) continue;        const t1 = performance.now(), pic = el ? D.read(el) : await D.readUrl(list[i].url), t2 = performance.now(), bd = frameOf(D, pic), t3 = performance.now(); tm.read += t2 - t1; tm.board += t3 - t2; if (!(bd.found && pic.w > 200)) { notBoards++; continue; }
        let b = bd, cs = D.cells(pic, b); if (!D.isBoard(cs)) { const b2 = D.board(pic, { strict: true }); if (b2.found) { b = b2; cs = D.cells(pic, b); } }   // dense hatching taken for a frame line: one more try with a stricter frame (DiagramScan.board)
        tm.cells += performance.now() - t3; if (!D.isBoard(cs)) { notBoards++; continue; }
        diagrams.push({ src: list[i].src, pic: cs[0].clean ? null : pic, board: b, cells: cs });   // clean squares: nothing reads the pixels again (1.9 MB a picture, 10 GB on a 5,300-diagram book); only the old not-clean way (?occ=0) re-cuts from them
      } catch (e) { }
      if (i % 3 === 0) await tick();
    }
    if (dead) return;
    { const n = dropPages(D, diagrams); notBoards += n; if (n && env.log) env.log('framed pages dropped: ' + n + ' (plain, far wider than the shaded boards)'); }
    if (diagrams.length < 3) return shell('', '<div class="small" style="color:var(--bad)">Fewer than three board pictures were found, so there is not enough to learn from. This button works on books whose diagrams are pictures of a board.</div><div class="row" style="margin-top:10px"><button class="pri" id="bsc-x">Close</button></div>') || (page && (document.getElementById('bsc-x').onclick = closeW));
    if (env.log) env.log('pictures read: ' + diagrams.length + ' boards (read ' + Math.round(tm.read) + ' ms, board ' + Math.round(tm.board) + ' ms, cells ' + Math.round(tm.cells) + ' ms)');
    shell('Finding the squares and grouping the pieces...','<div class="small">' + diagrams.length + ' boards (' + notBoards + ' pictures skipped: not boards)</div>'); await attachFixes(env, D, diagrams, opt.more); await tick();
    /* pictures made by the PDF converter (PNG) are clean prints: the same piece looks the same every time, so finer groups work better there */
    if (diagrams.every(dg => dg.cells[0] && dg.cells[0].clean)) { const nl = D.dropLabels ? D.dropLabels(diagrams.map(dg => dg.cells)) : 0; if (nl && env.log) env.log('square labels (text, not pieces): ' + nl);   // printed "d5" labels count as empty squares
      return openClean(env, D, diagrams, shell, () => dead, opt); }   /* the texture test is on: the new grouping and naming */
    if (D.setGrouping) D.setGrouping(diagrams.filter(dg => /\.png$/i.test(dg.src)).length > diagrams.length / 2 ? 'fine' : 'normal');
    const an = D.analyze(diagrams), clusters = an.clusters.filter(k => k.members.length), model = D.newModel(); D.setEmpties(model, an);

    /* positions we already know (typed in or tested) name some groups for free */
    const names = {};
    clusters.forEach(k => { const votes = {}; k.members.forEach(m => { const dg = diagrams[m.d], fen = env.known && env.known[dg.src]; if (!fen) return; const p = cellsFromFen(fen)[m.i]; if (p) votes[p] = (votes[p] || 0) + 1; }); const best = Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0]; if (best) { k.auto = true; names[k.id] = +best; } });

    /* a diagram with the full starting set (32 pieces on the first two and last two rows) names every piece at once */
    let refSrc = null;
    diagrams.forEach(dg => { if (refSrc) return; const occ = new Set(); clusters.forEach(k => k.members.forEach(m => { if (m.d === diagrams.indexOf(dg)) occ.add(m.i); })); if (occ.size === 32 && [...occ].every(i => i < 16 || i >= 48)) refSrc = dg; });
    if (refSrc) {
      const di = diagrams.indexOf(refSrc), back = [4, 2, 3, 5, 6, 3, 2, 4];
      clusters.forEach(k => { const m = k.members.find(x => x.d === di); if (!m) return; const r = m.c.r, c = m.c.c; names[k.id] = r === 7 ? back[c] : r === 6 ? 1 : r === 1 ? -1 : -back[c]; k.auto = true; });
    }
    /* 2. work out which group is which piece from the book itself, no questions:
         - ground rules: no side has two kings (usually one white and one black; king-less example positions are allowed), pawns never stand on the first or last row, and so on;
         - the moves printed after a diagram (K - Q 2, P - K 4, Kt x B ...) only play through when the pieces are right.
       Each group tries every piece in turn and keeps the one that makes the most diagrams make sense. */
    const memb = diagrams.map(() => new Array(64).fill(-1)); clusters.forEach((k, ki) => k.members.forEach(m => { memb[m.d][m.i] = ki; }));
    const dl = clusters.map(k => [...new Set(k.members.map(m => m.d))]);
    const diffSum = k => { const e = model.empty[k.dark]; let t = 0; for (let i = 0; i < k.mean.length; i++) t += k.mean[i] - (e ? e[i] : 1); return t / k.mean.length; };
    /* first guess at colour: black pieces are filled in, so they darken their square much more than white ones */
    const lab = clusters.map(() => 1), fixed = clusters.map(() => false);
    [0, 1].forEach(dark => {
      const ks = clusters.map((k, ki) => ki).filter(ki => clusters[ki].dark === dark); if (!ks.length) return;
      const v = ks.map(ki => diffSum(clusters[ki])).sort((x, y) => x - y); let best = v[0], bs = -1;
      for (let i = 1; i < v.length; i++) { const a2 = v.slice(0, i), b2 = v.slice(i), ma = a2.reduce((x, y) => x + y, 0) / a2.length, mb = b2.reduce((x, y) => x + y, 0) / b2.length, sc = a2.length * b2.length * (mb - ma) * (mb - ma); if (sc > bs) { bs = sc; best = (v[i - 1] + v[i]) / 2; } }
      ks.forEach(ki => { lab[ki] = diffSum(clusters[ki]) < best ? -1 : 1; });
    });
    clusters.forEach((k, ki) => { if (names[k.id]) { lab[ki] = names[k.id] === -99 ? 0 : names[k.id]; fixed[ki] = true; } });
    /* colour comes from the ink, not from the moves: in the old notation (K - K 4) a board turned round with the colours swapped plays the same moves,
       so the moves cannot tell White from Black. Each group keeps the colour its darkness says; the moves only pick the kind of piece. */
    /* solid ink (see DiagramScan.solidInk) splits the groups into White and Black much more cleanly than darkness; use it when it gives a clear split */
    {
      const sol = clusters.map(k => Math.log10(k.members.reduce((t, m) => t + (diagrams[m.d].cells[m.i].solid || 0), 0) / k.members.length + 1e-4));
      const idx = clusters.map((k, ki) => ki).sort((x, y) => sol[x] - sol[y]); let cut = null, bs = -1;
      for (let i = 1; i < idx.length; i++) {
        const A2 = idx.slice(0, i), B2 = idx.slice(i), wt = a => a.reduce((t, ki) => t + clusters[ki].members.length, 0), mean = a => a.reduce((t, ki) => t + sol[ki] * clusters[ki].members.length, 0) / Math.max(1, wt(a));
        const sc = wt(A2) * wt(B2) * Math.pow(mean(B2) - mean(A2), 2); if (sc > bs) { bs = sc; cut = (sol[idx[i - 1]] + sol[idx[i]]) / 2; }
      }
      if (cut != null && cut > -3.6) clusters.forEach((k, ki) => { if (!fixed[ki]) lab[ki] = sol[ki] > cut ? -1 : 1; });
    }
    const inkSign = lab.map(x => Math.sign(x) || 1);
    const piecesOf = d => memb[d].map(ki => ki < 0 ? 0 : lab[ki]);
    const penalty = pcs => {
      const n = {}; let pen = 0; pcs.forEach((p, i) => { if (!p) return; n[p] = (n[p] || 0) + 1; if (Math.abs(p) === 1 && (i < 8 || i >= 56)) pen++; });
      const c = p => n[p] || 0; pen += kingPen(c(6), c(-6));
      [1, -1].forEach(sg => { pen += Math.max(0, c(sg) - 8) + Math.max(0, c(5 * sg) - 1) * 0.5; [2, 3, 4].forEach(t => { pen += Math.max(0, c(t * sg) - 2) * 0.5; }); });
      return pen;
    };
    const memo = new Map(), hasMoves = diagrams.map(dg => env.compileOne ? (env.compileOne(dg.src, '4k3/8/8/8/8/8/8/4K3 w - - 0 1').n || 0) > 0 : false);
    const moveScore = (d, pcs) => {
      if (!hasMoves[d]) return 0; if (!plausible(pcs)) return -50;   /* an impossible position (pawns on the back rows, a pile of kings): do not even try the moves */
      const f1 = D.fenOf(pcs), key = diagrams[d].src + '|' + f1; if (memo.has(key)) return memo.get(key);
      const sc = r => r.ok * 10 - r.bad * 3, nco = env.nameCo || env.compileOne, a1 = nco(diagrams[d].src, f1); let v = sc(a1); if (a1.ok === 0) v = Math.max(v, sc(nco(diagrams[d].src, D.fenOf(D.turned(pcs))))); memo.set(key, v); return v;
    };
    /* the moves are checked on a sample of each group's diagrams (the ones that have moves), which is plenty to tell the pieces apart and keeps this fast */
    const sample = dl.map(list => { const w = list.filter(d => hasMoves[d]), n = Math.min(24, w.length); return Array.from({ length: n }, (x, i) => w[Math.floor(i * w.length / n)]); });
    const total = (ki, withMoves) => dl[ki].reduce((t, d) => t - penalty(piecesOf(d)) * 4, 0) + (withMoves ? sample[ki].reduce((t, d) => t + moveScore(d, piecesOf(d)), 0) : 0);
    const OPTS = [6, 5, 4, 3, 2, 1, -6, -5, -4, -3, -2, -1, 0];
    /* a group that looks clearly different from an empty square is a piece, not 'nothing': only plain-looking groups may be called empty */
    const emptyish = clusters.map(k => { const e = model.empty[k.dark]; if (k.members.every(m => m.c.occ != null)) return false;   /* the texture test already said these squares hold a piece */
      return !e || D.dist(k.mean, e) < (k.far || 1) * 0.45; });
    const order = clusters.map((k, ki) => ki).sort((x, y) => clusters[y].members.length - clusters[x].members.length);
    for (let pass = 0; pass < 4 && !dead; pass++) {
      let changed = 0;
      for (let oi = 0; oi < order.length && !dead; oi++) {
        const ki = order[oi]; if (fixed[ki]) continue; const cur = lab[ki]; const _t0 = Date.now();
        const cheap = OPTS.filter(p => (p !== 0 || emptyish[ki]) && (p === 0 || Math.sign(p) === inkSign[ki] || fixed[ki])).map(p => { lab[ki] = p; return { p, s: total(ki, false) }; }).sort((x, y) => y.s - x.s);
        const tryList = [...new Set([cur, ...cheap.filter(x => x.s >= cheap[0].s - 4).slice(0, 5).map(x => x.p)])];
        let bp = cur, bsc = -1e9; tryList.forEach(p => { lab[ki] = p; const sc = total(ki, true); if (sc > bsc + 1e-9) { bsc = sc; bp = p; } });
        lab[ki] = bp; if (bp !== cur) changed++; if (env.dbg) env.dbg('g' + oi + ' n=' + clusters[ki].members.length + ' d=' + dl[ki].length + ' s=' + sample[ki].length + ' ms=' + (Date.now() - _t0) + ' ' + cur + '->' + bp);
        { shell('Working out which piece is which from the book\'s own moves. No questions needed; this can take a minute.', '<div class="small">Pass ' + (pass + 1) + ', group ' + (oi + 1) + ' of ' + order.length + '</div>'); await tick(); }
      }
      /* two groups can be swapped (a king taken for a rook and the rook for the king) and no single change fixes that: try every swap of two groups */
      const big = order.filter(ki => !fixed[ki] && clusters[ki].members.length >= 3).slice(0, 28);
      const pairScore = (a, b) => { const ds = [...new Set([...sample[a], ...sample[b]])]; return ds.reduce((t, d) => t + moveScore(d, piecesOf(d)), 0) - [...new Set([...dl[a], ...dl[b]])].reduce((t, d) => t + penalty(piecesOf(d)) * 4, 0); };
      for (let x = 0; x < big.length && !dead; x++) for (let y = x + 1; y < big.length; y++) {
        const a = big[x], b = big[y]; if (lab[a] === lab[b] || (lab[a] && lab[b] && Math.sign(lab[a]) !== Math.sign(lab[b])) || (lab[a] === 0 && !emptyish[b]) || (lab[b] === 0 && !emptyish[a])) continue; const before = pairScore(a, b); [lab[a], lab[b]] = [lab[b], lab[a]]; const after = pairScore(a, b);
        if (after > before + 1e-9) changed++; else [lab[a], lab[b]] = [lab[b], lab[a]];
        if (y % 7 === 0) { shell('Working out which piece is which from the book\'s own moves. No questions needed; this can take a minute.', '<div class="small">Pass ' + (pass + 1) + ', swapping groups ' + (x + 1) + ' of ' + big.length + '</div>'); await tick(); }
      }
      if (!changed) break;
    }
    if (dead) return;
    clusters.forEach((k, ki) => { names[k.id] = lab[ki] === 0 ? -99 : lab[ki]; });
    D.label(model, clusters, names);
    await finishOpen(env, D, diagrams, model, shell, opt);
  }
  const finishOpen = async (env, D, diagrams, model, shell, opt) => { ck.clear(env); live = null; const r = await finish(env, D, diagrams, model, shell, opt.auto ? env.known : null, opt.auto, false, opt.old && Object.keys(opt.old).length ? { old: opt.old, fresh: true } : null);   // a rescan keeps the saved board where it is the better one
    if (opt.auto && r) { closeW(); A.toast && A.toast('Learned from your answers. ' + r.verified + ' of ' + r.withLines + ' diagrams with moves now play through.'); } };

  /* cleaned squares (DiagramScan.occupancy): group the pieces of ALL boards together and name the groups from chess rules and the book's moves
     (DiagramScan.groupAll / nameGroups). Positions a person typed name their groups first. Each group becomes a template; finish() then reads, checks and learns. */
  async function openClean(env, D, diagrams, shell, isDead, opt) {
    opt = opt || {};
    const occ = []; diagrams.forEach((dg, d) => dg.cells.forEach(c => { if (c.occ > D.OCC) occ.push({ d, i: c.r * 8 + c.c, c, v: c.v, solid: c.solid, s2: c.s2, occ: c.occ, shape: c.shape }); }));
    /* one number for the whole scan: each try (join threshold) has its own share of the bar, and it never goes back */
    let tryNo = 0, nTry = 4, over = 0, lastCk = 0, lastSf = null, cur = null, lastCut = 0;
    const mode = opt.mode === 'deep' ? 'deep' : 'fast', writeCk = () => { if (cur) ck.save(env, Object.assign({ mode, f: cur.f, key: D.groupKey(cur.groups), pct: Math.round(over * 100) }, lastSf ? lastSf() : {})); lastCk = Date.now(); };
    const tk = async (what, f, n, sf) => { over = Math.max(over, (tryNo + (what === 'group' ? f * 0.2 : 0.2 + f * 0.8)) / nTry); if (sf) lastSf = sf; if (sf && Date.now() - lastCk > CK_MS) writeCk();
      shell(what === 'group' ? 'Grouping the pieces by their look...' : 'Working out which piece is which from the chess rules and the book\'s own moves. No questions needed; this can take a minute.', '<div class="small"><b>' + Math.round(over * 100) + '%</b> · try ' + (tryNo + 1) + ' of up to ' + nTry + (tryNo ? ' (a finer grouping, not starting over)' : '') + (n ? ' · ' + n + ' positions checked' : '') + (mode === 'deep' ? ' · deep' : '') + '</div>'); await tick(); return isDead(); };
    const mkModel = (groups, lab, cut) => { const m = D.newModel(); m.v = 2; m.ink = cut; groups.forEach((g, gi) => { const p = lab[gi]; [0, 1].forEach(dark => m.temps.push({ p, dark, vec: Float32Array.from(g.mean), n: g.members.length, junk: p === 0 || undefined })); }); return m; };
    /* a quick save of what is known so far (no move check per diagram); positions a person typed or answered are never touched; the final pass replaces these */
    const interim = async s => { if (isDead() || !s.groups || !s.lab) return; const model = mkModel(s.groups, s.lab, s.cut), late = await savedEntries(env), pos = {};
      diagrams.forEach(dg => { if ((env.known && env.known[dg.src]) || dg.fix || late[dg.src] || (opt.old && opt.old[dg.src])) return; pos[dg.src] = { fen: D.fenOf(D.classify(dg.cells, model).pieces), by: 'scan', verified: false, interim: true }; });
      await env.save(pos, { model: modelJson(model), interim: true }); if (env.refresh) await env.refresh(pos); };
    const rs = opt.resume && opt.resume.f ? opt.resume : null; if (rs) over = (rs.pct || 0) / 100;
    /* the positions a person typed or fixed name the groups their pieces fall in. Single answered squares (dg.fix) name a group only when it has no typed
       votes and the answers are at least a tenth of its squares (shortcut: one answer on an odd square must not rename a group of 300; finer rule if needed) */
    const fill = diagrams.map(() => []); occ.forEach(o => fill[o.d].push(o.i)); const game = diagrams.map((dg, d) => env.proof ? proofFill(env.proof[dg.src], fill[d]) : null);   // the game file's word on a diagram's squares (proofFill)
    const fixedOf = groups => { const fixed = {};
      groups.forEach((g, gi) => { const votes = {}, fv = {}, gv = {}; g.members.forEach(m => { const dg = diagrams[m.d], fen = env.known && env.known[dg.src]; if (fen) { const p = cellsFromFen(fen)[m.i]; votes[p] = (votes[p] || 0) + 1; } else if (dg.fix && m.i in dg.fix) { const p = dg.fix[m.i]; fv[p] = (fv[p] || 0) + 1; }
          else if (game[m.d] && game[m.d][m.i]) { const ch = game[m.d][m.i], p = ch === '.' ? 0 : (ch === ch.toUpperCase() ? 1 : -1) * LET[ch.toLowerCase()]; gv[p] = (gv[p] || 0) + 1; } });
        const best = Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0], bf = Object.keys(fv).sort((a, b) => fv[b] - fv[a])[0];
        const bg = Object.keys(gv).sort((a, b) => gv[b] - gv[a])[0], gn = Object.values(gv).reduce((x, y) => x + y, 0);
        if (best != null) fixed[gi] = +best; else if (bg != null && gv[bg] >= 2 && gv[bg] >= PROOF_ONE * gn) fixed[gi] = +bg;   // typed first, then the game file: two squares at least, and one voice (a group of two pieces is left to the search; fixed to its bigger half it cost Tal and Half a Century of Chess rule-clean boards)
        else if (bf != null && fv[bf] >= Math.max(1, 0.1 * g.members.length)) fixed[gi] = +bf; });
      return fixed; };
    let res; try { res = await D.groupAndName(diagrams.map(dg => ({ src: dg.src })), occ, { compileOne: env.nameCo || env.compileOne, fixedOf, tick: tk, log: env.log, deep: mode === 'deep', resume: rs,
        onTry: (i, n) => { tryNo = i; nTry = n; }, onGroups: (g, f) => { cur = { groups: g, f }; lastSf = null; writeCk(); },
        onStage: async s => { writeCk(); lastCut = s.cut; try { await interim(s); } catch (e) { console.warn('interim save', e); } } }); }
    catch (e) {   // keep the work: checkpoint, then the best readings so far (interim save), then a Resume button
      console.warn('scan error', e); writeCk(); try { const st = lastSf && lastSf(); if (cur && st && st.lab) await interim({ groups: cur.groups, lab: st.lab, cut: lastCut }); } catch (e2) { }
      paint('Scan diagrams', '', '<div class="small" style="color:var(--bad)">The scan stopped: ' + esc(e && e.message || e) + '. Your work so far is saved.</div><div class="row" style="margin-top:10px;gap:8px"><button class="pri" id="bsc-res">Resume</button><button class="ib" id="bsc-x">Discard</button></div>');
      if (typeof document !== 'undefined') { document.getElementById('bsc-res').onclick = () => open(live || env, { mode, resume: ck.load(env) }); document.getElementById('bsc-x').onclick = () => { ck.clear(env); live = null; closeW(); }; } return; }
    const { groups, R } = res; if (!R || isDead()) return;
    if (D.groupReferee && env.compile && !(typeof location !== 'undefined' && /[?&]referee=0\b/.test(location.search || ''))) {   // bishop or knight, by the lines the whole-book link plays (a solutions key at the back)
      shell('Checking piece names against the book\'s moves...', ''); await tick();
      try { await D.groupReferee(diagrams.map(dg => ({ src: dg.src })), groups, R, env.compile, { log: env.log, skip: fixedOf(groups), tick }); } catch (e) { console.warn('group referee', e); }
      if (isDead()) return; }
    over = 1; shell('Done reading.', '<div class="small"><b>100%</b></div>'); if (env.log) env.log('naming done');
    const model = mkModel(groups, R.lab, R.cut);          // v2 = templates of cleaned squares; an older saved model is never mixed with them. ink = White/Black line (reliability)
    await finishOpen(env, D, diagrams, model, shell, opt);
  }

  /* read every diagram with the model, check each with the book's moves, learn from the good ones, read again.
     truths = { src: fen } of positions a person has typed or fixed: they are right by definition, and they teach the model first. auto = save without asking. */
  async function finish(env, D, diagrams, model, shell, truths, auto, quiet, re) {   // re = { old: the entries saved before a re-read, n: templates of the saved model } (recalibrate only)
      // quiet = no box, no reload (applyFixes)
    const tick2 = tick;
    const out = {}, truth = truths || {};
    const readOne = (dg, mdl) => { const r = D.classify(dg.cells, mdl); let pcs = r.pieces;
      /* a reading that breaks the rules of chess is fixed with the cheapest next-best looks (DiagramScan.repairRules); readings that pass are never touched */
      if (mdl.v === 2 && D.repairRules && D.repairOn) { const rep = D.repairRules(r.pieces, r.ranked, { src: dg.src, log: D.repairLog }); if (rep) pcs = rep.pieces; }
      if (dg.fix) pcs = D.withFixes(pcs, dg.fix);   // the reader's answers always win on their squares
      return { fen: D.fenOf(pcs), alt: D.fenOf(D.turned(pcs)), pieces: pcs, margin: r.margin, alts: r.alts, r, score: r.score }; };
    /* answered squares teach like typed positions do (pieces only) */
    const learnFixes = () => diagrams.forEach(dg => { if (!dg.fix || truth[dg.src]) return; dg.cells.forEach(c => { const p = dg.fix[c.r * 8 + c.c]; if (p && (c.occ == null || c.occ > D.OCC)) D.addTemplate(model, p, c.dark, [c.v, c.v, c.v, c.v, c.v]); }); });
    /* teach from the typed positions: either way round, whichever agrees with what the model already sees */
    const learnTruth = () => {
      let n = 0;
      diagrams.forEach(dg => {
        const f = truth[dg.src]; if (!f) return; const t = cellsFromFen(f), tt = t.slice().reverse(), r = D.classify(dg.cells, model).pieces;
        const agree = a => a.reduce((x, p, i) => x + (p === r[i] ? 1 : 0), 0), use = agree(tt) > agree(t) ? tt : t; dg.truthCells = use;
        dg.cells.forEach(c => { const p = use[c.r * 8 + c.c]; if (p) { const bad = p !== r[c.r * 8 + c.c]; D.addTemplate(model, p, c.dark, bad ? [c.v, c.v, c.v, c.v, c.v] : [c.v]); n++; } });
      });
      return n;
    };
    if (Object.keys(truth).length) { shell('Learning from the positions you fixed...', ''); await tick2(); learnTruth(); }
    learnFixes();
    /* the book's own moves are a second opinion: the first letter of a move says which piece moves (K, Q, R, B, Kt, P). For a diagram whose moves do not play through,
       try other readings for its least certain squares (the next-best look-alikes) and keep any change that lets more moves play. */
    const fixed = {};
    const score = (src, pieces) => { if (!env.compileOne) return null; if (!plausible(pieces) && !plausible(D.turned(pieces))) return { sc: -1e6, r: { ok: 0, bad: 0 }, turn: false }; const a = env.compileOne(src, D.fenOf(pieces)), b = env.compileOne(src, D.fenOf(D.turned(pieces))); const sc = r => r.ok * 10 - r.bad * 6; return sc(a) >= sc(b) ? { sc: sc(a), r: a, turn: false } : { sc: sc(b), r: b, turn: true }; };
    const hasMCache = {}, hasM = dg => (dg.src in hasMCache) ? hasMCache[dg.src] : (hasMCache[dg.src] = !!env.compileOne && (env.compileOne(dg.src, '4k3/8/8/8/8/8/8/4K3 w - - 0 1').n || 0) > 0);   // does any move line follow this diagram?
    const repairOne = (dg) => {
      const o = out[dg.src]; if (!o || !o.alts || !hasM(dg)) return false; let cur = o.pieces.slice(), best = score(dg.src, cur); if (!best) return false;
      if (best.r.bad === 0 && best.r.ok > 0) return false; let changed = false;
      const order = cur.map((p, i) => i).filter(i => cur[i] !== 0 && o.alts[i] && o.alts[i].length && !(dg.fix && i in dg.fix)).sort((a, b) => o.margin[a] - o.margin[b]).slice(0, 14);
      for (const i of order) {
        let pick = null;
        for (const p of o.alts[i]) { const t = cur.slice(); t[i] = p; const s2 = score(dg.src, t); if (s2 && s2.sc > best.sc) { best = s2; pick = p; } }
        if (pick != null) { cur[i] = pick; changed = true; if (best.r.bad === 0) break; }
      }
      if (!changed) return false; fixed[dg.src] = cur; return true;
    };
    /* the cleaned-square path (model v2) already used the moves for the whole book; changing single squares per diagram to fit its moves made more boards wrong
       than right on the game truth (bench Oct 31), so it is off there. ?repair=1 turns it back on. */
    const noRepair = model.v === 2 && !(typeof location !== 'undefined' && /[?&]repair=1\b/.test(location.search || ''));
    const repairAll = () => { if (noRepair) return 0; let n = 0; diagrams.forEach(dg => { if (truth[dg.src]) return; if (repairOne(dg)) n++; }); return n; };
    const apply = () => { diagrams.forEach(dg => { const f = fixed[dg.src]; if (!f) return; const o = out[dg.src]; o.pieces = f; o.fen = D.fenOf(f); o.alt = D.fenOf(D.turned(f)); }); };
    const run = use => {   // use = { src: { fen, alt, pieces } } boards to try instead of out[src]
      const figs = {}, alts = {}; diagrams.forEach(dg => { const r = (use && use[dg.src]) || out[dg.src]; if (r.pieces.some((p, i) => Math.abs(p) === 1 && (i < 8 || i >= 56))) return; figs[dg.src] = r.fen; alts[dg.src] = r.alt; });   // a pawn on rank 1 or 8 crashes the compile's gap filler (Marshall: the scan never ended), so that picture is left out
      const res = env.compile(figs, alts), stat = {};
      res.ctxs.forEach(c => { if (c.fig) stat[c.fig] = { ok: 0, bad: 0, used: c.fen0 }; });
      res.blocks.forEach(rb => rb.runs.forEach(r => { const c = res.ctxs[r.ctx]; if (!c || !c.fig || !stat[c.fig]) return; if (r.ok) stat[c.fig].ok++; else if (r.bad) stat[c.fig].bad++; }));
      if (env.proof) diagrams.forEach(dg => { const r = (use && use[dg.src]) || out[dg.src]; proofStat(stat, env.proof, dg.src, r.fen, r.alt); });   // env.proof: set by openRun (the positions of the book's own game file)
      return { res, stat };
    };
    const lg = env.log || (() => { }); lg('finish: start');
    shell('Reading all the diagrams...', '<div class="small">This takes a few seconds.</div>'); await tick2();
    diagrams.forEach(dg => { out[dg.src] = readOne(dg, model); });
    shell('Checking the readings against the moves in the book...', ''); await tick2(); const rep0 = repairAll(); apply();
    let { res, stat } = run(); const linked0 = res.blocks.reduce((a, b) => a + b.runs.filter(r => r.ok).length, 0); let prevLk = linked0;
    for (let round = 0; round < 2; round++) {
      let added = 0;
      diagrams.forEach(dg => {
        if (truth[dg.src]) return; const s = stat[dg.src], o = out[dg.src]; if (!s || !(s.ok > 0 && s.bad === 0)) return;
        dg.cells.forEach(c => { const p = o.pieces[c.r * 8 + c.c]; if (p) { D.addTemplate(model, p, c.dark, [c.v]); added++; } });
      });
      if (!added) break; shell('Learning from the diagrams that check out (' + added + ' squares)...', ''); await tick2();
      const D0 = env.dbg || (() => { }); D0('reading'); diagrams.forEach(dg => { out[dg.src] = readOne(dg, model); }); D0('repair'); const nr = repairAll(); D0('repaired ' + nr); apply(); D0('run'); ({ res, stat } = run()); D0('ran');
      const lk = res.blocks.reduce((a, b) => a + b.runs.filter(r => r.ok).length, 0); if (lk === prevLk) break; prevLk = lk;   // learning changed nothing that links: another round would teach the same squares
    }
    lg('finish: rounds done');
    /* colour referee (DiagramScan.colourFix; ?colour1=1 material use, ?colour2=1 referee alone, ?colour3=1 a kind over on one side and short on the other): runs here, after the learning rounds, because both the first scan and the re-read pass
       through this one place and the book's moves (stat) are known, before the text picks look at the doubtful squares. References come from this book's sure squares; typed boards and answered
       squares are never changed. A flipped square is unsure (rel 0) with the old reading as its alternative. A board whose moves play worse after its flip, or the whole book if fewer lines link, is put back. */
    const cst = { illegal: 0, judged: 0, occ: 0, cand: 0, sets: 0, zs: [] }, colourN = { sure: 0, flipped: 0, boards: 0, f1: 0, f2: 0, f3: 0, light: 0, dark: 0, undone: 0 };
    if (D.colourFix && (D.COLOUR.use1 || D.COLOUR.use2 || D.COLOUR.use3)) {
      const lkOf = r => r.res.blocks.reduce((a, b) => a + b.runs.filter(x => x.ok).length, 0), R0 = { res, stat }, lk0 = lkOf(R0), items = diagrams.map(dg => ({ cells: dg.cells, pieces: out[dg.src].pieces, verified: !!(stat[dg.src] && stat[dg.src].ok > 0 && stat[dg.src].bad === 0), typed: truth[dg.src] && dg.truthCells || null }));
      const samples = D.colourSamples(items), refs = D.colourRefs(samples), undo = {}, setO = (o, pcs) => { o.pieces = pcs; o.fen = D.fenOf(pcs); o.alt = D.fenOf(D.turned(pcs)); }; colourN.sure = samples.length;
      diagrams.forEach(dg => { if (truth[dg.src]) return; const o = out[dg.src], fx = D.colourFix(o.pieces, dg.cells, refs, { locked: dg.fix || {}, stat: cst, play: env.compileOne ? p => score(dg.src, p).sc : null }); if (!fx) return;
        undo[dg.src] = { pieces: o.pieces, r: o.r }; setO(o, fx.pieces); o.r = Object.assign({}, o.r, { pieces: o.r.pieces.slice(), unsure: o.r.unsure.slice(), rel: o.r.rel.slice() });
        fx.changes.forEach(c => { o.r.pieces[c.i] = c.from; o.r.rel[c.i] = 0; if (!o.r.unsure.includes(c.i)) o.r.unsure.unshift(c.i); }); undo[dg.src].changes = fx.changes; });
      const u3 = [], sqn = i => 'abcdefgh'[i & 7] + (8 - (i >> 3)), back = list => list.forEach(k => { const o = out[k]; undo[k].changes.forEach(c => { if (c.use === 3) u3.push(k.split('/').pop() + ' ' + sqn(c.i) + ' BACK'); }); setO(o, undo[k].pieces); o.r = undo[k].r; delete undo[k]; colourN.undone++; });
      if (Object.keys(undo).length) { colourN.flipped = Object.keys(undo).length; let R1 = run(); const bad = Object.keys(undo).filter(k => { const so = R0.stat[k], sn = R1.stat[k]; return so && sn && (so.ok > sn.ok || sn.bad > so.bad); });
        if (bad.length) { back(bad); R1 = run(); } if (lkOf(R1) < lk0) { back(Object.keys(undo)); R1 = R0; }
        ({ res, stat } = R1); const dk = {}; diagrams.forEach(dg => { dk[dg.src] = dg.cells; });
        Object.keys(undo).forEach(k => { colourN.boards++; undo[k].changes.forEach(c => { colourN['f' + c.use]++; colourN[dk[k][c.i].dark ? 'dark' : 'light']++; if (c.use === 3) u3.push(k.split('/').pop() + ' ' + sqn(c.i) + ' ' + c.z.toFixed(1)); }); }); if (u3.length) lg('colour referee use 3: ' + u3.slice(0, 40).join(', ')); }
      lg('colour referee: ' + JSON.stringify(colourN) + ' ' + JSON.stringify(Object.assign({}, cst, { zs: cst.zs.slice(0, 6) })));
    }
    /* the text under a diagram picks its doubtful squares (DiagramScan.textPick): a diagram with runs that fail tries its unsure squares (scan piece / runner-up /
       empty); one with no unsure square whose first line fails on its first move tries every single square. Kept only when exactly one smallest repair makes
       more of its own runs play, by the rules; then the whole book is linked again, so "verified" stays the linker's word. Most runs at stake first, at most
       PICK_CHECKS move checks. ?pick=0 = off. picked = { src: squares the text settled } (not asked again). */
    const picked = {}, textCut = {}, textFlag = {}, pf = f => String(f || '').split(' ')[0];   // textCut: { src: { square: the picture's reading } } squares the text changed; textFlag: { src: { square: the text's reading } } one-square finds, not applied
    if (D.textPick && env.compileOne && !(typeof location !== 'undefined' && /[?&]pick=0\b/.test(location.search || ''))) {
      const first = {}; res.blocks.forEach(rb => rb.runs.forEach(r => { const c = res.ctxs[r.ctx]; if (c && c.kind === 'fig' && c.fig && !(c.fig in first)) first[c.fig] = { r, c }; }));
      const todo = diagrams.filter(dg => !truth[dg.src] && !dg.fix && stat[dg.src] && stat[dg.src].bad > 0).sort((a, b) => stat[b.src].bad - stat[a.src].bad);
      let busy = 0, lap = performance.now(), tried = 0, calls = 0;
      for (const dg of todo) {
        if (calls > PICK_CHECKS) break; const t0 = performance.now(), s = stat[dg.src], o = out[dg.src], fen = s.used || o.fen, turn = pf(fen) === pf(o.alt) && pf(fen) !== pf(o.fen);
        const a = D.askList(o.r, o.pieces, null, turn), fr = first[dg.src], one = !a.unsureSq.length && !!fr && !fr.c.main && !!fr.r.bad && fr.r.bad.i === 0;
        if (a.unsureSq.length || one) { tried++; const sc = f => { calls++; return env.compileOne(dg.src, f).ok; }, p = D.textPick(fen, { sq: a.unsureSq, alt: a.unsureAlt }, sc, { base: sc(fen), one, picture: true });   // the picture decides: only its own alternatives, and a one-square find is a flag, not a change (Nov 21)
          if (p && one) textFlag[dg.src] = p.fixes;
          else if (p) { textCut[dg.src] = {}; Object.keys(p.fixes).forEach(q => { const pl0 = D.pictureLetter(o.r, turn, q); textCut[dg.src][q] = pl0 !== p.fixes[q] ? pl0 : undefined; }); const pcs = cellsFromFen(p.fen), pic = turn ? D.turned(pcs) : pcs; o.pieces = pic; o.fen = D.fenOf(pic); o.alt = D.fenOf(D.turned(pic)); picked[dg.src] = Object.keys(p.fixes); } }
        busy += performance.now() - t0; if (performance.now() - lap > 50) { await tick2(); lap = performance.now(); }
      }
      const np = Object.keys(picked).length; lg('text picks: ' + np + ' of ' + tried + ' tried, ' + calls + ' checks (' + Math.round(busy) + ' ms)' + (calls > PICK_CHECKS ? ' (check limit)' : '')); if (np) ({ res, stat } = run());
    }
    /* the learned classifier proposes boards (DiagramScan.clfCandidates, only with a model: ?clf=1): for a diagram whose runs still fail, the rule-clean boards built
       from the classifier's top readings of its doubtful squares, most likely first; the first one from which more of the diagram's own runs play (and none more
       fail) replaces the reading. A board no run speaks for is never touched. Kept for a book only when its verified count rises and its rule-clean count does not
       fall, or the rule-clean count rises and verified does not fall (else every change is undone). A rule-breaking board no run speaks for gets the most likely rule-clean board. ?clfpick=0 = off. */
    let clfNote = '';
    if (D.clfOn && D.clfOn() && D.clfCandidates && env.compileOne && !(typeof location !== 'undefined' && /[?&]clfpick=0\b/.test(location.search || ''))) {
      const notes = [], tm0 = performance.now(), cnt = () => ({ v: diagrams.filter(dg => stat[dg.src] && stat[dg.src].ok > 0 && stat[dg.src].bad === 0).length, s: diagrams.filter(dg => !D.ruleBreaks(out[dg.src].pieces)).length });
      for (const stage of [1, 2]) {   // 1: boards whose runs fail, ranked by their runs; 2: rule-breaking boards no run speaks for
      const prev = { res, stat }, snap = {}, c0 = cnt(); diagrams.forEach(dg => { const o = out[dg.src]; snap[dg.src] = { pieces: o.pieces, fen: o.fen, alt: o.alt }; });
      const todo = diagrams.filter(dg => !truth[dg.src] && !dg.fix && !picked[dg.src] && stat[dg.src] && (stage === 1 ? stat[dg.src].bad > 0 : D.ruleBreaks(out[dg.src].pieces))).sort((a, b) => stat[b.src].bad - stat[a.src].bad);
      let calls = 0, tried = 0, got = 0, fixedRules = 0, lap = performance.now();
      for (const dg of todo) {
        if (calls > PICK_CHECKS) break; const s = stat[dg.src], o = out[dg.src], fen = s.used || o.fen, turn = pf(fen) === pf(o.alt) && pf(fen) !== pf(o.fen), cands = D.clfCandidates(dg.cells, o.pieces).slice(0, 41).concat(D.clfCandidates(dg.cells, o.pieces, { global: true }).slice(0, 41));
        if (cands.length) { tried++; const base = env.compileOne(dg.src, fen); calls++;
          for (const c of (stage === 1 ? cands : [])) { if (c.pieces.every((p, i) => p === o.pieces[i])) continue; const pic = turn ? D.turned(c.pieces) : c.pieces, r = env.compileOne(dg.src, D.fenOf(pic)); calls++;
            if (r.ok > base.ok && r.bad <= base.bad) { o.pieces = c.pieces; o.fen = D.fenOf(c.pieces); o.alt = D.fenOf(D.turned(c.pieces)); got++; break; } }
          /* a reading that breaks the rules and that no run speaks for: the most likely rule-clean board (the board stays unsure; nothing plays from it) */
          if (stage === 2 && D.ruleBreaks(o.pieces) && base.ok + base.bad === 0) { const c = cands.find(x => !D.ruleBreaks(x.pieces) && x.pieces.some((p, i) => p !== o.pieces[i])); if (c) { o.pieces = c.pieces; o.fen = D.fenOf(c.pieces); o.alt = D.fenOf(D.turned(c.pieces)); got++; fixedRules++; } } }
        if (performance.now() - lap > 50) { await tick2(); lap = performance.now(); }
      }
      if (got) ({ res, stat } = run()); const c1 = cnt(), keep = !got || (stage === 1 ? c1.v > c0.v && c1.s >= c0.s : c1.v >= c0.v && c1.s > c0.s);
      if (!keep) { diagrams.forEach(dg => { const o = out[dg.src], z = snap[dg.src]; o.pieces = z.pieces; o.fen = z.fen; o.alt = z.alt; }); ({ res, stat } = prev); }
      notes.push('clf stage ' + stage + ': ' + got + ' of ' + tried + ' tried, ' + calls + ' checks (' + Math.round(performance.now() - tm0) + ' ms), verified ' + c0.v + ' -> ' + c1.v + ', rule-clean ' + c0.s + ' -> ' + c1.s + (fixedRules ? ', ' + fixedRules + ' rule-breaking boards re-read' : '') + (got ? (keep ? ', KEPT' : ', undone (counts did not rise)') : ''));
      }
      clfNote = notes.join(' | ') + ' | ' + Math.round(performance.now() - tm0) + ' ms'; lg(clfNote);
    } else if (typeof location !== 'undefined' && /[?&]clf=1\b/.test(location.search || '')) lg('clf: asked for but not on (' + (D.clfOn ? (D.clfOn() ? 'no compileOne' : 'no model') : 'old scanner') + ')');
    /* classifier-first boards (CLF3, only with ?clf=1; ?clffirst=0 = off): a diagram whose scan board breaks the rules, or is unsure on 3+ squares, gets a board built from the
       classifier's reads of every occupied square (DiagramScan.clfFirst), kept only if the book's runs play from it at least as well. The model (shipped or hatch) is chosen per
       book on a sample of CF_SAMPLE such diagrams (the hatch model only wins by number; ?clfm=default|hatch forces one). Such boards are flagged clfBoard in positions.json (unverified unless a run plays). */
    const clfBoard = {}; let clfChoice = null;
    if (D.clfOn && D.clfOn() && D.clfFirst && window.PieceClf && env.compileOne && !(typeof location !== 'undefined' && /[?&]clffirst=0\b/.test(location.search || ''))) {
      const tm0 = performance.now(), PC = window.PieceClf, dms = { default: PC.decode(window.__CLF), hatch: window.__CLFH ? PC.decode(window.__CLFH) : null }, forced = (/[?&]clfm=(default|hatch)\b/.exec(typeof location !== 'undefined' ? location.search || '' : '') || [])[1];
      const cnt = () => ({ v: diagrams.filter(dg => stat[dg.src] && stat[dg.src].ok > 0 && stat[dg.src].bad === 0).length, s: diagrams.filter(dg => !D.ruleBreaks(out[dg.src].pieces)).length });
      const cc = (src, f) => stat[src] ? env.compileOne(src, f) : { ok: 0, bad: 0 };   // a picture no run sits under: nothing to play, so only legality can speak
      const info = dg => { const o = out[dg.src], fen = (stat[dg.src] && stat[dg.src].used) || o.fen, turn = pf(fen) === pf(o.alt) && pf(fen) !== pf(o.fen); return { o, fen, turn }; };
      const todo = diagrams.filter(dg => { if (truth[dg.src] || dg.fix || picked[dg.src]) return false; const { o, turn } = info(dg); return D.ruleBreaks(o.pieces) || D.askList(o.r, o.pieces, dg.fix, turn).unsureSq.length >= 3; });
      let calls = 0, lap = performance.now(); const baseOf = {};
      const trial = async (dg, dm) => { const { o, fen, turn } = info(dg); if (!baseOf[dg.src]) { baseOf[dg.src] = cc(dg.src, fen); calls++; }
        const r = D.clfFirst(dg.cells, o.pieces, p => { calls++; return cc(dg.src, D.fenOf(turn ? D.turned(p) : p)); }, baseOf[dg.src], dm);
        if (performance.now() - lap > 50) { await tick2(); lap = performance.now(); } return r; };
      if (todo.length) {
        const score = {}, step = Math.max(1, todo.length / CF_SAMPLE), sample = []; for (let k = 0; k < todo.length && sample.length < CF_SAMPLE; k += step) sample.push(todo[Math.floor(k)]);
        if (forced) clfChoice = { model: forced, forced: true }; else if (!dms.hatch) clfChoice = { model: 'default', note: 'no hatch model' };
        else { for (const m of ['default', 'hatch']) { score[m] = { legal: 0, played: 0 }; for (const dg of sample) { if (calls > PICK_CHECKS) break; const r = await trial(dg, dms[m]); if (r.legal) score[m].legal++; if (r.best && r.best.ok > 0) score[m].played++; } }
          clfChoice = { model: D.clfPick(score), sample: sample.length, score }; }
        if (!dms[clfChoice.model]) clfChoice.model = 'default';
        const prev = { res, stat }, snap = {}, c0 = cnt(); diagrams.forEach(dg => { const o = out[dg.src]; snap[dg.src] = { pieces: o.pieces, fen: o.fen, alt: o.alt }; });
        let got = 0; for (const dg of todo) { if (calls > PICK_CHECKS) break; const r = await trial(dg, dms[clfChoice.model]); if (r.best) { const o = out[dg.src]; o.pieces = r.best.pieces; o.fen = D.fenOf(o.pieces); o.alt = D.fenOf(D.turned(o.pieces)); clfBoard[dg.src] = true; got++; } }
        if (got) ({ res, stat } = run()); const c1 = cnt(), keep = !got || (c1.v >= c0.v && c1.s >= c0.s);
        if (!keep) { diagrams.forEach(dg => { const o = out[dg.src], z = snap[dg.src]; o.pieces = z.pieces; o.fen = z.fen; o.alt = z.alt; delete clfBoard[dg.src]; }); ({ res, stat } = prev); }
        clfChoice.tried = todo.length; clfChoice.got = keep ? got : 0;
        const nt = 'clf first: model ' + clfChoice.model + (clfChoice.forced ? ' (forced)' : '') + ' ' + JSON.stringify(clfChoice.score || {}) + ', ' + got + ' of ' + todo.length + ' boards, ' + calls + ' checks, verified ' + c0.v + ' -> ' + c1.v + ', rule-clean ' + c0.s + ' -> ' + c1.s + (got ? (keep ? ', KEPT' : ', undone') : '') + ' (' + Math.round(performance.now() - tm0) + ' ms)'; clfNote += (clfNote ? ' | ' : '') + nt; lg(nt);
      }
    }
    /* Keep only better reads (a re-read after a typed fix): the book as it was (the saved boards, the typed ones in) is played once; a diagram keeps its old board when that plays better
       there; the merged boards are played once more, and when they link fewer lines than the old ones the old boards win as a whole. Typed positions always win. First scans skip this.
       shortcut: two more whole-book compiles per fix; on a big book where the re-read gets slow, check only the diagrams whose board changed. */
    let rr = null; const nLk = r => r.res.blocks.reduce((a, b) => a + b.runs.filter(x => x.ok).length, 0);
    if (re && re.old && Object.keys(re.old).length) {
      const use = fen => ({ fen, alt: D.fenOf(D.turned(cellsFromFen(fen))), pieces: cellsFromFen(fen) }), tu = {}, ou = {}, srcs = diagrams.map(dg => dg.src);
      diagrams.forEach(dg => { if (truth[dg.src]) tu[dg.src] = use(truth[dg.src]); else if (re.old[dg.src] && re.old[dg.src].fen) ou[dg.src] = use(re.old[dg.src].fen); });
      const p0 = f => String(f).split(' ')[0], moved = !re.fresh || Object.keys(ou).some(k => p0(ou[k].fen) !== p0(out[k].fen) && p0(ou[k].fen) !== p0(out[k].alt));   // a rescan that changed no saved board has nothing to weigh: no extra compile
      if (!moved) lg('rescan guard: no saved board changed'); else {
      const lgl = p => !D.COLOUR.ver || D.legalVer(p), wl = (st, pcs) => { const o = {}; Object.keys(st).forEach(k => { const p = pcs(k); o[k] = Object.assign({ legal: !p || lgl(p) }, st[k]); }); return o; };   // the rule's "legal" (BookScan.better)
      const B = run(Object.assign({}, tu, ou)), lkB = nLk(B); lg('re-read guard: old boards link ' + lkB + ', new readings link ' + nLk({ res }));
      let keep = pickKeep(srcs, re.old, truth, wl(B.stat, k => ou[k] && ou[k].pieces), wl(stat, k => out[k] && out[k].pieces), re.fresh); const mu = Object.assign({}, tu); Object.keys(keep).forEach(k => { mu[k] = ou[k]; });
      const nV = r => diagrams.filter(dg => r.stat[dg.src] && r.stat[dg.src].ok > 0 && r.stat[dg.src].bad === 0).length, M = run(mu), lkM = nLk(M), all = lkM < lkB || nV(M) < nV(B); keep = wholeBook(keep, Object.keys(ou), lkB, lkM, nV(B), nV(M)); ({ res, stat } = all ? B : M);
      const kept = Object.keys(keep).filter(k => ou[k]).length, nOld = Object.keys(ou).length; rr = { kept, replaced: nOld - kept, fresh: srcs.filter(k => !truth[k] && !ou[k]).length, guard: all, linkedOld: lkB, keep }; lg('re-read guard: merged ' + lkM + ' vs old ' + lkB + (all ? ', old boards win as a whole' : '') + ', ' + kept + ' old boards kept, ' + rr.replaced + ' replaced'); }
    }
    const linked1 =res.blocks.reduce((a, b) => a + b.runs.filter(r => r.ok).length, 0), nFig = res.ctxs.filter(c => c.fig).length;
    const legalOf = dg => !D.COLOUR.ver || D.legalVer(out[dg.src].pieces), verified = diagrams.filter(dg => stat[dg.src] && stat[dg.src].ok > 0 && stat[dg.src].bad === 0 && legalOf(dg)).length, withLines = diagrams.filter(dg => stat[dg.src] && (stat[dg.src].ok + stat[dg.src].bad) > 0).length;
    /* unsureSq (at most 4, least sure first, never an answered square), unsureAlt and fixes are named on the saved FEN, which may be the picture turned round.
       Answers are partial truths: the entry stays by 'scan' and is verified only by its moves. */
    const pl = f => String(f || '').split(' ')[0];
    const readerStat = { boards: 0, n: 0, sq: 0, max: 0 }, positions = {}; diagrams.forEach(dg => { const o = out[dg.src], s = stat[dg.src] || { ok: 0, bad: 0, used: o.fen }, ver = s.ok > 0 && s.bad === 0 && legalOf(dg), fen = s.used || o.fen;
      if (truth[dg.src]) { positions[dg.src] = { fen: truth[dg.src], by: 'user', verified: true }; return; }
      const turnR = pl(fen) === pl(o.alt) && pl(fen) !== pl(o.fen), a = D.askList(o.r, o.pieces, dg.fix, turnR);
      if (picked[dg.src] || textFlag[dg.src]) D.textMarks(a, textCut[dg.src], textFlag[dg.src]);   // the text helps, it does not decide: what it touched stays asked (cause text), the picture's reading kept as the other answer
      if (D.secondOpinion && dg.cells && dg.cells.reader) { const dis = D.secondOpinion(dg.cells, fen, turnR); D.readerMarks(a, dis); readerStat.boards++; if (dis.length) { readerStat.n++; readerStat.sq += dis.length; readerStat.max = Math.max(readerStat.max, dis.length); } }   // the piece reader (web/js/piece-reader.js) is a second picture opinion: its disputed squares join the unsure list, cause 'reader', the scanner's letter stays
      positions[dg.src] = { fen, by: 'scan', verified: ver, unsure: a.unsureSq.length, unsureSq: a.unsureSq, unsureAlt: a.unsureAlt, unsureWhy: a.unsureWhy, lines: s.ok + s.bad, bad: s.bad }; if (a.readerAlt) positions[dg.src].readerAlt = a.readerAlt; if (a.fixes) positions[dg.src].fixes = a.fixes; if (clfBoard[dg.src]) positions[dg.src].clfBoard = true; });
    if (rr) { const m = mergeKept(positions, re.old, rr.keep, stat, !D.COLOUR.ver ? null : f => D.legalVer(cellsFromFen(f))); Object.keys(m).forEach(k => { positions[k] = m[k]; }); delete rr.keep; }
    if (readerStat.boards) lg('reader: ' + readerStat.boards + ' boards read, ' + readerStat.n + ' with disputed squares, ' + readerStat.sq + ' squares flagged (most on one board: ' + readerStat.max + ')');
    if (typeof PieceReader !== 'undefined' && PieceReader.applyVote) { try { const vr = PieceReader.applyVote(positions); if (vr) lg('reader vote: ' + (vr.pairs.length ? vr.pairs.map(p => p.from + '>' + p.to + ' ' + p.verdict + ' (' + p.boards + ' boards)').join(', ') : 'no pair is systematic') + (vr.readerOff ? '; the reader does not know this print (its flags are off for the book)' : '') + '; boards changed ' + vr.boardsChanged + ', flags removed ' + vr.flagsRemoved + ', flagged boards ' + vr.boardsFlaggedBefore + ' -> ' + vr.boardsFlaggedAfter); } catch (e) { lg('reader vote failed: ' + e); } }   // book-level vote (web/js/piece-reader.js bookVote): scanner misreads one shape through the book, or the reader does not know the print; PieceReader.voteConfig.on = false turns it off
    const save = async stay => {   // stay = saved on its own at the end of a scan (Leif: auto-save): the box stays to show the summary, the book refreshes in place
      /* answers the reader saved while this ran are not in these readings: keep those entries as saved, so no answer is lost */
      const late = await savedEntries(env); Object.keys(late).forEach(k => { const dg = diagrams.find(x => x.src === k), n = dg && dg.fix ? Object.keys(dg.fix).length : 0; if (positions[k] && positions[k].by === 'scan' && late[k].by === 'scan' && Object.keys(late[k].fixes || {}).length > n) positions[k] = late[k]; });
      const weak = re && (rr ? rr.guard : re.n && model.temps.length < re.n);   // a re-read the whole-book guard threw out never saves its re-taught templates over the scan's (a blurrier model has the same count); with no old boards to compare: never fewer templates
      await env.save(positions, weak ? null : { model: Object.assign(modelJson(model), clfChoice ? { clf: clfChoice } : {}) }); if (!quiet) { if (stay) { if (env.refresh) await env.refresh(positions); else env.reload(); } else { closeW(); env.reload(); } } };
    if (auto) { await save(); return { linked0: rr ? rr.linkedOld : linked0, linked1, verified, withLines, repaired: Object.keys(fixed).length + Object.keys(picked).length, reread: rr }; }
    await save(true);
    shell('Done. Saved.', '<div class="card" style="margin:0 0 8px;padding:10px"><div><b>' + diagrams.length + '</b> of ' + nFig + ' pictures read as boards.</div><div style="margin-top:4px"><b>' + verified + '</b> of the <b>' + withLines + '</b> diagrams that have moves after them play through correctly from the position read.</div><div style="margin-top:4px">Move lines linked to the board: <b>' + linked0 + '</b> before learning, <b>' + linked1 + '</b> now.</div><div style="margin-top:4px"><b>' + (Object.keys(fixed).length + Object.keys(picked).length) + '</b> diagrams were corrected by checking them against the book\'s moves.</div>' + (rr && rr.kept ? '<div style="margin-top:4px"><b>' + rr.kept + '</b> boards saved before were better than the new reading and stayed.</div>' : '') + '<div class="small mute" style="margin-top:6px">Diagrams with no moves after them cannot be checked, and are marked "check" where a square was a close call. Use Fix this position on any that look wrong, and the scanner learns from it.</div></div><div class="row" style="gap:8px"><button class="pri" id="bsc-x">Close</button></div>');
    if (typeof document !== 'undefined') document.getElementById('bsc-x').onclick = closeW;   // in the scan worker the page binds it
  }

  /* after a person fixes a position: teach the scanner from every typed position, then read all the other diagrams again.
     env.loadModel() gives the saved templates (or null). opt = { more: answers just given, quiet: no box, no toast, no reload; needs a saved model } */
  async function recalibrate(env, truths, opt) { try { return await recalibrate0(env, truths, opt); } finally { if (!(opt && opt.quiet)) closeW(); } }   // the toast box never stays open when the re-read fails
  async function recalibrate0(env, truths, opt) {
    opt = opt || {};
    const D = DS(); if (!D) return;
    if (!opt.quiet) floatBox();
    const shell = opt.quiet ? () => { } : (t, inner) => paint('Learning from your fix', t, inner);
    const diagrams = [], seen = new Set();
    for (let i = 0; i < env.figs.length; i++) {
      const f = env.figs[i]; if (!f.src || seen.has(f.src)) continue; seen.add(f.src); shell('Reading the pictures again...', '<div class="small">' + (i + 1) + ' of ' + env.figs.length + '</div>');
      try { const el = f.el; if (!el.complete) await new Promise(r => { el.onload = el.onerror = r; }); if (!el.naturalWidth) continue; const pic = D.read(el); let bd = frameOf(D, pic); if (!(bd.found && pic.w > 200)) continue; let cs = D.cells(pic, bd); if (!D.isBoard(cs)) { const b2 = D.board(pic, { strict: true }); if (b2.found) { bd = b2; cs = D.cells(pic, bd); } } if (!D.isBoard(cs)) continue; diagrams.push({ src: f.src, pic: cs[0].clean ? null : pic, board: bd, cells: cs }); } catch (e) { }   // the same frame retry as openRun
      if (i % 3 === 0) await tick();
    }
    dropPages(D, diagrams);   // the same page drop as openRun
    await attachFixes(env, D, diagrams, opt.more);
    let model = null, saved = null; try { saved = env.loadModel && await env.loadModel(); const pk = pickModel(saved, diagrams); if (pk.use) { const m = saved; model = D.newModel(); model.v = m.v; model.ink = m.ink; model.empty = m.empty.map(e => e && Float32Array.from(e)); model.cut = m.cut; model.temps = m.temps.map(t => ({ p: t.p, dark: t.dark, n: t.n, junk: t.junk, vec: Float32Array.from(t.vec) })); } else if (env.log) env.log('re-read: ' + pk.why); } catch (e) { model = null; }
    /* no usable saved model (never scanned, or another kind): nothing is re-read and no model is saved, so no scan board is replaced; the typed position and the answers are saved by the caller, and the next Scan diagrams uses them */
    if (!model) { if (!opt.quiet) { closeW(); A.toast && A.toast('Saved your fix. Scan diagrams again to learn from it.'); } return null; }
    const old = await savedEntries(env, true);
    const r = await finish(env, D, diagrams, model, shell, truths, true, opt.quiet, { old, n: model.temps.length });
    if (!opt.quiet) { closeW(); A.toast && A.toast('Learned from your fix. ' + r.verified + ' of ' + r.withLines + ' diagrams with moves now play through.' + (r.reread && r.reread.kept ? ' ' + r.reread.kept + ' older boards were better and stayed.' : '')); }
    return r;
  }
  /* the reader calls this when every unsure square of a diagram has an answer (fixes = that diagram's { e4: 'N' }): re-read the book with the saved model,
     the answers winning on their squares and teaching the templates, and save. No box, no reload: reading goes on undisturbed (the moves re-link when the
     book is reopened). Answers do not rename groups here; that happens on the next Scan diagrams (open) or after a typed position (recalibrate), which
     both read the saved answers. Answers given while a run is busy are taken by one more run after it. */
  let fixBusy = false, fixMore = null;
  async function applyFixes(env, src, fixes) {
    fixMore = Object.assign(fixMore || {}, { [src]: fixes }); if (fixBusy) return; fixBusy = true;
    try { while (fixMore) { const more = fixMore; fixMore = null; await recalibrate(env, env.known || {}, { more, quiet: true }); } } finally { fixBusy = false; }
  }
  /* the reader calls this when a book opens: an unfinished scan (a checkpoint) gets a small prompt. A scan that is running (the page was only refreshed) is left alone. */
  function pending(env) {
    if (live) { live = env; return; } if (running) return; const c = ck.load(env); if (!c) return;
    floatBox(); paint('Scan diagrams', 'A scan of this book did not finish (at ' + (c.pct || 0) + '%).', '<div class="row" style="gap:8px;flex-wrap:wrap"><button class="pri" id="bsc-pf">Finish with Fast scan</button><button class="ib" id="bsc-pd">Keep deep scanning</button><button class="ib" id="bsc-px">Discard</button></div>');
    document.getElementById('bsc-pf').onclick = () => open(env, { mode: 'fast', resume: c }); document.getElementById('bsc-pd').onclick = () => open(env, { mode: 'deep', resume: c }); document.getElementById('bsc-px').onclick = () => { ck.clear(env); closeW(); };
  }
  window.BookScan = { loadClf, open, recalibrate, applyFixes, pending, ck, openRun, better, keepOld, pickKeep, wholeBook, mergeKept, pickModel, proofOf, proofDist, withProof, proofStat, proofFill, PROOF_FAR };   // openRun: for book-scan-worker.js
})();
