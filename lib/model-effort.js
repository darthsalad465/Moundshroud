const path = require('node:path');
const { readJson, writeJson } = require('./util');

const file = () => path.join(process.env.MOUNDSHROUD_DATA || path.join(__dirname, '..', 'data'), 'model-effort.json');
const validModel = name => typeof name === 'string' && name.trim() === name && name.length > 0 && name.length <= 1024 && !/[\x00-\x1f\x7f]/.test(name);
const validValue = value => typeof value === 'boolean' || (typeof value === 'string' && /^[a-z][a-z0-9_-]{0,39}$/i.test(value));
const key = name => name.replace(/^ollama:/i, '').replace(/:latest$/i, '').toLowerCase();
const settings = () => readJson(file(), []);
const saved = name => validModel(name) ? settings().find(item => item.model === key(name))?.value : undefined;
const set = (name, value) => {
  const model = key(name);
  const entries = settings().filter(item => item.model !== model);
  if (value !== null) entries.push({ model, value });
  writeJson(file(), entries);
};

const named = ['low', 'medium', 'high'];
const guidance = {
  low: 'Work directly and make only the checks needed to answer correctly.',
  medium: 'Consider the relevant possibilities and check the answer before replying.',
  high: 'Check assumptions and edge cases, consider viable alternatives, and verify important conclusions before replying.'
};
const fallback = { kind: 'prompt', values: Object.keys(guidance) };
const native = (kind, values, defaultValue) => ({ kind, values, default: defaultValue });

function ollamaProfile(data, name) {
  if (Array.isArray(data?.thinking?.values)) {
    const values = [...new Set(data.thinking.values.filter(validValue))];
    if (values.some(value => value !== false)) return native('ollama', values, data.thinking.default);
    return fallback;
  }
  if (data?.capabilities?.includes('thinking')) {
    const family = data.details?.family || data.model_info?.['general.architecture'];
    if (family === 'gptoss' || family === 'gpt-oss' || /(?:^|\/)gpt-oss(?:[:/-]|$)/i.test(name)) return native('ollama', named, 'medium');
    return native('ollama', [false, true]);
  }
  // Older Ollama builds do not expose thinking.values, and GPT-OSS uses named levels even on these builds.
  if (!data && /(?:^|\/)gpt-oss(?:[:/-]|$)/i.test(name)) return native('ollama', named, 'medium');
  return fallback;
}

function templateProfile(meta, name) {
  if (['gpt-oss', 'gptoss'].includes(meta?.arch) || /gpt-oss/i.test(name)) return native('llama', named, 'medium');
  const template = meta?.chatTemplate || '';
  if (/bonsai[-_. /]*2[-_. /]*27b/i.test(name + ' ' + (meta?.name || '')) && /reasoning_effort/.test(template)) {
    return native('llama', ['medium', 'xhigh'], 'xhigh');
  }
  // A discrete model-specific list in a template can expose levels even for unfamiliar model families.
  const levels = [...new Set(Array.from(template.matchAll(/reasoning_effort\s*==\s*['"]([a-z][a-z0-9_-]{0,39})['"]/gi), match => match[1]))];
  if (levels.length > 1) return native('llama', levels);
  if (/\benable_thinking\b/.test(template)) return native('llama', [false, true]);
  return fallback;
}

function hostedProfile(provider, name) {
  if (provider === 'anthropic') {
    if (/^claude-(?:opus|sonnet)-4-6(?:-|$)/i.test(name)) return native('claude', /opus/i.test(name) ? [...named, 'max'] : named);
    if (/^claude-(?:opus|sonnet)-4-[7-9](?:-|$)|^claude-(?:opus|sonnet|fable)-[5-9](?:-|$)|^claude-mythos(?:-|$)/i.test(name)) return native('claude', [...named, 'xhigh', 'max']);
  }
  if (provider === 'openai') {
    if (/^o[134](?:-|$)/i.test(name)) return native('openai', named);
    if (/^gpt-5(?:-(?:mini|nano)|$)/i.test(name)) return native('openai', ['minimal', ...named]);
    if (/^gpt-5\.1(?:-|$)/i.test(name)) return native('openai', ['none', ...named]);
    if (/^gpt-5\.[2-9](?:$|-(?:mini|nano|codex|\d))/i.test(name) && !/-chat-/.test(name)) return native('openai', ['none', ...named, 'xhigh']);
  }
  if (provider === 'google' && /^gemini-3(?:[.-]|$)/i.test(name)) {
    return native('gemini', /flash/i.test(name) ? ['minimal', ...named] : ['low', 'high']);
  }
  return fallback;
}

function apply(body, profile, value = saved(body.model)) {
  if (value == null || !profile.values.includes(value)) return body;
  const out = { ...body, effort: value, effortKind: profile.kind };
  if (profile.kind === 'ollama') out.think = value;
  if (profile.kind === 'prompt' && Array.isArray(out.messages)) {
    out.messages = [{ role: 'system', content: guidance[value] }, ...out.messages];
  }
  return out;
}

function llamaOptions(body) {
  if (body.effortKind !== 'llama') return {};
  return typeof body.effort === 'boolean'
    ? { chat_template_kwargs: { enable_thinking: body.effort } }
    : { reasoning_effort: body.effort };
}

module.exports = { validModel, validValue, saved, set, fallback, native, ollamaProfile, templateProfile, hostedProfile, apply, llamaOptions };
