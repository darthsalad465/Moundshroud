/* One step for a new book: convert -> read the boards (scan) -> link the moves, with one progress line, resumable.
   Pure part (works in Node, tools/book-onestep-test.js): STAGES, next, mark, afterConvert, action, line, left, failText, parseProgress, saved state per book.
   Browser part: picks the book up where it stopped (the reader calls BookScan.pending when a book opens; this file wraps it, no edit in the reader),
   shows one line naming the stage, and answers the shelf with a short "finish" text. Each stage only reads and saves through the entry points that
   already exist (PdfConvert.save, BookScan.open, the reader's own relink on open); the memory care stays in those (page cache, scan worker, checkpoints). */
(function (root) {
  'use strict';
  const STAGES = ['convert', 'scan', 'link'], MAX_TRIES = 3;
  const SAY = { convert: 'Converting', scan: 'Reading boards', link: 'Linking moves' };
  const blank = () => ({ v: 1, convert: 'pending', scan: 'pending', link: 'pending', err: null, tries: 0 });
  const norm = s => Object.assign(blank(), s || {});
  const copy = s => Object.assign({}, norm(s));
  const next = s => { s = norm(s); return STAGES.find(k => s[k] !== 'done') || null; };       // a stage saved as 'running' or 'failed' is not done: it is the one to go on with
  const finished = s => next(s) === null;
  function mark(s, stage, status, msg) {                                                        // new object; earlier stages are never touched by a later stage's failure
    const o = copy(s); o[stage] = status;
    if (status === 'failed') { o.err = { stage, msg: String(msg || '') }; if (stage === 'scan') o.tries = (o.tries || 0) + 1; }
    else if (status === 'done') { if (o.err && o.err.stage === stage) o.err = null; if (stage === 'scan') o.tries = 0; if (stage === 'convert') STAGES.slice(1).forEach(k => { o[k] = 'pending'; }); }   // converting again: what came after is read again
    return o;
  }
  const stopped = s => { const o = mark(s, 'scan', 'pending'); o.tries = (o.tries || 0) + 1; return o; };   // the scan ended without its last save (error, closed box): a try, so a book that never finishes stops starting by itself
  const scanSaved = s => mark(mark(s, 'scan', 'done'), 'link', 'done');                                       // the last save: the reader reloads right after and links the moves as it opens
  function afterConvert(s, info) {                                                              // the book is saved. No diagrams, or exact positions already in the file (text layer): nothing to read, the reader links on open
    let o = mark(s, 'convert', 'done'); info = info || {};
    if (!info.figs || info.exact) { o = mark(o, 'scan', 'done'); o = mark(o, 'link', 'done'); }
    return o;
  }
  function action(s, opt) {                                                                     // what to do when the book opens: { do: 'scan' | 'link' | 'none', hold? }
    s = norm(s); const n = next(s);
    if (n === 'scan') return (s.tries >= MAX_TRIES && !(opt && opt.force)) ? { do: 'none', hold: true } : { do: 'scan' };
    if (n === 'link') return { do: 'link' };
    return { do: 'none' };
  }
  const line = p => (SAY[p.stage] || '') + (p.stage === 'convert' && p.total ? ' ' + (p.done || 0) + ' of ' + p.total + ' pages' : p.stage === 'scan' && p.total ? ' ' + (p.done || 0) + ' of ' + p.total : '');
  const left = s => { const n = next(s); return n === 'scan' ? 'Boards and moves are not read yet.' : n === 'link' ? 'Moves are not linked yet.' : n === 'convert' ? 'The book is not converted yet.' : ''; };
  const failText = s => { s = norm(s); const e = s.err; if (!e) return ''; return (e.stage === 'convert' ? 'The conversion stopped.' : e.stage === 'scan' ? 'Reading the boards stopped.' : 'Linking the moves stopped.') + ' What is done is saved. ' + (e.stage === 'convert' ? 'Resume continues with the pages left.' : e.stage === 'scan' ? 'Boards and moves are still to do; open the book to go on.' : 'Open the book to link the moves.') + (e.msg ? ' (' + e.msg + ')' : ''); };
  const parseProgress = t => { const m = /(\d+)\s+of\s+(\d+)/.exec(String(t || '')); return m ? { done: +m[1], total: +m[2] } : null; };

  /* saved state, one record per converted book: ChessApp.store 'onestep:<id>'; a list of the unfinished ones in 'onestep:index' */
  let store = null; const st = () => store || (root.ChessApp && root.ChessApp.store) || null;
  const _store = x => { store = x; };
  const idx = () => { try { const a = st().get('onestep:index', []); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  function load(id) { try { const s = st().get('onestep:' + id, null); return s ? norm(s) : null; } catch (e) { return null; } }
  function save(id, s) {
    try {
      const S = st(); if (!S) return false; let a = idx().filter(x => x !== id);
      if (finished(s)) S.set('onestep:' + id, null); else { S.set('onestep:' + id, s); a.push(id); }   // a finished book keeps no record
      S.set('onestep:index', a); return true;
    } catch (e) { return false; }
  }
  const unfinished = () => idx().filter(id => { const s = load(id); return s && !finished(s); });
  const shelfText = id => { const s = load(id); return s && !finished(s) ? left(s) : ''; };

  /* ---------- browser part ---------- */
  const doc = root.document, active = {};
  const toast = (t, ms) => { try { root.A && A.toast && A.toast(t, ms); } catch (e) { } };
  let pill = null, poll = 0;
  function say(text, btn) {                                                                     // the one progress line; text '' removes it
    if (!doc) return; if (!text) { if (pill) pill.remove(); pill = null; clearInterval(poll); poll = 0; return; }
    if (!pill) { pill = doc.createElement('div'); pill.id = 'ospill'; pill.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:8999;display:flex;gap:10px;align-items:center;max-width:94vw;padding:6px 8px 6px 14px;border:1px solid var(--acc);border-radius:999px;background:var(--panel);color:var(--text);font-size:13px;box-shadow:0 4px 18px rgba(0,0,0,.4)'; doc.body.appendChild(pill); }
    pill.innerHTML = '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + text.replace(/[<&]/g, c => c === '<' ? '&lt;' : '&amp;') + '</span>' + (btn ? '<button class="pri" id="osgo" style="padding:2px 12px">' + btn.label + '</button>' : '') + '<button class="ib" id="osx" title="Hide" style="padding:0 8px">&#10005;</button>';
    const x = doc.getElementById('osx'); if (x) x.onclick = () => say('');
    const g = doc.getElementById('osgo'); if (g && btn) g.onclick = btn.run;
  }
  function watchScan() {                                                                        // mirrors the scan box's "N of M" into the one line
    clearInterval(poll); poll = setInterval(() => { const b = doc.getElementById('bsc'); if (!b) return; const e = b.querySelector('.small'), p = parseProgress(e && e.textContent); say(line({ stage: 'scan', done: p && p.done, total: p && p.total })); }, 1500);
  }
  function runScan(env, s0, orig, opt) {
    const id = env.book.id; active[id] = true; let s = mark(s0, 'scan', 'running'); save(id, s);
    const sv = env.save; let finalSaved = false;
    env.save = async function (pos, extra) { const r = await sv.apply(this, arguments); if (!(extra && extra.interim)) { finalSaved = true; s = mark(load(id) || s, 'scan', 'done'); save(id, s); say(line({ stage: 'link' })); } return r; };   // the last save of a scan = the boards are kept
    say(line({ stage: 'scan' })); watchScan();
    const BS = root.BookScan, ck = BS.ck && BS.ck.load ? BS.ck.load(env) : null;
    return Promise.resolve().then(() => BS.open(env, { mode: 'fast', resume: ck || undefined })).then(() => {
      if (!finalSaved) { s = stopped(load(id) || s); save(id, s); say('Reading boards paused. ' + left(s), { label: 'Go on', run: () => { say(''); runScan(env, load(id), orig); } }); }
      else { s = scanSaved(load(id) || s); save(id, s); say(''); }   // the scan box has closed and the reader reloaded: it links as it opens, so the book is finished
    }, e => { s = mark(load(id) || s, 'scan', 'failed', e && e.message || e); save(id, s); say(failText(s), { label: 'Try again', run: () => { say(''); runScan(env, load(id), orig, { force: true }); } }); })
      .finally(() => { env.save = sv; active[id] = false; clearInterval(poll); poll = 0; });
  }
  function install() {                                                                          // wrap the reader's call BookScan.pending(env) when a book opens
    const BS = root.BookScan; if (!BS || BS._onestep) return; BS._onestep = true; const orig = BS.pending;
    BS.pending = function (env) {
      let go = false, s = null; try { const id = env && env.book && env.book.id; s = id && load(id); if (s && !finished(s) && !active[id]) go = action(s); } catch (e) { }
      if (!go || go.do === 'none') { if (go && go.hold) toast('Reading this book\'s boards stopped 3 times. Use Tools > Scan diagrams.', 8000); return orig && orig.apply(this, arguments); }
      if (go.do === 'link') { save(env.book.id, mark(s, 'link', 'done')); say(''); return orig && orig.apply(this, arguments); }   // the reader linked the moves while opening
      return runScan(env, s, orig);
    };
  }
  /* pdf-convert.js calls this when the book is saved: j = the job. Returns true when this flow goes on by itself. */
  function afterSave(j, openBook) {
    try {
      const id = j && j.saved && j.saved.id; if (!id) return false;
      const o = afterConvert(null, { figs: j.res && j.res.figs, exact: !!(j.res && (j.res.kind === 'text' || j.res.positions)) }); save(id, o);
      if (finished(o)) return false;
      const run = () => { say(line({ stage: 'scan' })); Promise.resolve(openBook && openBook(id)).then(ok => { if (!ok) say('Converted. ' + left(o) + ' Open the book on the shelf.'); }); };
      const here = doc && (doc.getElementById('pcv') || (root.A && A.cur === 'library'));
      if (here) run(); else say('Converted. Reading the boards is next.', { label: 'Continue', run });
      return true;
    } catch (e) { return false; }
  }
  if (doc && root.BookScan) install(); else if (doc) doc.addEventListener('DOMContentLoaded', install);

  const api = { STAGES, MAX_TRIES, next, finished, mark, stopped, scanSaved, afterConvert, action, line, left, failText, parseProgress, load, save, unfinished, shelfText, _store, install, afterSave, say };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BookOneStep = api;
})(typeof window !== 'undefined' ? window : globalThis);
