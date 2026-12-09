// The cover view sits over the shelf until the reader turns the front cover.
(() => {
  const esc = value => String(value ?? '').replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);
  const colors = [5, 21, 32, 153, 201, 228, 278, 335];
  const seed = value => [...String(value)].reduce((hash, char) => (Math.imul(hash, 31) + char.codePointAt(0)) >>> 0, 7);
  const color = title => colors[seed(title) % colors.length];
  let dialog, active;

  function spine(title, author = '') {
    const hash = seed(title);
    return '<div class="bs-spine" aria-hidden="true" style="--bs-hue:' + color(title) + ';--bs-height:' + (149 + hash % 40) + 'px;--bs-width:' + (58 + hash % 17) + 'px">' +
      '<span class="bs-spine-title">' + esc(title) + '</span>' + (author ? '<span class="bs-spine-author">' + esc(author) + '</span>' : '') + '</div>';
  }

  function ensure() {
    if (dialog) return;
    dialog = document.createElement('dialog');
    dialog.className = 'bs-stage';
    dialog.setAttribute('aria-labelledby', 'bs-stage-title');
    dialog.innerHTML = '<div class="bs-desk"><div class="bs-toolbar"><button class="ly-quiet bs-back" type="button">← Back to shelf</button></div>' +
      '<div class="bs-display"><div class="bs-book-space"><button class="bs-cover" type="button" aria-label="Turn the cover and start reading"><span class="bs-edges" aria-hidden="true"></span><span class="bs-front"><span class="bs-fallback"><strong></strong><small></small></span><img alt="" hidden></span></button></div>' +
      '<aside class="bs-info" aria-label="Book information"><h2 id="bs-stage-title"></h2><p class="bs-byline"></p><dl class="bs-date"></dl><div class="bs-blurb" aria-live="polite"></div><div class="bs-related"></div>' +
      '<details class="bs-edition"><summary>Publication and edition details</summary><dl class="bs-facts"></dl></details>' +
      '<div class="bs-actions"><button class="ly-primary bs-turn" type="button">Turn first page <span aria-hidden="true">→</span></button><button class="ly-quiet bs-resume" type="button" hidden>Continue reading</button></div></aside></div></div>';
    document.body.append(dialog);
    dialog.querySelector('.bs-back').onclick = () => close();
    dialog.querySelector('.bs-cover').onclick = dialog.querySelector('.bs-turn').onclick = () => start(false);
    dialog.querySelector('.bs-resume').onclick = () => start(true);
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
    dialog.addEventListener('keydown', event => {
      if (event.key === 'ArrowRight' || event.key === 'PageDown') { event.preventDefault(); event.stopPropagation(); start(false); }
    });
  }

  async function start(resume) {
    const view = active;
    if (!view || view.turning) return;
    view.turning = true;
    dialog.classList.add('bs-opening');
    const front = dialog.querySelector('.bs-front');
    const motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (motion && front.animate) {
      const flip = front.animate([{ transform: 'rotateY(0deg)', opacity: 1 }, { transform: 'rotateY(-72deg)', opacity: .95, offset: .7 }, { transform: 'rotateY(-112deg)', opacity: 0 }],
        { duration: 420, easing: 'cubic-bezier(.37,.1,.32,1)', fill: 'forwards' });
      await flip.finished.catch(() => {});
    }
    if (active !== view) return;
    close(false);
    view.book.open(resume, { pageTurns: true });
  }

  function close(restore = true) {
    const view = active;
    active = null;
    if (!dialog?.open) return;
    dialog.close();
    dialog.classList.remove('bs-opening');
    for (const animation of dialog.getAnimations?.({ subtree: true }) || []) animation.cancel();
    if (restore && view?.card?.isConnected) view.card.focus({ preventScroll: true });
  }

  function render(view, info, waiting) {
    if (view !== active) return;
    const { book, progress } = view;
    const read = Number.isFinite(progress?.p) && progress.p > 0;
    const author = info?.author || book.author || info?.workAuthor;
    dialog.querySelector('.bs-byline').textContent = [author ? 'By ' + author : '', book.shelf].filter(Boolean).join(' · ');
    dialog.querySelector('.bs-cover .bs-fallback small').textContent = author || '';
    const data = A.bookPreview?.facts(book, info, read ? progress : null, true) || [];
    const date = name => ['First published', 'Composed', 'Edition year', 'Ebook release', 'Ebook updated'].includes(name);
    const rows = values => values.map(([name, value]) => '<div><dt>' + esc(name) + '</dt><dd>' + esc(value) + '</dd></div>').join('');
    dialog.querySelector('.bs-date').innerHTML = rows(data.filter(([name]) => date(name)));
    const edition = data.filter(([name]) => !date(name));
    dialog.querySelector('.bs-facts').innerHTML = rows(edition);
    dialog.querySelector('.bs-edition').hidden = !edition.length;
    const summary = book.blurb ? [book.blurb] : info?.summary?.length ? info.summary : info?.blurb ? [info.blurb] : [];
    const source = info?.sourceUrl && /^\/wiki\/content\/wikipedia_[\w.-]+\//.test(info.sourceUrl) && A.library?.read;
    dialog.querySelector('.bs-blurb').innerHTML = summary.length ? '<h3>' + esc(book.blurbLabel || info?.label || 'About the book') + '</h3>' + summary.map(p => '<p>' + esc(p) + '</p>').join('') +
      (info?.source ? '<small>' + esc(info.source) + '</small>' : '') : '<p class="lp-muted">' + (waiting ? 'Looking up the book…' : 'No description is available for this edition.') + '</p>';
    if (source) {
      const citation = document.createElement('button');
      citation.type = 'button'; citation.className = 'lp-source'; citation.textContent = 'Open reference article ↗';
      citation.onclick = () => { close(false); A.library.read(info.sourceUrl, book.title); };
      dialog.querySelector('.bs-blurb').append(citation);
    }
    dialog.querySelector('.bs-related').innerHTML = book.chapters?.length ? '<details><summary>Chapters matching your search</summary><ul>' + book.chapters.slice(0, 5).map(chapter => '<li>' + esc(chapter) + '</li>').join('') + '</ul></details>' : '';
    dialog.querySelector('.bs-resume').hidden = !read;
  }

  function open(card, book) {
    if (!book?.open || !book.title) return false;
    const from = (card?.querySelector('.bs-spine') || card)?.getBoundingClientRect();
    A.bookPreview?.close();
    ensure();
    if (dialog.open) close(false);
    const view = active = { card, book, progress: A.bm?.lastPos?.(book.url), turning: false };
    const cover = dialog.querySelector('.bs-cover'), image = cover.querySelector('img');
    const fallback = cover.querySelector('.bs-fallback');
    cover.style.setProperty('--bs-hue', color(book.title));
    fallback.querySelector('strong').textContent = book.title;
    fallback.querySelector('small').textContent = book.author || '';
    image.onload = () => { if (active === view) { image.hidden = false; fallback.hidden = true; } };
    image.onerror = () => { if (active === view) { image.hidden = true; fallback.hidden = false; } };
    image.hidden = true; fallback.hidden = false;
    if (book.cover) image.src = book.cover; else image.removeAttribute('src');
    dialog.querySelector('#bs-stage-title').textContent = book.title;
    dialog.querySelector('.bs-edition').open = false;
    const lookup = book.lookup && !book.blurb;
    render(view, null, lookup);
    dialog.showModal();
    dialog.querySelector('.bs-turn').focus({ preventScroll: true });
    const to = cover.getBoundingClientRect();
    if (from?.width && to.width && cover.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      cover.animate([{ transformOrigin: '0 0', transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width},${from.height / to.height}) rotateY(-28deg)` },
        { transformOrigin: '0 0', transform: 'translate(0,0) scale(1) rotateY(0deg)' }], { duration: 510, easing: 'cubic-bezier(.17,.76,.24,1)' });
    }
    if (lookup) A.bookPreview?.load(book).then(info => render(view, info, false));
    return true;
  }

  A.bookStage = { open, close, spine };
})();
