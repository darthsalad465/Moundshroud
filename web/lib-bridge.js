// Runs inside every offline library page (Wikipedia, Stack Exchange, books...). Library pages are served from their own
// address, separate from Moundshroud's, so a script inside a page cannot reach your data or the app. This small
// helper is the only link: it tells the Moundshroud window what it needs (the address, the title, where you are,
// a link under the pointer, a shortcut you pressed) and does what the window asks to this page only (dark styling,
// zoom, find, print, scroll to a bookmark, hand over the text). It answers nothing else and nobody else.
// The main window also loads this extractor for HTML books served from its own origin.
window.MoundshroudBookText = (() => {
  const normalize = text => text.replace(/\s+/g, ' ').trim();
  const selector = 'h1,h2,h3,h4,h5,h6,p,li,pre,blockquote,dt,dd,.verse';
  const skip = 'nav,script,style,[hidden],.pg-boilerplate,#pg-header,#pg-footer,.mw-editsection,.toc,.navbox,.navigation-not-searchable,[role="navigation"]';
  const contentRoot = container => container.querySelector('main article, #mw-content-text .mw-parser-output, main, article') || container.body || container;

  function locate(blocks) {
    let hash = 2166136261, length = 0, offset = 0;
    for (const block of blocks) {
      for (let i = 0; i < block.text.length; i++) hash = Math.imul(hash ^ block.text.charCodeAt(i), 16777619);
      hash = Math.imul(hash ^ 10, 16777619);
      length += block.text.length;
      offset += block.read;
    }
    return { key: (hash >>> 0).toString(36) + ':' + length, offset };
  }

  function resume(snapshot, saved) {
    if (!snapshot || !saved || snapshot.place.key !== saved.key || !Number.isSafeInteger(saved.offset) || saved.offset < 0) return null;
    let left = saved.offset, length = 0, last;
    for (const block of snapshot.blocks) {
      block.read = Math.min(left, block.text.length);
      left -= block.read;
      length += block.text.length;
      if (block.read) last = block;
    }
    if (left) return null;
    return { ...snapshot, place: saved, percent: Math.floor(saved.offset * 100 / length), chapter: last?.heading ? last.text.slice(0, last.read).slice(0, 140) : last?.chapter || '', anchor: last?.text.slice(0, last.read).slice(-100) || '' };
  }

  function beforeLine(node, range, bottom) {
    let low = 0, high = node.length;
    range.setStart(node, 0);
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      range.setEnd(node, mid);
      if (range.getBoundingClientRect().bottom <= bottom) low = mid;
      else high = mid - 1;
    }
    return node.data.slice(0, low).replace(/\S+$/, '');
  }

  function extract(root, w, stopAt, useSelection) {
    const d = root.ownerDocument;
    const selection = useSelection && w?.getSelection();
    const selected = selection?.rangeCount && !selection.isCollapsed ? selection.getRangeAt(0) : null;
    const pinned = selected && root.contains(selected.endContainer);
    const range = d.createRange();
    let used = 0, chapter = '', complete = true;
    const blocks = [];
    const candidates = root.querySelectorAll(selector);
    const elements = candidates.length ? candidates : w ? [root] : [];
    for (const element of elements) {
      if (stopAt && (element === stopAt || (stopAt.compareDocumentPosition(element) & 4))) break;
      if (element.closest(skip) || element.querySelector(selector) || (w && !element.getClientRects().length)) continue;
      const walker = d.createTreeWalker(element, 4);
      const full = [], past = [];
      let node;
      while ((node = walker.nextNode())) {
        if (!node.data.length || node.parentElement.closest(skip)) continue;
        if (!w) { full.push(node.data); continue; }
        range.selectNodeContents(node);
        const rect = range.getBoundingClientRect();
        if (!rect.height && node.data.trim()) continue;
        full.push(node.data);
        if (pinned) {
          if (node === selected.endContainer) past.push(node.data.slice(0, selected.endOffset));
          else if (selected.comparePoint(node, node.length) <= 0) past.push(node.data);
        } else if (rect.bottom <= w.innerHeight - 6) past.push(node.data);
        else if (rect.top < w.innerHeight - 6) past.push(beforeLine(node, range, w.innerHeight - 6));
      }
      const text = normalize(full.join(''));
      if (!text) continue;
      if (used + text.length > 6_000_000 || blocks.length >= 18_000) { complete = false; break; }
      const seenText = normalize(past.join(''));
      const read = text.startsWith(seenText) ? seenText.length : 0;
      const heading = /^H[1-6]$/.test(element.tagName);
      if (heading) chapter = text.slice(0, 140);
      blocks.push({ text, read, chapter, heading });
      used += text.length;
    }
    // A later visible element can never advance past a gap in the marked prefix.
    let ended = false, total = 0, readCount = 0;
    for (const [i, block] of blocks.entries()) {
      if (ended) block.read = 0;
      if (block.read < block.text.length) ended = true;
      if (block.read) readCount = i + 1;
      total += block.read;
    }
    if (!blocks.length) return null;
    const last = blocks[readCount - 1];
    return { blocks, complete, place: locate(blocks), percent: used ? Math.floor(total * 100 / used) : 0,
      chapter: last?.heading ? last.text.slice(0, last.read).slice(0, 140) : last?.chapter || '', anchor: last?.text.slice(0, last.read).slice(-100) || '', selected: !!pinned };
  }
  function capture(w, useSelection = true) {
    if (!w?.document.body || w.innerHeight <= 0) return null;
    return extract(contentRoot(w.document), w, null, useSelection);
  }

  function turnPage(w, direction) {
    const doc = w?.document;
    if (!doc?.body || w.innerHeight <= 0) return null;
    const scroller = doc.scrollingElement || doc.documentElement;
    const stride = Math.max(1, w.innerHeight - 30);
    const limit = Math.max(0, scroller.scrollHeight - w.innerHeight);
    let y = Math.max(0, Math.min(limit, scroller.scrollTop));
    const edge = 2;
    const atBoundary = direction === 1 && y >= limit - edge || direction === -1 && y <= edge;
    if (!atBoundary && direction) {
      const target = direction === 'last' ? limit : direction === 1
        ? Math.min(limit, (Math.floor((y + edge) / stride) + 1) * stride)
        : Math.max(0, (Math.ceil((y - edge) / stride) - 1) * stride);
      w.scrollTo({ top: target, behavior: 'instant' });
      y = Math.max(0, Math.min(limit, scroller.scrollTop));
    }
    const pages = Math.ceil(limit / stride) + 1;
    const page = y >= limit - edge ? pages : Math.min(pages, Math.floor((y + edge) / stride) + 1);
    return { page, pages, atStart: y <= edge, atEnd: y >= limit - edge, atBoundary };
  }

  const readDocument = (container, stopAt) => extract(contentRoot(container), null, stopAt);

  function selection(w) {
    const doc = w?.document, chosen = w?.getSelection();
    if (!doc?.body || !chosen?.rangeCount || chosen.isCollapsed) return null;
    const range = chosen.getRangeAt(0);
    if (!contentRoot(doc).contains(range.commonAncestorContainer)) return null;
    const text = String(chosen).trim();
    if (!text) return null;
    const begin = range.cloneRange();
    begin.collapse(true);
    const box = begin.getBoundingClientRect();
    const max = Math.max(1, doc.documentElement.scrollHeight - w.innerHeight);
    const first = range.startContainer;
    const end = first === range.endContainer ? range.endOffset : undefined;
    const q = (first.nodeType === 3 ? first.data.slice(range.startOffset, end).trim() : '').slice(0, 120) || text.slice(0, 120);
    return { text: text.slice(0, 500001), spot: { q, p: Math.min(1, Math.max(0, (box.top + w.scrollY) / max)), quote: true } };
  }

  function goToQuote(w, spot) {
    const doc = w.document, root = contentRoot(doc);
    if (!spot?.quote || !spot.q || !root) return false;
    const max = Math.max(1, doc.documentElement.scrollHeight - w.innerHeight);
    const needle = String(spot.q).toLowerCase();
    const walker = doc.createTreeWalker(root, 4);
    let node, best, distance = Infinity, visits = 0;
    while ((node = walker.nextNode()) && visits++ < 15000) {
      if (node.parentElement?.closest(skip)) continue;
      const hay = node.data.toLowerCase();
      for (let index = hay.indexOf(needle); index >= 0; index = hay.indexOf(needle, index + needle.length)) {
        const range = doc.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + needle.length);
        const top = range.getBoundingClientRect().top + w.scrollY;
        const delta = Math.abs(top / max - spot.p);
        if (delta < distance) { best = { range, top }; distance = delta; }
      }
    }
    if (!best) return false;
    w.scrollTo(0, Math.max(0, best.top - w.innerHeight / 3));
    const chosen = w.getSelection();
    chosen?.removeAllRanges();
    chosen?.addRange(best.range);
    return true;
  }

  return { capture, resume, turnPage, readDocument, contentRoot, selection, goToQuote };
})();

(() => {
  const me = document.currentScript, APP = me && me.dataset.app;
  if (!APP || window.parent === window) return;
  const send = o => { try { window.parent.postMessage(Object.assign({ lf: 1 }, o), APP); } catch (e) { } };
  const norm = s => String(s || '').replace(/\s+/g, ' ').trim();
  const here = () => location.pathname + location.search;
  let bookPaging = false;

  /* where the reader is: fraction scrolled, and a few words at the top of the screen (bookmarks find the spot by these) */
  function snap() {
    const de = document.documentElement, w = window, max = Math.max(1, de.scrollHeight - w.innerHeight), y = w.scrollY || de.scrollTop || 0;
    let q = ''; for (const yy of [60, 100, 160, 240]) { let el = document.elementFromPoint(Math.min(240, Math.max(20, w.innerWidth / 2)), yy); let n = 0; while (el && el !== document.body && norm(el.textContent).length > 400 && el.firstElementChild && n++ < 4) { const c = document.elementFromPoint(Math.min(240, Math.max(20, w.innerWidth / 2)), yy + 1); if (c === el) break; el = c; } const tx = norm(el && el.textContent); if (tx.length > 12) { q = tx.slice(0, 90); break; } }
    const spot = { p: Math.min(1, y / max), y: Math.round(y), q };
    if (bookPaging) spot.pages = window.MoundshroudBookText.turnPage(w, 0);
    return spot;
  }
  function restore(s) {
    let found = false;
    const apply = () => {
      if (found) return;
      if (s.quote && window.MoundshroudBookText.goToQuote(window, s)) { found = true; return; }
      const de = document.documentElement, w = window, max = Math.max(1, de.scrollHeight - w.innerHeight); let target = null;
      const key = norm(s.q).slice(0, 40).toLowerCase();
      if (key.length >= 12) { const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n, seen = 0, best = null, bd = 1e9; while ((n = tw.nextNode()) && seen++ < 6000) { const t = norm(n.nodeValue).toLowerCase(); if (t.length < 6) continue; if (t.includes(key) || (key.includes(t) && t.length > 20)) { const r = document.createRange(); r.selectNodeContents(n); const top = r.getBoundingClientRect().top + (w.scrollY || de.scrollTop || 0), dist = Math.abs(top / max - (s.p || 0)); if (dist < bd) { bd = dist; best = top; } } } if (best !== null && bd < .2) target = best - 60; }
      if (target === null) target = typeof s.y === 'number' && !s.p ? s.y : (s.p || 0) * max;
      w.scrollTo(0, Math.max(0, target));
    };
    [30, 400, 1400].forEach(ms => setTimeout(apply, ms));     // the page may still be growing (images, long book pages)
  }

  /* commands from the Moundshroud window: only these, only from it */
  addEventListener('message', e => {
    if (e.source !== window.parent || e.origin !== APP) return; const m = e.data || {}; if (!m.lf || !m.cmd) return;
    let r = null;
    try {
      if (m.cmd === 'css') { let st = document.getElementById('lfcss'); if (!st) { st = document.createElement('style'); st.id = 'lfcss'; (document.head || document.documentElement).appendChild(st); } st.textContent = String(m.css || ''); }
      else if (m.cmd === 'zoom') document.documentElement.style.zoom = +m.z || 1;
      else if (m.cmd === 'restore') restore(m.s || {});
      else if (m.cmd === 'scrollTo') window.scrollTo(0, +m.y || 0);
      else if (m.cmd === 'text') r = (document.body ? document.body.innerText : '').trim().slice(0, 200000);
      else if (m.cmd === 'bookText') r = { url: here(), content: window.MoundshroudBookText.capture(window, m.selection !== false), spot: snap() };
      else if (m.cmd === 'selection') {
        const picked = window.MoundshroudBookText.selection(window);
        if (picked) r = { ...picked, url: here(), title: document.title || '' };
      }
      else if (m.cmd === 'bookPage') {
        bookPaging = true;
        const direction = [-1, 1, 'last'].includes(m.direction) ? m.direction : 0;
        r = window.MoundshroudBookText.turnPage(window, direction);
      }
      else if (m.cmd === 'find') { const q = String(m.q || ''); const n = q ? (document.body.innerText.toLowerCase().split(q.toLowerCase()).length - 1) : 0; if (n) window.find(q, false, !!m.back, true, false, false, false); r = n; }
      else if (m.cmd === 'clearFind') { const s = getSelection(); if (s) s.removeAllRanges(); }
      else if (m.cmd === 'print') { window.focus(); window.print(); }
      else if (m.cmd === 'reload') location.reload();
      else if (m.cmd === 'stop') window.stop();
      else if (m.cmd === 'snap') r = snap();
      else if (m.cmd === 'focus') window.focus();
      else if (m.cmd === 'source') r = '<!DOCTYPE html>\n' + document.documentElement.outerHTML.slice(0, 600000);
    } catch (x) { r = null; }
    if (m.id) send({ ev: 'reply', id: m.id, r });
  });

  /* telling the window what happened */
  const loaded = () => send({ ev: 'load', url: here(), title: document.title || '' });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loaded); else loaded();
  addEventListener('load', () => send({ ev: 'ready', url: here(), title: document.title || '', s: snap() }));
  let st = 0; addEventListener('scroll', () => { clearTimeout(st); st = setTimeout(() => send({ ev: 'scroll', s: snap() }), 250); }, { passive: true });
  document.addEventListener('mouseover', e => { const a = e.target.closest && e.target.closest('a[href]'); if (!a) return send({ ev: 'hover', h: '' }); let h = ''; try { const l = new URL(a.href, location.href); h = l.origin === location.origin && /^\/wiki\//.test(l.pathname) ? (norm(a.textContent).slice(0, 70) || decodeURIComponent(l.pathname.split('/').pop())) : l.href; } catch (x) { h = a.getAttribute('href') || ''; } send({ ev: 'hover', h }); });
  document.addEventListener('mouseout', () => send({ ev: 'hover', h: '' }));
  /* right-click belongs to the Moundshroud window again: the page's own browser menu is replaced by the app menu,
     which can offer View page source (the page hands over its own HTML), copy link, find, print and the rest */
  document.addEventListener('contextmenu', e => {
    const a = e.target.closest && e.target.closest('a[href]');
    let link = ''; if (a) { try { link = new URL(a.href, location.href).href; } catch (x) { } }
    e.preventDefault();
    const picked = window.MoundshroudBookText.selection(window);
    send({ ev: 'ctx', x: e.clientX, y: e.clientY, sel: String(getSelection() || '').trim().slice(0, 600), picked, link, url: here(), title: document.title || '' });
  }, true);
  document.addEventListener('mouseup', e => { if (e.button === 3) { e.preventDefault(); send({ ev: 'back' }); } else if (e.button === 4) { e.preventDefault(); send({ ev: 'fwd' }); } else { const s = String(getSelection() || '').trim(); if (s.length > 2 && s.length < 600) send({ ev: 'sel', t: s }); } });
  const newTab = (e, a) => { try { const l = new URL(a.href, location.href); if (l.origin === location.origin && /^\/wiki\//.test(l.pathname)) { e.preventDefault(); send({ ev: 'newtab', url: l.pathname + l.search, title: norm(a.textContent).slice(0, 40) }); } } catch (x) { } };
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); if (a && (e.ctrlKey || e.metaKey)) newTab(e, a); });
  document.addEventListener('auxclick', e => { if (e.button !== 1) return; const a = e.target.closest && e.target.closest('a[href]'); if (a) newTab(e, a); });
  /* shortcuts belong to the window (tabs, find, zoom, back...), so they are passed on instead of acting on the page */
  document.addEventListener('keydown', e => {
    const c = e.ctrlKey || e.metaKey, k = e.key || '';
    if (bookPaging && !c && !e.altKey && !e.shiftKey && /^(PageUp|PageDown)$/.test(k) && !e.target.closest?.('input,textarea,select,[contenteditable]')) {
      e.preventDefault(); send({ ev: 'key', key: k }); return;
    }
    const ours = (c && /^(t|w|l|f|d|r|h|p|k|n|u|=|\+|-|0|tab)$/i.test(k)) || (c && e.shiftKey && /^b$/i.test(k)) || (e.altKey && /^(ArrowLeft|ArrowRight|Home)$/.test(k)) || k === 'F5' || k === 'F1' || k === 'F9' || k === 'Escape';
    if (!ours) return; e.preventDefault();
    send({ ev: 'key', key: k, code: e.code, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey, shiftKey: e.shiftKey });
  }, true);
})();
