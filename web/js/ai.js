// Small shared helpers for features that talk to the local AI model: streaming a reply, and pulling JSON out of a reply.
(() => {
  const model = () => { const m = document.getElementById('model'); return m ? m.value : ''; };
  /* Private material (what is on screen, your files and notes, what the AI remembers) stays local unless you
     allowed that kind in Settings › Privacy: the request is answered by a model on this PC instead */
  function isCloud(name) {
    const model = String(name || '');
    const option = Array.from(document.getElementById('model')?.options || []).find(option => option.value === model);
    if (option?.dataset.online != null) return option.dataset.online === 'true';
    return /(?:^claude-|^free[-:]|(?:^|[-:])cloud$)/i.test(model);
  }
  const allowed = kind => { try { return ls.get('cl_ok_' + kind, '0') === '1'; } catch (e) { return false; } };
  const textPickerModels = (models = []) => models.filter(m =>
    m?.name && !/embed|rerank/i.test(m.name) && (!m.cloud || m.featuredOrder));
  let localCache = null;
  async function localModel() {
    if (localCache) return localCache;
    try {
      const r = await (await fetch('/api/models')).json();
      const def = A.modelOrder ? A.modelOrder.sync(r.defaultModel) : '';
      const raw = (r.models || []).filter(m => !m.cloud && !isCloud(m.name));
      const sorted = A.modelOrder ? A.modelOrder.sort(raw, def) : raw;
      const ms = sorted.map(m => m.name);
      /* the model the user last chose in Chat comes first: the select's own value, then the one saved when it changed.
         Only when neither is installed does the app's default model apply, so nothing silently starts on a model the
         user never picked. */
      const sel = model();
      const saved = ls.get('local_model', '');
      const picked = [sel, saved].find(m => m && !isCloud(m) && ms.includes(m)) || '';
      const defHit = def && sorted.find(m => A.modelOrder && A.modelOrder.matches(m, def));
      localCache = picked || (defHit && defHit.name) || (ms.find(m => !/embed/i.test(m)) || '');
    } catch (e) { }
    return localCache || '';
  }
  async function pick(opts) {
    const selected = opts.model || model();
    if (!opts.private || !isCloud(selected) || allowed(opts.private)) return selected;
    const local = await localModel();
    if (local) return local;
    throw new Error('This request uses private material. Choose a local model or allow online use in Settings.');
  }
  async function stream(messages, onText, signal, opts) {
    opts = opts || {};
    const route = opts.localOnly ? '/api/chat?surface=' + (opts.surface === 'chess' ? 'chess' : 'playground') : '/api/chat';
    const r = await fetch(route, { method: 'POST', signal, body: JSON.stringify({ model: await pick(opts), stream: true, think: false, keep_alive: '5m', options: { temperature: opts.temp == null ? .7 : opts.temp, num_predict: opts.maxTokens }, messages }) });
    return MoundChatStream.text(r, onText);
  }
  /* the first JSON object or array found in a model reply, or null */
  function json(text) {
    if (!text) return null; const t = String(text).replace(/```(?:json)?/gi, ''); const a = t.search(/[\[{]/); if (a < 0) return null; const open = t[a], close = open === '{' ? '}' : ']'; let depth = 0, inStr = false, esc = false;
    for (let i = a; i < t.length; i++) { const c = t[i]; if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; } if (c === '"') inStr = true; else if (c === open) depth++; else if (c === close) { depth--; if (depth === 0) { try { return JSON.parse(t.slice(a, i + 1)); } catch (e) { return null; } } } }
    return null;
  }
  const once = async (messages, opts) => stream(messages, null, null, opts);
  const refreshModels = () => A.chat && A.chat.loadModels && A.chat.loadModels();
  A.ai = { stream, json, once, model, isCloud, allowed, localModel, refreshModels, textPickerModels };
  if (A.on) A.on('default-model', () => { localCache = null; });
  /* remember the last model on this PC, so the private fallback uses the one you chose */
  document.addEventListener('change', e => { if (e.target && e.target.id === 'model' && !isCloud(e.target.value)) { try { ls.set('local_model', e.target.value); localCache = null; } catch (x) { } } });
})();
