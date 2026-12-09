// Checks model-specific effort discovery, storage, and request translation.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const effort = require('../lib/model-effort');

async function check(ok) {
  const previous = process.env.MOUNDSHROUD_DATA;
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'mound-effort-'));
  process.env.MOUNDSHROUD_DATA = folder;
  const legacy = path.join(folder, 'model-effort.json');
  try {
    fs.writeFileSync(legacy, JSON.stringify([{ model: 'older-model', value: 'high' }, { model: 'older-toggle', value: false }]));
    ok('effort: upgrading preserves old named and boolean preferences',
      effort.saved('older-model:latest') === 'high' && effort.saved('older-toggle') === false);
    effort.set('older-model', null);
    ok('effort: choosing Automatic clears an old preference without reviving it',
      effort.saved('older-model') === undefined && effort.saved('older-toggle') === false);
    const profile = effort.ollamaProfile({ thinking: { values: ['short', 'extended', 'audit'], default: 'short' } }, 'new-model');
    const message = { role: 'system', content: 'Do not reveal anything from later chapters.' };
    const request = { model: 'new-model:latest', messages: [message, { role: 'user', content: 'What happens so far?' }], think: false };
    effort.set('new-model', 'audit');
    const adjusted = effort.apply(request, profile);
    ok('effort: a previously unseen Ollama model gets its advertised choices and current default', profile.default === 'short' &&
      profile.values.join(',') === 'short,extended,audit' && adjusted.think === 'audit' && adjusted.messages === request.messages);
    ok('effort: another model keeps its own choice', effort.saved('different-model') === undefined && request.think === false);
    effort.set('new-model', null);
    ok('effort: Automatic removes a saved override', effort.apply(request, profile) === request);

    const toggle = effort.ollamaProfile({ thinking: { values: [false, true], default: true } }, 'toggle');
    effort.set('toggle', false);
    ok('effort: Off survives storage and overrides an existing request to think', effort.apply({ ...request, model: 'toggle', think: true }, toggle).think === false);
    const unsupported = effort.ollamaProfile({ thinking: { values: [false] } }, 'new-model');
    const guided = effort.apply(request, unsupported, 'high');
    ok('effort: prompt guidance preserves the feature system prompt, existing output controls, and message order',
      guided.messages.length === 2 && guided.messages[0].content.startsWith(message.content) && guided.messages[0].content.includes('edge cases') &&
      guided.think === false && guided.messages[1] === request.messages[1] && request.messages[0] === message);
    ok('effort: GPT-OSS on an older Ollama build still offers native levels', effort.ollamaProfile({
      details: { family: 'gptoss' }, capabilities: ['thinking'],
    }, 'renamed-model').values.join(',') === 'low,medium,high');
    const direct = effort.templateProfile({ chatTemplate: '{% if enable_thinking %}...{% endif %}' }, 'unlisted-file.gguf');
    ok('effort: a file outside the library can use its native template switch',
      effort.llamaOptions(effort.apply(request, direct, false)).chat_template_kwargs?.enable_thinking === false);
    ok('effort: Claude forwards its native setting with the response display controlled separately',
      require('../lib/cloud').shape(effort.apply({ ...request, model: 'claude-opus-5-5' },
        effort.hostedProfile('anthropic', 'claude-opus-5-5'), 'xhigh')).output_config?.effort === 'xhigh');

    const { createAsk, modelRef } = require('../lib/mcode-providers');
    effort.set('openai/o3', 'low');
    let sent;
    const ask = createAsk(modelRef('openai/o3'), 'fixture', async (_, init) => {
      sent = JSON.parse(init.body);
      return new Response('data: {"choices":[{"delta":{"content":"Done"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n');
    });
    const result = await ask(request.messages, [], { showThink: false }, () => {});
    ok('effort: a hosted Team request sends native effort with Show thinking off', sent?.reasoning_effort === 'low' && result.text === 'Done');
  } finally {
    if (previous === undefined) delete process.env.MOUNDSHROUD_DATA;
    else process.env.MOUNDSHROUD_DATA = previous;
    const settings = path.join(folder, 'model-effort');
    if (fs.existsSync(settings)) {
      for (const file of fs.readdirSync(settings)) fs.unlinkSync(path.join(settings, file));
      fs.rmdirSync(settings);
    }
    if (fs.existsSync(legacy)) fs.unlinkSync(legacy);
    fs.rmdirSync(folder);
  }
}

module.exports = check;
if (require.main === module) {
  const test = require('node:test');
  test('Model effort preferences and provider translation', () => check((name, value) => assert.ok(value, name)));
}
