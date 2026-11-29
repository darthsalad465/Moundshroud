// The pure parts of the saved link result (the worker keeps results in IndexedDB, key = sig of the scripts' text + the whole message). Plain script: loaded by book-link-worker.js and tools/book-linkcache-test.js.
(function (G) {
  const CFG = { keep: 400, waitMs: 5000, db: 'chessapp-links', store: 'links' };   // keep = results kept (oldest dropped first): a whole shelf, since a book holds 2 rows (with and without found games) and its first opens save more (Leif, Nov 27: "Shouldnt the links be saved so we dont have to do it every time"; 4 kept one or two books); waitMs = longest wait for the store before linking as usual (a big result on a slow phone can take seconds to read)
  const hash = s => { let a = 5381, b = 0x811c9dc5; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = ((a << 5) + a + c) | 0; b = Math.imul(b ^ c, 16777619); } return (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36) + '.' + s.length; };   // djb2 + FNV-1a, plus the length
  // shortcut: nested key order counts (a reordered input is a miss, never a wrong hit); the page builds its input in one fixed order
  const sig = (code, msg) => hash(code) + '/' + hash(JSON.stringify([msg.blocks, msg.figs, msg.opts, msg.pgn]));
  const prune = (rows, keep) => rows.slice().sort((x, y) => y.t - x.t).slice(keep).reverse().map(r => r.sig);   // rows { sig, t } -> the sigs to delete, oldest first
  G.BookLinkCache = { CFG, hash, sig, prune };
})(typeof self !== 'undefined' ? self : this);
