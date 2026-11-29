// Connections list (Settings > Connections): UCI engines and AI models, each with a name and an on/off switch. Pure functions on a plain object { engines: [], ai: [] }, saved by the page under ChessApp.store 'connections'.
// The first switched-on engine / AI model is the one the app uses; an empty list means today's behaviour (Stockfish from engines\, Ollama on this PC).
(() => {
  const S = v => String(v == null ? '' : v).trim(), uid = () => Math.random().toString(36).slice(2, 9);
  const ok = e => e && typeof e === 'object' && S(e.name) && S(e.id);
  const norm = raw => { const r = raw && typeof raw === 'object' ? raw : {}; return { engines: (Array.isArray(r.engines) ? r.engines : []).filter(ok).map(e => ({ id: S(e.id), name: S(e.name), path: S(e.path), on: e.on !== false })), ai: (Array.isArray(r.ai) ? r.ai : []).filter(ok).map(e => ({ id: S(e.id), name: S(e.name), kind: KINDS[e.kind] ? e.kind : 'ollama', address: cleanAddr(e.address), model: S(e.model), key: S(e.key), on: e.on !== false })) }; };
  const cleanAddr = a => S(a).replace(/\/+$/, '');
  /* kinds of AI server (Leif, Nov 10: AI without Ollama): ollama = Ollama's /api routes; openai = llama.cpp's llama-server (or any OpenAI-style server, e.g. LM Studio) on /v1; claude = the Claude API with your own key (internet, paid per message) */
  const KINDS = { ollama: { name: 'Ollama', addr: '127.0.0.1:11434' }, openai: { name: 'llama.cpp', addr: '127.0.0.1:8080' }, claude: { name: 'Claude API', addr: 'api.anthropic.com', model: 'claude-haiku-5-5' } };
  const CLAUDE_MODELS = ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'];   // cheapest first
  /* engines found in engines\ (folder names) get an entry once; hand-added entries stay */
  const syncEngines = (c, found) => { const have = new Set(c.engines.map(e => e.id)), add = (found || []).filter(f => !have.has(f)).map(f => ({ id: f, name: f, path: f, on: true })); return add.length ? { engines: c.engines.concat(add), ai: c.ai } : c; };
  /* path is relative to engines\ : no drive letter, no .. */
  const addEngine = (c, name, p) => { name = S(name); p = S(p); if (!name || !p || /^([a-z]:|[\\/])/i.test(p) || p.split(/[\\/]/).includes('..')) return c; return { engines: c.engines.concat({ id: 'x' + uid(), name, path: p, on: true }), ai: c.ai }; };
  const addAi = (c, o) => { const name = S(o && o.name), kind = KINDS[o && o.kind] ? o.kind : 'ollama', K = KINDS[kind]; if (!name || (kind === 'claude' && !S(o.key))) return c;
    return { engines: c.engines, ai: c.ai.concat({ id: 'a' + uid(), name, kind, address: kind === 'claude' ? K.addr : cleanAddr(o.address) || K.addr, model: S(o.model) || K.model || '', key: kind === 'claude' ? S(o.key) : '', on: true }) }; };
  /* first run: one Ollama entry, carrying over the address the old AI setting had */
  const ensureDefaults = (c, oldUrl) => c.ai.length ? c : { engines: c.engines, ai: [{ id: 'ollama', name: 'Ollama', address: cleanAddr(oldUrl) || '127.0.0.1:11434', model: '', on: true }] };
  const remove = (c, kind, id) => { const o = { engines: c.engines, ai: c.ai }; o[kind] = c[kind].filter(e => e.id !== id); return o; };
  const toggle = (c, kind, id) => { const o = { engines: c.engines, ai: c.ai }; o[kind] = c[kind].map(e => e.id === id ? Object.assign({}, e, { on: !e.on }) : e); return o; };
  const active = l => l.find(e => e.on) || null;
  const activeEngine = c => active(c.engines), activeAi = c => active(c.ai);
  /* the folder inside engines\ that the app's engine picker knows the engine by */
  const engineFolder = e => { const p = S(e && e.path).split(/[\\/]/); return p.length > 1 || !p[0].includes('.') ? p[0] : ''; };
  /* '' = the AI server on this PC (the app's own /api routes); otherwise a full http(s) address */
  const aiUrl = e => { if (e && e.kind === 'claude') return 'https://api.anthropic.com'; const a = cleanAddr(e && e.address); if (!a || (!(e && e.kind === 'openai') && /^(https?:\/\/)?(127\.0\.0\.1|localhost):11434$/i.test(a))) return ''; return /^https?:\/\//i.test(a) ? a : 'http://' + a; };
  /* the app speaks Ollama's chat format everywhere; these turn it into the other kinds' requests and their answers back into one Ollama answer { message: { role, content }, done } (the whole reply at once, not word by word) */
  const msgs = b => (Array.isArray(b && b.messages) ? b.messages : []).filter(m => m && typeof m.content === 'string');
  const toOpenAi = (b, model) => ({ model: model || (b && b.model) || '', messages: msgs(b).map(m => ({ role: m.role, content: m.content })), stream: false, temperature: b && b.options && b.options.temperature != null ? b.options.temperature : 0.4 });
  const fromOpenAi = j => ({ message: { role: 'assistant', content: S(j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) }, done: true });
  const toClaude = (b, model) => { const m = msgs(b), sys = m.filter(x => x.role === 'system').map(x => x.content).join('\n\n'), conv = [];
    m.filter(x => x.role !== 'system').forEach(x => { const role = x.role === 'assistant' ? 'assistant' : 'user', last = conv[conv.length - 1]; if (last && last.role === role) last.content += '\n\n' + x.content; else conv.push({ role, content: x.content }); });   // the Claude API wants user and assistant turns in turn, starting with the user
    if (!conv.length || conv[0].role !== 'user') conv.unshift({ role: 'user', content: '(start)' });
    const o = { model: model || KINDS.claude.model, max_tokens: 600, messages: conv }; if (sys) o.system = sys; if (b && b.options && b.options.temperature != null) o.temperature = Math.min(1, Math.max(0, b.options.temperature)); return o; };
  const fromClaude = j => ({ message: { role: 'assistant', content: (Array.isArray(j && j.content) ? j.content : []).filter(x => x && x.type === 'text').map(x => x.text).join('') }, done: true });
  const claudeHeaders = key => ({ 'content-type': 'application/json', 'x-api-key': S(key), 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' });   // the key goes only to api.anthropic.com, straight from this browser
  /* the Test button: where each kind lists its models (url '' = this PC's own /api/tags; the Claude list is free and proves the key), and the names out of any kind's answer */
  const testReq = e => { const u = aiUrl(e), k = e && e.kind; return k === 'claude' ? { url: u + '/v1/models', headers: claudeHeaders(e.key) } : k === 'openai' ? { url: (u || 'http://' + KINDS.openai.addr) + '/v1/models' } : { url: u ? u + '/api/tags' : '' }; };
  const modelNames = j => { const l = j && (j.data || j.models); return (Array.isArray(l) ? l : []).map(m => S(m && (m.id || m.name || m.model))).filter(Boolean); };
  /* keys stay in this browser (Leif, Nov 14): a backup holds the list with every key blank; a restore gives an entry the key this browser already has for it (same id, same kind), and a Claude entry left with no key is dropped (addAi's rule: Claude needs a key) */
  const noKeys = c => ({ engines: c.engines, ai: c.ai.map(e => Object.assign({}, e, { key: '' })) });
  /* stay = this browser's entries with a key that the file lacks (or holds under another kind): they stay as they are, because no backup can bring a key back */
  const keepKeys = (c, mine) => { const own = mine.ai.filter(m => m.key), stay = own.filter(m => !c.ai.some(e => e.id === m.id && e.kind === m.kind));
    return { engines: c.engines, ai: c.ai.filter(e => !stay.some(m => m.id === e.id)).map(e => { const m = own.find(x => x.id === e.id && x.kind === e.kind); return m ? Object.assign({}, e, { key: m.key }) : e; }).filter(e => e.kind !== 'claude' || e.key).concat(stay) }; };
  const API = { norm, syncEngines, addEngine, addAi, ensureDefaults, remove, toggle, activeEngine, activeAi, engineFolder, aiUrl, KINDS, CLAUDE_MODELS, toOpenAi, fromOpenAi, toClaude, fromClaude, claudeHeaders, testReq, modelNames, noKeys, keepKeys };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else window.Connections = API;
})();
