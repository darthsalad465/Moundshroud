// Discovers reasoning controls and stores a separate effort preference for each model.
const path = require('node:path');
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const { readJson, writeJson } = require('./util');

const validModel = name => typeof name === 'string' && name.trim() === name && name.length > 0 && name.length <= 1024 && !/[\x00-\x1f\x7f]/.test(name);
const validValue = value => typeof value === 'boolean' || (typeof value === 'string' && /^[a-z][a-z0-9_-]{0,39}$/i.test(value));
const legacyKey = name => name.replace(/^ollama:/i, '').replace(/:latest$/i, '').toLowerCase();
const key = name => /^(?:gguf|lms|any):/i.test(name) ? name : legacyKey(name);
const directory = () => path.join(process.env.MOUNDSHROUD_DATA || process.env.MOUNDSHROUD_CODE_DATA_DIR || path.join(__dirname, '..', 'data'), 'model-effort');
const settingsFile = name => path.join(directory(), createHash('sha256').update(key(name)).digest('hex') + '.json');
const saved = name => {
  if (!validModel(name)) return undefined;
  const setting = readJson(settingsFile(name), null);
  if (setting) return validValue(setting.value) ? setting.value : undefined;
  const previous = readJson(path.join(path.dirname(directory()), 'model-effort.json'), []);
  const oldKey = legacyKey(name);
  const entry = Array.isArray(previous) ? previous.find(item => item?.model === oldKey) : undefined;
  return validValue(entry?.value) ? entry.value : undefined;
};
const set = (name, value) => {
  fs.mkdirSync(directory(), { recursive: true });
  writeJson(settingsFile(name), { model: name, value });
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
    if (/^claude-opus-4-5(?:-|$)/i.test(name)) return native('claude', named, 'high');
    if (/^claude-(?:(?:opus|sonnet)-4-6|mythos-preview)(?:-|$)/i.test(name)) return native('claude', [...named, 'max'], 'high');
    if (/^claude-(?:opus-4-[78]|(?:opus|sonnet|fable|mythos)-5|haiku-5-5)(?:-|$)/i.test(name)) {
      return native('claude', [...named, 'xhigh', 'max'], /^claude-(?:opus|haiku)-5-5(?:-|$)/i.test(name) ? 'medium' : 'high');
    }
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

let openRouterCatalog, openRouterUntil = 0;
async function routedProfile(provider, name) {
  if (provider !== 'openrouter') return hostedProfile(provider, name);
  if (!openRouterCatalog || Date.now() >= openRouterUntil) {
    openRouterUntil = Date.now() + 600000;
    openRouterCatalog = (async () => {
      try {
        const res = await fetch('https://openrouter.ai/api/v1/models?supported_parameters=reasoning', {
          signal: AbortSignal.timeout(3000), redirect: 'error',
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.data)) return new Set(data.data.filter(m => m.supported_parameters?.includes('reasoning')).map(m => m.id));
        }
      } catch (e) { /* An unavailable catalog leaves prompt guidance available. */ }
      openRouterUntil = Date.now() + 15000;
      return new Set();
    })();
  }
  return (await openRouterCatalog).has(name) ? native('openrouter', named) : fallback;
}

function apply(body, profile, value = saved(body.model)) {
  if (value == null || !profile.values.includes(value)) return body;
  const out = { ...body, effort: value, effortKind: profile.kind };
  if (profile.kind === 'ollama') out.think = value;
  if (['ollama', 'llama', 'lms'].includes(profile.kind) && ![false, 'off', 'none'].includes(value) && out.options?.num_predict > 0) {
    // These local engines count reasoning and the final answer against the same generation limit.
    const reserve = value === 'xhigh' || value === 'max' ? 8192 : 4096;
    out.options = { ...out.options, num_predict: Math.max(out.options.num_predict, reserve) };
  }
  if (profile.kind === 'prompt' && Array.isArray(out.messages)) {
    const index = out.messages.findIndex(message => message?.role === 'system' && typeof message.content === 'string');
    out.messages = out.messages.slice();
    const message = out.messages[index];
    if (message) out.messages[index] = { ...message, content: message.content + '\n\nReasoning preference: ' + guidance[value] };
    else out.messages.unshift({ role: 'system', content: guidance[value] });
  }
  return out;
}

function llamaOptions(body) {
  if (body.effortKind !== 'llama') return {};
  return typeof body.effort === 'boolean'
    ? { chat_template_kwargs: { enable_thinking: body.effort } }
    : { reasoning_effort: body.effort };
}

async function discoverOllama(name) {
  try {
    const response = await fetch('http://127.0.0.1:11434/api/show', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: name }),
      signal: AbortSignal.timeout(2500),
    });
    return ollamaProfile(response.ok ? await response.json() : null, name);
  } catch (e) { return ollamaProfile(null, name); }
}

async function ollamaRequest(body) {
  const value = saved(body.model);
  if (value === undefined) return body;
  const adjusted = apply(body, await discoverOllama(body.model), value);
  const { effort, effortKind, ...request } = adjusted;
  if (effortKind === 'prompt' && typeof request.prompt === 'string') request.prompt = guidance[effort] + '\n\n' + request.prompt;
  return request;
}

function guideExternal(model, text) {
  const value = saved(model);
  const instruction = value === false || value === 'off' || value === 'none' || value === 'minimal' || value === 'low' ? guidance.low
    : value === 'medium' ? guidance.medium : value != null ? guidance.high : '';
  return instruction ? text + '\n\n[Reasoning preference: ' + instruction + ']' : text;
}

module.exports = { validModel, validValue, saved, set, fallback, native, ollamaProfile, templateProfile, hostedProfile, routedProfile, apply, llamaOptions, discoverOllama, ollamaRequest, guideExternal };
