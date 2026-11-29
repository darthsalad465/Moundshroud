// Book marks (Nov 3): bookmarks with a kind (read again, key idea, puzzle to retry, question, favourite), kept per book in store key 'bookmarks:<bookId>'.
// Old marks { y, label, at } have no kind and count as 'plain'. New: { bi (reader block index), y (scroll px, fallback), kind, label, note, title, at }.
// PDF page marks: { page, kind, label, title, at } (pdf-reader.js). A mark made in a PDF's text section is kept under '<pdfId>~s<k>' (that section's own blocks).
// jump(bookId, bi, y, page) sets `pending` and calls opener(bookId) (books.js sets it); the reader calls take(bookId) once its blocks exist.
// Pure: runs in node with a fake store (self-check tools/book-marks-test.js).
(function (root) {
  const KINDS = [{ id: 'again', label: 'Read again', color: '#1e88e5' }, { id: 'key', label: 'Key idea', color: '#f9a825' }, { id: 'retry', label: 'Puzzle to retry', color: '#e53935' }, { id: 'question', label: 'Question', color: '#8e24aa' }, { id: 'fav', label: 'Favourite', color: '#43a047' }];
  const PLAIN = { id: 'plain', label: 'Bookmark', color: '#888' }, P = 'bookmarks:';
  const R = root.BookMarks = { KINDS, PLAIN, store: null, pending: null, opener: null };   // store null = ChessApp.store, looked up when used (it may load after this file)
  const S = () => R.store || (root.ChessApp && root.ChessApp.store);
  const kid = m => (m && m.kind) || 'plain';
  const get = k => { try { const a = S().get(k, []); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const put = (id, a) => { try { S().set(P + id, a); } catch (e) { } return a; };
  R.kind = id => KINDS.find(k => k.id === id) || PLAIN;
  R.list = id => get(P + id);
  R.add = (id, mark) => {
    const m = Object.assign({}, mark); if (!m.at) m.at = Date.now();
    const a = R.list(id).slice(), i = m.bi == null ? -1 : a.findIndex(x => x.bi === m.bi && kid(x) === kid(m));
    if (i >= 0) a[i] = m; else a.push(m); return put(id, a);
  };
  R.update = (id, i, patch) => { const a = R.list(id).slice(); if (a[i]) a[i] = Object.assign({}, a[i], patch); return put(id, a); };
  R.remove = (id, i) => { const a = R.list(id).slice(); a.splice(i, 1); return put(id, a); };
  R.all = f => {
    let ks = []; try { ks = S().keys() || []; } catch (e) { }
    const out = []; ks.filter(k => k.indexOf(P) === 0).forEach(k => get(k).forEach((mark, i) => { if (!f || !f.kind || kid(mark) === f.kind) out.push({ bookId: k.slice(P.length), i, mark }); }));
    return out.sort((a, b) => (b.mark.at || 0) - (a.mark.at || 0));
  };
  R.counts = id => { const c = {}; R.list(id).forEach(m => { c[kid(m)] = (c[kid(m)] || 0) + 1; }); return c; };
  R.jump = (id, bi, y, page) => { R.pending = { bookId: id, bi, y }; if (page != null) R.pending.page = page; if (R.opener) { R.opener(id); return true; } return false; };
  R.take = id => { const p = R.pending; if (p && p.bookId === id) { R.pending = null; return p; } return null; };
})(typeof window !== 'undefined' ? window : globalThis);
