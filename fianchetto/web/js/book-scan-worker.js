// Web worker for Scan diagrams (BookScan.open): runs the same scan code as the page (book-scan.js openRun) on the book's plain blocks and picture urls,
// so the app stays smooth while a book scans. The page keeps the box, the saves and the checkpoint: this posts what to show and asks the page to save.
self.window = self;   // the scanner files are page scripts: window.DiagramScan, window.__CF ...
const post = m => self.postMessage(m), waits = {}; let nextId = 0;
const call = (fn, ...args) => new Promise(ok => { const id = ++nextId; waits[id] = ok; post({ t: 'call', id, fn, args }); });
self.ChessApp = { store: { get: (k, d) => d, set: (k, v) => post({ t: 'store', k, v }) } };   // only the scan checkpoint is written here; the page holds the real store
importScripts('/web/js/chess-engine.js', '/web/js/book-notation.js', '/web/js/book-textpos.js', '/web/js/book-games.js', '/web/js/book-compile.js', '/web/js/piece-clf.js', '/web/js/piece-reader.js', '/web/js/diagram-scan.js', '/web/js/book-scan.js');
self.onmessage = async e => {
  const d = e.data;
  if (d.t === 'ret') { const f = waits[d.id]; delete waits[d.id]; if (f) f(d.v); return; }
  if (d.t !== 'start') return;
  Object.assign(self, d.knobs); if (self.__CLF) DiagramScan.setClassifier(self.__CLF); if (self.__READER && self.PieceReader) PieceReader.set(self.__READER);
  const B = d.blocks, BC = BookCompile;
  const compileOne = (src, fen) => {   // as book-reader.js scanEnv.compileOne
    const i = B.findIndex(b => b.kind === 'fig' && b.src === src); if (i < 0) return { ok: 0, bad: 0 };
    let j = i + 1; while (j < B.length && j < i + 40 && B[j].kind !== 'fig') j++;
    const r = BC.compile(B.slice(i, j), { [src]: fen }, { noReadFix: true }); let ok = 0, bad = 0, n = 0, m = 0;   // m = moves read in the slice (DiagramScan's work count); noReadFix: the scan judges boards on the printed reading, the chooser would cost whole compiles on every call
    r.blocks.forEach(rb => rb.runs.forEach(x => { m += x.items.length; const c = r.ctxs[x.ctx]; if (!c || c.fig !== src) return; n++; if (x.ok) ok++; else if (x.bad) bad++; }));
    return { ok, bad, n, m };
  };
  const env = { book: d.book, known: d.known, figs: d.figs, blocks: B, pgn: d.pgn, compile: (f, a) => BC.compile(B, f, { alts: a, noReadFix: true }), compileOne,
    save: (p, m) => call('save', p, m), reload: () => call('reload'), entries: every => call('entries', every),
    refresh: d.has.refresh ? p => call('refresh', p) : undefined, log: d.has.log ? m => post({ t: 'log', m }) : undefined, dbg: d.has.dbg ? m => post({ t: 'dbg', m }) : undefined };
  try { await BookScan.openRun(env, d.opt); post({ t: 'done', repairLog: DiagramScan.repairLog }); }
  catch (err) { post({ t: 'error', msg: String(err && err.message || err), repairLog: DiagramScan.repairLog }); }
};
