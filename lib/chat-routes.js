// Chat request validation, model routing, and the model effort settings endpoints.
const effort = require('./model-effort');
const freeCatalog = require('./free-api-catalog');

function textRequest(input, localOnly) {
  const messages = input.messages
    .filter(m => m && ['system', 'user', 'assistant'].includes(m.role) && typeof m.content === 'string')
    .map(({ role, content, images }) => ({
      role, content,
      ...(!localOnly && role === 'user' && Array.isArray(images) ? { images: images.filter(img => typeof img === 'string') } : {}),
    }));
  return {
    model: input.model,
    messages,
    stream: input.stream === true,
    think: typeof input.think === 'boolean' ? input.think : undefined,
    ignoreEffort: input.ignoreEffort === true,
    keep_alive: typeof input.keep_alive === 'string' ? input.keep_alive : undefined,
    options: input.options ? {
      temperature: Number.isFinite(input.options.temperature) ? input.options.temperature : undefined,
      num_predict: Number.isInteger(input.options.num_predict) ? input.options.num_predict : undefined,
    } : undefined,
  };
}

function create(deps) {
  const { json, body, cloud, freeRoute, openaiBridge, openset, listLocalModels, localModelName, ollamaChat, ollamaTry,
    effortSettings, modelEffort, modelUses, llama, isRemoteOllama, runtime } = deps;

  async function settings(req, res, query) {
    let input = null;
    if (req.method === 'POST') {
      const raw = await body(req, 4000);
      try { input = JSON.parse(raw); } catch { return json(res, 400, { error: 'Send valid effort settings.' }); }
      if (!input || Array.isArray(input) || typeof input !== 'object') return json(res, 400, { error: 'Send valid effort settings.' });
    }
    const result = await effortSettings(input ? input.model : query.get('model'), input);
    return json(res, result.error ? 400 : 200, result);
  }

  async function freePool(input, res, routed) {
    let failure;
    if (input.stream) {
      if (await freeRoute.stream(routed, res)) return;
    } else {
      const result = await new Promise(resolve => freeRoute.once(routed, (error, reply) => resolve({ error, reply })));
      if (result.reply) return json(res, 200, result.reply);
      failure = result.error?.error;
    }
    const local = await localModelName();
    if (res.destroyed || res.writableEnded) return;
    if (local) {
      cloud.set({ local });
      return ollamaChat({ ...input, model: local }, res);
    }
    const error = failure || 'No free route answered and there is no model on this PC to fall back to.';
    if (!input.stream) return json(res, 200, { error });
    res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ error }) + '\n');
  }

  async function chat(req, res, query) {
    const raw = await body(req);
    let input;
    try { input = JSON.parse(raw); } catch {
      return json(res, 400, { error: 'Send a JSON chat request.' });
    }
    if (!input || Array.isArray(input) || typeof input !== 'object') return json(res, 400, { error: 'Send a JSON chat request.' });
    delete input.effort;
    delete input.effortKind;

    const surface = query.get('surface');
    const chess = surface === 'chess';
    const localOnly = chess || surface === 'playground';
    const project = surface === 'main' && query.get('project') === 'local';
    if (surface === 'main' || localOnly) {
      const name = chess ? 'Chess' : localOnly ? 'Playground chat' : 'Main Chat';
      if (typeof input.model !== 'string' || !input.model.trim() || /^any:/i.test(input.model) || !Array.isArray(input.messages)) {
        return json(res, 400, { error: name + ' requires a chat model and messages.' });
      }
      if ((localOnly || project) && /(?:^free[-:]|^claude-|(?:^|[-:])cloud$|embed)/i.test(input.model)) {
        return json(res, 400, { error: name + ' requires an installed local chat model.' });
      }
      input = textRequest(input, localOnly);
      if (!input.messages.some(m => m.role === 'user')) return json(res, 400, { error: name + ' requires a user message.' });
    }

    const model = input.model;
    if (chess) {
      if ((await listLocalModels()).some(m => m.name === model && isRemoteOllama(m))) {
        return json(res, 400, { error: 'Chess requires an installed local chat model.' });
      }
      const answer = await ollamaTry(input, model, res);
      if (!answer.started && !res.destroyed) return json(res, 502, { error: answer.error || 'The selected model did not answer.' });
      return;
    }
    if (localOnly || project) {
      const installed = (await listLocalModels()).some(m => m.name === model && !isRemoteOllama(m));
      if (!installed) return json(res, 404, { error: 'The selected local model is unavailable.' });
      return ollamaChat(input, res);
    }

    async function applyEffort(profile) {
      const value = input.ignoreEffort ? undefined : effort.saved(model);
      return value === undefined ? input : effort.apply(input, await profile(), value);
    }
    if (runtime?.handles(model)) return ollamaChat(input, res);
    if (freeCatalog.isCatalogModel(model)) {
      const route = freeCatalog.resolve(model);
      if (!route) return json(res, 404, { error: 'That model is not in the free API catalog.' });
      if (deps.isOffline?.()) return json(res, 403, { error: 'App Offline Lockdown is on. Choose a local model.' });
      await cloud.ready;
      if (!route.provider.anonymous && !freeCatalog.keyFor(route.provider, cloud.getProviderKey)) {
        return json(res, 400, { error: 'Connect ' + route.provider.name + ' in Settings to use this model.' });
      }
      if (!Array.isArray(input.messages)) return json(res, 400, { error: 'Send chat messages for the selected model.' });
      const routed = await applyEffort(() => modelEffort(model));
      return input.stream ? cloud.streamCatalog(route, routed, res) :
        cloud.callCatalog(route, routed, (error, reply) => json(res, 200, reply || error));
    }
    if (openaiBridge.handles(model)) return openaiBridge.chat(await applyEffort(() => modelEffort(model)), res, { modelUses, llama });
    if (openset.handles(model)) return openset.chat(await applyEffort(() => effort.fallback), res);
    if (model === 'free-auto') return freePool(input, res, await applyEffort(() => effort.fallback));

    const config = cloud.cfg();
    const anthropic = cloud.isCloud(model);
    const free = config.provider !== 'anthropic' && cloud.isFreeProvider(model);
    const noKey = cloud.isNoKeyProvider(model);
    // A local model may share an identifier with a model offered by an online provider.
    const isLocal = (anthropic || free || noKey) && (await listLocalModels()).some(m => m.name === model);
    if (!isLocal && anthropic) await cloud.ready;
    if (!isLocal && anthropic && cloud.getProviderKey('anthropic')) {
      if (input.tools) {
        const local = await localModelName();
        if (local) {
          cloud.set({ local });
          return ollamaChat({ ...input, model: local }, res);
        }
        delete input.tools;
      }
      const routed = await applyEffort(() => effort.hostedProfile('anthropic', model));
      return input.stream ? cloud.streamTo(routed, res) : cloud.once(routed, reply => json(res, 200, reply));
    }
    if (!isLocal && free) {
      const routed = await applyEffort(() => config.provider === 'openrouter' ? effort.routedProfile('openrouter', model) : effort.fallback);
      try {
        return await (input.stream ? cloud.streamFree(config.provider, routed, res) :
          cloud.callFree(config.provider, routed, reply => json(res, 200, reply)));
      } catch (error) {
        const failure = 'That free provider did not answer: ' + error.message;
        if (!res.headersSent) return json(res, 502, { error: failure });
        if (!res.writableEnded && !res.destroyed) res.end('data: ' + JSON.stringify({ error: failure }) + '\n\n');
      }
      return;
    }
    if (!isLocal && noKey) {
      const routed = await applyEffort(() => effort.fallback);
      return input.stream ? cloud.streamNoKey(config.provider, routed, res) :
        cloud.callNoKey(config.provider, routed, (error, reply) => json(res, 200, reply || error));
    }
    if (!isLocal && anthropic) return json(res, 400, { error: 'Add an Anthropic API key in Settings to use this model.' });
    if (typeof model === 'string' && model && !anthropic && model !== config.local) cloud.set({ local: model });
    return ollamaChat(input, res);
  }

  return { chat, settings };
}

module.exports = { create };
