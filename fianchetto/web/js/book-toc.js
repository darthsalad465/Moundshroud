// Table of contents for an open HTML or EPUB book: a "Contents" button in the book page that lists its chapters as jump links. Offline, no AI.
//   BookToc.tree(list)        [{ l: level, t: text, id }] -> nested [{ t, id, kids: [] }]   (pure, tested by tools/book-toc-test.js)
//   BookToc.fromHeadings(doc) the page's h1-h4 -> flat list (gives a heading an id if it has none)
//   BookToc.tidy(list)        drops junk headings (OCR books) and joins 'CHAPTER 1' to its title (pure, tested)
//   BookToc.ranks(list)       converted books put every heading on one level: the deepest level is re-ranked Part > Chapter > other, so chapters nest (pure, tested)
//   BookToc.attach(doc)       adds the button and list; an EPUB's own contents (nav / NCX, saved by EpubBook as #bktoc) beat the headings
(() => {
  const clean = s => String(s || '').replace(/\s+/g, ' ').trim();

  function tree(list) {
    const items = (list || []).map(x => ({ l: +x.l || 1, t: clean(x.t).slice(0, 120), id: x.id })).filter(x => x.t && x.id);
    const root = { kids: [] }, stack = [{ l: 0, node: root }];
    for (const x of items) {
      while (stack.length > 1 && stack[stack.length - 1].l >= x.l) stack.pop();
      const node = { t: x.t, id: x.id, kids: [] };
      stack[stack.length - 1].node.kids.push(node); stack.push({ l: x.l, node });
    }
    // one lone top entry (the book's title) holding everything: show its children instead
    return root.kids.length === 1 && root.kids[0].kids.length > 1 ? root.kids[0].kids : root.kids;
  }

  /* headings from a scanned (OCR) book hold junk: cover and title-page lines, box labels repeated all through ("USEFUL ADVICE", "SOLUTION 3"), board letters,
     lines from the book's own contents page ("Part Four / ... 89"), scraps of text. This keeps the real chapters, and joins "CHAPTER 1" to the title under it. Works for any book. */
  const LABEL = /^(chapter|part|book|lesson|section)\b[\s.:\u2014\u2013-]*[\w&]{1,10}\.?$/i;
  const START = /^(contents|table of contents|list of contents|preface|foreword|introduction|acknowledg|chapter|part)\b/i;
  const words = t => t.split(/\s+/).filter(Boolean);
  const COMMON = /^(a|i|of|to|in|on|at|by|vs|or|an|and|the|for|no|is|it|as|be|do|so|up|my|we|he|me|us|if|go|[ivxlc]+|\d+(st|nd|rd|th)?)$/i;
  function junk(t, seen) {
    const ch = t.replace(/\s/g, ''), letters = (t.match(/\p{L}/gu) || []).length, w = words(t);
    if (!letters || letters / ch.length < 0.6) return true;                                  // mostly marks and numbers
    if (/^[^\p{L}\p{N}\u201c"\u2018']/u.test(t) || /^[\u201c"\u2018\u2019']\s/.test(t)) return true;   // starts with a stray mark: "% GABE", "| SOLUTION"
    if (/project gutenberg/i.test(t)) return true;                                          // Gutenberg's own title and licence
    let short = 0; for (const x of w) { if (x.length <= 2) short++; else break; } if (short >= 4) return true;   // "a b cc de ... Force field": the board's letters
    if (w.length >= 3 && /\s\d{1,3}$/.test(t) && !/(chapter|part|lesson|game|section)\s*\d{1,3}$/i.test(t)) return true;                                  // ends with a page number: a line of the contents page
    if (/^\p{Ll}/u.test(t) || /[|\[\]{}]/.test(t) || /^\p{L}[,.]\s/u.test(t)) return true;  // titles do not start with a small letter or hold | [ ]
    const scraps = w.filter(x => { const y = x.replace(/[^\p{L}\p{N}]/gu, ''); return y.length > 0 && y.length <= 2 && !COMMON.test(y); }).length, up = (t.match(/\p{Lu}/gu) || []).length / letters;
    if (scraps >= 2 || (up > 0.6 && scraps >= 1) || letters < 4) return true;               // "EE SHES ISU Ec NR", "RULE 0 7 man Cu": scraps of a scan
    if (seen) { const long = w.map(x => x.replace(/[^\p{L}]/gu, '').toLowerCase()).filter(x => x.length >= 4); if (long.length && long.filter(x => (seen[x] || 0) >= 2).length / long.length < 0.5) return true; }   // its words are not used anywhere else in the book
    if (w.length >= 8 && w.filter(x => /^\p{Ll}/u.test(x)).length / w.length > 0.5) return true;   // a sentence, not a title
    return false;
  }
  function tidy(list, text) {
    const seen = {}; if (text) for (const x of String(text).toLowerCase().match(/\p{L}{4,}/gu) || []) seen[x] = (seen[x] || 0) + 1;   // word counts of the whole book
    const J = t => junk(t, text ? seen : null);
    let L = (list || []).map(x => Object.assign({}, x, { t: clean(x.t) })).filter(x => x.t);
    const s = L.findIndex(x => START.test(x.t)); if (s > 1 && s <= 14) L = [L[0]].concat(L.slice(s));   // cover and title page: keep only the first heading (the title)
    L = L.filter(x => !/^(table of |list of )?contents$/i.test(x.t));                        // the book's own contents page: this list replaces it
    const out = [];
    for (let i = 0; i < L.length; i++) {
      const x = L[i], nx = L[i + 1];
      if (LABEL.test(x.t) && nx && !LABEL.test(nx.t) && !/^(chapter|part|book|lesson|section)\b/i.test(nx.t) && !J(nx.t) && (+nx.l || 1) >= (+x.l || 1)) { out.push(Object.assign({}, x, { t: x.t + ': ' + nx.t })); i++; continue; }   // "CHAPTER 1" + "BASIC PRINCIPLES"
      if ((i === 0 && !/project gutenberg/i.test(x.t)) || LABEL.test(x.t) || !J(x.t)) out.push(x);                             // the first heading is the book's title
    }
    const key = t => { const k = t.toLowerCase().replace(/[^a-z0-9]/g, ''); return t === t.toUpperCase() && words(t).length <= 3 ? k.replace(/\d/g, '').slice(0, 4) : k; }, n = {};   // short capital labels by their start: TEST, TESTS, TESTO
    out.forEach(x => { if (!LABEL.test(x.t)) n[key(x.t)] = (n[key(x.t)] || 0) + 1; });
    return out.filter(x => LABEL.test(x.t) || !key(x.t) || n[key(x.t)] < 3);                 // a heading seen 3+ times is a box label, not a chapter
  }

  function ranks(list) {
    const L = list || [], m = Math.max(0, ...L.map(x => +x.l || 1)), CH = /\b(chapter|lesson)\b/i, PT = /^(part|book)\b/i;
    const deep = L.filter(x => (+x.l || 1) === m);
    if (!deep.some(x => CH.test(x.t) || PT.test(x.t))) return L;                            // no Part/Chapter labels at the deepest level: keep the book's levels
    const parts = deep.some(x => PT.test(x.t) && !CH.test(x.t));
    return L.map(x => (+x.l || 1) !== m ? x : Object.assign({}, x, { l: m + (CH.test(x.t) ? (parts ? 1 : 0) : PT.test(x.t) ? 0 : parts ? 2 : 1) }));   // Part > Chapter > other
  }

  function fromHeadings(doc) {
    const out = []; let n = 0;
    doc.querySelectorAll('h1,h2,h3,h4').forEach(h => {
      if (h.closest('#bktocbox,#pg-header,#pg-footer,.pg-boilerplate')) return;     // Project Gutenberg's own header/footer (the reader hides them)
      const t = clean(h.textContent); if (!t) return;
      if (!h.id) h.id = 'bktoc' + (n++);
      out.push({ l: +h.tagName[1], t, id: h.id });
    });
    return out;
  }

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const link = n => '<a href="#' + esc(n.id) + '" data-toc="' + esc(n.id) + '">' + esc(n.t) + '</a>';
  const html = nodes => '<ul>' + nodes.map(n => '<li>' + (n.kids.length ? '<details><summary>' + link(n) + '</summary>' + html(n.kids) + '</details>' : link(n)) + '</li>').join('') + '</ul>';   // a chapter with sub-entries folds: the arrow opens it, the name jumps
  const CSS = '#bktocbox{position:fixed;top:8px;right:8px;z-index:50;font:14px/1.4 system-ui,sans-serif;max-width:min(360px,80vw)}' +
    '#bktocbox>summary{cursor:pointer;list-style:none;padding:4px 10px;border:1px solid #889;border-radius:8px;background:#fff;color:#223;text-align:right;opacity:.85}' +
    '#bktocbox[open]>summary{opacity:1}#bktocbox>div{margin-top:4px;max-height:75vh;overflow:auto;background:#fff;border:1px solid #ccd;border-radius:8px;padding:6px 10px;box-shadow:0 4px 14px rgba(0,0,0,.15)}' +
    '#bktocbox ul{margin:0;padding-left:14px}#bktocbox>div>ul{padding-left:0}#bktocbox li{list-style:none;margin:2px 0}#bktocbox a{color:#1a5fb4;text-decoration:none}#bktocbox a:hover{text-decoration:underline}' +
    '#bktocbox li>details>summary{cursor:pointer;list-style:none}#bktocbox li>details>summary::-webkit-details-marker{display:none}#bktocbox li>details>summary::before{content:"\\25B8  ";color:#889}#bktocbox li>details[open]>summary::before{content:"\\25BE  "}#bktocbox li>a{margin-left:1em}';

  function attach(doc) {
    if (!doc || !doc.body || doc.getElementById('bktocbox')) return;
    let list = null; const own = doc.getElementById('bktoc');
    if (own) { try { list = JSON.parse(own.textContent); } catch (e) { } }
    let nodes = tree(ranks(list && list.length > 1 ? list : tidy(fromHeadings(doc), Array.from(doc.body.querySelectorAll('p,li,td,blockquote')).map(e => e.textContent).join(' '))));   // a book's own contents list is trusted as it is; word counts come from the text only, not the headings
    if (nodes.length < 2 && !(nodes[0] && nodes[0].kids.length)) return;   // nothing worth listing
    const st = doc.createElement('style'); st.textContent = CSS; doc.head.appendChild(st);
    const box = doc.createElement('details'); box.id = 'bktocbox';
    box.innerHTML = '<summary title="Jump to a chapter">&#9776; Contents</summary><div>' + html(nodes) + '</div>';
    box.addEventListener('click', e => {
      const a = e.target.closest('a[data-toc]'); if (!a) return; e.preventDefault();
      const id = a.dataset.toc, el = doc.getElementById(id) || doc.getElementById(id.replace(/^c(\d+)_.*$/, 'ch$1'));   // an EPUB page rebuilt from a scan loses its inner ids: go to its chapter
      if (el) el.scrollIntoView({ block: 'start' });
      box.open = false;
    });
    doc.body.appendChild(box);
  }

  const api = { tree, tidy, ranks, junk, fromHeadings, attach };
  if (typeof module !== 'undefined') module.exports = api; else window.BookToc = api;
})();
