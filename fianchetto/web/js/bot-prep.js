// Bot prep (pure): an opponent's games (PGN text) -> a bot's opening lines and favourite pawn structures. Sets window.BotPrep. Self-check: node tools/bot-prep-test.js
//   players(pgnText) -> [{ id, name, site, fide, games, rating, first, last }]   one per ACCOUNT, by games, most first. Account = FIDE id tag (WhiteFideId / BlackFideId; same id on any site is one person, id 'fide:<n>'), else name + site (Site tag: lichess.org, chess.com, any other = 'otb'; id 'name@site'). Same name + different FIDE id / site = different entries.
//       rating = the Elo tag of his newest game (Date tag, else last in the text) or null; first / last = 'YYYY.MM.DD' of his oldest / newest dated game ('' if none). label(p) -> "Smith, John · lichess.org · 1450 · 23 games (2021-2024)".
//   suggestLinks(pgnText, base, baseText?) -> [{ player, score, reasons }]  other accounts in pgnText that may be the same person as base (an account or an array; baseText = the PGN of base's games, default pgnText), best first, score >= 20 only. Same FIDE id 100; same name (titles, commas, MagnusCarlsen) 40; same surname + first letter 25; username holds the surname 15; same first 4 moves (overlap of the histograms, 3+ games each, as the better colour) up to 40; rating within 150 8; overlapping years 4. Different FIDE ids are never suggested. Nothing is merged: the user confirms.
//   match(game, who) -> { side, id } | null; usable(game). fromGames(pgnText, who, opts?) -> { name, rating, games, asWhite, asBlack, skipped, book: { w: [line], b: [line] }, structs: [{ id, name, n }], sticks }
//       line = { name, san: [...], w }: the book line format of opponents.js (full line from the start, ends on his own move, w = games). Name: the app's opening name (ChessAna.opening) or "His line N".
//       Lines come from a tree of his games per colour (first opts.plies = 12 plies): the deepest repeated nodes (weight = games); a one-off first move is kept only while he has fewer than opts.enough (5) games in that colour; later one-offs sit under the repeated line. At most opts.max (8) per colour.
//       structs: Structures.detect at ply opts.at (24; a shorter game uses its last ply, below 16 plies it is skipped); [] without window.Structures.
//       sticks 0-1: share of his games (8 plies or more) whose own first 4 moves equal the most common 4 moves for that colour.
//       skipped = games not used: a FEN/SetUp start, a variant, an illegal move.
//   who = a name string (every account of that name, old behaviour), a player from players() (his account only), an account id, or an array of those (accounts joined). Names match without case, commas, dots and spaces ("Carlsen, Magnus" = "carlsen,magnus"). Needs window.Chess and window.ChessAna (chess-analysis.js); without them: [] / null.
(function (root) {
  const norm = s => String(s || '').toLowerCase().replace(/[\s,.]+/g, '');
  const parse = text => { const A = root.ChessAna; if (!A || !root.Chess) return null; try { return A.parsePGN(text).games; } catch (e) { return null; } };
  const elo = v => { const n = parseInt(v, 10); return n > 0 ? n : null; };
  const usable = g => !g.error && !g.startFen && !g.tags.FEN && !g.tags.SetUp && !(g.tags.Variant && !/^(standard|chess)$/i.test(g.tags.Variant)) && g.moves.length > 0;

  /* accounts: one per FIDE id (same id on any site = one person), else one per name + site (lichess.org, chess.com, other = 'otb'). A FIDE id of 0 / junk counts as none. */
  const siteOf = s => /lichess/i.test(s || '') ? 'lichess.org' : /chess\.com/i.test(s || '') ? 'chess.com' : 'otb';
  const fideOf = (g, k) => { const v = String(g.tags[k + 'FideId'] || '').trim(); return /^\d+$/.test(v) && +v > 0 ? String(+v) : ''; };
  const rawName = (g, k) => { const s = String(g.tags[k] || '').trim(); return s === '?' ? '' : s; };
  const acctId = (g, k) => { const nm = rawName(g, k); if (!nm) return ''; const f = fideOf(g, k); return f ? 'fide:' + f : norm(nm) + '@' + siteOf(g.tags.Site); };
  const realDate = d => /^\d{4}/.test(d || '') ? d : '';

  function players(text) {
    const gs = parse(text), by = new Map(); if (!gs) return [];
    gs.forEach(g => [['White', 'WhiteElo'], ['Black', 'BlackElo']].forEach(([k, e]) => {
      const nm = rawName(g, k); if (!nm) return; const id = acctId(g, k), fide = fideOf(g, k), site = siteOf(g.tags.Site);
      const p = by.get(id) || { id, name: nm, site, fide, games: 0, rating: null, at: '', first: '', last: '', sites: {} }; by.set(id, p);
      p.games++; p.name = nm; p.sites[site] = (p.sites[site] || 0) + 1; const d = g.tags.Date || '', r = elo(g.tags[e]), rd = realDate(d);
      if (r && d >= p.at) { p.rating = r; p.at = d; }   // ties: the later game in the text wins
      if (rd && (!p.first || rd < p.first)) p.first = rd; if (rd && rd > p.last) p.last = rd;
    }));
    return Array.from(by.values()).map(p => ({ id: p.id, name: p.name, site: Object.keys(p.sites).sort((a, b) => p.sites[b] - p.sites[a])[0], fide: p.fide, games: p.games, rating: p.rating, first: p.first, last: p.last })).sort((a, b) => b.games - a.games);
  }
  /* "Smith, John · lichess.org · 1450 · 23 games (2021-2024)" */
  function label(p) {
    const y1 = (p.first || '').slice(0, 4), y2 = (p.last || '').slice(0, 4), yrs = y1 ? ' (' + (y2 && y2 !== y1 ? y1 + '-' + y2 : y1) + ')' : '';
    return [p.name, p.site, p.fide ? 'FIDE ' + p.fide : '', p.rating || '', p.games + (p.games === 1 ? ' game' : ' games') + yrs].filter(x => x !== '').join(' · ');
  }
  /* who = a name string (every account of that name), a player from players() (his account only; by id, else by name), a player id string 'x@site' / 'fide:n', or an array of those.
     match(g, who) -> { side: 1 | -1, id } for the first side of the game that is one of them (White first), else null. */
  const whos = w => (Array.isArray(w) ? w : [w]).filter(x => x != null && x !== '');
  function match(g, who) {
    for (const x of whos(who)) for (const [k, side] of [['White', 1], ['Black', -1]]) {
      const nm = rawName(g, k); if (!nm) continue; const id = acctId(g, k);
      const hit = typeof x === 'object' ? (x.id ? x.id === id : norm(x.name) === norm(nm)) : /^(fide:\d+|.+@(lichess\.org|chess\.com|otb))$/.test(x) ? x === id : norm(x) === norm(nm);
      if (hit) return { side, id };
    }
    return null;
  }

  /* ---------- suggestLinks: other accounts in a PGN that may be the same person as the base account(s). Never merges anything; the user confirms. ---------- */
  const TITLES = /\b(?:gm|im|fm|wgm|wim|wfm|cm|wcm|nm|dr|mr|mrs|ms)\b\.?/gi;
  const plain = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function nameInfo(raw) {
    const s = plain(String(raw).replace(TITLES, ' ')), comma = s.indexOf(',') >= 0, w = t => t.replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean), parts = s.split(',');
    const toks = comma ? w(parts.slice(1).join(' ')).concat(w(parts[0])) : w(s), sur = comma ? w(parts[0]).slice(-1)[0] || '' : toks.length > 1 ? toks[toks.length - 1] : '';
    return { forms: [toks.join(''), toks.slice().reverse().join('')], sur, ini: toks[0] ? toks[0][0] : '', flat: toks.join(''), one: toks.length === 1 };
  }
  /* his first 4 own moves per colour: { n, h: Map } */
  function prints(gs, who) {
    const out = { 1: { n: 0, h: new Map() }, '-1': { n: 0, h: new Map() } };
    gs.forEach(g => { if (!usable(g)) return; const m = match(g, who); if (!m) return; const o = out[m.side], k = [0, 2, 4, 6].map(i => g.sans[i + (m.side > 0 ? 0 : 1)]).join(' '); o.n++; o.h.set(k, (o.h.get(k) || 0) + 1); });
    return out;
  }
  function suggestLinks(text, base, baseText) {
    const bs = whos(base).filter(x => x && typeof x === 'object'), cg = parse(text), bg = parse(baseText == null ? text : baseText); if (!cg || !bg || !bs.length) return [];
    const bp = prints(bg, bs), bn = bs.map(b => nameInfo(b.name)), bFirst = bs.map(b => b.first).filter(Boolean).sort()[0] || '', bLast = bs.map(b => b.last).filter(Boolean).sort().slice(-1)[0] || '';
    const bRate = bs.map(b => b.rating).filter(Boolean)[0] || null, out = [];
    players(text).forEach(c => {
      if (bs.some(b => b.id === c.id)) return;
      if (c.fide && bs.some(b => b.fide && b.fide !== c.fide)) return;   // two different FIDE ids are two people
      const why = []; let score = 0;
      if (c.fide && bs.some(b => b.fide === c.fide)) { score += 100; why.push('same FIDE id'); }
      const ci = nameInfo(c.name), other = bs.some(b => b.site !== c.site) ? ' on another site' : '';
      if (bn.some(b => b.forms.some(f => f.length >= 5 && ci.forms.includes(f)))) { score += 40; why.push('same name' + other); }
      else if (bn.some(b => b.sur && b.sur === ci.sur && b.ini && b.ini === ci.ini)) { score += 25; why.push('similar name (same surname and first letter)'); }
      else if (bn.some(b => (b.sur.length >= 4 && ci.one && ci.flat.includes(b.sur)) || (ci.sur.length >= 4 && b.one && b.flat.includes(ci.sur)))) { score += 15; why.push('the username contains the surname'); }
      const cp = prints(cg, c); let best = null;
      [[1, 'White'], [-1, 'Black']].forEach(([s, nmc]) => { const a = bp[s], b = cp[s]; if (a.n < 3 || b.n < 3) return; let ov = 0; a.h.forEach((v, k) => { ov += Math.min(v / a.n, (b.h.get(k) || 0) / b.n); }); if (!best || ov > best.ov) best = { ov, nmc }; });
      if (best && best.ov >= 0.4) { score += Math.round(best.ov * 40); why.push('plays the same openings as ' + best.nmc + ' (' + Math.round(best.ov * 100) + '% overlap)'); }
      if (bRate && c.rating && Math.abs(bRate - c.rating) <= 150) { score += 8; why.push('rating about the same (' + bRate + ' and ' + c.rating + ')'); }
      if (bFirst && c.first && c.first.slice(0, 4) <= bLast.slice(0, 4) && bFirst.slice(0, 4) <= c.last.slice(0, 4)) { score += 4; why.push('played in the same years'); }
      if (score >= 20) out.push({ player: c, score, reasons: why });
    });
    return out.sort((a, b) => b.score - a.score);
  }

  /* trie of his games' first plies -> lines: every node that repeats (2+ games) and has no repeating child is a line (weight = games), also the games that stop at a node or split into one-offs there. keepOne (few games): a game with a first move nobody else played stays as a line of weight 1. */
  function lines(list, plies, keepOne, max, side, nameOf) {
    const root0 = { n: 0, kids: new Map() };
    list.forEach(sans => { let nd = root0; nd.n++; sans.slice(0, plies).forEach(s => { let k = nd.kids.get(s); if (!k) nd.kids.set(s, k = { n: 0, kids: new Map() }); k.n++; nd = k; }); });
    const out = new Map();   // trimmed line -> weight (trimming can merge lines)
    const emit = (path, w) => {
      const keep = path.length - (path.length % 2 === (side > 0 ? 0 : 1) ? 1 : 0);   // last ply must be his: odd length for White, even for Black
      const p = path.slice(0, keep); if (!p.length) return; const key = p.join(' '); out.set(key, (out.get(key) || 0) + w);
    };
    (function walk(nd, path) {
      const big = Array.from(nd.kids.entries()).filter(([, k]) => k.n >= 2);
      big.forEach(([s, k]) => walk(k, path.concat(s)));
      const rest = nd.n - big.reduce((a, [, k]) => a + k.n, 0);
      if (path.length && rest >= 2) emit(path, rest);
      if (!path.length && keepOne) nd.kids.forEach((k, s) => { if (k.n < 2) { const p = [s]; for (let x = k; x.kids.size;) { const [t, y] = x.kids.entries().next().value; p.push(t); x = y; } emit(p, 1); } });
    })(root0, []);
    return Array.from(out.entries()).sort((a, b) => b[1] - a[1]).slice(0, max).map(([k, w]) => { const san = k.split(' '); return { name: nameOf(san), san, w }; });
  }

  function fromGames(text, who, opts) {
    const o = Object.assign({ plies: 12, max: 8, enough: 5, at: 24 }, opts), gs = parse(text); if (!gs) return null;
    const mine = [], res = { name: typeof who === 'string' ? who : String((whos(who)[0] || {}).name || whos(who)[0] || ''), rating: null, games: 0, asWhite: 0, asBlack: 0, skipped: 0, book: { w: [], b: [] }, structs: [], sticks: 0 }; let at = '';
    gs.forEach(g => {
      const hit = match(g, who); if (!hit) return; const w = hit.side > 0;
      if (!usable(g)) { res.skipped++; return; }
      const side = w ? 1 : -1, d = g.tags.Date || '', r = elo(g.tags[w ? 'WhiteElo' : 'BlackElo']);
      if (typeof who === 'string') res.name = g.tags[w ? 'White' : 'Black'].trim(); if (r && d >= at) { res.rating = r; at = d; }
      res.games++; res[w ? 'asWhite' : 'asBlack']++; mine.push({ g, side });
    });
    const A = root.ChessAna, taken = {};
    const nameOf = (san) => { const op = A.opening(san); return op ? op.name : null; };
    [1, -1].forEach(side => {
      const sub = mine.filter(m => m.side === side).map(m => m.g.sans), key2 = side > 0 ? 'w' : 'b';
      const ls = lines(sub, o.plies, sub.length < o.enough, o.max, side, nameOf);
      let n = 0; ls.forEach(l => { l.name = l.name || 'His line ' + (++n); });
      res.book[key2] = ls;
      // sticks: his own first 4 moves (plies 0,2,4,6 for White; 1,3,5,7 for Black) in games of 8+ plies
      const cnt = new Map(); let judged = 0;
      sub.filter(s => s.length >= 8).forEach(s => { const k = [0, 2, 4, 6].map(i => s[i + (side > 0 ? 0 : 1)]).join(' '); cnt.set(k, (cnt.get(k) || 0) + 1); judged++; });
      taken[key2] = { top: cnt.size ? Math.max(...cnt.values()) : 0, judged };
    });
    const j = taken.w.judged + taken.b.judged; res.sticks = j ? Math.round((taken.w.top + taken.b.top) / j * 100) / 100 : 0;
    const S = root.Structures;
    if (S && S.detect) {
      const cnt = new Map();
      mine.forEach(({ g }) => {
        const ply = Math.min(o.at, g.moves.length); if (ply < 16) return;
        const pos = new root.Chess.Pos().setFen(root.Chess.START);
        for (let i = 0; i < ply; i++) { const m = pos.fromUci(g.moves[i]); if (!m) return; pos.make(m); }
        S.detect(pos.fen()).forEach(id => cnt.set(id, (cnt.get(id) || 0) + 1));
      });
      res.structs = Array.from(cnt.entries()).map(([id, n]) => ({ id, name: (S.get(id) || {}).name || id, n })).sort((a, b) => b.n - a.n);
    }
    return res;
  }

  root.BotPrep = { players, fromGames, label, match, suggestLinks, usable, accountId: acctId };
})(typeof window !== 'undefined' ? window : globalThis);
