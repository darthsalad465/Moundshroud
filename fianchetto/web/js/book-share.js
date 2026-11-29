// Save a book's boards to a file and load boards from a file, with no server (Leif's ruling, Nov 14). Pure functions first (tools/book-share-test.js), the small page part at the bottom.
// A file holds only: the book's fingerprint (how many pictures, a hash of their names), and per board the picture name, the FEN, typed or scanned, and a hash of the text next to the picture. No book text, no pictures.
// A load only ever improves reads: typed boards are never replaced, a board is taken only when it plays better than the local one, and the whole book may not link fewer lines or have fewer verified boards.
(function (root) {
  const CFG = { maxBytes: 2e6, maxBoards: 15000, anchorChars: 48, minAnchorShare: 0.95, look: 4 };   // look: how many blocks away from a picture a text block still counts
  const DIFF = 'This file is for a different book or edition.', DAMAGED = 'This file is damaged or too large.';
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  // FNV-1a, 32 bit, as 8 hex digits
  const fnv = s => { let h = 0x811c9dc5; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); };
  // Text for an anchor: blocks of kind 'para' and 'head' only (a 'table' holds moves and translations may land in cells; 'fig' stops the search). Looks at most CFG.look blocks each way.
  // The reader's blocks() sees only h1-h6, p, table, img: book-translate.js puts its text in separate div.bt-en boxes, so a shown translation does not change an anchor.
  const norm = t => String(t == null ? '' : t).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').slice(0, CFG.anchorChars);
  const near = (blocks, i, d, cfg) => { for (let j = i + d, n = 0; j >= 0 && j < blocks.length && n < cfg.look; j += d, n++) { const b = blocks[j]; if (!b || b.kind === 'fig') return ''; if (b.kind === 'para' || b.kind === 'head') { const x = norm(b.text); if (x) return x; } } return ''; };
  const anchorOf = (blocks, i, cfg) => { cfg = cfg || CFG; const a = near(blocks, i, 1, cfg), b = near(blocks, i, -1, cfg); return a || b ? fnv(a + '|' + b) : ''; };
  // { fp: { n, s }, anchors: { src: anchor } } over the distinct srcs in book order; a src that shows twice: the first place wins
  function fingerprint(blocks) {
    const anchors = Object.create(null), order = [];
    blocks.forEach((b, i) => { if (b && b.kind === 'fig' && b.src && !(b.src in anchors)) { anchors[b.src] = anchorOf(blocks, i); order.push(b.src); } });
    return { fp: { n: order.length, s: fnv(order.join('\n')) }, anchors };
  }
  function exportFile(blocks, entries) {
    const f = fingerprint(blocks), b = [];
    Object.keys(f.anchors).forEach(k => { const e = own(entries || {}, k) ? entries[k] : null; if (e && typeof e.fen === 'string' && !e.interim && fenOf(e.fen) && !/^(?:[a-z]:|file:|[\\/])/i.test(k)) b.push({ k, f: fenOf(e.fen), y: e.by === 'user' ? 'u' : 's', a: f.anchors[k] }); });
    return JSON.stringify({ fmt: 1, fp: f.fp, b });   // a picture named by a full path (C:\..., file:, /books/<id>/...) is left out: the path can hold a user name or the book's id, and another copy of the book would not have it anyway
  }
  // a FEN that is safe for the linker: 8 ranks of 8, pieces pnbrqk, at most 32 pieces, 8 pawns a side, no pawn on rank 1 or 8, at most one king a side (kings may be missing: example positions). Returns the cleaned FEN or null.
  function fenOf(f) {
    if (typeof f !== 'string' || f.length > 90) return null;
    const p = f.split(' '), rk = p[0].split('/'); if (rk.length !== 8) return null;
    let n = 0; const c = {};
    for (let r = 0; r < 8; r++) {
      let sum = 0; for (const ch of rk[r]) { if (/[1-8]/.test(ch)) sum += +ch; else if (/[pnbrqkPNBRQK]/.test(ch)) { sum++; n++; c[ch] = (c[ch] || 0) + 1; if ((ch === 'p' || ch === 'P') && (r === 0 || r === 7)) return null; } else return null; }
      if (sum !== 8) return null;
    }
    if (n > 32 || (c.p || 0) > 8 || (c.P || 0) > 8 || (c.k || 0) > 1 || (c.K || 0) > 1) return null;
    return p[0] + ' ' + (p[1] === 'b' ? 'b' : 'w') + ' - - 0 1';
  }
  // text = the file's text (the caller has already checked File.size before reading); local = fingerprint(blocks)
  function validate(text, local, cfg) {
    cfg = Object.assign({}, CFG, cfg); const fail = why => ({ ok: false, why, boards: null, ignored: { notInBook: 0, badFen: 0, badAnchor: 0 } });
    if (typeof text !== 'string' || text.length > cfg.maxBytes) return fail(DAMAGED);
    let o; try { o = JSON.parse(text); } catch (e) { return fail(DAMAGED); }
    if (!o || typeof o !== 'object' || o.fmt !== 1 || !Array.isArray(o.b) || o.b.length > cfg.maxBoards || !o.fp || typeof o.fp !== 'object') return fail(DAMAGED);
    if (o.fp.n !== local.fp.n || o.fp.s !== local.fp.s) return fail(DIFF);
    const inBook = new Set(Object.keys(local.anchors)), seen = new Set(), boards = Object.create(null), ig = { notInBook: 0, badFen: 0, badAnchor: 0 }; let counted = 0, equal = 0;
    for (const it of o.b) {
      if (!it || typeof it !== 'object' || typeof it.k !== 'string' || !inBook.has(it.k)) { ig.notInBook++; continue; }
      if (seen.has(it.k)) continue; seen.add(it.k);
      const f = fenOf(it.f); if (!f) { ig.badFen++; continue; }
      const a = typeof it.a === 'string' && /^[0-9a-f]{0,8}$/.test(it.a) ? it.a : null, mine = local.anchors[it.k];
      if (a === '' && mine === '') { boards[it.k] = { f, y: it.y === 'u' ? 'u' : 's', a }; continue; }   // empty on both sides: no evidence either way, kept, not counted
      counted++; if (a !== null && a === mine) { equal++; boards[it.k] = { f, y: it.y === 'u' ? 'u' : 's', a }; } else ig.badAnchor++;
    }
    if (counted && equal / counted < cfg.minAnchorShare) return { ok: false, why: DIFF, boards: null, ignored: ig };
    return { ok: true, why: '', boards, ignored: ig };
  }
  const placeSide = f => { const p = String(f).split(' '); return p[0] + ' ' + (p[1] === 'b' ? 'b' : 'w'); };
  // local = { src: entry } (the reader's merged map); typed = { src: fen } (boards typed: the reader adds the store's by 'user' entries); incoming = validate().boards; run(boards) with boards = { src: { fen, scan } } -> { stat: { src: { ok, bad } }, linked, nV }; keep = { keepOld, wholeBook } from BookScan.
  // A generator so the page can give the browser a turn before each of the 3 whole-book runs (yields { step, of }); merge() drives it at once. Returns { changed, why, boards, taken, keptMine, same, skipped, typedUntouched, before, after, beforeV, afterV }. Inputs are never changed.
  function* steps(local, typed, incoming, run, keep) {
    const r = { changed: false, why: '', taken: 0, keptMine: 0, same: 0, skipped: 0, typedUntouched: 0, before: 0, after: 0, beforeV: 0, afterV: 0 };
    try {
      const T = {}; Object.keys(typed || {}).forEach(k => { if (typed[k]) T[k] = typed[k]; });
      Object.keys(local || {}).forEach(k => { const e = local[k]; if (e && e.fen && (e.by !== 'scan' || (e.fixes && Object.keys(e.fixes).length)) && !own(T, k)) T[k] = e.fen; });   // typed, from the text layer, or a scan whose squares the user answered ("checked by you"): never replaced
      const mine = {}; Object.keys(local || {}).forEach(k => { const e = local[k]; if (e && e.fen && e.by === 'scan' && !e.interim && !own(T, k)) mine[k] = e.fen; });
      const mix = a => { const o = {}; Object.keys(T).forEach(k => { o[k] = { fen: T[k], scan: false }; }); Object.keys(a).forEach(k => { o[k] = { fen: a[k], scan: true }; }); return o; };
      const inN = {}; Object.keys(incoming).forEach(k => { if (own(T, k)) r.typedUntouched++; else inN[k] = incoming[k].f; });
      yield { step: 1, of: 3 }; const B = run(mix(mine)); r.before = r.after = B.linked; r.beforeV = r.afterV = B.nV;
      yield { step: 2, of: 3 }; const N = run(mix(inN));
      const take = {};
      Object.keys(inN).forEach(k => {
        if (own(mine, k)) { if (placeSide(mine[k]) === placeSide(inN[k])) r.same++; else if (keep.keepOld(B.stat[k], N.stat[k])) r.keptMine++; else take[k] = inN[k]; }
        else { const s = N.stat[k] || { ok: 0, bad: 0 }; if (s.bad <= s.ok) take[k] = inN[k]; else r.skipped++; }   // no board of ours: taken unless it plays worse than nothing
      });
      const ks = Object.keys(take); if (!ks.length) { r.why = 'same-or-worse'; return r; }
      yield { step: 3, of: 3 }; const m = Object.assign({}, mine, take), M = run(mix(m));
      r.after = M.linked; r.afterV = M.nV;
      if (Object.keys(keep.wholeBook({}, ['_'], B.linked, M.linked, B.nV, M.nV)).length) { r.why = 'worse'; return r; }   // the whole-book guard: the old boards win as a whole
      r.changed = true; r.taken = ks.length; r.boards = {};
      ks.forEach(k => { const s = M.stat[k] || { ok: 0, bad: 0 }; r.boards[k] = { fen: take[k], by: 'scan', verified: s.ok > 0 && s.bad === 0, unsure: 0, unsureSq: [], lines: s.ok + s.bad, bad: s.bad }; });   // verified comes from the local run only, never from the file; never by 'user'
      return r;
    } catch (e) { return { changed: false, why: 'error', taken: 0, keptMine: 0, same: 0, skipped: 0, typedUntouched: 0, before: 0, after: 0, beforeV: 0, afterV: 0 }; }
  }
  const merge = (...a) => { const g = steps(...a); let x; while (!(x = g.next()).done); return x.value; };
  // the real run over the reader's scanEnv: one whole-book compile, stat per diagram counted like the scanner's re-read guard
  const turnFen = f => { const a = f.split(' '); a[0] = a[0].split('').reverse().join(''); return a.join(' '); };
  function makeRun(env) {
    const srcs = [...new Set(env.figs.map(f => f.src))];
    return boards => {
      const figs = {}, alts = {};
      Object.keys(boards).forEach(k => { const b = boards[k]; if (!b || !b.fen || /[pP]/.test(b.fen.split(' ')[0].split('/')[0] + b.fen.split(' ')[0].split('/')[7])) return; figs[k] = b.fen; if (b.scan) alts[k] = turnFen(b.fen); });   // a pawn on rank 1 or 8 crashes the compile
      const res = env.compile(figs, alts), stat = {}; let linked = 0;
      res.ctxs.forEach(c => { if (c.fig) stat[c.fig] = { ok: 0, bad: 0 }; });
      res.blocks.forEach(rb => rb.runs.forEach(x => { if (x.ok) linked++; const c = res.ctxs[x.ctx]; if (!c || !c.fig || !stat[c.fig]) return; if (x.ok) stat[c.fig].ok++; else if (x.bad) stat[c.fig].bad++; }));
      return { stat, linked, nV: srcs.filter(k => stat[k] && stat[k].ok > 0 && stat[k].bad === 0).length };
    };
  }
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  function message(m, v) {
    // no line counts in the words: this check counts lines the scanner's way, the header counts them the reader's way, and two numbers for one book confuse (Nov 14)
    if (!m.changed) return m.why === 'worse' ? 'Nothing changed: with this file the book would ' + (m.after < m.before ? 'link fewer lines.' : 'have fewer verified boards.')
      : m.why === 'error' ? 'Could not check the boards against this book. Nothing changed.' : 'Nothing changed: every board in the file reads the same or worse.';
    const sk = m.skipped + (v ? v.ignored.notInBook + v.ignored.badFen + v.ignored.badAnchor : 0);
    return 'Took ' + plural(m.taken, 'board') + (m.keptMine ? ', kept ' + m.keptMine + ' of yours' : '') + (m.typedUntouched ? ', ' + plural(m.typedUntouched, 'typed board') + ' untouched' : '') + (sk ? ', ' + sk + ' skipped (not in this book or not usable)' : '') + '. The count of linked lines at the top is updated.';
  }

  /* ---- the page part (the reader calls available / canSave / save / load) ---- */
  const hasDom = typeof document !== 'undefined';
  const available = info => !!(root.BookScan && root.BookScan.keepOld && root.BookScan.wholeBook && info && info.scanEnv && info.scanEnv.figs && info.scanEnv.figs.length);
  const canSave = info => !!(info && info.posFile && Object.keys(info.posFile).some(k => info.posFile[k] && info.posFile[k].fen && !info.posFile[k].interim));
  const blocksOf = info => info.B || info.scanEnv.blocks;
  function save(info, say) {
    if (!canSave(info)) return say('No diagram of this book has a board yet. Scan the diagrams first, or load boards from a file.');   // said on the click, not a greyed button: a phone has no hover and grey alone tells nothing
    const text = exportFile(blocksOf(info), info.posFile || {}), name = 'boards-' + JSON.parse(text).fp.s + '.json', a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    say('Saved ' + name + ' (' + plural(JSON.parse(text).b.length, 'board') + ').');
  }
  const scanActive = env => { try { return !!(root.BookScan.ck.load(env) || document.getElementById('bsc-wrap')); } catch (e) { return false; } };
  function load(info, say) {
    const env = info.scanEnv;
    if (info.shareBusy) return say('A load is still running or the page is reloading. Wait a moment.');
    if (scanActive(env)) return say('A scan of this book is running or paused. Finish or discard it first, then load boards.');
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      if (f.size > CFG.maxBytes) return say(DAMAGED);
      info.shareBusy = true; let box = null, reloading = false;
      try {
        let text; try { text = await f.text(); } catch (e) { return say(DAMAGED); }
        const v = validate(text, fingerprint(env.blocks)); if (!v.ok) return say(v.why);
        const S = root.ChessApp && root.ChessApp.store, typed = Object.assign({}, env.known);
        try { const st = (S && S.get('bookpos:' + env.book.id, {})) || {}; Object.keys(st).forEach(k => { if (st[k] && st[k].by === 'user' && st[k].fen) typed[k] = st[k].fen; }); } catch (e) { }   // typed this session: only in the store
        box = document.createElement('div'); box.setAttribute('role', 'status'); box.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:100000;background:var(--panel,#fff);color:var(--ink,#111);border:1px solid var(--line,#888);border-radius:10px;padding:12px 16px;max-width:90vw;box-shadow:0 4px 20px #0004'; document.body.appendChild(box);
        const g = steps(info.posFile || {}, typed, v.boards, makeRun(env), root.BookScan); let x;
        for (;;) { x = g.next(); if (x.done) break; box.textContent = 'Checking the boards against your book, ' + x.value.step + ' of ' + x.value.of + '. This may take a few minutes on a big book.'; await new Promise(r => setTimeout(r, 0)); }
        const m = x.value; let msg = message(m, v);
        if (m.changed) {
          const k0 = Object.keys(m.boards)[0], out = await env.save(m.boards, null) || {};
          let held = false; try { const st = S && S.get('bookpos:' + env.book.id, {}); held = !!(st && st[k0] && st[k0].fen === m.boards[k0].fen); } catch (e) { }
          if (!held && !out.server) msg = 'Could not save the boards: this browser\'s storage is full. Nothing changed.';
          else { if (!out.server) msg += ' Saved in this browser only.'; reloading = true; Promise.resolve(env.refresh ? env.refresh() : env.reload()).then(() => { info.shareBusy = false; }, () => { info.shareBusy = false; }); }   // free again once the reload is over, also when it failed
        }
        say(msg);
      } catch (e) { say('Could not check the boards against this book. Nothing changed.'); }
      finally { if (box) box.remove(); if (!reloading) info.shareBusy = false; }
    };
    inp.click();
  }
  root.BookShare = { CFG, fnv, anchorOf, fingerprint, exportFile, validate, merge, steps, makeRun, message, fenOf, available, canSave, save: hasDom ? save : null, load: hasDom ? load : null };
  if (typeof module !== 'undefined') module.exports = root.BookShare;
})(typeof window !== 'undefined' ? window : globalThis);
