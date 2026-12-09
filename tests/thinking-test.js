// Chat › Show thinking: the switch exists on the live page, asks the model to think, opens the reasoning only when asked,
// and is remembered. Source checks only: no model is run here.
const fs = require('fs'), path = require('path');

module.exports = async ok => {
  const root = path.join(__dirname, '..'), html = fs.readFileSync(path.join(root, 'web', 'index.html'), 'utf8'), chat = fs.readFileSync(path.join(root, 'web', 'js', 'chat.js'), 'utf8');
  ok('show thinking: the switch is on the page the app serves (web/index.html)', /id="showthink"/.test(html));
  ok('show thinking: it asks the model to think even when Think harder is off', /think = opts\.voice \? false : \(showTh \|\| \$\('think'\)\.checked\)/.test(chat));
  ok('show thinking: thinking is only switched off for the faster retry, which drops the flag by name', /body\.think = false;/.test(chat) && /delete body\.think;/.test(chat));
  ok('show thinking: the reasoning is a dropdown in the bubble that says Thinking', /function thinkingHtml\(text, open\)/.test(chat) && /'<details class="think"' \+ \(open \? ' open' : ''\) \+ '><summary>Thinking<\/summary>/.test(chat));
  ok('show thinking: live and saved reasoning open when the shared option is on', /thinkingHtml\('', \$\('showthink'\)\.checked\)/.test(chat) && /thinkingHtml\(m.thinking, \$\('showthink'\)\.checked\)/.test(chat));
  ok('show thinking: a thinking model may send reasoning under any supported field', /\[mm.thinking, mm.reasoning, mm.reasoning_content\]/.test(chat));
  ok('show thinking: the choice is remembered', /ls\.get\('showthink', '0'\)/.test(chat) && /ls\.set\('showthink'/.test(chat));
  ok('show thinking: a model that cannot think is told so', /cannot show its thinking/.test(chat));
  const whip = fs.readFileSync(path.join(root, 'web', 'js', 'openwhip.js'), 'utf8');
  ok('show thinking: OpenWhip Turbo keeps a request that asks to think', /if \(j\.think !== true\) j\.think = false;/.test(whip) && !/^\s*j\.think = false;/m.test(whip));
  ok('show thinking: an answer with no thinking while it was asked for says so', /if \(showTh && !am\.thinking && am\.content\) am\.noThink = true;/.test(chat) && /no thinking shared/.test(chat));
  ok('model name: each answer records the model that actually replied, read from the reply', /if \(typeof j\.model === 'string' && j\.model\) am\.model = j\.model;/.test(chat) && /asked: selectedModel/.test(chat));
  ok('model name: it shows under the answer, with the swap named when another model answered', /🤖 ' \+ esc\(shortName\(m\.model\)\)/.test(chat) && /\(instead of /.test(chat));
  ok('model name: it is saved with the chat and read back', (chat.match(/model: m\.model, asked: m\.asked, noThink: m\.noThink/g) || []).length === 2);
  const { createAsk, modelRef } = require('../lib/mcode-providers');
  const frames = [
    { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: 'Provider summary' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 'opaque-signature' } },
    { type: 'content_block_start', index: 1, content_block: { type: 'text', text: 'Final answer' } },
    { type: 'message_stop' },
  ];
  let sent, live;
  const ask = createAsk(modelRef('anthropic/claude-opus-5-5'), 'fixture-key', async (_, request) => {
    sent = JSON.parse(request.body);
    return new Response(frames.map(frame => 'data: ' + JSON.stringify(frame) + '\n\n').join(''));
  });
  const state = { showThink: true };
  const result = await ask([{ role: 'user', content: 'Test reply' }], [], state, () => {}, thought => { live = thought; });
  ok('show thinking: the Agent streams a hosted summary separately from the answer and preserves its signature',
    result.ok && sent.thinking?.display === 'summarized' && live === 'Provider summary' && result.text === 'Final answer' &&
      result.providerParts[0]?.signature === 'opaque-signature');
  await ask([{ role: 'user', content: 'Test reply' }, { role: 'assistant', content: result.text, providerParts: result.providerParts },
    { role: 'user', content: 'Follow-up' }], [], state, () => {});
  ok('show thinking: signed provider sections are carried forward intact', sent.messages[1]?.content[0]?.signature === 'opaque-signature');
};
