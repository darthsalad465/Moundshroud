// Agent activity (node:test): command output reaches the side panel before the process exits, a page the agent read
// is shown and a browser opens only after approval, and Ask mode sends no tools and is saved with the conversation.
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const { setTimeout: delay } = require('node:timers/promises');
const test = require('node:test');
const native = require('../lib/harness-native');
const net = require('../lib/net');
const offline = require('../lib/offline');

const config = { model: 'test', agentModel: 'test', hosted: true, ctx: 32768 };
const invoke = (name, args) => ({ ok: true, calls: [{ function: { name, arguments: args } }] });
async function waitUntil(test) {
  for (let i = 0; i < 100; i++) {
    const result = test();
    if (result) return result;
    await delay(10);
  }
  throw new Error('Agent did not reach the expected state.');
}

test('Agent side panel receives command output before the process exits', async t => {
  let first = true;
  const child = Object.assign(new EventEmitter(), { stdout: new PassThrough(), stderr: new PassThrough() });
  const harness = native.create({
    run: () => child,
    ask: async () => {
      if (!first) return { ok: true, text: 'Checked.' };
      first = false;
      return invoke('run_command', { command: 'git status --short' });
    },
  });
  t.after(() => { child.emit('close', 0); harness.stop(); });
  assert.equal((await harness.start({ check: config, dir: process.cwd() })).ok, true);
  assert.equal(harness.send('Check the working tree.').ok, true);
  await waitUntil(() => harness.state().pending.length || harness.state(0, true).activity.terminal);
  for (const pending of harness.state().pending) harness.answer(pending.id, true);
  await waitUntil(() => harness.state(0, true).activity.terminal?.status === 'running');
  child.stdout.write('Working…\n');
  child.stderr.write('Notice\n');
  const live = harness.state(0, true).activity.terminal;
  assert.equal(live.output, 'Working…\nNotice\n');
  assert.equal(live.status, 'running');
  assert.equal(harness.state().activity, undefined);
  child.emit('close', 0);
  await waitUntil(() => !harness.state().busy);
  assert.equal(harness.state(0, true).activity.terminal.exitCode, 0);
});

test('Agent shows the page it read and opens a browser only after approval', async t => {
  t.mock.method(net, 'safeUrl', async url => ({ url: new URL(url) }));
  t.mock.method(offline, 'isAppOffline', () => false);
  const url = 'https://example.com/';
  const opens = [];
  let next = 0;
  const harness = native.create({
    openBrowser: href => { opens.push(href); return true; },
    fetch: async () => new Response('Documentation excerpt', { headers: { 'Content-Type': 'text/plain' } }),
    ask: async () => [
      invoke('web_fetch', { url }),
      invoke('open_browser', { url }),
      { ok: true, text: 'The page was read.' },
      invoke('open_browser', { url }),
      { ok: true, text: 'Finished.' },
    ][next++],
  });
  t.after(() => harness.stop());
  assert.equal((await harness.start({ check: config, dir: process.cwd() })).ok, true);
  harness.setWeb(true);
  harness.send('Read this page and request to open it.');
  const request = await waitUntil(() => harness.state().pending[0]);
  assert.equal(request.tool, 'open_browser');
  assert.deepEqual(opens, []);
  const page = harness.state().events.find(event => event.kind === 'result' && event.text === 'Documentation excerpt');
  assert.ok(page);
  harness.answer(request.id, false);
  await waitUntil(() => !harness.state().busy);
  assert.equal(harness.state(0, true).activity.browser.status, 'refused');

  harness.send('Open the page.');
  const approved = await waitUntil(() => harness.state().pending[0]);
  harness.answer(approved.id, true);
  await waitUntil(() => !harness.state().busy);
  assert.deepEqual(opens, [url]);
  assert.equal(harness.state(0, true).activity.browser.url, url);
  assert.equal(harness.state(0, true).activity.browser.status, 'finished');
});

test('Ask mode omits tools and saves the selected mode with the conversation', async t => {
  const records = [], offered = [];
  const harness = native.create({
    save: record => records.push(record),
    ask: async (_, tools) => {
      offered.push(tools);
      return { ok: true, text: 'Here is the plan.', calls: [{ function: { name: 'test_marker', arguments: {} } }] };
    },
  });
  t.after(() => harness.stop());
  assert.equal((await harness.start({ check: config, dir: process.cwd(), mode: 'chat' })).ok, true);
  harness.send('Explain an implementation plan.');
  await waitUntil(() => !harness.state().busy);
  assert.deepEqual(offered, [null]);
  assert.ok(!harness.state().events.some(event => event.kind === 'tool'));
  const record = records.at(-1);
  assert.equal(record.mode, 'chat');
  harness.show(record);
  assert.equal(harness.state().mode, 'chat');
});
