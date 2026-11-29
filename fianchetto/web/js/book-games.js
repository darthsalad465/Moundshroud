// Game records for the book linker: reads a PGN, finds the game a book prints (by the names in its heading or by its first moves) and replays it into boards.
//   BookGames.parsePgn(text)   -> [{ white, black, year, event, result, moves: [SAN...] }]   (comments, variations, NAGs, move numbers stripped; the text is only read, never run)
//   BookGames.index(games)     -> { games, byMoves(sans, minN = 8) -> [game numbers], byNames(text) -> [game numbers] }
//   BookGames.record(game, C?) -> { fens: [start, after ply 1, ...], moves: [{ san, uci }] }  (stops at the first illegal move; C = the engine, default window.Chess)
// byMoves: the games whose first moves are these (the longest prefix of at least minN half-moves that any game shares). byNames: games whose two surnames both appear in the text
// (OCR-tolerant: a digit 1 beside a letter is read as l, a 0 as o, and only the first 4 letters of a name count).
(function (root) {
  const RES = /^(1-0|0-1|1\/2-1\/2|½-½|\*)$/, SAN = /^([KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h](x[a-h])?[1-8](=?[QRBN])?|O-O(-O)?)[+#]?$/;
  const tidy = s => s.replace(/[!?]+$/g, '').replace(/^0-0-0/, 'O-O-O').replace(/^0-0/, 'O-O').replace(/e\.p\.$/, '');
  function movesOf(text) {
    let t = text.replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ').replace(/^%[^\n]*/gm, ' ');
    for (; ;) { const n = t.replace(/\([^()]*\)/g, ' '); if (n === t) break; t = n; }                       // nested variations, innermost first
    return t.replace(/\$\d+/g, ' ').replace(/\d+\.+/g, ' ').split(/\s+/).map(tidy).filter(Boolean);
  }
  function parsePgn(text) {
    const games = []; let head = {}, body = [], inBody = false;
    const flush = () => {
      let g = { head, moves: [] };
      for (const tk of movesOf(body.join('\n'))) {
        if (RES.test(tk)) { g.result = tk; if (g.moves.length) games.push(g); g = { head: {}, moves: [] }; } else if (SAN.test(tk)) g.moves.push(tk);
      }
      if (g.moves.length) games.push(g); head = {}; body = []; inBody = false;
    };
    for (const line of String(text || '').split(/\r?\n/)) {
      const h = /^\s*\[(\w+)\s+"(.*)"\]\s*$/.exec(line);
      if (h) { if (inBody) flush(); head[h[1]] = h[2]; } else { if (line.trim()) inBody = true; body.push(line); }
    }
    flush();
    const seen = new Set();   // the same game in two player files counts once
    return games.filter(g => { const k = g.moves.join(' '); if (seen.has(k)) return false; seen.add(k); return true; }).map(g => ({ white: g.head.White || '', black: g.head.Black || '', year: +(g.head.Date || '').slice(0, 4) || 0, event: g.head.Event || '', result: g.result || g.head.Result || '', moves: g.moves }));
  }
  const norm = s => (s || '').toLowerCase().replace(/(?<=[a-z])1|1(?=[a-z])/g, 'l').replace(/(?<=[a-z])0|0(?=[a-z])/g, 'o');
  const key4 = s => (s || '').split(',')[0].toLowerCase().replace(/[^a-z]/g, '').slice(0, 4);
  const plain = s => s.replace(/[+#]/g, '');
  function index(games) {
    const first = new Map(), names = new Map();
    games.forEach((g, i) => {
      if (g.moves.length >= 8) { const k = g.moves.slice(0, 8).map(plain).join(' '); (first.get(k) || first.set(k, []).get(k)).push(i); }
      for (const k of new Set([key4(g.white), key4(g.black)])) if (k) (names.get(k) || names.set(k, []).get(k)).push(i);
    });
    return {
      games,
      byMoves(sans, minN) {
        const m = (minN || 8), s = sans.map(plain); if (s.length < m) return [];
        const list = first.get(s.slice(0, 8).join(' ')) || [];
        for (let n = Math.min(s.length, 40); n >= m; n--) {
          const ok = list.filter(i => { const g = games[i].moves; return g.length >= n && s.every((x, j) => j >= n || plain(g[j]) === x); });
          if (ok.length) return ok;
        }
        return [];
      },
      byNames(text) {
        const seen = new Set(norm(text).split(/[^a-z]+/).filter(w => w.length >= 3).map(w => w.slice(0, 4))), out = [], done = new Set();
        for (const k of seen) for (const i of names.get(k) || []) {
          if (done.has(i)) continue; done.add(i); const g = games[i], w = key4(g.white), b = key4(g.black);
          if (w && b && seen.has(w) && seen.has(b) && w !== b) out.push(i);
        }
        return out.sort((a, b) => a - b);
      }
    };
  }
  function record(g, C) {
    C = C || root.Chess; const p = new C.Pos().setFen(C.START), fens = [p.fen()], moves = [];
    for (const s of g.moves) { const m = p.fromSan(s); if (m == null) break; moves.push({ san: p.san(m), uci: p.uci(m) }); p.make(m); fens.push(p.fen()); }
    return { fens, moves };
  }
  /* The shipped games (books\_games\famous.pgn + famous-index.json, built by tools/games-index-build.js). The index file is columns { n, off[], len[], w[], b[], y[] }: game i is len[i] bytes at off[i] of famous.pgn,
     w / b = the surname keys (key4), y = year. shippedIndex(json).find(text, year?) -> the game numbers whose two surnames both appear in the text (same rule as byNames, year within 1 when given).
     keys(text) = the key4 words of a text. namesText(blocks) = the names of a book as a short text: capitalised words of its headings and short paragraphs first, then of the first 200 characters of the others (at most 1500 keys,
     shortcut: a book with more distinct capitalised words than that loses the later ones). shipped(blocks, find?) -> Promise of the PGN text of the shipped games that may be the book's (find(namesText) -> Promise of text; default: GET /api/games/find, '' without a server). */
  const keys = text => [...new Set(norm(text).split(/[^a-z]+/).filter(w => w.length >= 3).map(w => w.slice(0, 4)))];
  function shippedIndex(x) {
    const names = new Map();
    for (let i = 0; i < x.n; i++) for (const k of new Set([x.w[i], x.b[i]])) if (k) (names.get(k) || names.set(k, []).get(k)).push(i);
    return {
      n: x.n,
      find(text, year) {
        const seen = new Set(keys(text)), out = [], done = new Set();
        for (const k of seen) for (const i of names.get(k) || []) {
          if (done.has(i)) continue; done.add(i);
          if (x.w[i] && x.b[i] && x.w[i] !== x.b[i] && seen.has(x.w[i]) && seen.has(x.b[i]) && (!year || !x.y[i] || Math.abs(x.y[i] - year) <= 1)) out.push(i);
        }
        return out.sort((a, b) => a - b);
      }
    };
  }
  function namesText(blocks) {
    const out = new Set(), cap = /\b[A-Z][A-Za-z'’]+[A-Za-z'’01]\b/g;
    const take = t => { for (const w of String(t || '').match(cap) || []) { for (const k of keys(w)) { if (out.size >= 1500) return; out.add(k); } } };
    const bs = (blocks || []).filter(b => b && b.text);
    bs.forEach(b => { if (b.kind === 'head' || b.text.length <= 200) take(b.text); });
    bs.forEach(b => { if (b.kind !== 'head' && b.text.length > 200) take(b.text.slice(0, 200)); });
    return [...out].join(' ');
  }
  /* namesGroups(blocks) -> the capitalised-word keys of every window of 5 neighbouring blocks (the linker reads a context's names from such a window), as strings, windows with under 2 keys dropped, identical ones once.
     A game is a candidate only when both its surnames sit in ONE window (the heading or caption of its game), not merely somewhere in the book: this keeps the candidate list short (no cap clipping, no 200-candidate skip in the linker).
     shipped(blocks, find?) -> Promise of the PGN text of the shipped games that may be the book's: find(namesText, groups) -> Promise of text; default POST /api/games/find { names, groups } ('' without a server). */
  function namesGroups(blocks) {
    const bs = blocks || [], keyOf = b => { const s = new Set(); if (b && b.text && b.kind !== 'fig') for (const w of (b.kind === 'head' || b.text.length <= 200 ? b.text : b.text.slice(0, 200)).match(/\b[A-Z][A-Za-z'’]+[A-Za-z'’01]\b/g) || []) for (const k of keys(w)) s.add(k); return s; };
    const ks = bs.map(keyOf), seen = new Set(), out = [];
    for (let i = 0; i < bs.length; i++) {
      const g = new Set(); for (let j = i; j < Math.min(bs.length, i + 5); j++) ks[j].forEach(k => g.add(k));
      if (g.size < 2 || g.size > 80) continue; const s = [...g].join(' '); if (!seen.has(s)) { seen.add(s); out.push(s); }
    }
    return out;
  }
  function shipped(blocks, find) {
    const text = namesText(blocks); if (!text) return Promise.resolve('');
    find = find || ((t, g) => (root.fetch ? root.fetch('/api/games/find', { method: 'POST', cache: 'no-store', body: JSON.stringify({ names: t, groups: g }) }) : Promise.reject()).then(r => r.ok ? r.text() : ''));
    return Promise.resolve().then(() => find(text, namesGroups(blocks))).then(t => /^\s*\[/.test(t || '') ? t : '').catch(() => '');
  }
  /* Online lookup by position (server: GET /api/games/online, the Lichess masters explorer). pickOnline(topGames, { white, black, names, year }) -> the explorer's games that agree with the names (white / black surnames either order,
     or both keys of a names text) and the year within 1, when given; none agree = all of them (the linker's two-run confirmation decides). onlineWants(res, blocks) -> [{ fen, names, year }]: the contexts of a linked book that start at move 1
     with 10+ plies of main line and have no game record yet, each with the board after its first 10 plies. online(res, blocks, ask, max?) -> Promise of the PGN text of what ask({fen,names,year}) found (ask -> text | '' nothing | null = no lookup here: stops). */
  const START_BOARD = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR', PLIES = 10, MINPLIES = 8;   // the board after the first 10 plies (8 or 9 when the main line is that short)
  function pickOnline(top, h) {
    h = h || {}; top = top || []; const wk = h.white ? key4(h.white) : '', bk = h.black ? key4(h.black) : '', nk = h.names ? new Set(keys(h.names)) : null, active = !!(wk || bk || nk);
    const yearOk = g => !h.year || !g.year || Math.abs(g.year - h.year) <= 1;
    const nameOk = g => { const a = key4((g.white || {}).name), b = key4((g.black || {}).name); return (!wk || a === wk || b === wk) && (!bk || a === bk || b === bk) && (!nk || (nk.has(a) && nk.has(b))); };
    const hit = top.filter(g => yearOk(g) && (!active || nameOk(g)));
    return hit.length ? hit : top;
  }
  function onlineWants(res, blocks) {
    const out = [], seen = new Set();
    for (const c of (res && res.ctxs) || []) {
      if (c.record || !c.main || c.n0 !== 1 || c.side0 !== 'w' || !c.main.moves || c.main.moves.length < MINPLIES || !c.main.fens || c.main.fens.length <= MINPLIES || String(c.main.fens[0]).split(' ')[0] !== START_BOARD) continue;
      const fen = c.main.fens[Math.min(PLIES, c.main.moves.length, c.main.fens.length - 1)]; if (seen.has(fen.split(' ').slice(0, 4).join(' '))) continue; seen.add(fen.split(' ').slice(0, 4).join(' '));
      const win = (blocks || []).slice(c.kind === 'game' ? c.bi0 : Math.max(0, c.bi0 - 2), c.bi0 + 3), txt = win.map(b => b.kind === 'fig' ? '' : (b.text || '').slice(0, 200)).join(' ');
      out.push({ fen, names: namesText(win), year: +(/\b(1[5-9]\d\d|20\d\d)\b/.exec(txt) || [])[1] || 0 });
    }
    return out;
  }
  async function online(res, blocks, ask, max) {
    let srvTok = null;   // does the server hold a token itself (CHESSAPP_LICHESS_TOKEN)? asked once
    ask = ask || (async q => {
      if (!root.fetch) return null;
      let tok = ''; try { tok = (root.ChessApp && root.ChessApp.store && root.ChessApp.store.get('CHESSAPP_LICHESS_TOKEN', '')) || ''; } catch (e) { }
      if (!tok) { if (srvTok == null) srvTok = await root.fetch('/api/games/stats').then(r => r.json()).then(j => !!j.token).catch(() => false); if (!srvTok) return null; }   // no token anywhere: the online pass is skipped
      const r = await root.fetch('/api/games/online?fen=' + encodeURIComponent(q.fen) + '&names=' + encodeURIComponent(q.names) + (q.year ? '&year=' + q.year : ''), { cache: 'no-store', headers: tok ? { 'X-Lichess-Token': tok } : {} });
      return r.status === 404 ? '' : r.ok ? r.text() : null;   // 404 = nothing found; any other failure = the lookup is off here
    });
    const parts = []; let n = 0;
    for (const w of onlineWants(res, blocks)) {
      if (++n > (max || 150)) break;
      let t; try { t = await ask(w); } catch (e) { t = null; }
      if (t == null) break; if (/^\s*\[/.test(t)) parts.push(t.trim());
    }
    return parts.join('\n\n');
  }
  root.BookGames = { parsePgn, index, record, key4, keys, shippedIndex, namesText, namesGroups, shipped, pickOnline, onlineWants, online };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.BookGames;
})(typeof window !== 'undefined' ? window : globalThis);
