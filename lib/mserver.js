// Moundshroud Server (mserver, called mruntime before 2026-12-10): the app's own model engine, an Ollama-compatible server on 127.0.0.1:11435 built on
// llama.cpp. It finds GGUF models everywhere on this PC (Ollama, LM Studio, Hugging Face and Magnitude caches) and splits
// large ones across GPU, RAM and SSD. Its models appear in the chat picker and the agent list as runtime:<name>.
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const effort = require('./model-effort');
const platform = require('./platform');

const port = Number(process.env.MSERVER_PORT || process.env.MRUNTIME_PORT || 11435);
const address = { host: '127.0.0.1', port };
const origin = 'http://' + address.host + ':' + port;
const prefix = 'runtime:';
const handles = name => typeof name === 'string' && name.startsWith(prefix);
const modelId = name => name.slice(prefix.length);

let starting = null;
let attemptedAt = 0;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

function executable() {
  const name = platform.exe('mserver');
  const local = process.env.LOCALAPPDATA;
  const candidates = [
    process.env.MSERVER_EXE || process.env.MRUNTIME_EXE,
    process.resourcesPath && path.join(process.resourcesPath, 'mserver', name),
    local && path.join(local, 'MoundshroudServer', 'bin', name),
    path.join(platform.home(), '.local', 'bin', name),
    /* an install from before the rename */
    local && path.join(local, 'MoundshroudRuntime', 'bin', platform.exe('mruntime')),
  ];
  return candidates.find(file => file && fs.existsSync(file)) || platform.which(name) || platform.which('mruntime');
}

async function read(route, body, timeout) {
  try {
    const response = await fetch(origin + route, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeout),
      redirect: 'error',
    });
    return response.ok ? await response.json() : null;
  } catch { return null; }
}

const ready = async () => ['mserver', 'mruntime'].includes((await read('/api/version', null, 650))?.runtime);

async function ensure() {
  if (!Number.isInteger(port) || port < 1 || port > 65535) return false;
  if (await ready()) return true;
  if (starting) return starting;
  if (Date.now() - attemptedAt < 5000) return false;
  attemptedAt = Date.now();
  const file = executable();
  if (!file) return false;
  starting = (async () => {
    const child = spawn(file, ['serve', '--port', String(port)], {
      detached: true, windowsHide: true, stdio: 'ignore',
    });
    let failed = false;
    child.once('error', () => { failed = true; });
    child.unref();
    for (let retries = 0; retries < 16; retries++) {
      if (await ready()) return true;
      if (failed) return false;
      await pause(150);
    }
    return false;
  })().finally(() => { starting = null; });
  return starting;
}

/* Ollama and the runtime share one graphics card. A model Ollama still holds (the chat page warms one when it opens)
   left Qwen4 35B with 2 of 42 layers on the GPU and under 1 token a second, against 41 of 42 and 21 tokens a second
   with the card free. So before a runtime model loads, Ollama is asked to unload what it has (keep_alive 0). */
async function freeOllama() {
  const base = 'http://127.0.0.1:11434';
  const get = async (route, body) => {
    try {
      const response = await fetch(base + route, { method: body ? 'POST' : 'GET', headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(body ? 15000 : 1500), redirect: 'error' });
      return response.ok ? await response.json() : null;
    } catch { return null; }
  };
  const loaded = (await get('/api/ps'))?.models;
  if (!Array.isArray(loaded) || !loaded.length) return;
  await Promise.all(loaded.filter(model => effort.validModel(model?.name)).map(model => get('/api/generate', { model: model.name, keep_alive: 0 })));
}

/* the other way round: an Ollama model is about to load, so the runtime's chat models leave the card (embedding models stay) */
async function release() {
  if (!await ready()) return;
  const loaded = (await read('/api/ps', null, 1500))?.models;
  if (!Array.isArray(loaded)) return;
  await Promise.all(loaded.filter(model => effort.validModel(model?.name) && !(model.capabilities || []).includes('embedding'))
    .map(model => read('/api/generate', { model: model.name, keep_alive: 0 }, 15000)));
}

/* start the runtime and make room on the graphics card when the model is not loaded yet */
async function prepare(name) {
  if (!await ensure()) return false;
  const id = handles(name) ? modelId(name) : name;
  const loaded = (await read('/api/ps', null, 1500))?.models;
  if (!Array.isArray(loaded) || !loaded.some(model => model?.name === id || model?.model === id)) await freeOllama();
  return true;
}

/* Ollama already serves its own models, so only the ones it cannot are listed: files outside Ollama (LM Studio,
   Hugging Face and Magnitude caches, mserver downloads) and Ollama models over 8 GB, which mserver splits across GPU,
   RAM and SSD (gpt-oss 20B: 17 to 19 tokens a second here, where Ollama fails to load it). */
const BIG = 8e9;
let cached = { at: 0, rows: [] };
async function rows() {
  if (Date.now() - cached.at < 15000) return cached.rows;
  if (!await ensure()) return [];
  const data = await read('/api/tags', null, 8000);
  if (!Array.isArray(data?.models)) return [];
  const list = data.models.filter(model => effort.validModel(model?.name) && (model.source !== 'ollama' || Number(model.size) > BIG));
  /* builds before 2026-12-10 list no capabilities; /api/show has them */
  await Promise.all(list.filter(model => !Array.isArray(model.capabilities)).map(async model => {
    const shown = await read('/api/show', { model: model.name }, 8000);
    model.capabilities = Array.isArray(shown?.capabilities) ? shown.capabilities : [];
  }));
  cached = { at: Date.now(), rows: list };
  return list;
}

/* rows for the chat model picker */
async function models() {
  return (await rows()).filter(model => !(model.capabilities || []).includes('embedding')).map(model => ({
    name: prefix + model.name,
    label: (model.label || model.name) + ' · Moundshroud Server',
    size: Number(model.size) || 0,
    runtime: true,
  }));
}

/* rows for the agent list (mcode and the Agent tab): tools, vision and memory size, ready to run with no copy made */
async function agentModels() {
  return (await rows()).filter(model => !(model.capabilities || []).includes('embedding')).map(model => {
    const caps = model.capabilities || [];
    return {
      name: prefix + model.name, size: Number(model.size) || 0, runtime: true, ready: true,
      tools: caps.includes('tools'), vision: caps.includes('vision'),
      maxCtx: Number(model.context_length) || 32768, readyCtx: [], label: (model.label || model.name) + ' · Moundshroud Server',
    };
  });
}

async function effortProfile(name) {
  if (!await ensure()) return effort.fallback;
  const data = await read('/api/show', { model: modelId(name) }, 3500);
  return data ? effort.ollamaProfile(data, name) : effort.fallback;
}

module.exports = { handles, modelId, address, ensure, prepare, release, models, agentModels, effortProfile };
