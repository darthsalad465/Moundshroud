// Load ordered chapters from an installed book. Raw archive HTML stays in inert templates.
(function () {
  const BOOK_ORIGIN = 'https://offline-book.invalid';
  const LIMIT = 240;
  const TEXT_LIMIT = 12_000_000;
  const cache = new Map();
  const sequences = new Map();

  function wikiBook(url) {
    if (typeof url !== 'string' || !url.startsWith('/wiki/content/wikibooks_')) return null;
    try {
      const parsed = new URL(url, BOOK_ORIGIN);
      const match = /^\/wiki\/content\/(wikibooks_[\w.-]+)\/([^/]+)(?:\/.*)?$/.exec(parsed.pathname);
      if (parsed.origin !== BOOK_ORIGIN || !match || parsed.search) return null;
      const parts = parsed.pathname.split('/').slice(4).map(part => decodeURIComponent(part).replace(/ /g, '_'));
      if (parts.some(part => !part || /[:/\\\x00-\x1f]/.test(part) || part === '.' || part === '..')) return null;
      const root = '/wiki/content/' + match[1] + '/' + encodeURIComponent(parts[0]);
      return { root, url: '/wiki/content/' + match[1] + '/' + parts.map(encodeURIComponent).join('/') };
    } catch (err) { return null; }
  }

  async function page(url) {
    const data = await A.api('/api/lib/book-page', { link: url });
    if (!data?.html) return null;
    const template = document.createElement('template');
    template.innerHTML = data.html;
    return template.content;
  }

  function contents(doc, root) {
    const main = window.MoundshroudBookText.contentRoot(doc);
    const headings = [...main.querySelectorAll('h1,h2,h3,h4,h5,h6')];
    const start = headings.find(h => /^(?:table of contents|contents|chapters)$/i.test(h.textContent.trim()));
    const nav = main.querySelector('nav[aria-label="Table of contents" i],#table-of-contents,.book-toc');
    if (!start && !nav) return null;
    const after = (before, element) => !!(before.compareDocumentPosition(element) & 4);
    const end = start && headings.find(h => after(start, h) && /^(?:external links|notes and references|references|see also)$/i.test(h.textContent.trim()));
    const links = new Map();
    for (const anchor of (nav || main).querySelectorAll('a[href]')) {
      if (!nav && (!after(start, anchor) || (end && after(end, anchor)) || !anchor.closest('li,dd'))) continue;
      if (anchor.closest('table,.navbox,.mw-editsection')) continue;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#')) continue;
      let resolved;
      try { resolved = new URL(href, BOOK_ORIGIN + root); } catch (err) { continue; }
      if (resolved.origin !== BOOK_ORIGIN || resolved.search || resolved.hash) continue;
      const chapter = wikiBook(resolved.pathname);
      if (!chapter || chapter.root !== root || chapter.url === root || /\/(?:print(?:able)?[_-]?version|pdf[_-]?version)(?:\/|$)/i.test(chapter.url)) continue;
      const title = anchor.textContent.replace(/\s+/g, ' ').trim().slice(0, 180);
      if (title && !links.has(chapter.url)) links.set(chapter.url, { url: chapter.url, title });
    }
    if (!links.size) return null;
    const marker = start || nav;
    for (const anchor of main.querySelectorAll('p a[href],li a[href],dd a[href]')) {
      if (!after(anchor, marker)) continue;
      try {
        const target = new URL(anchor.getAttribute('href'), BOOK_ORIGIN + root);
        const chapter = target.origin === BOOK_ORIGIN && wikiBook(target.pathname);
        if (chapter?.root === root && chapter.url !== root) anchor.closest('p,li,dd').hidden = true;
      } catch (err) { }
    }
    const intro = window.MoundshroudBookText.readDocument(doc, marker);
    return { entries: [...links.values()], intro };
  }

  function sequence(root) {
    if (sequences.has(root)) return sequences.get(root);
    const job = page(root).then(doc => doc && contents(doc, root)).catch(() => null).then(listing => {
      if (!listing && sequences.get(root) === job) sequences.delete(root);
      return listing;
    });
    sequences.set(root, job);
    if (sequences.size > 8) sequences.delete(sequences.keys().next().value);
    return job;
  }

  async function neighbor(url, direction) {
    const book = wikiBook(url);
    if (!book || ![-1, 1].includes(direction)) return null;
    const chapters = (await sequence(book.root))?.entries || [];
    if (book.url === book.root) return direction === 1 ? chapters[0]?.url : null;
    const index = chapters.findIndex(chapter => chapter.url === book.url);
    if (index < 0) return null;
    if (index === 0 && direction === -1) return book.root;
    return chapters[index + direction]?.url || null;
  }

  async function download(root) {
    const listing = await sequence(root);
    if (!listing) return null;
    const chapters = [];
    let used = 0;
    for (let index = 0; index < Math.min(listing.entries.length, LIMIT); index += 4) {
      const group = listing.entries.slice(index, Math.min(index + 4, LIMIT));
      const batch = await Promise.all(group.map(async entry => {
        try {
          const doc = await page(entry.url);
          return { ...entry, content: doc && window.MoundshroudBookText.readDocument(doc) };
        } catch (err) { return { ...entry, content: null }; }
      }));
      for (const chapter of batch) {
        const size = chapter.content?.blocks.reduce((sum, block) => sum + block.text.length, 0) || 0;
        if (used + size > TEXT_LIMIT) return { ...listing, chapters };
        used += size;
        chapters.push(chapter);
      }
    }
    return { ...listing, chapters };
  }

  function load(book) {
    const root = wikiBook(book.url)?.root;
    if (!root) return Promise.resolve(null);
    if (!cache.has(root)) {
      const job = download(root).catch(() => null).then(result => {
        if ((!result || result.chapters.some(item => !item.content)) && cache.get(root) === job) cache.delete(root);
        return result;
      });
      cache.set(root, job);
      if (cache.size > 2) cache.delete(cache.keys().next().value);
    }
    return cache.get(root);
  }

  function join(book, current, corpus) {
    const active = wikiBook(book.url);
    if (!active) return { ...current, scope: 'document' };
    const currentIndex = active.url === active.root ? -1 : corpus?.entries.findIndex(entry => entry.url === active.url);
    if (!corpus || (active.url !== active.root && (currentIndex == null || currentIndex < 0))) return { ...current, scope: 'page' };
    let length = 0, seen = 0, hasLater = current.blocks.some(block => block.read < block.text.length);
    const pages = [];
    const prepend = (blocks, url, label, part, read) => {
      const stamped = blocks.map(block => ({ ...block, url, part, chapter: block.chapter || label,
        read: read == null ? block.read : read ? block.text.length : 0 }));
      pages.push(...stamped);
      for (const block of stamped) { length += block.text.length; seen += block.read; }
    };
    if (currentIndex === -1) {
      const introLength = corpus.intro?.blocks.reduce((sum, block) => sum + block.text.length, 0) || 0;
      // The cover may list unread chapter titles. Use only the matching introduction.
      const liveIntro = current.blocks.slice(0, corpus.intro?.blocks.length || 0);
      if (introLength && liveIntro.every((block, i) => block.text === corpus.intro.blocks[i].text)) prepend(liveIntro, active.root, 'Introduction', 0, null);
    } else if (corpus.intro?.blocks.length) {
      prepend(corpus.intro.blocks, active.root, 'Introduction', 0, true);
    }
    for (const [i, entry] of corpus.entries.entries()) {
      if (i === currentIndex) prepend(current.blocks, entry.url, entry.title, i + 1, null);
      else {
        const indexed = corpus.chapters[i]?.content;
        if (indexed) prepend(indexed.blocks, entry.url, entry.title, i + 1, i < currentIndex);
      }
      if (i > currentIndex) hasLater = true;
    }
    const complete = current.complete && corpus.chapters.length === corpus.entries.length && corpus.chapters.every(chapter => chapter.content?.complete);
    return { ...current, scope: 'book', blocks: pages, percent: complete && length ? Math.floor(seen * 100 / length) : current.percent, complete,
      hasLater, currentPart: currentIndex + 1, parts: corpus.entries.length, indexed: corpus.chapters.filter(chapter => chapter.content).length };
  }

  A.bookIndex = { wikiBook, load, join, neighbor };
})();
