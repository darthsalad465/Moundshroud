// Tests mcode swarm and team runs against scripted fake models: planning, direction from the orchestrator, review and results.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
const { createAsk, modelRef } = require('../lib/mcode-providers');

// Loaded in a separate mcode process. Only the provider transport and installed model list are faked.
function session(project) {
  const models = [{ name: 'mock-local', tools: true }];
  const assert = require('node:assert/strict');
  const started = new Set();
  let release;
  const overlap = new Promise(resolve => { release = resolve; });
  async function begin(role) {
    started.add(role);
    if (started.size === 12) release();
    await overlap;
  }
  require('./lib/agent').list = cb => cb(true, models);
  require('./lib/mcode-providers').catalogOffline = () => false;
  require('./lib/model-finder').findAsync = async () => ({ models: [] });
  require('./lib/mcode-pc').create = () => ({ sample: async () => ({
    at: new Date(), ramGB: 32, vramGB: 8, rows: [['CPU', 'Test processor'], ['Memory', '32 GiB'], ['GPU', 'Test graphics']],
  }) });
  const native = require('./lib/harness-native');
  const create = native.create;
  native.create = options => create({
    ...options, dataDir: '', save: () => {},
    ...(options.persistHandoffs === false && !options.ask ? {
      prepare: async () => ({ ok: true }),
      ask: async messages => {
        const prompt = messages.at(-1).content;
        if (prompt.includes('Direction from orchestrator')) {
          assert.match(prompt, /Direction from orchestrator planner/);
          assert.match(prompt, /planner coordinates the fixture work/);
          return { ok: true, text: 'Local reviewer applied planner direction' };
        }
        await begin('reviewer');
        return { ok: true, text: 'Local reviewer initial report' };
      },
    } : {}),
  });
  const stream = frames => new Response(frames.map(frame => 'data: ' + JSON.stringify(frame) + '\r\n\r\n').join(''));
  const chat = text => stream([{ choices: [{ delta: { content: text }, finish_reason: 'stop' }] }]);
  global.fetch = async (url, request) => {
    const body = JSON.parse(request.body);
    if (url.includes('api.openai.com')) {
      assert.equal(request.headers.Authorization, 'Bearer fake-openai');
      const prompt = body.messages.at(-1).content;
      assert.doesNotMatch(prompt, /Check the exact spelling/);
      if (!body.tools) {
        await begin(body.model);
        return chat(body.model + ' coordinates the fixture work');
      }
      if (prompt.startsWith('Integrate and verify')) {
        assert.match(prompt, /Coder report/);
        assert.match(prompt, /Tester report/);
        assert.match(prompt, /Local reviewer applied planner direction/);
        return chat('Integrated team report from ' + body.model);
      }
      if (!prompt.includes('Direction from orchestrator')) await begin(body.model);
      return chat(body.model + ' report');
    }
    if (url.includes('anthropic.com')) {
      assert.equal(request.headers['x-api-key'], 'fake-anthropic');
      const prompt = body.messages.at(-1).content;
      if (JSON.stringify(prompt).includes('Check the exact spelling')) {
        return stream([{ type: 'content_block_delta', delta: { type: 'text_delta', text: 'Private coder reply' } }, { type: 'message_stop' }]);
      }
      const continuation = JSON.stringify(prompt).includes('tool_result') || JSON.stringify(prompt).includes('Direction from orchestrator');
      if (continuation) {
        assert.match(JSON.stringify(body.messages), /fixture value/);
        return stream([{ type: 'content_block_delta', delta: { type: 'text_delta', text: 'Coder report' } }, { type: 'message_stop' }]);
      }
      await begin('coder');
      return stream([
        { type: 'content_block_start', index: 0, content_block: { type: 'tool_use', id: 'read-1', name: 'read_file', input: {} } },
        { type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: '{"path":' } },
        { type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: '"fixture.txt"}' } },
        { type: 'message_stop' },
      ]);
    }
    assert.match(url, /generativelanguage\.googleapis\.com/);
    assert.equal(request.headers['x-goog-api-key'], 'fake-google');
    const prompt = JSON.stringify(body.contents.at(-1).parts);
    assert.doesNotMatch(prompt, /Check the exact spelling/);
    const continuation = /functionResponse|Direction from orchestrator/.test(prompt);
    if (continuation) {
      const parts = body.contents.flatMap(message => message.parts);
      assert.equal(parts.find(part => part.functionCall).thoughtSignature, 'opaque-signature');
      const result = parts.find(part => part.functionResponse).functionResponse;
      assert.equal(result.id, 'write-1');
      assert.match(result.response.output, /did not allow/);
      return stream([{ candidates: [{ content: { parts: [{ text: 'Tester report' }] }, finishReason: 'STOP' }] }]);
    }
    await begin('tester');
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

  let connected;
  const connection = new Promise(resolve => { connected = resolve; });
  const cancelled = createAsk(modelRef('openai/example'), 'fixture-key', async (_, options) => new Promise((resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true });
    connected();
  }));
  const control = {};
  const pending = cancelled([], null, control, () => {});
  await connection;
  control.ctl.req.destroy();
  assert.deepEqual(await pending, { ok: false, error: 'Stopped.' });
  assert.equal(control.ctl, null);
  ok('mcode swarm: abort cancels the active provider request', true);

  const freeId = 'free:blockrun/poolside/laguna-xs-2.1';
  let sent;
  const anonymous = createAsk(modelRef(freeId), 'must-not-be-transmitted', async (url, options) => {
    sent = { url, headers: options.headers, body: JSON.parse(options.body) };
    return new Response('data: {"choices":[{"delta":{"content":"4"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n');
  });
  const privacy = require('../lib/privacy');
  const originalChoice = privacy.choice;
  const offline = require('../lib/offline');
  const originalOffline = offline.isAppOffline;
  let reply;
  try {
    privacy.choice = () => ({ appOffline: false });
    offline.isAppOffline = () => false;
    reply = await anonymous([{ role: 'user', content: 'What is 2 + 2?' }], [], {}, () => {});
  } finally {
    privacy.choice = originalChoice;
    offline.isAppOffline = originalOffline;
  }
  ok('mcode providers: the catalog streams anonymous models without authorization and rejects unlisted IDs',
    reply.ok && reply.text === '4' && sent?.url === 'https://blockrun.ai/api/v1/chat/completions' &&
    !sent.headers.Authorization && sent.body.model === 'poolside/laguna-xs-2.1' &&
    !modelRef('free:blockrun/unknown') && !modelRef('blockrun/unknown'));

  const native = require('../lib/harness-native');
  const model = modelRef('free:blockrun/nvidia/minimax-m3.1-flash');
  const harness = native.create({ prepare: () => { throw new Error('Hosted models must skip local preparation'); } });
  const started = await harness.start({
    mode: 'code',
    dir: os.tmpdir(),
    check: { model: 'free:blockrun/' + model.model, agentModel: model.model, ctx: 32768, hosted: true, hostedAsk: async () => ({ ok: true, text: 'Done.', calls: [] }) },
  });
  assert.equal(started.ok, true, started.error);
  harness.stop();
  ok('mcode providers: a featured hosted model starts in Code mode without an Ollama model copy', true);

  const catalog = require('../lib/free-api-catalog');
  const swarmModels = require('../web/js/mcode-swarm');
  const all = Object.values(catalog.providers).flatMap(catalog.modelsFor);
  const bulk = swarmModels.addModelRoles([], swarmModels.selectModelGroup(all, 'all'));
  assert.equal(bulk.length, all.length);
  assert.equal(new Set(bulk.map(role => role.name)).size, all.length);
  assert.equal(bulk.filter(role => role.lead).length, 1);
  assert.deepEqual(swarmModels.addModelRoles(bulk, all), []);
  ok('mcode swarm: the full catalog fits in a deduplicated roster with unique role names', true);

  const hostedRoles = swarmModels.addModelRoles([], swarmModels.selectModelGroup(all, 'featured'));
  const transport = require('../lib/mcode-providers');
  const originalAsk = transport.createAsk;
  const firstTurns = new Set();
  let release;
  const overlap = new Promise(resolve => { release = resolve; });
  let lockdown = true;
  const team = require('../lib/mcode-team').create({ isOffline: () => lockdown });
  const input = {
    dir: root, task: 'Compare fixture approaches and report a short recommendation.',
    roles: hostedRoles, leads: hostedRoles.filter(role => role.lead).map(role => role.name),
  };
  try {
    transport.createAsk = ref => async () => {
      firstTurns.add(ref.provider);
      if (firstTurns.size === 2) release();
      await overlap;
      return { ok: true, text: 'Fixture report from ' + ref.provider, calls: [] };
    };
    assert.match(team.start(input).error, /Offline Lockdown/);
    assert.equal(firstTurns.size, 0);
    lockdown = false;
    assert.equal(team.start(input).ok, true);
    const deadline = Date.now() + 5000;
    while (team.current().active && Date.now() < deadline) {
      team.pump();
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    assert.equal(team.current().phase, 'Complete');
    assert.deepEqual([...firstTurns].sort(), ['blockrun', 'ovhcloud-ai-endpoints']);
    assert.ok(team.current().members.every(member => member.last.includes('Fixture report')));
    ok('mcode swarm: both featured providers run concurrently and Offline Lockdown prevents hosted requests', true);
  } finally {
    release();
    team.stop(false);
    transport.createAsk = originalAsk;
  }

  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'mcode-swarm-'));
  const config = path.join(project, 'roles.json');
  fs.writeFileSync(path.join(project, 'fixture.txt'), 'fixture value');
  const child = spawn(process.execPath, ['-e', '(' + session.toString() + ')(' + JSON.stringify(project) + ')'], {
    cwd: root, windowsHide: true, env: { ...process.env, NO_COLOR: '1', MS_SWARM_FILE: config, OPENAI_API_KEY: 'fake-openai',
      ANTHROPIC_API_KEY: 'fake-anthropic', GEMINI_API_KEY: 'fake-google', OPENROUTER_API_KEY: 'fake-openrouter' },
  });
  let output = '', denied = false, messaged = false;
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
      if (!messaged && output.includes('swarm · Complete')) {
        messaged = true;
        child.stdin.write('/swarm view coder\nCheck the exact spelling\n');
      }
      if (output.includes('Private coder reply')) child.stdin.end();
    });
    child.stdin.on('error', () => {});
    const extra = ['design', 'quality', 'coder2', 'coder3', 'coder4', 'coder5', 'coder6', 'reviewer3'];
    child.stdin.write('/swarm providers\n/pc full\n/swarm set planner openai/planner\n/swarm set coder anthropic/test\n' +
      '/swarm set tester google/test\n/swarm add reviewer Audits formatting\n/swarm set reviewer mock-local\n' +
      extra.map(name => '/swarm add ' + name + '\n/swarm set ' + name + ' openai/' + name).join('\n') + '\n' +
      '/swarm lead planner design quality\n/swarm route reviewer planner\n/swarm route coder design\n/swarm route tester quality\n' +
      '/swarm board\nCoordinate the workflow\n');
    const timer = setTimeout(() => child.kill(), 18000);
    try { await completed; } finally { clearTimeout(timer); }
    const saved = JSON.parse(fs.readFileSync(config, 'utf8'));
    ok('mcode swarm: twelve roles start together, three orchestrators synthesize, and one role accepts a private follow-up',
      ['key configured', 'Test processor', 'Integrated team report from planner', 'Integrated team report from design',
        'Integrated team report from quality', 'Local reviewer applied planner direction', 'swarm · Complete', 'Private coder reply'].every(text => output.includes(text)) &&
        denied && saved.leads.join() === 'planner,design,quality' && saved.roles.length === 12 &&
        saved.routes.reviewer === 'planner' && !fs.existsSync(path.join(project, 'should-not-exist.txt')) &&
        !output.includes('fake-openai') && !JSON.stringify(saved).includes('fake-openai'), output);
  } finally {
    child.kill();
    fs.rmSync(project, { recursive: true, force: true });
  }
};
