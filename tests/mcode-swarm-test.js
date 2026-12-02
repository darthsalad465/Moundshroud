const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
const { createAsk, modelRef } = require('../lib/mcode-providers');

// Loaded in a separate mcode process. Only the provider transport and installed model list are faked.
function session(project) {
  const models = [{ name: 'mock-local', tools: true }];
  require('./lib/agent').list = cb => cb(true, models);
  require('./lib/model-finder').findAsync = async () => ({ models: [] });
  const native = require('./lib/harness-native');
  const create = native.create;
  native.create = options => create({
    ...options, dataDir: '', save: () => {},
    ...(options.persistHandoffs === false && !options.ask ? {
      prepare: async () => ({ ok: true }),
      ask: async messages => {
        assert.match(JSON.stringify(messages), /Give the coder the fixture/);
        return { ok: true, text: 'Local reviewer report' };
      },
    } : {}),
  });
  const assert = require('node:assert/strict');
  let workers = 0;
  let release;
  const overlap = new Promise(resolve => { release = resolve; });
  const stream = frames => new Response(frames.map(frame => 'data: ' + JSON.stringify(frame) + '\r\n\r\n').join(''));
  const chat = text => stream([{ choices: [{ delta: { content: text }, finish_reason: 'stop' }] }]);
  global.fetch = async (url, request) => {
    const body = JSON.parse(request.body);
    if (url.includes('api.openai.com')) {
      assert.equal(request.headers.Authorization, 'Bearer fake-openai');
      if (!body.tools) return chat('Give the coder the fixture and the tester the regression.');
      assert.match(JSON.stringify(body.messages), /Coder report/);
      assert.match(JSON.stringify(body.messages), /Tester report/);
      assert.match(JSON.stringify(body.messages), /Local reviewer report/);
      return chat('Integrated team report');
    }
    const continuation = JSON.stringify(body).includes(url.includes('anthropic') ? 'tool_result' : 'functionResponse');
    if (!continuation) {
      assert.match(JSON.stringify(body), /Give the coder the fixture/);
      if (++workers === 2) release();
      await overlap;
    }
    if (url.includes('anthropic.com')) {
      assert.equal(request.headers['x-api-key'], 'fake-anthropic');
      if (continuation) {
        assert.match(JSON.stringify(body.messages), /fixture value/);
        return stream([{ type: 'content_block_delta', delta: { type: 'text_delta', text: 'Coder report' } }, { type: 'message_stop' }]);
      }
      return stream([
        { type: 'content_block_start', index: 0, content_block: { type: 'tool_use', id: 'read-1', name: 'read_file', input: {} } },
        { type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: '{"path":' } },
        { type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: '"fixture.txt"}' } },
        { type: 'message_stop' },
      ]);
    }
    assert.match(url, /generativelanguage\.googleapis\.com/);
    assert.equal(request.headers['x-goog-api-key'], 'fake-google');
    if (continuation) {
      const parts = body.contents.flatMap(message => message.parts);
      assert.equal(parts.find(part => part.functionCall).thoughtSignature, 'opaque-signature');
      const result = parts.find(part => part.functionResponse).functionResponse;
      assert.equal(result.id, 'write-1');
      assert.match(result.response.output, /did not allow/);
      return stream([{ candidates: [{ content: { parts: [{ text: 'Tester report' }] }, finishReason: 'STOP' }] }]);
    }
    return stream([{ candidates: [{ content: { parts: [
      { functionCall: { name: 'write_file', id: 'write-1', args: { path: 'should-not-exist.txt', content: 'no' } }, thoughtSignature: 'opaque-signature' },
    ] }, finishReason: 'STOP' }] }]);
  };
  process.argv = [process.execPath, 'mcode', '--model', 'mock-local', '--dir', project];
  require('./lib/moundshroud-code');
}

module.exports = async ok => {
  const root = path.resolve(__dirname, '..');
  const cli = path.join(root, 'lib', 'moundshroud-code.js');
  for (const [width, height] of [[115, 23], [67, 16], [40, 10]]) {
    const frame = execFileSync(process.execPath, [cli, '--demo-swarm', '--width', width, '--height', height],
      { encoding: 'utf8', env: { ...process.env, MS_FORCE_TTY: '1', NO_COLOR: '' } })
      .replace(/\u001b\[[0-9;]*m/g, '').trimEnd().split(/\r?\n/);
    ok('mcode swarm: fits the ' + width + '×' + height + ' terminal and keeps all roles visible',
      frame.length === height && frame.every(line => [...line].length <= width) &&
        ['planner', 'coder', 'tester'].every(role => frame.some(line => line.includes(role))), frame.join('\n'));
  }

  const cancelled = createAsk(modelRef('openai/example'), 'fixture-key', async (_, options) => new Promise((resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true });
  }));
  const control = {};
  const pending = cancelled([], null, control, () => {});
  control.ctl.req.destroy();
  assert.deepEqual(await pending, { ok: false, error: 'Stopped.' });
  assert.equal(control.ctl, null);
  ok('mcode swarm: abort cancels the active provider request', true);

  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'mcode-swarm-'));
  const config = path.join(project, 'roles.json');
  fs.writeFileSync(path.join(project, 'fixture.txt'), 'fixture value');
  const child = spawn(process.execPath, ['-e', '(' + session.toString() + ')(' + JSON.stringify(project) + ')'], {
    cwd: root, windowsHide: true, env: { ...process.env, NO_COLOR: '1', MS_SWARM_FILE: config, OPENAI_API_KEY: 'fake-openai',
      ANTHROPIC_API_KEY: 'fake-anthropic', GEMINI_API_KEY: 'fake-google', OPENROUTER_API_KEY: 'fake-openrouter' },
  });
  let output = '', denied = false;
  try {
    const completed = new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('close', resolve);
    });
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', chunk => { output += chunk; });
    child.stdout.on('data', chunk => {
      output += chunk;
      if (!denied && output.includes('/swarm no 1')) { denied = true; child.stdin.write('/swarm no 1\n'); }
      if (output.includes('swarm · Complete')) child.stdin.end();
    });
    child.stdin.on('error', () => {});
    child.stdin.write('/swarm providers\n/swarm set planner openai/test\n/swarm set coder anthropic/test\n' +
      '/swarm set tester google/test\n/swarm add reviewer Audits formatting\n/swarm set reviewer mock-local\n' +
      '/swarm lead planner\n/swarm board\nCoordinate the workflow\n');
    const timer = setTimeout(() => child.kill(), 12000);
    try { await completed; } finally { clearTimeout(timer); }
    const saved = JSON.parse(fs.readFileSync(config, 'utf8'));
    ok('mcode swarm: the CLI plans, overlaps hosted workers alongside a local role, handles approval and synthesizes their reports',
      ['key configured', 'Integrated team report', 'swarm · Complete'].every(text => output.includes(text)) &&
        denied && saved.leader === 'planner' && !fs.existsSync(path.join(project, 'should-not-exist.txt')) &&
        !output.includes('fake-openai') && !JSON.stringify(saved).includes('fake-openai'), output);
  } finally {
    child.kill();
    fs.rmSync(project, { recursive: true, force: true });
  }
};
