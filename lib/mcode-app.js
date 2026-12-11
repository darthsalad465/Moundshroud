// Agent › Team: the server side of a multi-agent mcode team. Checks the role roster, saves it in data/mcode-agent-team.json,
// keeps hosted model keys in their key store, and runs the team (lib/mcode-team.js) with PC load from lib/mcode-pc.js.
const fs = require('node:fs');
const path = require('node:path');
const agent = require('./agent');
const safeDir = require('./safe-dir');
const providers = require('./mcode-providers');
const freeCatalog = require('./free-api-catalog');
const mcodeSwarm = require('../web/js/mcode-swarm');
const mcodeTeam = require('./mcode-team');
const pcMonitor = require('./mcode-pc');

const fail = error => ({ ok: false, error });
const roleName = /^[a-z0-9_-]{1,16}$/;
const localModel = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/;

function roster(input) {
  if (!Array.isArray(input?.roles) || !input.roles.length) return fail('Add at least one agent.');
  const seen = new Set(), roles = [], leads = [], routes = Object.create(null);
  for (const entry of input.roles) {
    const name = String(entry?.name || '').trim().toLowerCase();
    const model = String(entry?.model || '').trim();
    const job = String(entry?.job || '').trim().slice(0, 200);
    if (!roleName.test(name) || seen.has(name)) return fail('Role names must be unique and use up to 16 letters, numbers, hyphens, or underscores.');
    if (model && !providers.modelRef(model) && (freeCatalog.isCatalogModel(model) || !localModel.test(model))) {
      return fail('Enter a valid model ID for ' + name + '.');
    }
    roles.push({ name, job, model });
    seen.add(name);
    if (entry.lead === true) leads.push(name);
    else if (entry.route) routes[name] = String(entry.route).trim().toLowerCase();
  }
  for (const [work, lead] of Object.entries(routes)) if (!leads.includes(lead)) return fail('Choose an orchestrator for ' + work + ', or let all orchestrators direct it.');
  return { ok: true, roles, leads, routes };
}

function create({ dataDir, busy = () => false, isOffline = () => false, listModels, monitor = pcMonitor.create() }) {
  const file = path.join(dataDir, 'mcode-agent-team.json');
  const keys = providers.keyStore(dataDir);
  const list = listModels || (() => new Promise(resolve => agent.list((_, models) => resolve(models))));
  let sample, pending, modelList;
  function getModels() {
    if (!modelList || Date.now() - modelList.at > 5000) modelList = { at: Date.now(), result: list() };
    return modelList.result;
  }
  function getPc(dir) {
    if (pending) return pending;
    if (sample?.dir === dir && Date.now() - sample.value.at.getTime() < 1600) return Promise.resolve(sample.value);
    pending = monitor.sample(dir).then(value => { sample = { dir, value }; return value; }).finally(() => { pending = null; });
    return pending;
  }
  const team = mcodeTeam.create({ models: getModels, hardware: getPc, credential: keys.credential, isOffline });
  const ticker = setInterval(() => team.pump(), 100);
  ticker.unref();
  function read() {
    try {
      const config = roster(JSON.parse(fs.readFileSync(file, 'utf8')));
      if (config.ok) return config.roles.map(role => ({ ...role, lead: config.leads.includes(role.name), route: config.routes[role.name] || '' }));
    } catch {}
    try {
      const saved = JSON.parse(fs.readFileSync(path.join(dataDir, 'mcode-swarm.json'), 'utf8'));
      const leads = new Set(Array.isArray(saved.leads) ? saved.leads : saved.leader ? [saved.leader] : []);
      const imported = (saved.roles || []).map(role => ({ ...role, lead: leads.has(role.name), route: saved.routes?.[role.name] || '' }));
      if (roster({ roles: imported }).ok) return imported;
    } catch {}
    return mcodeSwarm.createState().roles;
  }
  function save(config) {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      const roles = config.roles.map(role => ({ ...role, lead: config.leads.includes(role.name), route: config.routes[role.name] || '' }));
      const temporary = file + '.' + process.pid + '.tmp';
      fs.writeFileSync(temporary, JSON.stringify({ roles }));
      fs.renameSync(temporary, file);
      return { ok: true };
    } catch (error) {
      return fail('Could not save the agent roster: ' + error.message);
    }
  }
  async function settings() {
    const status = Promise.all(Object.entries(providers.providers).map(async ([id, provider]) => ({
      id, label: provider.label, anonymous: !!provider.anonymous, catalogOnly: !!provider.catalogOnly,
      configured: !!provider.anonymous || !!await keys.credential(id), saved: keys.saved(id), variables: provider.keys,
    })));
    const [all, hosted] = await Promise.all([getModels(), status]);
    const models = all.filter(m => m?.tools && !m.free && !m.embedding && !m.fileModel).map(m => m.name);
    const offline = isOffline();
    const hostedModels = offline ? [] : freeCatalog.featuredFirst(hosted.filter(provider => provider.configured)
      .flatMap(provider => {
        const entry = freeCatalog.providerFor(provider.id);
        return entry ? freeCatalog.modelsFor(entry) : [];
      }));
    return { ok: true, roles: read(), models, hostedModels, providers: hosted, offline };
  }
  async function chessMove(input, signal) {
    if (isOffline()) return fail('App Offline Lockdown is on. Choose a local opponent to play offline.');
    const role = read().find(entry => entry.name === input?.name && entry.model === input?.model);
    const ref = role && providers.modelRef(role.model);
    if (!ref) return fail('This hosted agent is no longer configured in your Team workspace.');
    const fen = String(input?.fen || '');
    if (!/^[prnbqkPRNBQK1-8/]+ [wb] (?:-|[KQkq]+) (?:-|[a-h][36]) \d{1,4} \d{1,4}$/.test(fen) || fen.length > 110) return fail('Invalid chess position.');
    const placement = fen.split(' ')[0];
    const rows = placement.split('/');
    if (rows.length !== 8 || rows.some(row => [...row].reduce((sum, ch) => sum + (Number(ch) || 1), 0) !== 8)
      || placement.split('K').length !== 2 || placement.split('k').length !== 2) return fail('Invalid chess board.');
    const { Chess } = require('../web/js/chess-engine');
    const { messages, parse } = require('../web/js/chess-agents');
    const pos = new Chess.Pos().setFen(fen);
    if (!pos.legal().length) return fail('There are no legal moves in this position.');
    const key = providers.requiresKey(ref) ? await keys.credential(ref.provider) : '';
    if (providers.requiresKey(ref) && !key) return fail('The agent’s provider key is unavailable.');
    const ask = providers.createAsk(ref, key, (url, options) =>
      fetch(url, { ...options, signal: AbortSignal.any([signal, options.signal]) }));
    for (let attempt = 0; attempt < 2 && !signal.aborted; attempt++) {
      const answer = await ask(messages(pos, attempt > 0), [], {}, () => {});
      if (!answer.ok) return answer;
      const move = parse(pos, answer.text);
      if (move !== null) return { ok: true, move: pos.uci(move) };
    }
    return fail('The agent did not return a legal move.');
  }
  function start(input) {
    if (busy()) return fail('Finish or stop the current Agent conversation before starting a team workflow.');
    const config = roster(input);
    if (!config.ok) return config;
    if (isOffline() && config.roles.some(role => providers.modelRef(role.model || input.defaultModel))) {
      return fail('App Offline Lockdown is on. Choose local models for this run.');
    }
    const task = String(input.task || '').trim();
    if (!task || task.length > 6000) return fail('Enter a workflow of up to 6,000 characters.');
    let dir = String(input.dir || '').trim();
    if (!dir) {
      dir = path.join(agent.DIR, 'workspace');
      try { fs.mkdirSync(dir, { recursive: true }); } catch { return fail('Choose a project folder you can write to.'); }
    }
    const safe = safeDir.check(dir);
    if (!safe.ok) return safe;
    const current = team.start({ ...config, task, dir: safe.dir, defaultModel: String(input.defaultModel || ''),
      ctx: agent.CTX.includes(Number(input.ctx)) ? Number(input.ctx) : agent.CTX_DEFAULT, guard: input.guard === true, think: input.think === true });
    if (current.ok) {
      const written = save(config);
      if (!written.ok) current.warning = written.error;
    }
    return current;
  }
  return {
    settings, chessMove, start, stop: team.stop, state: team.state,
    tell: input => team.tell(String(input?.role || '').toLowerCase(), String(input?.text || '').trim()),
    answer: input => Number.isSafeInteger(input?.number) && typeof input.allow === 'boolean'
      ? team.answer(input.number, input.allow) : fail('Choose an approval and an action.'),
    pc: () => getPc(team.current()?.dir || dataDir),
    thinking: input => team.setThinking(input.on === true),
    provider: input => keys.set(String(input?.id || ''), input?.remove === true ? null : String(input?.key || '').trim()),
    busy: () => !!team.current()?.active,
    save: input => { const config = roster(input); return config.ok ? save(config) : config; },
    close: () => { clearInterval(ticker); team.stop(false); },
  };
}

module.exports = { create };
