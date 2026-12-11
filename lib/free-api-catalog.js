// Free hosted AI models from a saved snapshot of github.com/RitOnchain/awesome-free-ai-apis (free-api-catalog.json,
// 11 providers). Models are named free:<provider>/<model>; this module resolves a name to its provider, finds the
// provider's key (environment variable or saved key; none for anonymous tiers) and lists two featured models first.
const snapshot = require('./free-api-catalog.json');

const providers = Object.fromEntries(snapshot.providers.map(provider => [provider.id, provider]));
const prefix = 'free:';
const modelName = (provider, model) => prefix + provider + '/' + model;
const isCatalogModel = name => typeof name === 'string' && name.startsWith(prefix);
const featured = [
  modelName('blockrun', 'nvidia/minimax-m3.1-flash'),
  modelName('ovhcloud-ai-endpoints', 'DeepSeek-V4.1-Flash-1017'),
];

function providerFor(id) {
  return Object.hasOwn(providers, id) ? providers[id] : null;
}

function resolve(name) {
  if (!isCatalogModel(name)) return null;
  const slash = name.indexOf('/', prefix.length);
  if (slash < 0) return null;
  const provider = providerFor(name.slice(prefix.length, slash));
  const model = provider?.models.find(entry => entry.id === name.slice(slash + 1));
  return model ? { provider, model } : null;
}

function keyFor(provider, savedKey = () => '') {
  if (provider.anonymous) return '';
  return provider.keys.map(name => process.env[name]?.trim()).find(Boolean) || savedKey(provider.id) || '';
}

function modelEntry(provider, model) {
  const name = modelName(provider.id, model.id);
  return {
    name,
    displayName: model.name,
    label: model.name + ' · ' + provider.name + ' free tier',
    provider: provider.id,
    cloud: true,
    freeCatalog: true,
    featuredOrder: featured.indexOf(name) + 1,
    vision: !!model.vision,
  };
}

function modelsFor(provider) {
  return provider.models.map(model => modelEntry(provider, model));
}

function featuredModels() {
  return featured.flatMap(name => {
    const route = resolve(name);
    return route ? [modelEntry(route.provider, route.model)] : [];
  });
}

function featuredFirst(models) {
  const rank = model => model.featuredOrder || featured.length + 1;
  return [...models].sort((a, b) => rank(a) - rank(b));
}

module.exports = { source: snapshot.source, providers, providerFor, resolve, isCatalogModel, keyFor, modelsFor, featuredModels, featuredFirst };
