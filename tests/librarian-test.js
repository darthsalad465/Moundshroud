// The Library's AI Librarian (web/js/librarian.js), run in a sandbox with a stand-in model and Classics shelf.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

module.exports = async ok => {
  const source = fs.readFileSync(path.join(__dirname, '../web/js/librarian.js'), 'utf8');
  const indexSource = fs.readFileSync(path.join(__dirname, '../web/js/book-index.js'), 'utf8');
  const stored = new Map(), requests = [], shelves = [];
  let modelGate = null, researchAnswer = 'Tides are driven mainly by the Moon’s gravity [1].';
  const tide = { title: 'Tide', book: 'Wikipedia', url: '/wiki/content/wikipedia_en_top/Tide', text: 'Tides are changes in sea level caused mostly by the Moon’s gravity, along with the Sun’s gravity and the rotation of Earth.' };
  const researchRequests = [], readArticles = [];
  const early = 'Mara finds a red key beneath the old garden bench.';
  const later = 'Mara learns that her brother secretly built the lighthouse.';
  let bookCorpus = null;
  const classics = [
    ['Irish Folklore and Myths', 'Unknown', 'Mythology & Folklore'],
    ['Ancient Ireland', 'Unknown', 'History'],
    ['Rome in the Nineteenth Century', 'Garibaldi', 'History'],
    ['Arthurian Chronicles: Roman de Brut', 'Wace', 'History'],
    ['Life and Literature in the Roman Republic', 'Tenney Frank', 'Greek & Latin Classics'],
    ['History of Rome, Volume I', 'Livy', 'History'],
    ['History of Rome, Volume II', 'Livy', 'History'],
    ['A History of Roman Literature', 'Harold North Fowler', 'History'],
    ['Roman Law', 'William Morey', 'Law'],
    ['The Punic Wars', 'Appian', 'History'],
    ['A Struggle for Rome, v. 1', 'Felix Dahn', 'Fiction & Novels'],
    ['A Struggle for Rome, v. 2', 'Felix Dahn', 'Fiction & Novels'],
    ['Germania and Agricola', 'Cornelius Tacitus', 'Greek & Latin Classics'],
    ['Speeches against Catilina', 'Marcus Tullius Cicero', 'Philosophy (other)'],
    ['Letters of Pliny', 'Pliny the Younger', 'Essays & Letters'],
    ['History of Ancient Egypt', 'Gaston Maspero', 'History']
  ].map(([t, a, cat], i) => ({ t, a, cat, b: 'classic', id: i }));

  function mount(model = 'fixture') {
    const elements = new Map();
    const modeButtons = ['auto', 'books', 'research'].map(mode => ({ dataset: { mode }, setAttribute() {} }));
    const $ = id => {
      if (!elements.has(id)) elements.set(id, { value: id === 'model' ? model : '', style: {}, handlers: {}, addEventListener(kind, cb) { this.handlers[kind] = cb; }, querySelectorAll(selector) {
        if (id === 'lylibrarian' && selector === '[data-mode]') return modeButtons;
        if (id === 'lb-log' && selector === '.lb-read' && this.innerHTML?.includes('data-kind="article"')) return [this.article = { dataset: { kind: 'article', url: tide.url, title: tide.title } }];
        return [];
      }, focus() {}, appendChild() {} });
      return elements.get(id);
    };
    const A = { showTab() {}, library: { read: (url, title) => readArticles.push({ url, title }) }, ai: { stream: async (messages, _onText, signal, opts) => {
      researchRequests.push({ messages, signal, opts });
      return researchAnswer;
    } }, api: async url => {
      shelves.push(url);
      if (url === '/api/lib/classics') return { items: classics };
      return { books: [{ book: 'Irish Mythology', link: '/irish' }] };
    } };
    const context = {
      MoundChatStream: require('../web/js/chat-stream'),
      A, $, window: {}, document: { createElement: () => ({ setAttribute() {}, querySelectorAll: () => modeButtons }) }, AbortController, TextDecoder,
      setTimeout: (fn, ms) => setTimeout(fn, ms).unref(),
      ls: { get: (key, fallback) => stored.get(key) ?? fallback, set: (key, value) => stored.set(key, value) },
      fetch: async (url, opts) => {
        if (url === '/api/lib/context') {
          const { q } = JSON.parse(opts.body);
          shelves.push(url);
          return new Response(JSON.stringify({ sources: /tides/i.test(q) ? [tide, { ...tide, url: 'https://example.com/not-offline' }] : [] }));
        }
        requests.push(JSON.parse(opts.body));
        if (modelGate) { const gate = modelGate; modelGate = null; await gate; }
        return new Response(JSON.stringify({ message: { content: '[{"n":1,"blurb":"A Roman source.","why":"Relevant to your topic."}]' } }));
      }
    };
    vm.runInNewContext(indexSource, { A, URL });
    A.bookIndex.load = async () => bookCorpus;
    vm.runInNewContext(source, context);
    A.librarian.open();
    return {
      ask: async text => { $('lb-in').value = text; await $('lb-send').onclick(); },
      newChat: () => $('lb-new').onclick(),
      switchChat: chatId => $('lb-chat-list').onclick({ target: { closest: () => ({ dataset: { chatId } }) } }),
      list: () => $('lb-chat-list').innerHTML,
      sendLabel: () => $('lb-send').textContent,
      selectMode: mode => modeButtons.find(button => button.dataset.mode === mode).onclick(),
      rendered: () => $('lb-log').innerHTML,
      readArticle: () => $('lb-log').article?.onclick(),
      discuss: (book, snapshot) => A.librarian.discuss(book, snapshot),
      remember: (book, snapshot) => A.librarian.remember(book, snapshot),
      bookSpot: () => $('lb-book-spot').innerHTML,
      spoiler: (index, action) => $('lb-log').handlers.click({ target: { closest: () => ({ dataset: { turn: index, spoiler: action } }) } })
    };
  }

  const state = () => JSON.parse(stored.get('librarian-chats') || 'null');
  const saved = () => { const s = state(); return s.chats.find(chat => chat.id === s.activeId).messages; };
  const titles = turn => (turn.rows || []).map(row => row.c.title);
  const ui = mount();
  await ui.ask('Books about ancient Rome?');
  const first = titles(saved().at(-1));
  ok('librarian: ancient Rome prioritizes Roman books and filters Irish folklore, medieval and modern Rome', first.length === 6 &&
    first[0].includes('Roman Republic') && first.every(title => !/irish|nineteenth|arthurian/i.test(title)) &&
    first.filter(title => /History of Rome/.test(title)).length === 1 && !shelves.some(url => /\/bible\/|opsec/.test(url)), first.join(', '));

  const reopened = mount();
  await reopened.ask('Only 1 book? Can you find more?');
  const more = titles(saved().at(-1));
  const history = requests.at(-1).messages;
  ok('librarian: after reload a bare request for more keeps the topic and excludes books already shown', more.length >= 2 &&
    more.every(title => !first.includes(title) && !/irish|nineteenth|arthurian/i.test(title)) &&
    first.concat(more).filter(title => /A Struggle for Rome/.test(title)).length === 1 && /ancient Rome/i.test(saved().at(-1).intro), more.join(', '));
  ok('librarian: model sees the original question and prior recommended titles', history.some(m => m.role === 'user' && m.content === 'Books about ancient Rome?') &&
    history.some(m => m.role === 'assistant' && m.content.includes(first[0])) && history[0].content.includes('CANDIDATES:'));

  await reopened.ask('Can you find more books about ancient Egypt?');
  ok('librarian: an explicit new topic replaces the old search', titles(saved().at(-1)).join() === 'History of Ancient Egypt');
  await reopened.ask('More?');
  ok('librarian: exhausted results say so instead of showing unrelated books', /shown all/.test(saved().at(-1).content) && !titles(saved().at(-1)).length);
  const originalId = state().activeId;
  reopened.newChat();
  await reopened.ask('More?');
  const separateId = state().activeId;
  ok('librarian: a new conversation starts without the prior topic and keeps the original chat', separateId !== originalId &&
    state().chats.length === 2 && saved().length === 2 && /What topic/.test(saved().at(-1).content));
  reopened.switchChat(originalId);
  ok('librarian: switching restores the previous conversation and saves the selection', state().activeId === originalId &&
    saved().some(turn => titles(turn).includes(first[0])) && /aria-current="true"/.test(reopened.list()));
  const noModel = mount('');
  ok('librarian: the selected chat and chat list survive reopening', state().activeId === originalId && noModel.list().includes('Books about ancient Rome?'));
  noModel.switchChat(separateId);
  await noModel.ask('Ancient Rome');
  ok('librarian: ranked catalogue matches still work without a model', titles(saved().at(-1)).length === 6);

  const withModel = mount();
  withModel.newChat();
  let releaseModel;
  modelGate = new Promise(resolve => { releaseModel = resolve; });
  const pending = withModel.ask('Ancient Egypt');
  const pendingId = state().activeId;
  await new Promise(resolve => setImmediate(resolve));
  const wasPending = withModel.sendLabel() === 'Stop' && modelGate === null;
  withModel.switchChat(originalId);
  const switched = withModel.sendLabel() === 'Ask';
  releaseModel();
  await pending;
  const completed = state().chats.find(chat => chat.id === pendingId);
  ok('librarian: a reply finishing in the background stays in its own chat', wasPending && switched && state().activeId === originalId &&
    titles(completed.messages.at(-1)).join() === 'History of Ancient Egypt');

  const legacy = state().chats.find(chat => chat.id === originalId).messages;
  stored.delete('librarian-chats');
  stored.set('librarian-chat', JSON.stringify(legacy));
  const migrated = mount();
  ok('librarian: the previously saved single conversation is migrated', state().chats.length === 1 &&
    JSON.stringify(saved()) === JSON.stringify(legacy) && migrated.list().includes('Books about ancient Rome?'));

  migrated.newChat();
  await migrated.ask('How do tides work?');
  const researched = saved().at(-1);
  ok('librarian: factual questions use offline excerpts and local inference', researched.mode === 'research' && researched.answerFromSources && researched.sources.length === 1 &&
    researchRequests.at(-1).opts.localOnly && researchRequests.at(-1).messages[1].content.includes(tide.text));
  ok('librarian: research renders numbered citations and archive titles', migrated.rendered().includes('lb-cite') && migrated.rendered().includes('Open article') && migrated.rendered().includes(tide.book));
  migrated.readArticle();
  ok('librarian: citing an article opens it in the Library reader', readArticles.at(-1)?.url === tide.url && readArticles.at(-1)?.title === tide.title);
  const again = mount();
  await again.ask('Why?');
  ok('librarian: a research follow-up after reopening uses the previous topic', researchRequests.at(-1).messages[1].content.includes('How do tides work? Why?'));
  researchAnswer = 'This citation does not exist [12].';
  await again.ask('How do tides work?');
  ok('librarian: an invalid citation falls back to source excerpts', !saved().at(-1).answerFromSources && !again.rendered().includes('This citation does not exist') && saved().at(-1).sources[0].url === tide.url);
  again.selectMode('research');
  const noResearchRequests = researchRequests.length;
  await again.ask('Unindexed subject');
  ok('librarian: an explicit research mode skips inference when no sources match', saved().at(-1).mode === 'research' && /couldn’t find an offline article/.test(saved().at(-1).content) && researchRequests.length === noResearchRequests);
  const excerptsOnly = mount('');
  await excerptsOnly.ask('How do tides work?');
  ok('librarian: research can show excerpts without a local model', saved().at(-1).sources[0].url === tide.url && !saved().at(-1).answerFromSources && researchRequests.length === noResearchRequests);

  const book = { key: '/wiki/content/classic/example', title: 'Mara and the Lighthouse', url: '/wiki/content/classic/example', spot: { p: 0.28 } };
  const bookPage = { percent: 28, chapter: 'Chapter 1', anchor: early, complete: true, place: { key: 'fixture:80', offset: early.length }, blocks: [
    { text: early + ' A storm surrounds the village.', read: early.length, chapter: 'Chapter 1' },
    { text: later, read: 0, chapter: 'Chapter 8' },
  ] };
  again.discuss(book, bookPage);
  const bookChat = state().activeId;
  ok('librarian: book discussions have a separate chat with a visible saved place', saved().length === 0 && /Chapter 1.*28%/.test(again.bookSpot()));
  researchAnswer = JSON.stringify({ status: 'answered', answer: later, evidence: [{ id: 1, quote: early }, { id: 1, quote: later }] });
  await again.ask('What did Mara find?');
  const bookRequest = researchRequests.at(-1).messages[1].content;
  ok('librarian: book prompts stop at the intra-paragraph boundary and only verified quotes are shown', bookRequest.includes(early) && !bookRequest.includes(later) && !bookRequest.includes('storm surrounds') &&
    saved().at(-1).excerpts.length === 1 && again.rendered().includes(early) && !again.rendered().includes(later));
  const requestsBeforeSpoiler = researchRequests.length;
  await again.ask('What happens at the ending?');
  ok('librarian: an ending question requests permission before any read-ahead model call', saved().at(-1).spoilerOffer && researchRequests.length === requestsBeforeSpoiler && again.rendered().includes('Allow spoilers for this question'));
  researchAnswer = JSON.stringify({ status: 'answered', answer: later, evidence: [{ id: 2, quote: later }] });
  await again.spoiler(saved().length - 1, 'allow');
  ok('librarian: affirmative spoiler permission allows only that answer to use later text', researchRequests.at(-1).messages[1].content.includes(later) && saved().at(-1).content === later && !saved().at(-1).spoilerOffer);
  researchAnswer = '{"status":"insufficient"}';
  await again.ask('Why did her brother do that?');
  ok('librarian: a later unanswerable question excludes previously approved spoiler text', !researchRequests.at(-1).messages[1].content.includes(later) && saved().at(-1).spoilerOffer);
  again.spoiler(saved().length - 1, 'keep');
  ok('librarian: declining leaves the original question and does not display spoilers in that turn', !saved().at(-1).spoilerOffer && /Spoilers kept out/.test(saved().at(-1).content));
  const reopenedBook = mount();
  ok('librarian: the position survives reload while full book text stays out of chat storage', state().activeId === bookChat && /Resume discussion/.test(reopenedBook.bookSpot()) && !JSON.stringify(state()).includes('storm surrounds'));
  reopenedBook.discuss(book, { ...bookPage, percent: 60, chapter: 'Chapter 8' });
  ok('librarian: a newer reading position reuses the original book conversation', state().activeId === bookChat && /Chapter 8.*60%/.test(reopenedBook.bookSpot()) && saved().length === 6);
  const beforeChapterRequest = researchRequests.length;
  await reopenedBook.ask('What is revealed in Chapter VIII?');
  ok('librarian: an explicitly referenced unread chapter asks permission without sending its text', saved().at(-1).spoilerOffer && researchRequests.length === beforeChapterRequest);

  const root = '/wiki/content/wikibooks_fixture/Mara';
  const volumes = ['First', 'Second', 'Third'].map((part, i) => ({ url: root + '/' + part, title: 'Chapter ' + (i + 1) }));
  const earlierText = 'Mara inherited a silver compass from her grandmother.';
  const chapterContents = [earlierText, early, later].map((text, i) => ({ ...volumes[i], content: { complete: true, blocks: [{ text, read: 0, chapter: volumes[i].title }] } }));
  bookCorpus = { entries: volumes, chapters: chapterContents };
  const second = { ...book, key: root, url: volumes[1].url };
  const secondPage = { ...bookPage, complete: true, blocks: [{ text: early + ' A storm surrounds the village.', read: early.length, chapter: 'Chapter 2' }] };
  reopenedBook.discuss(second, secondPage);
  researchAnswer = JSON.stringify({ status: 'answered', evidence: [{ id: 1, quote: earlierText }] });
  await reopenedBook.ask('Where did the silver compass come from?');
  const chapterPrompt = researchRequests.at(-1).messages[1].content;
  ok('librarian: a multi-page answer uses earlier chapters while excluding the current unread suffix and later chapters', chapterPrompt.includes(earlierText) && chapterPrompt.includes(early) && !chapterPrompt.includes(later) && !chapterPrompt.includes('storm surrounds') &&
    /Section 2 of 3.*Whole book available/.test(reopenedBook.bookSpot()));
  const originalMultiChat = state().activeId;
  const third = { ...second, url: volumes[2].url };
  reopenedBook.remember(third, { ...secondPage, blocks: [{ text: later, read: 0, chapter: 'Chapter 3' }] });
  ok('librarian: leaving the reader updates the saved chapter on the same book conversation', state().activeId === originalMultiChat && state().chats.find(item => item.id === originalMultiChat).book.url === volumes[2].url);
};
