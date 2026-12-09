// Offline regression checks for chat streaming, provider routing, and request validation.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const stream = require('../web/js/chat-stream');
const { create } = require('../lib/chat-routes');

async function check(ok) {
  const encoded = new TextEncoder().encode('{"message":{"content":"Café"}}\r\n{"done":true}');
  const chunks = new ReadableStream({
    start(controller) {
      // The first read ends halfway through an accented UTF-8 character.
      const split = encoded.indexOf(0xc3) + 1;
      controller.enqueue(encoded.slice(0, split));
      controller.enqueue(encoded.slice(split));
      controller.close();
    },
  });
  const local = [];
  await stream.read(new Response(chunks), frame => local.push(frame), { requireDone: true });
  ok('chat transport: UTF-8 survives split local frames and an unterminated final line', local[0]?.message.content === 'Café' && local[1]?.done);

  const online = [];
  await stream.read(new Response(': ping\r\nevent: message\r\ndata: {"model":"fixture",\r\ndata: "choices":[{"delta":{"content":"hello"}}]}\r\n\r\ndata: [DONE]'), frame => online.push(frame), { requireDone: true });
  ok('chat transport: multi-line hosted events and the completion marker are understood', online.length === 1 && online[0].message.content === 'hello');
  await assert.rejects(stream.read(new Response('event: error\ndata: {"error":{"message":"Provider unavailable"}}\n\n'), () => {}), /Provider unavailable/);
  await assert.rejects(stream.read(new Response('{"error":{"message":"Model not found"}}', { status: 404 }), () => {}), /Model not found/);
  await assert.rejects(stream.read(new Response('{"message":{"content":"Partial"}}'), () => {}, { requireDone: true }), /closed before/);
  const truncated = new Response('{"message":{"content":"Partial"}}\n', { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8' } });
  await assert.rejects(stream.text(truncated), /closed before/);
  ok('chat transport: framed replies require a final marker by default', true);
  await assert.rejects(stream.read(new Response('<html>not a model frame</html>'), () => {}), /invalid response/);
  ok('chat transport: provider errors, incomplete replies, and invalid frames are surfaced', true);

  const app = {};
  const posted = [];
  const context = {
    A: app, MoundChatStream: stream,
    document: { addEventListener() {}, getElementById: () => ({ value: 'free-auto', options: [] }) },
    ls: { get: (_, fallback) => fallback },
    fetch: async (url, options) => {
      if (url === '/api/models') return Response.json({ models: [{ name: 'remote-cloud' }, { name: 'local-fixture' }] });
      posted.push(JSON.parse(options.body));
      return new Response('{"error":"Engine unavailable"}');
    },
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../web/js/ai.js'), 'utf8'), context);
  await assert.rejects(app.ai.once([{ role: 'user', content: 'Hello' }]), /Engine unavailable/);
  await assert.rejects(app.ai.once([{ role: 'user', content: 'Private text' }], { private: 'files' }), /Engine unavailable/);
  ok('chat transport: the shared AI helper reports errors by default and private requests select a local model',
    posted[0].model === 'free-auto' && posted[1].model === 'local-fixture');

  let credential = '', config = { provider: 'anthropic' }, installed = [], lookups = 0;
  const localReply = input => ({ route: 'ollama', input });
  const routes = create({
    body: async req => req.raw, json: (_, status, data) => ({ status, data }),
    listLocalModels: async () => { lookups++; return installed; },
    isRemoteOllama: model => !!model.remote_host,
    localModelName: async () => 'fixture-local',
    ollamaChat: localReply, ollamaTry: async () => ({ started: false, error: 'Selected model failed.' }),
    openaiBridge: { handles: () => false }, openset: { handles: () => false },
    effortSettings: async (model, input) => ({ model, value: input?.value }),
    cloud: {
      cfg: () => config, set() {}, ready: Promise.resolve(),
      isCloud: name => /^claude-/.test(name), isFreeProvider: () => false, isNoKeyProvider: () => config.provider === 'fixture',
      getProviderKey: () => credential,
      once: input => ({ route: 'anthropic', input }),
      callNoKey: (provider, input, callback) => callback(null, { model: input.model, message: { content: provider } }),
    },
    freeRoute: { once: (_, callback) => callback({ error: 'Pool unavailable' }), stream: async () => false },
  });
  const msg = [{ role: 'user', content: 'hello', images: ['image'] }, { role: 'tool', content: 'ignored' }];
  const request = (input, query = '') => routes.chat({ raw: JSON.stringify(input) }, {}, new URLSearchParams(query));
  const bad = await routes.chat({ raw: '{' }, {}, new URLSearchParams());
  const badEffort = await routes.settings({ raw: 'null', method: 'POST' }, {}, new URLSearchParams('model=anything'));
  ok('chat routing: malformed chat and effort inputs receive HTTP 400', bad.status === 400 && badEffort.status === 400);
  const offline = await request({ model: 'fixture-local', messages: msg });
  ok('chat routing: ordinary local models skip the redundant engine-list probe', offline.route === 'ollama' && lookups === 0);
  const before = await request({ model: 'claude-fixture', messages: msg });
  credential = 'fixture-only';
  const after = await request({ model: 'claude-fixture', messages: msg });
  installed = [{ name: 'claude-fixture' }];
  const locallyInstalled = await request({ model: 'claude-fixture', messages: msg });
  ok('chat routing: saving a provider key takes effect immediately, and installed models retain precedence',
    before.status === 400 && after.route === 'anthropic' && locallyInstalled.route === 'ollama');
  installed = [{ name: 'fixture-local' }, { name: 'fixture-remote', remote_host: 'fixture' }];
  const localOnly = await request({ model: 'fixture-local', messages: msg, tools: [{}] }, 'surface=playground');
  const remoteProject = await request({ model: 'fixture-remote', messages: msg }, 'surface=main&project=local');
  const cloudPlayground = await request({ model: 'free-auto', messages: msg }, 'surface=playground');
  const chess = await request({ model: 'fixture-local', messages: msg }, 'surface=chess');
  ok('chat routing: local playground strips tools and images, Projects checks model locality, and Chess requires the selected opponent',
    localOnly.route === 'ollama' && JSON.stringify(localOnly.input.messages) === '[{"role":"user","content":"hello"}]' &&
    !localOnly.input.tools && remoteProject.status === 404 && cloudPlayground.status === 400 &&
    chess.status === 502 && chess.data.error === 'Selected model failed.');
  const pool = await request({ model: 'free-auto', messages: msg });
  const streamedPool = await request({ model: 'free-auto', messages: msg, stream: true });
  config = { provider: 'fixture' };
  const noKey = await request({ model: 'provider-model', messages: msg });
  ok('chat routing: the free pool retains local fallback and non-streaming no-key providers return their reply',
    pool.input.model === 'fixture-local' && streamedPool.input.model === 'fixture-local' && noKey.data.message.content === 'fixture');
}

module.exports = check;
if (require.main === module) {
  const test = require('node:test');
  test('chat streaming and routing', () => check((name, result) => assert.ok(result, name)));
}
