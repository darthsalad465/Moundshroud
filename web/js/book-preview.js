// A shared, on-demand preview for Library shelf cards.
(() => {
  const esc = value => String(value ?? '').replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);
  const cache = new Map();
  let panel, current, showTimer, hideTimer, restoringFocus = false;

  function ensure() {
    if (panel) return;
    panel = document.createElement('section');
    panel.id = 'library-book-preview';
    panel.className = 'lp-preview';
    panel.hidden = true;
    panel.setAttribute('aria-labelledby', 'lp-preview-title');
    panel.innerHTML = '<header><div><h2 id="lp-preview-title"></h2><p class="lp-byline"></p></div><button type="button" class="lp-dismiss" aria-label="Close book details">×</button></header>' +
      '<dl class="lp-facts"></dl><div class="lp-description" aria-live="polite"></div><div class="lp-actions"><button type="button" class="ly-primary"></button></div>';
    document.body.append(panel);
    panel.querySelector('.lp-dismiss').onclick = () => close(true);
    panel.querySelector('.lp-actions button').onclick = () => {
      const book = current?.book;
      const resume = current?.resume;
      close();
      book?.open(resume);
    };
    panel.addEventListener('pointerenter', () => clearTimeout(hideTimer));
    panel.addEventListener('pointerleave', event => { if (!current?.card.contains(event.relatedTarget)) laterClose(); });
    panel.addEventListener('focusout', event => { if (!panel.contains(event.relatedTarget) && !current?.card.contains(event.relatedTarget)) laterClose(); });
    document.addEventListener('pointerdown', event => {
      if (current && !panel.contains(event.target) && !current.card.contains(event.target)) close();
    }, true);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && current) { event.preventDefault(); event.stopPropagation(); close(current.pinned); }
    }, true);
    window.addEventListener('resize', position);
  }

  function position() {
    if (!current) return;
    if (!current.card.isConnected) return close();
    const area = current.card.getBoundingClientRect();
    const { width, height } = panel.getBoundingClientRect();
    const gap = 9;
    let left = area.right + gap;
    if (left + width > window.innerWidth - gap) left = area.left - width - gap;
    if (left < gap) left = Math.max(gap, Math.min(area.left, window.innerWidth - width - gap));
    const top = Math.max(gap, Math.min(area.top + 4, window.innerHeight - height - gap));
    panel.style.left = left + 'px';
    panel.style.top = top + 'px';
  }

  function close(restore = false) {
    clearTimeout(showTimer); clearTimeout(hideTimer);
    const button = current?.card.querySelector('[data-book-details]');
    button?.setAttribute('aria-expanded', 'false');
    current = null;
    if (panel) panel.hidden = true;
    if (restore && button?.isConnected) { restoringFocus = true; button.focus(); restoringFocus = false; }
  }

  function laterClose() {
    clearTimeout(showTimer); clearTimeout(hideTimer);
    if (!current?.pinned) hideTimer = setTimeout(() => close(), 200);
  }

  function fetchDetails(book) {
    if (cache.has(book.url)) return cache.get(book.url);
    const promise = A.api('/api/lib/book-preview', { link: book.url, title: book.title, author: book.author || '' }).catch(() => null).then(result => {
      if ((!result || result.error) && cache.get(book.url) === promise) cache.delete(book.url);
      return result;
    });
    cache.set(book.url, promise);
    if (cache.size > 80) cache.delete(cache.keys().next().value);
    return promise;
  }

  function facts(book, info, resume, full = false) {
    const language = value => ({ en: 'English', fr: 'French', de: 'German', es: 'Spanish', it: 'Italian', la: 'Latin', grc: 'Ancient Greek', ru: 'Russian', pt: 'Portuguese' })[value] || value;
    const data = [
      ['First published', info?.published], ['Composed', info?.composed], ['Edition year', book.year], ['Ebook release', info?.ebookDate], ['Ebook updated', info?.ebookUpdated],
      ['Genre', info?.genre], ['Category', info?.genre?.toLowerCase() === book.category?.toLowerCase() ? '' : book.category],
      ['Edition language', language(info?.language)], ['Translated by', info?.translator], ['Level', book.level],
    ];
    if (full) data.push(
      ['Original title', info?.originalTitle], ['Original language', language(info?.originalLanguage)], ['Publisher (work record)', info?.originalPublisher],
      ['Publication place', info?.publicationPlace], ['Edition publisher', info?.editionPublisher], ['Edited by', info?.editor], ['Illustrated by', info?.illustrator],
      ['Series', info?.series], ['Pages (reference edition)', info?.originalPages], ['Project Gutenberg ID', info?.gutenbergId], ['Rights', info?.rights],
      ['Subjects', Array.isArray(info?.subjects) ? info.subjects.join(' · ') : ''],
    );
    data.push(['Length', book.words > 0 ? Number(book.words).toLocaleString() + ' words' : ''], ['Saved position', resume ? Math.round(resume.p * 100) + '% through this page' : '']);
    return data.filter(([, value]) => value);
  }

  function draw(entry, info, waiting = false) {
    if (entry !== current) return;
    const { book, resume } = entry;
    panel.querySelector('h2').textContent = book.title;
    const author = info?.author || book.author || info?.workAuthor;
    panel.querySelector('.lp-byline').textContent = [author ? 'By ' + author : '', book.shelf].filter(Boolean).join(' · ');
    panel.querySelector('.lp-facts').innerHTML = facts(book, info, resume).map(([label, value]) => '<div><dt>' + esc(label) + '</dt><dd>' + esc(value) + '</dd></div>').join('');
    const blurb = book.blurb || info?.blurb;
    const source = info?.sourceUrl && /^\/wiki\/content\/wikipedia_[\w.-]+\//.test(info.sourceUrl) && A.library?.read;
    panel.querySelector('.lp-description').innerHTML = blurb ? '<h3>' + esc(book.blurbLabel || info?.label || 'About the book') + '</h3><p>' + esc(blurb) + '</p>' +
      (info?.source ? (source ? '<button type="button" class="lp-source">' + esc(info.source) + ' ↗</button>' : '<small>' + esc(info.source) + '</small>') : '') :
      '<p class="lp-muted">' + (waiting ? 'Looking up a preview…' : 'No description is available for this edition.') + '</p>';
    const sourceButton = panel.querySelector('.lp-source');
    if (sourceButton) sourceButton.onclick = () => { close(); A.library.read(info.sourceUrl, book.title); };
    panel.querySelector('.lp-actions button').textContent = resume ? 'Continue reading' : 'Open book';
    position();
  }

  function show(card, book, pin) {
    if (!book || !card.isConnected) return;
    ensure();
    if (current?.card === card) {
      if (pin) { current.pinned = true; panel.querySelector('.lp-actions button').focus(); }
      return;
    }
    close();
    const spot = A.bm?.lastPos?.(book.url);
    const resume = Number.isFinite(spot?.p) && spot.p > 0 ? spot : null;
    const entry = current = { card, book, resume, pinned: pin };
    card.querySelector('[data-book-details]')?.setAttribute('aria-expanded', 'true');
    panel.hidden = false;
    const lookup = book.lookup && !book.blurb;
    draw(entry, null, lookup);
    if (pin) panel.querySelector('.lp-actions button').focus();
    if (lookup) fetchDetails(book).then(info => draw(entry, info));
  }

  function attach(container, selector, getBook) {
    container.addEventListener('pointerover', event => {
      const card = event.target.closest(selector);
      if (event.pointerType !== 'mouse' || !card) return;
      clearTimeout(hideTimer);
      if (card.contains(event.relatedTarget) || current?.pinned) return;
      clearTimeout(showTimer);
      showTimer = setTimeout(() => show(card, getBook(card), false), 240);
    });
    container.addEventListener('pointerout', event => {
      const card = event.target.closest(selector);
      if (!card || card.contains(event.relatedTarget) || panel?.contains(event.relatedTarget)) return;
      laterClose();
    });
    container.addEventListener('focusin', event => {
      if (restoringFocus || !event.target.matches('[data-book-details]')) return;
      const card = event.target.closest(selector);
      if (card && !current?.pinned) { clearTimeout(hideTimer); show(card, getBook(card), false); }
    });
    container.addEventListener('focusout', event => {
      if (current && !current.card.contains(event.relatedTarget) && !panel?.contains(event.relatedTarget)) laterClose();
    });
    container.addEventListener('click', event => {
      const card = event.target.closest(selector);
      if (!card) return;
      const details = event.target.closest('[data-book-details]');
      if (!details) {
        if (event.target.closest('button,a,input,select')) return;
        const book = getBook(card);
        if (!A.bookStage?.open(card, book)) return;
        event.preventDefault(); event.stopImmediatePropagation();
        return;
      }
      event.preventDefault(); event.stopImmediatePropagation();
      clearTimeout(showTimer); clearTimeout(hideTimer);
      show(card, getBook(card), true);
    }, true);
    container.addEventListener('keydown', event => {
      if (!event.target.matches(selector) || !['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      const book = getBook(event.target);
      if (!A.bookStage?.open(event.target, book)) { close(); book?.open(); }
    });
    container.addEventListener('scroll', () => {
      if (current?.pinned || current?.card.contains(document.activeElement)) position();
      else close();
    }, { passive: true });
  }

  const details = title => '<button type="button" class="lp-details" data-book-details aria-label="Details for ' + esc(title) + '" aria-controls="library-book-preview" aria-expanded="false">Details</button>';
  A.bookPreview = { attach, close, details, load: fetchDetails, facts };
})();
