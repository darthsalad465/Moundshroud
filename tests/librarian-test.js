// The Library's AI Librarian (web/js/librarian.js), run in a sandbox with a stand-in model and Classics shelf.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

module.exports = async ok => {
  const source = fs.readFileSync(path.join(__dirname, '../web/js/librarian.js'), 'utf8');
  const stored = new Map(), requests = [], shelves = [];
  let modelGate = null;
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
    const $ = id => {
      if (!elements.has(id)) elements.set(id, { value: id === 'model' ? model : '', style: {}, addEventListener() {}, querySelectorAll: () => [], focus() {}, appendChild() {} });
      return elements.get(id);
    };
    const A = { showTab() {}, api: async url => {
      shelves.push(url);
      if (url === '/api/lib/classics') return { items: classics };
      return { books: [{ book: 'Irish Mythology', link: '/irish' }] };
    } };
    const context = {
      A, $, window: {}, document: { createElement: () => ({ setAttribute() {} }) }, AbortController, TextDecoder,
      setTimeout: (fn, ms) => setTimeout(fn, ms).unref(),
      ls: { get: (key, fallback) => stored.get(key) ?? fallback, set: (key, value) => stored.set(key, value) },
      fetch: async (_url, opts) => {
        requests.push(JSON.parse(opts.body));
        if (modelGate) { const gate = modelGate; modelGate = null; await gate; }
        return new Response(JSON.stringify({ message: { content: '[{"n":1,"blurb":"A Roman source.","why":"Relevant to your topic."}]' } }));
      }
    };
    vm.runInNewContext(source, context);
    A.librarian.open();
    return {
      ask: async text => { $('lb-in').value = text; await $('lb-send').onclick(); },
      newChat: () => $('lb-new').onclick(),
      switchChat: chatId => $('lb-chat-list').onclick({ target: { closest: () => ({ dataset: { chatId } }) } }),
      list: () => $('lb-chat-list').innerHTML,
      sendLabel: () => $('lb-send').textContent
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
};
