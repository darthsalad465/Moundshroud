// Positions the author wrote out in words instead of printing a diagram: "White: Kg1, Rd1, g2; Black: Ke8" (algebraic),
// "White: K at KR1, Ps at KKt2, KR2. Black: K at K1" (descriptive), or a FEN.
//   BookTextPos.find(text, { letters }) ->[{ s, e, fen, partial, unsure }]   (s/e = where it is in the text)
// partial = not both kings (a concept fragment like a pawn chain): shown as a board, but moves are not played from it.
// No guessing: a piece symbol it cannot read (OCR damage) drops the whole list.
(function (root) {
  const SIDE = /\b(White|Black|WHITE|BLACK)\b\s*(?:\(\d+\))?\s*[:;,.]?\s*(?:has\s+|with\s+)?/g;
  const PIECE = { K: 'k', Q: 'q', R: 'r', B: 'b', N: 'n', Kt: 'n', P: 'p' };
  const DFILE = { QR: 0, QKt: 1, QN: 1, QB: 2, Q: 3, K: 4, KB: 5, KKt: 6, KN: 6, KR: 7 };
  // one item of a list: [piece][s] [at|on] square.   alg square a1..h8, desc square QR1, KKt2 ...
  // one item of a list: "K at KR1" | "Kg1" | "g2" | "KKt2" (desc square, piece from the item before)
  const ITEM = /^\s*(?:and\s+)?(?:(K|Q|R|B|N|Kt|P)(?:s|'s)?(?:\s*(?:at|on)\s*|\s+)((?:Q|K)(?:R|Kt|N|B)?[1-8])|(K|Q|R|B|N|Kt|P)?\s?([a-h][1-8])|((?:Q|K)(?:R|Kt|N|B)?[1-8]))(?!\w)\s*([,;]|and\b)?/;
  const FEN = /\b((?:[rnbqkpRNBQKP1-8]{1,8}\/){7}[rnbqkpRNBQKP1-8]{1,8})(?:\s+([wb])\b)?/g;

  /* "White ... " list starting at i -> { items: [{ p, sq: {alg} | {d: file, r: rank} }], end } */
  function list(text, i) {
    const items = []; let piece = null, j = i;
    for (;;) {
      const m = ITEM.exec(text.slice(j, j + 40)); if (!m || !m[0].trim()) break;
      const pl = m[1] || m[3], sqs = m[2] || m[4] || m[5];
      const p = pl ? PIECE[pl] : (m[4] ? 'p' : piece); if (!p) break;
      if (pl) piece = PIECE[pl];
      const sq = /^[a-h][1-8]$/.test(sqs) ? { alg: sqs } : { d: DFILE[sqs.slice(0, -1)], r: +sqs.slice(-1) };
      if (sq.d === undefined && !sq.alg) break; items.push({ p, sq }); j += m[0].length;
      if (m[6] === ';') break;
    }
    // an unreadable symbol right after the side word ("White &c5") = OCR damage: refuse the list
    if (!items.length) return null;
    return { items, end: j };
  }

  /* both sides -> board (8x8 of piece letters), or null when it breaks the rules */
  function board(lists, blackView) {
    const b = {};
    for (const side of ['w', 'b']) for (const it of lists[side]) {
      let f, r; if (it.sq.alg) { f = it.sq.alg.charCodeAt(0) - 97; r = +it.sq.alg[1]; } else { f = it.sq.d; r = side === 'b' && blackView ? 9 - it.sq.r : it.sq.r; }
      const k = f + ',' + r; if (b[k]) return null;
      if (it.p === 'p' && (r === 1 || r === 8)) return null;
      b[k] = side === 'w' ? it.p.toUpperCase() : it.p;
    }
    const v = Object.values(b), n = c => v.filter(x => x === c).length;
    if (n('K') > 1 || n('k') > 1 || n('P') > 8 || n('p') > 8) return null;
    if (v.filter(x => x === x.toUpperCase()).length > 16 || v.filter(x => x === x.toLowerCase()).length > 16) return null;
    return b;
  }
  function toFen(b) {
    let s = ''; for (let r = 8; r >= 1; r--) { let e = 0; for (let f = 0; f < 8; f++) { const p = b[f + ',' + r]; if (p) { if (e) s += e; e = 0; s += p; } else e++; } if (e) s += e; if (r > 1) s += '/'; }
    return s + ' w - - 0 1';
  }

  /* prose: "White pawn e5, king d6; Black king e8" | "put the White King on d6, a pawn on e5 and the Black King on e8" | "White pawns a2, b2, g2".
     Piece words + squares joined by commas / and / on / at; the side comes from the last White / Black word. A square with no piece word, a piece with no side, or one side only = no position. */
  const TOK = /\b(White|Black)\b|\b(king|queen|rook|bishop|knight|pawn|Kt|N)(s?)\b|\b([a-h][1-8])\b/gi;
  const GAP = /^[\s,;:]*(?:(?:and|on|at|a|an|the|with|has|put|place|placed)\b[\s,;:]*)*$/i;
  const PW = { king: 'k', queen: 'q', rook: 'r', bishop: 'b', knight: 'n', kt: 'n', n: 'n', pawn: 'p' };
  function prose(text) {
    const toks = []; let m; TOK.lastIndex = 0;
    while ((m = TOK.exec(text))) {
      const t = { s: m.index, e: m.index + m[0].length };
      if (m[1]) { t.side = /^w/i.test(m[1]) ? 'w' : 'b'; }
      else if (m[2]) { if (m[2] === 'n') continue; t.p = PW[m[2].toLowerCase()]; t.pl = !!m[3]; }
      else { if (m[4] !== m[4].toLowerCase() || m[0] !== m[4]) continue; t.sq = m[4]; }
      toks.push(t);
    }
    const out = [];
    for (let i = 0; i < toks.length;) {
      if (toks[i].sq) { i++; continue; }
      let side = null, piece = null, pl = false, used = false, bad = false, j = i, end = 0; const lists = { w: [], b: [] };
      for (; j < toks.length; j++) {
        const t = toks[j]; if (j > i && !GAP.test(text.slice(toks[j - 1].e, t.s))) break;
        if (t.side) { side = t.side; piece = null; }
        else if (t.p) { piece = t.p; pl = t.pl; used = false; }
        else { if (!piece || (used && !pl)) break; if (!side) bad = true; else lists[side].push({ p: piece, sq: { alg: t.sq } }); used = true; end = t.e; }
      }
      const s = toks[i].s; i = Math.max(j, i + 1);
      if (bad || !lists.w.length || !lists.b.length || !end) continue;
      const bd = board(lists, true); if (!bd) continue;
      const v = Object.values(bd);
      out.push({ s, e: end, fen: toFen(bd), partial: !(v.includes('K') && v.includes('k')), unsure: false });
    }
    return out;
  }

  /* opts.letters = this book's learned odd-letter map ({ "A": "P", "®": "K" }): such a symbol right before a square is read as that piece.
     opts.prose === false = list form only (how it read before the prose forms were added) */
  function find(text, opts) {
    text = String(text || ''); const out = [];
    const L = (opts && opts.letters) || {}, odd = Object.keys(L).filter(k => k.length === 1 && !/[KQRBNP]/.test(k) && typeof L[k] === 'string' && /^[KQRBNP]$/.test(L[k]));
    if (odd.length) text = text.replace(new RegExp('(?<![A-Za-z0-9])([' + odd.map(k => '\\' + k).join('') + '])(?=[a-h][1-8])', 'g'), (c) => L[c]);   // same length, so s / e stay true
    let m; SIDE.lastIndex = 0; const heads = [];
    while ((m = SIDE.exec(text))) heads.push({ side: /^w/i.test(m[1]) ? 'w' : 'b', s: m.index, at: m.index + m[0].length });
    for (let h = 0; h < heads.length - 1; h++) {
      const a = heads[h], c = heads[h + 1]; if (a.side === c.side) continue;
      const la = list(text, a.at); if (!la) continue;
      const between = text.slice(la.end, c.s); if (!/^\s*(?:[;,.]|and|against|vs\.?|versus|—|-)?\s*(?:and\s+)?$/i.test(between)) continue;   // the two lists must be next to each other
      const lc = list(text, c.at); if (!lc) continue;
      const lists = { [a.side]: la.items, [c.side]: lc.items };
      if (la.items.length + lc.items.length < 2) continue;
      const desc = [...la.items, ...lc.items].some(i => !i.sq.alg);
      let bd = board(lists, true), unsure = false;
      if (!bd && desc) { bd = board(lists, false); unsure = true; }   // Black's squares are counted from Black's side; only if that breaks the rules, from White's
      if (!bd) continue;
      const v = Object.values(bd), kings = v.includes('K') && v.includes('k');
      out.push({ s: a.s, e: lc.end, fen: toFen(bd), partial: !kings, unsure });
      h++;
    }
    FEN.lastIndex = 0;
    while ((m = FEN.exec(text))) {
      const rows = m[1].split('/'); if (rows.some(r => r.replace(/\d/g, d => ' '.repeat(+d)).length !== 8)) continue;
      const kings = /K/.test(m[1]) && /k/.test(m[1]);
      out.push({ s: m.index, e: m.index + m[0].length, fen: m[1] + ' ' + (m[2] || 'w') + ' - - 0 1', partial: !kings, unsure: false });
    }
    if (!opts || opts.prose !== false) for (const p of prose(text)) if (!out.some(o => p.s < o.e && o.s < p.e)) out.push(p);
    return out.sort((x, y) => x.s - y.s);
  }
  root.BookTextPos = { find };
})(typeof window !== 'undefined' ? window : globalThis);
