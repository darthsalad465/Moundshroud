// Hosted model transports for the native mcode harness. Credentials stay in the terminal process.
const { randomUUID } = require('crypto');
const fs = require('node:fs');
const path = require('node:path');
const secret = require('./winsecret');
const { textOf, claudeSummary } = require('./model-thinking');
const effort = require('./model-effort');
const freeCatalog = require('./free-api-catalog');
const offline = require('./offline');
const privacy = require('./privacy');

const providers = {
  openai: { label: 'OpenAI', keys: ['OPENAI_API_KEY'], url: 'https://api.openai.com/v1/chat/completions' },
  anthropic: { label: 'Anthropic', keys: ['ANTHROPIC_API_KEY'], saved: 'anthropic', url: 'https://api.anthropic.com/v1/messages' },
  google: { label: 'Google', keys: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'], saved: 'google-gemini' },
  openrouter: { label: 'OpenRouter', keys: ['OPENROUTER_API_KEY'], saved: 'openrouter', url: 'https://openrouter.ai/api/v1/chat/completions' },
};
for (const provider of Object.values(freeCatalog.providers)) {
  if (!Object.hasOwn(providers, provider.id)) providers[provider.id] = {
    label: provider.name, keys: provider.keys, saved: provider.id, anonymous: provider.anonymous,
    url: provider.baseUrl + '/chat/completions', catalogOnly: true,
  };
}

function modelRef(value) {
  if (freeCatalog.isCatalogModel(value)) {
    const route = freeCatalog.resolve(value);
    return route && { provider: route.provider.id, model: route.model.id, route };
  }
  if (typeof value !== 'string') return null;
  const slash = value.indexOf('/');
  if (slash < 1) return null;
  const provider = value.slice(0, slash).toLowerCase();
  const model = value.slice(slash + 1);
  return Object.hasOwn(providers, provider) && !providers[provider].catalogOnly && /^[\w.:@+/-]{1,150}$/.test(model) ? { provider, model } : null;
}

const requiresKey = ref => !ref.route?.provider.anonymous;
const catalogOffline = () => offline.isAppOffline() || !!privacy.choice().appOffline;

async function credential(provider) {
  const p = providers[provider];
  if (!p || p.anonymous) return '';
  for (const name of p.keys) {
    const key = process.env[name]?.trim();
    if (key) return key;
  }
  if (!p.saved) return '';
  const cloud = require('./cloud');
  await cloud.ready;
  return cloud.getProviderKey(p.saved);
}

function keyStore(dataDir, encryption = secret) {
  const file = path.join(dataDir, 'mcode-provider-keys.json');
  const cache = new Map();
  function read() {
    try { return JSON.parse(fs.readFileSync(file, 'utf8')) || {}; }
    catch { return {}; }
  }
  return {
    async credential(provider) {
      const blob = read()[provider];
      if (typeof blob === 'string') {
        if (cache.get(provider)?.blob !== blob) cache.set(provider, { blob, value: encryption.unprotect(blob).catch(() => '') });
        const key = await cache.get(provider).value;
        if (key) return key;
      }
      return credential(provider);
    },
    saved: provider => typeof read()[provider] === 'string',
    async set(provider, key) {
      if (!Object.hasOwn(providers, provider) || providers[provider].anonymous) return { ok: false, error: 'Choose a provider that needs a key.' };
      if (key !== null && (typeof key !== 'string' || !/^[\x21-\x7e]{1,1024}$/.test(key))) return { ok: false, error: 'Enter a valid API key.' };
      try {
        const blob = key === null ? null : await encryption.protect(key);
        const record = read();
        if (blob) record[provider] = blob;
        else delete record[provider];
        fs.mkdirSync(dataDir, { recursive: true });
        const temp = file + '.' + process.pid + '.tmp';
        fs.writeFileSync(temp, JSON.stringify(record), { mode: 0o600 });
        fs.renameSync(temp, file);
        cache.delete(provider);
        return { ok: true };
      } catch { return { ok: false, error: 'Could not update the encrypted key. Environment variables are also supported.' }; }
    },
  };
}

function commandEnv() {
  const env = { ...process.env };
  const names = new Set(Object.values(providers).flatMap(p => p.keys));
  for (const name of Object.keys(env)) if (names.has(name.toUpperCase())) delete env[name];
  return env;
}

function chatMessages(messages) {
  return messages.map(m => {
    const item = { role: m.role, content: m.content || (m.tool_calls?.length ? null : '') };
    if (m.tool_call_id) item.tool_call_id = m.tool_call_id;
    if (m.tool_calls?.length) item.tool_calls = m.tool_calls.map(c => ({
      id: c.id, type: 'function', function: { name: c.function.name, arguments: typeof c.function.arguments === 'string' ? c.function.arguments : JSON.stringify(c.function.arguments || {}) },
    }));
    return item;
  });
}

function blockMessages(messages, google) {
  const result = [];
  for (const m of messages) {
    if (m.role === 'system') continue;
    const role = m.role === 'assistant' ? (google ? 'model' : 'assistant') : 'user';
    let blocks;
    if (m.role === 'tool') {
      blocks = google
        ? [{ functionResponse: { name: m.tool_name, response: { output: m.content }, ...(m.tool_call_id.startsWith('mcode-') ? {} : { id: m.tool_call_id }) } }]
        : [{ type: 'tool_result', tool_use_id: m.tool_call_id, content: m.content }];
    } else if (m.providerParts?.length) {
      // Signed provider blocks are replayed intact with their tool calls.
      blocks = m.providerParts;
    } else {
      blocks = m.content ? [google ? { text: m.content } : { type: 'text', text: m.content }] : [];
      for (const c of m.tool_calls || []) blocks.push(google
        ? { functionCall: { name: c.function.name, args: c.function.arguments } }
        : { type: 'tool_use', id: c.id, name: c.function.name, input: c.function.arguments });
    }
    if (!blocks.length) continue;
    const property = google ? 'parts' : 'content';
    const previous = result.at(-1);
    if (previous?.role === role) previous[property].push(...blocks);
    else result.push({ role, [property]: [...blocks] });
  }
  return result;
}

async function requestFor(ref, key, messages, tools = [], showThink) {
  const { provider, model } = ref;
  const name = (ref.route ? 'free:' : '') + provider + '/' + model;
  const selected = effort.saved(name) ?? effort.saved(model);
  const request = { model: name, messages };
  const applied = selected === undefined ? request : effort.apply(request, await effort.routedProfile(provider, model.replace(/^models\//, '')), selected);
  messages = applied.messages;
  const headers = { 'Content-Type': 'application/json', Accept: 'text/event-stream' };
  const system = messages.filter(m => m.role === 'system').map(m => m.content).join('\n');
  const url = ref.route ? ref.route.provider.baseUrl + '/chat/completions' : providers[provider].url;
  if (provider === 'anthropic') {
    headers['x-api-key'] = key;
    headers['anthropic-version'] = '2023-06-01';
    const body = { model, system, messages: blockMessages(messages, false), max_tokens: 8192, stream: true };
    if (applied.effortKind === 'claude') body.output_config = { effort: applied.effort };
    const thinking = showThink || applied.effortKind === 'claude' ? claudeSummary(model) : undefined;
    if (thinking) body.thinking = showThink ? thinking : { ...thinking, display: 'omitted' };
    if (tools.length) body.tools = tools.map(({ function: f }) => ({ name: f.name, description: f.description, input_schema: f.parameters }));
    return { url, headers, body };
  }
  if (provider === 'google') {
    headers['x-goog-api-key'] = key;
    const body = { systemInstruction: { parts: [{ text: system }] }, contents: blockMessages(messages, true) };
    if (tools.length) body.tools = [{ functionDeclarations: tools.map(({ function: f }) => ({
      name: f.name, description: f.description, parametersJsonSchema: f.parameters,
    })) }];
    const id = model.replace(/^models\//, '');
    if (showThink && /^gemini-(?:2\.5|[3-9](?:\.|-|$))/i.test(id)) body.generationConfig = { thinkingConfig: { includeThoughts: true } };
    if (applied.effortKind === 'gemini') {
      body.generationConfig = { thinkingConfig: { includeThoughts: !!showThink, thinkingLevel: applied.effort.toUpperCase() } };
    }
    return { url: 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(id) + ':streamGenerateContent?alt=sse', headers, body };
  }
  if (requiresKey(ref)) headers.Authorization = 'Bearer ' + key;
  const body = { model, messages: chatMessages(messages), stream: true };
  if (tools.length) body.tools = tools;
  if (provider === 'openai') { body.max_completion_tokens = 16384; body.store = false; }
  else body.max_tokens = ref.route?.provider.anonymous && provider === 'blockrun' ? 4096 : 8192;
  if (applied.effortKind === 'openai') body.reasoning_effort = applied.effort;
  if (applied.effortKind === 'openrouter') body.reasoning = { effort: applied.effort, exclude: !showThink };
  return { url, headers, body };
}

async function* events(body) {
  const decoder = new TextDecoder();
  let buffer = '';
  let data = [];
  function consume(line) {
    if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
    if (line || !data.length) return null;
    const value = data.join('\n');
    data = [];
    return value === '[DONE]' ? { finished: true } : JSON.parse(value);
  }
  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    let end;
    while ((end = buffer.indexOf('\n')) >= 0) {
      const value = consume(buffer.slice(0, end).replace(/\r$/, ''));
      buffer = buffer.slice(end + 1);
      if (value) yield value;
    }
    if (buffer.length > 2e6) throw new Error('Streaming frame was too large.');
  }
  buffer += decoder.decode();
  if (buffer) consume(buffer.replace(/\r$/, ''));
  const value = consume('');
  if (value) yield value;
}

const deadlineMarker = /(?:\[Error:\s*)?The response exceeded the gateway['’]s time limit and was cut off\.\s*\(code:\s*deadline\)\]?\s*$/i;
const isDeadline = error => [error?.code, error?.type].includes('deadline') ||
  deadlineMarker.test(String(error?.message || error || '').trim());

function createAsk(ref, key, fetchResponse = fetch) {
  const label = providers[ref.provider].label;
  const deadline = text => ({
    ok: false, deadline: true, continuable: true, partialText: text.trim(),
    error: label + ' cut off the reply at its gateway time limit. Send “continue” to resume, or ask for a smaller step.',
  });
  const outputLimit = text => ({
    ok: false, continuable: true, partialText: text.trim(),
    error: label + ' reached the reply length limit. Send “continue” to resume.',
  });
  const failure = status => ({ ok: false, error: label + ' API ' + (
    status === 401 || status === 403 ? 'rejected the credentials or model access (HTTP ' + status + ').' :
    status === 429 ? 'rate or quota limit reached (HTTP 429).' :
    status ? 'rejected the request (HTTP ' + status + '). Check the model ID and tool support.' :
    'stream ended before a complete response arrived.'
  ) });
  return async (messages, tools, state, onText, onThink) => {
    if (ref.route && catalogOffline()) return { ok: false, error: 'App Offline Lockdown is on. Choose a local model.' };
    const { url, headers, body } = await requestFor(ref, key, messages, tools || [], state.showThink);
    const ctl = new AbortController();
    const control = { req: { destroy: () => ctl.abort() } };
    state.ctl = control;
    try {
      const first = await attempt(body, state, ctl, onText, onThink, url, headers);
      if (!first.deadline || first.partialText || !ref.route?.provider.anonymous ||
          !body.max_tokens || ctl.signal.aborted || state.signal?.aborted || catalogOffline()) return first;
      onText?.('');
      onThink?.('');
      return await attempt({ ...body, max_tokens: Math.min(2048, Math.floor(body.max_tokens / 2)) }, state, ctl, onText, onThink, url, headers);
    } finally {
      if (state.ctl === control) state.ctl = null;
    }
  };

  async function attempt(body, state, ctl, onText, onThink, url, headers) {
    let text = '', thought = '', ended = false, promptTokens = 0;
    const calls = new Map(), providerParts = [];
    const speak = delta => { if (delta) { text += delta; onText?.(text); } };
    const consider = delta => { if (state.showThink && typeof delta === 'string' && delta) { thought += delta; onThink?.(thought); } };
    const anthropicBlocks = new Map();
    try {
      const signals = [ctl.signal, AbortSignal.timeout(180000)];
      if (state.signal) signals.push(state.signal);
      const response = await fetchResponse(url, { method: 'POST', headers, body: JSON.stringify(body), redirect: 'error',
        signal: AbortSignal.any(signals) });
      if (!response.ok) {
        await response.body?.cancel();
        return response.status === 504 ? deadline(text) : failure(response.status);
      }
      if (!response.body) return failure();
      for await (const e of events(response.body)) {
        if (e.error || e.type === 'error') return isDeadline(e.error || e) ? deadline(text.replace(deadlineMarker, '')) : failure();
        if (ref.provider === 'anthropic') {
          const b = e.content_block;
          const delta = e.delta;
          const index = e.index ?? 0;
          if (b) anthropicBlocks.set(index, { ...b });
          if (b?.type === 'thinking') consider(b.thinking);
          if (b?.type === 'text') speak(b.text);
          if (b?.type === 'tool_use') calls.set(e.index, { id: b.id, name: b.name, input: b.input, args: '' });
          if (delta?.type === 'text_delta') {
            const part = anthropicBlocks.get(index) || { type: 'text', text: '' };
            part.text += delta.text;
            anthropicBlocks.set(index, part);
            speak(delta.text);
          }
          if (delta?.type === 'thinking_delta') {
            const part = anthropicBlocks.get(index) || { type: 'thinking', thinking: '', signature: '' };
            part.thinking += delta.thinking;
            anthropicBlocks.set(index, part);
            consider(delta.thinking);
          }
          if (delta?.type === 'signature_delta' && anthropicBlocks.has(index)) {
            const part = anthropicBlocks.get(index);
            part.signature = (part.signature || '') + delta.signature;
          }
          if (delta?.type === 'input_json_delta' && calls.has(e.index)) calls.get(e.index).args += delta.partial_json;
          if (e.type === 'message_start') promptTokens = e.message?.usage?.input_tokens || 0;
          if (e.type === 'message_delta' && delta?.stop_reason === 'max_tokens') return outputLimit(text);
          if (e.type === 'message_delta' && ['refusal', 'pause_turn'].includes(delta?.stop_reason)) return failure();
          ended ||= e.type === 'message_stop';
        } else if (ref.provider === 'google') {
          const pick = e.candidates?.[0];
          for (const p of pick?.content?.parts || []) {
            providerParts.push(p);
            if (p.thought) consider(p.text);
            else speak(p.text);
            if (p.functionCall) {
              const c = p.functionCall;
              const id = c.id || 'mcode-' + randomUUID();
              calls.set(id, { id, name: c.name, input: c.args });
            }
          }
          if (e.usageMetadata?.promptTokenCount) promptTokens = e.usageMetadata.promptTokenCount;
          if (pick?.finishReason === 'MAX_TOKENS') return outputLimit(text);
          ended ||= pick?.finishReason === 'STOP';
        } else {
          const pick = e.choices?.[0];
          consider(textOf(pick?.delta));
          speak(pick?.delta?.content || pick?.delta?.refusal);
          for (const c of pick?.delta?.tool_calls || []) {
            const call = calls.get(c.index) || { id: '', name: '', args: '' };
            call.id = c.id || call.id;
            call.name += c.function?.name || '';
            call.args += c.function?.arguments || '';
            calls.set(c.index, call);
          }
          if (e.usage?.prompt_tokens) promptTokens = e.usage.prompt_tokens;
          if (pick?.finish_reason === 'deadline') return deadline(text.replace(deadlineMarker, ''));
          if (pick?.finish_reason && !['stop', 'tool_calls'].includes(pick.finish_reason)) {
            if (deadlineMarker.test(text)) return deadline(text.replace(deadlineMarker, ''));
            return pick.finish_reason === 'length' ? outputLimit(text) : failure();
          }
          ended ||= e.finished || ['stop', 'tool_calls'].includes(pick?.finish_reason);
        }
      }
      if (deadlineMarker.test(text)) return deadline(text.replace(deadlineMarker, ''));
      if (!ended || calls.size > 8) return failure();
      for (const [index, part] of [...anthropicBlocks.entries()].sort(([a], [b]) => a - b)) {
        const call = calls.get(index);
        if (part.type === 'tool_use' && call?.args) part.input = JSON.parse(call.args);
        if (part.type !== 'thinking' || part.signature) providerParts.push(part);
      }
      return { ok: true, text, think: thought, promptTokens, providerParts, calls: [...calls.values()].map(c => ({
        id: c.id, function: { name: c.name, arguments: c.args ? JSON.parse(c.args) : c.input || {} },
      })) };
    } catch (error) {
      if (ctl.signal.aborted || state.signal?.aborted) return { ok: false, error: 'Stopped.' };
      if (error.name === 'TimeoutError') return { ok: false, partialText: text.trim(), error: label + ' API timed out. Send “continue” to resume.' };
      return failure();
    }
  }
}

module.exports = { providers, modelRef, credential, keyStore, commandEnv, createAsk, requiresKey, catalogOffline };
