// Web worker for the book linker: the reader sends { blocks, figs, opts, pgn? } and gets BookCompile.compile's result back, so a big book does not freeze the page while its moves are linked.
// pgn = game records as text (optional): read and indexed here, then passed as opts.games.
// Same plain scripts as the page; blocks are { kind, text, src, fx } only (no DOM).
// Saved results (IndexedDB 'chessapp-links'): key = the text of the scripts below + the whole message, so the same code on the same input answers from the store (res.cached = true). Any fault = link as before.
const LINK_JS = ['chess-engine.js', 'book-notation.js', 'book-textpos.js', 'book-games.js', 'book-compile.js', 'book-linkcache.js'].map(f => '/web/js/' + f);
importScripts.apply(self, LINK_JS);
const LC = self.BookLinkCache, codeP = Promise.all(LINK_JS.concat('/web/js/book-link-worker.js').map(u => fetch(u).then(r => r.ok ? r.text() : Promise.reject()))).then(a => a.join('\0')).catch(() => null);   // no text of the scripts = no cache
const idb = (mode, f) => new Promise((ok, no) => {   // f(store) -> request; resolves with its result when the transaction is done
  const q = indexedDB.open(LC.CFG.db, 2); q.onerror = q.onblocked = () => no(q.error);
  q.onupgradeneeded = () => { const d = q.result, s = d.objectStoreNames.contains(LC.CFG.store) ? q.transaction.objectStore(LC.CFG.store) : d.createObjectStore(LC.CFG.store, { keyPath: 'sig' }); if (!s.indexNames.contains('t')) s.createIndex('t', 't'); };   // version 2 = the index on t; a version 1 store (the first build, no index) gets it here
  q.onsuccess = () => { const db = q.result; try { const tx = db.transaction(LC.CFG.store, mode), r = f(tx.objectStore(LC.CFG.store)); tx.oncomplete = () => { db.close(); ok(r && r.result); }; tx.onerror = tx.onabort = () => { db.close(); no(tx.error); }; } catch (err) { db.close(); no(err); } };   // a throw here must reject: an uncaught error in the worker would make the page link the book again on the main thread
});
const save = (sig, res) => idb('readwrite', s => { s.put({ sig, t: Date.now(), res }); const rows = [], c = s.index('t').openKeyCursor(); c.onsuccess = () => { const k = c.result; if (k) { rows.push({ sig: k.primaryKey, t: k.key }); k.continue(); } else LC.prune(rows, LC.CFG.keep).forEach(x => s.delete(x)); }; });   // the index on t lists the entries without reading the stored results (each can be many MB)
self.onmessage = async e => {
  const d = e.data; let res, sig = null;
  try {
    const code = await codeP; if (code != null) { try { sig = LC.sig(code, d); } catch (err) { } if (sig) try { const hit = await Promise.race([idb('readonly', s => s.get(sig)), new Promise((_, no) => setTimeout(no, LC.CFG.waitMs))]); if (hit && hit.res && !hit.res.error) { hit.res.cached = true; self.postMessage(hit.res); return self.close(); } } catch (err) { } }
    if (d.pgn) { try { d.opts.games = BookGames.index(BookGames.parsePgn(d.pgn)); } catch (err) { } }   // records that cannot be read are left out, the book still links
    res = BookCompile.compile(d.blocks, d.figs, d.opts);
  } catch (err) { res = { error: String(err && err.stack || err) }; sig = null; }
  self.postMessage(res);
  if (sig && !res.error) try { await save(sig, res); } catch (err) { }   // after the post: the page never waits for the store
  self.close();   // the page does not terminate this worker: the store above must finish first
};
