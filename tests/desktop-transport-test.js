// Tests the desktop app's in-process bridge and worker request transport (desktop/inprocess-bridge.js and
// desktop/worker-requests.js): requests reach the server and answers come back without leaking listeners.
const assert = require('node:assert/strict');
const { once, getEventListeners } = require('node:events');
const { test } = require('node:test');
const { dispatchToHandler } = require('../desktop/inprocess-bridge');
const { createWorkerRequests } = require('../desktop/worker-requests');

const url = 'app://moundshroud/api/chat';
const options = { timeout: 2000 };
const bytes = (...values) => Uint8Array.from(values);

test('the embedded handler receives the request and can stream binary output with its chosen status', options, async () => {
  const request = new Request(url + '?model=local', {
    method: 'POST',
    headers: { 'Accept-Encoding': 'gzip', 'Content-Type': 'application/octet-stream' },
    body: bytes(0, 128, 255),
  });
  const response = await dispatchToHandler(async (req, res) => {
    assert.equal(req.url, '/api/chat?model=local');
    assert.equal(req.method, 'POST');
    assert.equal(req.headers.host, 'moundshroud');
    assert.equal(req.headers['accept-encoding'], undefined);
    res.statusCode = 201;
    res.setHeader('Transfer-Encoding', 'chunked');
    for await (const chunk of req) res.write(chunk);
    res.end();
  }, request);
  assert.equal(response.status, 201);
  assert.equal(response.headers.get('transfer-encoding'), null);
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes(0, 128, 255));
});

test('a cancelled embedded request settles before headers and closes once', options, async () => {
  const controller = new AbortController();
  let closeCount = 0, closed, cancelled;
  const body = new ReadableStream({ cancel() { cancelled = true; } });
  const request = new Request(url, { method: 'POST', body, duplex: 'half', signal: controller.signal });
  const pending = dispatchToHandler((req, res) => {
    closed = once(res, 'close').catch(error => assert.equal(error.name, 'AbortError'));
    res.on('close', () => closeCount++);
    req.resume();
  }, request);
  await new Promise(resolve => setImmediate(resolve));
  controller.abort();
  assert.equal((await pending).status, 499);
  await closed;
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(closeCount, 1);
  assert.equal(cancelled, true);
  assert.equal(request.body.locked, false);
  assert.equal(getEventListeners(request.signal, 'abort').length, 0);
});

test('a failed embedded handler rejects unfinished bodies and returns JSON before headers', options, async () => {
  let fail;
  const gate = new Promise((_resolve, reject) => { fail = reject; });
  const response = await dispatchToHandler(async (_req, res) => {
    res.write('partial');
    await gate;
  }, new Request(url));
  const reader = response.body.getReader();
  assert.equal(Buffer.from((await reader.read()).value).toString(), 'partial');
  const more = assert.rejects(reader.read(), /lost the model/);
  fail(new Error('lost the model'));
  await more;

  const early = await dispatchToHandler(() => { throw new Error('no runtime'); }, new Request(url));
  assert.equal(early.status, 500);
  assert.deepEqual(await early.json(), { error: 'no runtime' });
});

test('embedded HEAD replies complete normally and close exactly once', options, async () => {
  let closeCount = 0, closed;
  const request = new Request(url, { method: 'HEAD' });
  const response = await dispatchToHandler((_req, res) => {
    closed = once(res, 'close');
    res.on('close', () => closeCount++);
    res.writeHead(200, { 'Content-Length': '7' });
    res.end('ignored');
  }, request);
  assert.equal(response.body, null);
  assert.equal(response.headers.get('content-length'), '7');
  await closed;
  assert.equal(closeCount, 1);
  assert.equal(getEventListeners(request.signal, 'abort').length, 0);
});

function workerFixture() {
  const sent = [];
  const bridge = createWorkerRequests(message => sent.push(message));
  return { bridge, sent };
}

test('worker forwarding preserves binary bodies and removes abort listeners after a normal reply', options, async () => {
  const { bridge, sent } = workerFixture();
  const controller = new AbortController();
  const request = new Request(url, {
    method: 'POST', body: bytes(0, 128, 255), headers: { 'Accept-Encoding': 'gzip' }, signal: controller.signal,
  });
  const pending = bridge.forward('app', request);
  await new Promise(resolve => setImmediate(resolve));
  const [message] = sent;
  assert.equal(message.type, 'req');
  assert.equal(message.headers['accept-encoding'], undefined);
  assert.deepEqual(message.body, bytes(0, 128, 255));
  bridge.receive({ type: 'head', id: message.id, status: 206, headers: [['Content-Range', 'bytes 0-2/3']] });
  bridge.receive({ type: 'chunk', id: message.id, chunk: bytes(0, 128, 255) });
  bridge.receive({ type: 'end', id: message.id });
  const response = await pending;
  assert.equal(response.status, 206);
  assert.equal(response.headers.get('content-range'), 'bytes 0-2/3');
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes(0, 128, 255));
  assert.equal(getEventListeners(request.signal, 'abort').length, 0);
  controller.abort();
  assert.equal(sent.length, 1);
});

test('worker cancellation settles while uploading and before headers arrive', options, async () => {
  const { bridge, sent } = workerFixture();
  let cancelCount = 0;
  const uploadController = new AbortController();
  const request = new Request(url, {
    method: 'POST',
    body: new ReadableStream({ cancel() { cancelCount++; } }),
    duplex: 'half',
    signal: uploadController.signal,
  });
  const upload = bridge.forward('app', request);
  uploadController.abort();
  assert.equal((await upload).status, 499);
  assert.equal(cancelCount, 1);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(request.body.locked, false);
  assert.equal(sent.length, 0);

  const controller = new AbortController();
  const pending = bridge.forward('app', new Request(url, { signal: controller.signal }));
  controller.abort();
  const [start, cancel] = sent;
  assert.deepEqual(cancel, { type: 'abort', id: start.id });
  assert.equal((await pending).status, 499);
});

test('worker cancellation after headers rejects a pending read and forwards one abort', options, async () => {
  const { bridge, sent } = workerFixture();
  const controller = new AbortController();
  const pending = bridge.forward('app', new Request(url, { signal: controller.signal }));
  const [{ id }] = sent;
  bridge.receive({ type: 'head', id, status: 200 });
  const reader = (await pending).body.getReader();
  const read = assert.rejects(reader.read(), { name: 'AbortError' });
  controller.abort();
  await read;
  assert.deepEqual(sent.slice(1), [{ type: 'abort', id }]);
});

test('worker protocol errors reject live streams and a premature end returns 502', options, async () => {
  const { bridge, sent } = workerFixture();
  const pending = bridge.forward('lib', new Request(url));
  const [{ id }] = sent;
  bridge.receive({ type: 'head', id, status: 200 });
  const response = await pending;
  const failed = assert.rejects(response.text(), /model disconnected/);
  bridge.receive({ type: 'error', id, error: 'model disconnected' });
  bridge.receive({ type: 'end', id });
  await failed;

  const incomplete = bridge.forward('app', new Request(url));
  bridge.receive({ type: 'end', id: sent[1].id });
  assert.equal((await incomplete).status, 502);
});

test('cancelling a worker response body tells the backend to stop streaming', options, async () => {
  const { bridge, sent } = workerFixture();
  const request = new Request(url);
  const pending = bridge.forward('app', request);
  const [{ id }] = sent;
  bridge.receive({ type: 'head', id, status: 200 });
  await (await pending).body.cancel();
  bridge.receive({ type: 'end', id });
  assert.deepEqual(sent.slice(1), [{ type: 'abort', id }]);
  assert.equal(getEventListeners(request.signal, 'abort').length, 0);
});


test('worker exit settles all requests in every phase', options, async () => {
  const { bridge, sent } = workerFixture();
  const pending = bridge.forward('app', new Request(url));
  const streaming = bridge.forward('app', new Request(url));
  bridge.receive({ type: 'head', id: sent[1].id, status: 200 });
  const failed = assert.rejects((await streaming).text(), /backend stopped/);
  bridge.stop();
  await failed;
  assert.equal((await pending).status, 503);
  assert.equal((await bridge.forward('app', new Request(url))).status, 503);
});

test('desktop packaging includes the worker request bridge', () => {
  assert.ok(require('../desktop/package.json').build.files.includes('worker-requests.js'));
});
