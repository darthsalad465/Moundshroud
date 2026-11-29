// Scan a PDF page: find the diagrams on it and read each one with the offline scanner (DiagramScan). No AI, no internet.
//   PdfScan.findBoards(pic)            pic = DiagramScan.read(canvas) of a whole page -> [{ x0, y0, x1, y1 }] frames that look like a board (square, four dark sides)
//   PdfScan.scan(pageCanvas, taught)   taught = PdfReader.truthFigs() = { figs: [{ src, el }], known: { src: fen } }: diagrams whose position you set up (true by definition)
//                                      -> { boards: [{ box, crop, fen, unsure }], taught, named, note }
//   box = the diagram's place on the page as fractions { x, y, w, h } (the same shape PdfReader uses for pins and true positions).
// How it reads: the pieces' looks are grouped (same piece, same look), and the positions you set up name the groups. A piece that no set-up diagram
// has shown yet stays "unsure" (left empty and counted), so the more diagrams you set up, the more it can read. Reading a diagram right is
// checked against the book's moves later (fix OCR'd moves, #8).
(() => {
  const LET = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 };
  const cellsFromFen = f => { const a = new Array(64).fill(0); let i = 0; for (const ch of String(f).split(' ')[0]) { if (ch === '/') continue; if (/\d/.test(ch)) { i += +ch; continue; } a[i++] = (ch === ch.toUpperCase() ? 1 : -1) * LET[ch.toLowerCase()]; } return a; };
  const tick = () => new Promise(r => setTimeout(r, 0));
  const ask = r => r.unsure.slice().sort((a, b) => r.rel[a] - r.rel[b] || r.margin[a] - r.margin[b]).slice(0, (window.DiagramScan && DiagramScan.ASK_CAP) || 4), sqN = i => 'abcdefgh'[i % 8] + (8 - (i >> 3));   // at most 4 squares asked per diagram, least sure first (book-scan does the same)

  /* long straight dark lines along rows (horizontal) or columns (vertical). A thick line is several rows close together: merged into one. */
  function lines(pic, horizontal, minL, T, gap) {
    gap = gap || 2;
    const { w, h, g } = pic, A = horizontal ? h : w, B = horizontal ? w : h, runs = [];
    for (let a = 0; a < A; a++) {
      let start = -1, last = -1;
      for (let b = 0; b < B; b++) {
        const dark = Math.min(horizontal ? g[a * w + b] : g[b * w + a], a > 0 ? (horizontal ? g[(a - 1) * w + b] : g[b * w + a - 1]) : 1, a < A - 1 ? (horizontal ? g[(a + 1) * w + b] : g[b * w + a + 1]) : 1) < T;   // a 1 px wobble of a thin frame line must not break it
        if (dark) { if (start < 0) start = b; last = b; }
        else if (start >= 0 && b - last > gap) { if (last - start + 1 >= minL) runs.push({ a, s: start, e: last }); start = -1; }
      }
      if (start >= 0 && last - start + 1 >= minL) runs.push({ a, s: start, e: last });
      if (runs.length > 60000) break;                         // a black page or a scan border: nothing useful here
    }
    const out = [];
    for (const r of runs) { const L = out.find(x => r.a - x.a1 <= 3 && Math.abs(r.s - x.s) <= 10 && Math.abs(r.e - x.e) <= 10); if (L) { L.a1 = r.a; L.s = Math.min(L.s, r.s); L.e = Math.max(L.e, r.e); } else out.push({ a0: r.a, a1: r.a, s: r.s, e: r.e }); }
    out.forEach(L => { if (L.a1 - L.a0 >= 2) { L.a0++; L.a1--; } });   // the wobble rule above reads every line one row thicker on each side: take that off, so a box is cut at the printed line
    return out;
  }

  /* T = how dark a frame line must be. Without T, four levels are tried and merged: old scans print faint grey frames (Chess Fundamentals: 84 of 149 found at 0.55 alone, 130 merged).
     at 0.55 alone). A lighter level can also box a grey photo: callers check each box with DiagramScan.board + isBoard. */
  function findBoards(pic, T, gap) {
    if (!T) {
      const run = g => keepOuter(noPageFrames([0.55, 0.7, 0.85, 0.92].reduce((a, t) => a.concat(findBoards(pic, t, g)), []), pic)), tight = run(2), hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
      /* Halftone scans (Perfect Your Chess: hatched squares) break the frame into dashes, so no side is found with a 2 px gap. A second pass bridges gaps of ~1.4% of the page width; its boxes are added only where the tight pass found nothing (it can box more than a board). */
      const all = keepOuter(noPageFrames(tight.concat(run(Math.round(pic.w * 0.014)).filter(b => !tight.some(t => hit(t, b)))), pic));
      return all.length > 30 ? [] : all;   // no page holds over 30 diagrams: a texture (the cloth cover of Chess Openings Ancient and Modern gave 46 boxes)
    }
    const minL = Math.round(pic.w * 0.08), H = lines(pic, true, minL, T, gap), V = lines(pic, false, minL, T, gap), cand = [];
    for (const t of H) for (const b of H) {
      if (b.a0 <= t.a1 + minL) continue;                                              // the bottom side is well below the top side
      const x0 = Math.min(t.s, b.s), x1 = Math.max(t.e, b.e), y0 = t.a0, y1 = b.a1, W = x1 - x0, Hh = y1 - y0, tol = 0.04 * W;
      if (Math.abs(t.s - b.s) > tol || Math.abs(t.e - b.e) > tol) continue;           // top and bottom span the same width
      if (Hh / W < 0.85 || Hh / W > 1.2) continue;                                    // a board is about square
      const side = x => V.some(v => v.a1 >= x - tol && v.a0 <= x + tol && Math.min(v.e, y1) - Math.max(v.s, y0) >= 0.85 * Hh);
      if (side(x0) && side(x1) && (!(gap > 2) || solid(pic, { x0, y0, x1, y1 }))) cand.push({ x0, y0, x1, y1 });
    }
    return keepOuter(noPageFrames(cand, pic));
  }
  /* A frame round the whole page is not a diagram (Bobby Fischer Teaches Chess: every page is a ruled box with a question and a diagram in it). As the outer box it took the diagram's place
     (keepOuter below), and since the 1 px wobble rule finds its thin line on every page, the Nov 18 laptop copy cut 74 more pages whole (253 against 179) and saved 73 boards fewer than the copy before.
     A box at least 3/4 of the page wide and 3/5 of it high that holds a smaller box (half its area or less) is left out: what is inside it is the diagram. A page frame with no box in it stays, as before. */
  function noPageFrames(cand, pic) {
    const PW = pic.w > 1.2 * pic.h ? pic.w / 2 : pic.w, area = b => (b.x1 - b.x0) * (b.y1 - b.y0);   // a landscape page is a two-page spread (as in pdf-convert.js)
    const holds = (k, b) => b !== k && b.x0 >= k.x0 - 12 && b.x1 <= k.x1 + 12 && b.y0 >= k.y0 - 12 && b.y1 <= k.y1 + 12 && area(b) <= 0.5 * area(k);
    return cand.filter(k => !(k.x1 - k.x0 >= 0.75 * PW && k.y1 - k.y0 >= 0.6 * pic.h && cand.some(b => holds(k, b))));
  }
  /* A bridged side must still be a real line: on the darkest row or column near it, over half is ink. Typewriter text (letters in straight rows and columns) bridges into "lines" that are mostly gaps
     (Zurich International Chess Tournament 1953: 0.25-0.41 ink; real dashed frames in 16 books: 0.61 and up). */
  function solid(pic, b) {
    const { w, h, g } = pic, tol = Math.max(3, Math.round(0.04 * (b.x1 - b.x0)));
    const ok = (hz, at, s, e) => { for (let a = Math.max(0, at - tol); a <= Math.min((hz ? h : w) - 1, at + tol); a++) { let n = 0; for (let i = s; i <= e; i++) if ((hz ? g[a * w + i] : g[i * w + a]) < 0.92) n++; if (n >= 0.55 * (e - s + 1)) return true; } return false; };
    return ok(true, b.y0, b.x0, b.x1) && ok(true, b.y1, b.x0, b.x1) && ok(false, b.x0, b.y0, b.y1) && ok(false, b.x1, b.y0, b.y1);
  }
  function keepOuter(cand) {
    const area = b => (b.x1 - b.x0) * (b.y1 - b.y0), keep = []; cand.sort((p, q) => area(q) - area(p));
    for (const b of cand) { if (keep.some(k => b.x0 >= k.x0 - 12 && b.x1 <= k.x1 + 12 && b.y0 >= k.y0 - 12 && b.y1 <= k.y1 + 12)) continue; keep.push(b); }   // a double frame, or part of a board at a lighter level, gives boxes inside a box: keep the outer one
    return keep.sort((p, q) => p.y0 - q.y0 || p.x0 - q.x0);
  }

  async function scan(pageCanvas, taught) {
    const D = window.DiagramScan; if (!D) throw new Error('The scanner is not loaded.');
    taught = taught || { figs: [], known: {} };
    const pagePic = D.read(pageCanvas), boxes = findBoards(pagePic), found = [];
    for (const b of boxes) {
      const p = Math.round(Math.max(b.x1 - b.x0, b.y1 - b.y0) * 0.05), x = Math.max(0, b.x0 - p), y = Math.max(0, b.y0 - p), x2 = Math.min(pagePic.w, b.x1 + p), y2 = Math.min(pagePic.h, b.y1 + p);
      const c = document.createElement('canvas'); c.width = x2 - x; c.height = y2 - y; c.getContext('2d').drawImage(pageCanvas, x, y, c.width, c.height, 0, 0, c.width, c.height);
      const pic = D.read(c), bd = D.board(pic); if (!bd.found) continue; const cs = D.cells(pic, bd); if (!D.isBoard(cs)) continue;      // text boxes and tables are not boards
      found.push({ src: 'page:' + found.length, pic, board: bd, cells: cs, crop: c, box: { x: x / pagePic.w, y: y / pagePic.h, w: (x2 - x) / pagePic.w, h: (y2 - y) / pagePic.h } });
    }
    await tick();
    const known = [];
    for (const f of taught.figs || []) { try { const pic = D.read(f.el), bd = D.board(pic); if (!bd.found) continue; const cs = D.cells(pic, bd); if (!D.isBoard(cs)) continue; known.push({ src: f.src, pic, board: bd, cells: cs }); } catch (e) { } }
    if (!found.length) return { boards: [], taught: known.length, named: 0, note: 'No diagram frame was found on this page. Use Pin diagram to box one by hand.' };
    const all = known.concat(found), truthCells = {}; known.forEach(k => { if (taught.known && taught.known[k.src]) truthCells[k.src] = cellsFromFen(taught.known[k.src]); });
    if (D.groupAll && all.every(x => x.cells[0] && x.cells[0].clean)) return scanClean(D, all, found, truthCells, known.length);
    /* Try both groupings and keep the one that agrees best with the positions you set up: a group should hold one kind of piece, and a kind of piece should not be spread over many groups. */
    const attempt = mode => {
      if (D.setGrouping) D.setGrouping(mode);
      const an = D.analyze(all), clusters = an.clusters.filter(k => k.members.length), names = {}; let right = 0, total = 0;
      clusters.forEach(k => { const votes = {}; let n = 0; k.members.forEach(m => { const t = truthCells[all[m.d].src]; if (!t) return; const p = t[m.i]; votes[p || 0] = (votes[p || 0] || 0) + 1; n++; });
        const best = Object.keys(votes).sort((x, y) => votes[y] - votes[x])[0]; if (best === undefined) return; right += votes[best]; total += n; if (+best) names[k.id] = +best; });
      const kinds = {}; clusters.forEach(k => { if (names[k.id]) kinds[names[k.id] + '/' + k.dark] = (kinds[names[k.id] + '/' + k.dark] || 0) + 1; });
      const spread = Object.keys(kinds).length ? Object.values(kinds).reduce((x, y) => x + y, 0) / Object.keys(kinds).length : 1;      // groups per piece kind and square colour (1 is ideal)
      return { mode, an, clusters, names, score: (total ? right / total : 0) - 0.03 * (spread - 1) };
    };
    let best = attempt('normal'); if (Object.keys(truthCells).length) { const fine = attempt('fine'); if (fine.score > best.score + 0.005) best = fine; }
    const { an, clusters, names } = best, model = D.newModel(); D.setEmpties(model, an);
    D.label(model, clusters, names);
    const named = Object.keys(names).length, boards = found.map(dg => {
      const r = D.classify(dg.cells, model);
      return { box: dg.box, crop: dg.crop.toDataURL('image/png'), fen: named ? r.fen : null, unsure: named ? ask(r).length : 0, unsureSq: named ? ask(r).map(sqN) : [] };
    });
    return { boards, taught: known.length, named, grouping: best.mode, note: named ? '' : 'Set up one diagram first (Set up position, tick "true position"). The scanner learns what this book\'s pieces look like from it.' };
  }

  /* With cleaned squares (piece alone, background removed): the book scanner's way. Group the looks over the page and the set-up diagrams, the set-ups
     name the groups they cover, chess rules name the rest (one king a side, no pawn on the edge rows...). Lab: 83% -> 96% of squares right with one set-up. */
  async function scanClean(D, all, found, truthCells, taughtN) {
    const occ = []; all.forEach((dg, d) => dg.cells.forEach(c => { if (c.occ > D.OCC) occ.push({ d, i: c.r * 8 + c.c, c, v: c.v, solid: c.solid, s2: c.s2, occ: c.occ, shape: c.shape }); }));
    const fixedOf = groups => { const fixed = {}; groups.forEach((g, gi) => { const votes = {}; g.members.forEach(m => { const t = truthCells[all[m.d].src]; if (!t) return; votes[t[m.i]] = (votes[t[m.i]] || 0) + 1; }); const best = Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0]; if (best != null) fixed[gi] = +best; }); return fixed; };
    const taught = Object.keys(truthCells).length;
    const { groups, R } = taught ? await D.groupAndName(all.map(dg => ({ src: dg.src })), occ, { compileOne: () => ({ ok: 0, bad: 0, n: 0 }), fixedOf, tick: tick }) : { groups: [], R: null };   // a PDF page has no move text here: rules only
    const fx = R ? fixedOf(groups) : {}, named = Object.keys(fx).filter(gi => fx[gi]).length;
    const model = D.newModel(); model.v = 2; if (R) model.ink = R.cut;
    if (R) groups.forEach((g, gi) => { const p = R.lab[gi]; [0, 1].forEach(dark => model.temps.push({ p, dark, vec: Float32Array.from(g.mean), n: g.members.length, junk: p === 0 || undefined })); });
    const boards = found.map(dg => { const r = R ? D.classify(dg.cells, model) : null;
      return { box: dg.box, crop: dg.crop.toDataURL('image/png'), fen: r ? r.fen : null, unsure: r ? ask(r).length : 0, unsureSq: r ? ask(r).map(sqN) : [] }; });
    return { boards, taught: taughtN, named, grouping: 'clean', note: named ? '' : 'Set up one diagram first (Set up position, tick "true position"). The scanner learns what this book\'s pieces look like from it.' };
  }

  window.PdfScan = { findBoards, scan };
})();
