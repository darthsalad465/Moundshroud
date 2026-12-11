// Featured hosted Agent models (node:test): each harness keeps their route, a gateway deadline is retried once at a
// lower output limit, partial text survives a cutoff, quota errors are not retried, and large tasks checkpoint and continue.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { setTimeout: delay } = require('node:timers/promises');
const agent = require('../lib/agent');
const bridge = require('../lib/agentbridge');
const catalog = require('../lib/free-api-catalog');
const offline = require('../lib/offline');
const privacy = require('../lib/privacy');
const native = require('../lib/harness-native');

test('featured hosted Agent models keep their route through each harness', async t => {
  let locked = false;
  const requests = [];
  t.mock.method(offline, 'isAppOffline', () => locked);
  t.mock.method(privacy, 'choice', () => ({ appOffline: locked }));
  t.mock.method(global, 'fetch', async (url, options) => {
    requests.push({ url, body: JSON.parse(options.body) });
    const choices = [{ delta: { content: 'OK' }, finish_reason: 'stop' }];
    return new Response('data: ' + JSON.stringify({ choices }) + '\n\ndata: [DONE]\n\n');
  });

  const base = await bridge.ensure();
  t.after(() => bridge.stop());
  const call = (path, body) => new Promise((resolve, reject) => {
    const request = http.request(base + path, {
      method: body ? 'POST' : 'GET', agent: false, headers: { 'Content-Type': 'application/json' },
    }, response => {
      let json = '';
      response.setEncoding('utf8').on('data', chunk => { json += chunk; });
      response.on('end', () => {
        try { resolve(JSON.parse(json)); } catch (error) { reject(error); }
      });
    });
    request.on('error', reject);
    request.end(body ? JSON.stringify(body) : undefined);
  });
  const featured = catalog.featuredModels();
  const models = await call('/v1/models');
  assert.deepEqual(models.data.slice(1).map(model => model.id), featured.map(model => model.name));

  const messages = [{ role: 'user', content: 'Say OK.' }];
  for (const { name } of featured) {
    const { provider, model } = catalog.resolve(name);
    const config = agent.check({ model: name }, []);
    assert.equal(config.agentModel, name);
    assert.equal(config.free, true);

    const native = agent.resolveNative({ model: name }, []);
    assert.equal((await native.hostedAsk(messages, [], {}, () => {})).text, 'OK');
    const anthropic = await call('/v1/messages', { model: name, messages });
    assert.equal(anthropic.model, name);
    assert.equal(anthropic.content[0].text, 'OK');
    const openAI = await call('/v1/chat/completions', { model: name, messages });
    assert.equal(openAI.model, name);
    assert.equal(openAI.choices[0].message.content, 'OK');

    assert.equal(requests.length, 3);
    for (const request of requests.splice(0)) {
      assert.equal(request.url, provider.baseUrl + '/chat/completions');
      assert.equal(request.body.model, model.id);
    }
  }

  locked = true;
  assert.match(agent.resolveNative({ model: featured[0].name }, []).error, /Offline Lockdown/);
  const blocked = await call('/v1/chat/completions', { model: featured[0].name, messages });
  assert.match(blocked.error.message, /Offline Lockdown/);
  assert.equal(requests.length, 0);
});

const gatewayError = "[Error: The response exceeded the gateway's time limit and was cut off. (code: deadline)]";
const frame = (content, finish_reason = null) => ({ choices: [{ delta: { content }, finish_reason }] });
const stream = (...events) => new Response(events.map(event => 'data: ' + JSON.stringify(event) + '\n\n').join('') + 'data: [DONE]\n\n');

test('Agent retries a gateway deadline once at a lower output limit', async t => {
  t.mock.method(offline, 'isAppOffline', () => false);
  t.mock.method(privacy, 'choice', () => ({}));
  const budgets = [];
  t.mock.method(global, 'fetch', async (_, request) => {
    budgets.push(JSON.parse(request.body).max_tokens);
    return budgets.length === 1
      ? stream(frame(gatewayError.slice(0, 35)), frame(gatewayError.slice(35), 'stop'))
      : stream(frame('A shorter answer.', 'stop'));
  });
  const config = agent.resolveNative({ model: catalog.featuredModels()[0].name }, []);
  const reply = await config.hostedAsk([{ role: 'user', content: 'Answer briefly.' }], [], {}, () => {});
  assert.deepEqual(budgets, [4096, 2048]);
  assert.equal(reply.text, 'A shorter answer.');
});

test('Agent preserves partial text and drops unfinished tool calls on a deadline', async t => {
  t.mock.method(offline, 'isAppOffline', () => false);
  t.mock.method(privacy, 'choice', () => ({}));
  let attempts = 0;
  t.mock.method(global, 'fetch', async (_, request) => {
    attempts++;
    if (attempts === 2) {
      const messages = JSON.parse(request.body).messages;
      assert.ok(messages.some(message => message.content === 'I found the relevant file.'));
      assert.match(messages.at(-1).content, /one complete tool call at a time/i);
      assert.ok(!messages.some(message => message.tool_calls?.some(call => call.id === 'unfinished')));
      return stream(frame('I finished checking it.', 'stop'));
    }
    return stream(frame('I found the relevant file.'), {
      choices: [{ delta: { tool_calls: [{ index: 0, id: 'unfinished', function: { name: 'test_marker', arguments: '{' } }] } }],
    }, { error: { code: 'deadline', message: 'Gateway cutoff' } });
  });

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'moundshroud-agent-deadline-'));
  const harness = native.create({ dataDir: dir });
  t.after(() => {
    harness.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const config = agent.resolveNative({ model: catalog.featuredModels()[0].name }, []);
  assert.equal((await harness.start({ check: config, dir })).ok, true);
  assert.equal(harness.send('Read this project.').ok, true);
  for (let i = 0; i < 100 && harness.state(0).busy; i++) await delay(10);
  const state = harness.state(0);
  assert.equal(state.busy, false);
  assert.equal(attempts, 2);
  assert.ok(state.events.some(event => event.kind === 'text' && event.text === 'I found the relevant file.'));
  assert.ok(state.events.some(event => event.kind === 'note' && /Continuing the same task/.test(event.text)));
  assert.ok(state.events.some(event => event.kind === 'text' && event.text === 'I finished checking it.'));
  assert.ok(!state.events.some(event => event.kind === 'error'));
  assert.ok(!state.events.some(event => event.kind === 'tool'));
});

test('Agent keeps text at the output limit and does not retry a quota error', async t => {
  t.mock.method(offline, 'isAppOffline', () => false);
  t.mock.method(privacy, 'choice', () => ({}));
  let attempts = 0;
  t.mock.method(global, 'fetch', async () => {
    attempts++;
    return attempts === 1 ? stream(frame('Part one.', 'length')) : new Response(null, { status: 429 });
  });
  const config = agent.resolveNative({ model: catalog.featuredModels()[0].name }, []);
  const send = () => config.hostedAsk([{ role: 'user', content: 'Write a summary.' }], [], {}, () => {});
  const limited = await send();
  assert.equal(limited.partialText, 'Part one.');
  assert.match(limited.error, /reply length limit/);
  assert.equal(attempts, 1);
  assert.match((await send()).error, /HTTP 429/);
  assert.equal(attempts, 2);
});

test('a large task continues after a cutoff and checkpoints finished work', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'moundshroud-agent-milestones-'));
  const call = (id, name, args) => ({ ok: true, calls: [{ id, function: { name, arguments: args } }] });
  const goal = 'Write both sections of the guide and check the result.';
  let attempts = 0;
  let checkpoint;
  let restored;
  const harness = native.create({
    dataDir: dir,
    ask: async messages => {
      switch (attempts++) {
        case 0: return call('plan', 'update_plan', { steps: ['Start the guide', 'Complete the guide'], done: [] });
        case 1: return call('write', 'write_file', { path: 'guide.txt', content: 'First section.' });
        case 2: {
          const id = harness.state(0).sessionId;
          checkpoint = JSON.parse(fs.readFileSync(path.join(dir, 'native', id + '.json'), 'utf8'));
          return { ok: false, continuable: true, error: 'Gateway timeout' };
        }
        case 3:
          assert.match(messages.at(-1).content, /last completed tool result/);
          assert.ok(messages.some(message => message.role === 'tool' && message.tool_call_id === 'write'));
          return call('edit', 'edit_file', { path: 'guide.txt', find: 'First section.', replace: 'First section.\nSecond section.' });
        case 4: return call('done', 'update_plan', { steps: ['Start the guide', 'Complete the guide'], done: [1, 2] });
        default: return { ok: true, text: 'Both sections are finished.' };
      }
    },
  });
  t.after(() => {
    harness.stop();
    restored?.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const check = { model: 'hosted-test', agentModel: 'hosted-test', hosted: true, ctx: 32768 };
  assert.equal((await harness.start({ check, dir })).ok, true);
  assert.equal(harness.send(goal).ok, true);
  for (let i = 0; i < 100 && harness.state(0).busy; i++) await delay(10);
  const state = harness.state(0);
  assert.equal(state.busy, false);
  assert.equal(checkpoint.goal, goal);
  assert.ok(checkpoint.messages.some(message => message.role === 'tool' && message.tool_call_id === 'write'));
  assert.equal(fs.readFileSync(path.join(dir, 'guide.txt'), 'utf8'), 'First section.\nSecond section.');
  assert.ok(state.events.some(event => event.kind === 'done' && event.ok));
  assert.equal(state.events.filter(event => event.kind === 'tool' && event.name === 'write_file').length, 1);

  const nextModel = { ...check, model: 'other-test', agentModel: 'other-test' };
  assert.equal((await harness.start({ check: nextModel, dir, keep: true })).ok, true);
  assert.ok(harness.state(0).events.some(event => event.kind === 'done' && event.ok));
  harness.stop();
  restored = native.create({ dataDir: dir });
  assert.equal((await restored.start({ check, dir, resume: state.sessionId })).ok, true);
  assert.deepEqual(restored.state(0).plan.map(step => step.done), [true, true]);
});
