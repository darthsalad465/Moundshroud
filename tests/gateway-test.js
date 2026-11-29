// Check the app-to-gateway contract with an in-memory HTTP response and a synthetic key.
const http = require('node:http'), https = require('node:https');
const { EventEmitter } = require('node:events');
const { Readable } = require('node:stream');

module.exports = async function (ok) {
  const GW = require('../lib/gateway.js'), cloud = require('../lib/cloud.js');
  const key = 'sk-ant-api03-' + 'fixture'.repeat(12);
  const endpoint = 'http://127.0.0.1:32123';
  const replyText = 'hello from the fixture';
  const started = [], requests = [];
  const original = { available: GW.available, start: GW.start, address: GW.address,
    httpRequest: http.request, httpsRequest: https.request };
  const incoming = (chunks, statusCode = 200) => Object.assign(Readable.from(chunks), { statusCode });
  const event = (type, rest = {}) => 'event: ' + type + '\ndata: ' + JSON.stringify({ type, ...rest }) + '\n\n';

  GW.available = () => true;
  GW.start = async submitted => { started.push(submitted); return endpoint; };
  GW.address = () => endpoint;
  http.request = (options, callback) => {
    const request = new EventEmitter();
    request.end = payload => queueMicrotask(() => {
      const body = JSON.parse(payload);
      requests.push({ options, body });
      if (options.host !== '127.0.0.1' || options.port !== 32123 || options.path !== '/v1/messages') {
        callback(incoming(['{"error":{"message":"Unexpected fixture address"}}'], 400));
        return;
      }
      if (body.stream) {
        callback(incoming([
          event('message_start', { message: { model: body.model, usage: { input_tokens: 6 } } }),
          event('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'hello' } }),
          event('content_block_delta', { index: 0, delta: { type: 'text_delta', text: ' from the fixture' } }),
          event('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 4 } }),
          event('message_stop')
        ]));
      } else {
        callback(incoming([JSON.stringify({ model: body.model, content: [{ type: 'text', text: replyText }],
          stop_reason: 'end_turn', usage: { input_tokens: 6, output_tokens: 4 } })]));
      }
    });
    return request;
  };
  https.request = () => { throw new Error('The gateway fixture may not open an HTTPS connection'); };

  const ask = { model: 'claude-haiku-5-5', messages: [{ role: 'system', content: 'be brief' }, { role: 'user', content: 'hi' }], options: { num_predict: 16 } };
  try {
    const address = await cloud._t.address(key);
    ok('gateway: the app selects the configured HTTP endpoint', address.host === '127.0.0.1' &&
      address.port === 32123 && address.secure === false && address.path === '/v1/messages');
    ok('gateway: the startup receives the key and the app uses a placeholder header', started[0] === key && address.key === 'unused');
    const reply = await new Promise(resolve => cloud.once(ask, resolve, key));
    ok('gateway: the app parses the fixture response', reply?.message?.content === replyText && reply.done === true);
    const first = requests.at(-1);
    ok('gateway: the request has a model, system prompt, user message and placeholder key',
      first?.body.model === ask.model && first.body.system === 'be brief' &&
      first.body.messages[0]?.role === 'user' && first.body.messages[0]?.content === 'hi' &&
      !first.body.fallbacks && first.options.headers['x-api-key'] === 'unused');
    const sonnet = await new Promise(resolve => cloud.once({ ...ask, model: 'claude-sonnet-5-5' }, resolve, key));
    const fallback = requests.at(-1);
    ok('gateway: supported models get the fallback beta header', !!sonnet.message &&
      fallback?.body.fallbacks === 'default' && fallback.options.headers['anthropic-beta'] === 'server-side-fallback-2026-07-01');
    let streamed = '';
    await new Promise(resolve => cloud.streamTo({ ...ask, stream: true }, {
      writeHead() {}, write(chunk) { streamed += chunk; }, end: resolve, on() {}
    }, key));
    const rows = streamed.trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
    ok('gateway: streaming converts provider events to assistant updates',
      rows.some(row => row.message?.content === 'hello') && rows.some(row => row.done) && !rows.some(row => row.error));
    ok('gateway: the stream flag reaches the gateway', requests.at(-1)?.body.stream === true);

    GW.available = () => false;
    GW.address = () => '';
    const direct = await cloud._t.address(key);
    ok('gateway: without a gateway the app selects the direct address', direct.host === 'api.anthropic.com' &&
      direct.secure === true && direct.key === key);
  } finally {
    GW.available = original.available;
    GW.start = original.start;
    GW.address = original.address;
    http.request = original.httpRequest;
    https.request = original.httpsRequest;
  }
};
