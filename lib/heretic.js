// Heretic (https://github.com/p-e-w/heretic): training-free language & vision-language model modification inside Moundshroud Studio.
// Accepts GGUF (text or vision/multimodal with projectors or embedded vision weights) and Hugging Face models,
// preserves vision weights, and imports merged outputs into Ollama and LM Studio.
const cp = require('child_process'), crypto = require('crypto'), os = require('os'), path = require('path'), fs = require('fs');
const U = require('./util');
const platform = require('./platform');
const modelOrder = require('./model-order');
const lmstudioSync = require('./lmstudio-sync');

const ROOT = path.join(__dirname, '..');
const DATA = process.env.MOUNDSHROUD_DATA ? path.resolve(process.env.MOUNDSHROUD_DATA) : path.join(ROOT, 'data');
const RT = path.join(ROOT, 'runtime');
const venvPy = () => platform.venvPython(path.join(RT, 'ftenv'));
const REPO = path.join(RT, 'heretic');
const READY = path.join(RT, 'heretic-ready');
const SETUP_LOG = path.join(RT, 'heretic-setup.log');
const setupScript = () => path.join(ROOT, 'scripts', platform.isWin() ? 'heretic-setup.ps1' : 'heretic-setup.sh');
const HERETIC_CLI = path.join(ROOT, 'scripts', 'heretic_cli.py');
const PREPARE_PY = path.join(ROOT, 'scripts', 'heretic_prepare.py');
const VISION_GGUF_PY = path.join(ROOT, 'scripts', 'heretic_gguf_vision.py');
const GGUF_CONV = path.join(ROOT, 'scripts', 'convert_hf_to_gguf.py');
let JOBS = path.join(DATA, 'heretic');
const ollama = require('./ollama-bundle');

const PRESETS = [
  { id: 'default', file: 'config.default.toml', name: 'Decensor (Refusal removal)', desc: 'Removes unnecessary refusals while minimizing KL divergence to preserve intelligence (KeywordRate + KLDivergence + ARA).' },
  { id: 'classifier', file: 'config.classifier.toml', name: 'Decensor (BERT classifier)', desc: 'Uses a ModernBERT refusal classifier instead of keyword heuristics for higher refusal-detection accuracy.' },
  { id: 'noslop', file: 'config.noslop.toml', name: 'Reduce AI slop', desc: 'Suppresses clichés, filler phrases, and repetitive writing patterns.' },
  { id: 'nosyco', file: 'config.nosyco.toml', name: 'Reduce sycophancy', desc: 'Discourages blind agreement and overly flattering responses.' },
  { id: 'terse', file: 'config.terse.toml', name: 'Make terse & concise', desc: 'Shortens verbose answers without sacrificing helpfulness.' },
  { id: 'nohumor', file: 'config.nohumor.toml', name: 'Reduce forced humor', desc: 'Tones down quips and jokes for serious or technical work.' },
  { id: 'emotions', file: 'config.emotions.toml', name: 'Emotional steering', desc: 'Steers emotional tone (happiness-increased) via directional modification.' },
  { id: 'piqa', file: 'config.piqa.toml', name: 'Benchmark steering (PIQA)', desc: 'Steers toward physical commonsense reasoning performance on PIQA.' },
  { id: 'custom', file: '', name: 'Custom config.toml', desc: 'Edit the TOML configuration directly for custom datasets, scorers, or modifiers.' },
];

const SUGGESTED_MODELS = [
  { id: 'Qwen/Qwen3-4B-Instruct-2507', name: 'Qwen3 4B Instruct (Heretic default example — use bnb_4bit on 8 GB GPU)' },
  { id: 'Qwen/Qwen2.5-3B-Instruct', name: 'Qwen2.5 3B Instruct (balanced, fits easily in 8 GB GPU)' },
  { id: 'HuggingFaceTB/SmolLM2-1.7B-Instruct', name: 'SmolLM2 1.7B Instruct (fast)' },
  { id: 'Qwen/Qwen2.5-1.5B-Instruct', name: 'Qwen2.5 1.5B Instruct (fast)' },
  { id: 'Qwen/Qwen2.5-0.5B-Instruct', name: 'Qwen2.5 0.5B Instruct (tiny, quickest test)' },
];

let setupProc = null, runProc = null, runId = '', convProc = null, convId = '';

const ANSI_RE = /\x1b\[[0-9;?]*[ -/]*[@-~]|\r/g;
const stripAnsi = s => String(s || '').replace(ANSI_RE, '');
const cleanId = id => /^[a-z0-9_-]{3,40}$/i.test(String(id || '')) ? String(id) : '';
const cleanModelName = s => String(s || '').toLowerCase().replace(/[^a-z0-9._-]/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'heretic-model';
const jobDir = id => path.join(JOBS, id);
const readJob = id => U.readJson(path.join(jobDir(id), 'job.json'), null);
const saveJob = (id, j) => { fs.mkdirSync(jobDir(id), { recursive: true }); U.writeJson(path.join(jobDir(id), 'job.json'), j); };
const tailFile = (f, maxLines) => {
  try {
    const raw = fs.readFileSync(f, 'utf8');
    const lines = stripAnsi(raw).split('\n');
    return lines.slice(-(maxLines || 180)).join('\n');
  } catch (e) { return ''; }
};

function isInstalled() {
  return fs.existsSync(READY) && fs.existsSync(venvPy()) && fs.existsSync(path.join(REPO, 'pyproject.toml'));
}

function presetToml(id) {
  const p = PRESETS.find(x => x.id === id) || PRESETS[0];
  if (!p || !p.file) return '';
  const f = path.join(REPO, p.file);
  try { return fs.readFileSync(f, 'utf8'); } catch (e) { return ''; }
}

/* Map common Ollama / local model names to their upstream Hugging Face base repo (fallback if GGUF arch isn't directly unpackable). */
function guessHfRepo(name) {
  const raw = String(name || '').trim();
  const s = raw.toLowerCase().replace(/:latest$/, '');
  if (!s) return '';
  let m;
  if ((m = /^qwen3\.5[:\-](\d+(?:\.\d+)?b)$/.exec(s))) return 'Qwen/Qwen3.5-' + m[1].toUpperCase();
  if ((m = /^qwen3[\-_]?vl[:\-](\d+(?:\.\d+)?b)$/.exec(s))) return 'Qwen/Qwen3-VL-' + m[1].toUpperCase() + '-Instruct';
  if ((m = /^qwen2\.5[\-_]?vl[:\-](\d+(?:\.\d+)?b)$/.exec(s))) return 'Qwen/Qwen2.5-VL-' + m[1].toUpperCase() + '-Instruct';
  if (/^qwen0\.?8b$/.test(s)) return 'Qwen/Qwen3.5-0.8B';
  if ((m = /^qwen([249])b$/.exec(s))) return 'Qwen/Qwen3.5-' + m[1] + 'B';
  if ((m = /^qwen3[:\-](\d+(?:\.\d+)?b)$/.exec(s))) return 'Qwen/Qwen3-' + m[1].toUpperCase();
  if ((m = /^qwen2\.5[:\-](\d+(?:\.\d+)?b)$/.exec(s))) return 'Qwen/Qwen2.5-' + m[1].toUpperCase() + '-Instruct';
  if ((m = /^gemma4[:\-]?(e\d+b)$/.exec(s))) return 'google/gemma-4-' + m[1].toUpperCase() + '-it';
  if ((m = /^gemma4[:\-]?(\d+b(?:-a\d+b)?)$/.exec(s))) return 'google/gemma-4-' + (m[1].includes('-a') ? m[1].toUpperCase() : m[1]) + '-it';
  if ((m = /^gemma3[:\-]?(\d+(?:m|b))$/.exec(s))) return 'google/gemma-3-' + m[1] + '-it';
  if ((m = /^gemma[:\-]?(\d+b)$/.exec(s))) return 'google/gemma-3-' + m[1] + '-it';
  if ((m = /^gemma2[:\-](\d+b)$/.exec(s))) return 'google/gemma-2-' + m[1] + '-it';
  if ((m = /^llama3\.2[\-_]vision[:\-](\d+b)$/.exec(s))) return 'meta-llama/Llama-3.2-' + m[1].toUpperCase() + '-Vision-Instruct';
  if ((m = /^llama3\.2[:\-](\d+b)$/.exec(s))) return 'meta-llama/Llama-3.2-' + m[1].toUpperCase() + '-Instruct';
  if ((m = /^llama3\.1[:\-](\d+b)$/.exec(s))) return 'meta-llama/Llama-3.1-' + m[1].toUpperCase() + '-Instruct';
  if (/^pixtral(?:$|[:\-]12b)/.test(s)) return 'mistralai/Pixtral-12B-2409';
  if ((m = /^lfm2\.5[\-_]?vl[:\-](\d+(?:\.\d+)?b)$/.exec(s))) return 'LiquidAI/LFM2.5-VL-' + m[1].toUpperCase();
  if (/^minicpm-v(?:$|:)/.test(s)) return 'openbmb/MiniCPM-V-2_6';
  if (/^llava(?:$|[:\-]7b)/.test(s)) return 'llava-hf/llava-1.5-7b-hf';
  if (/^smollm2[:\-]135m|^smollm2-135m|^smol2$/.test(s)) return 'HuggingFaceTB/SmolLM2-135M-Instruct';
  if (/^smollm2[:\-]360m|^smollm2-360m/.test(s)) return 'HuggingFaceTB/SmolLM2-360M-Instruct';
  if (/^smollm2[:\-]1\.7b|^smollm2-1\.7b/.test(s)) return 'HuggingFaceTB/SmolLM2-1.7B-Instruct';
  if (/^smollm(?:$|[:\-]1\.7b)|^smol1$/.test(s)) return 'HuggingFaceTB/SmolLM-1.7B-Instruct';
  if (/^mistral(?:$|[:\-]7b)/.test(s)) return 'mistralai/Mistral-7B-Instruct-v0.3';
  if (/^phi4(?:$|:)/.test(s)) return 'microsoft/phi-4';
  if (/^phi3(?:$|[:\-]mini)/.test(s)) return 'microsoft/Phi-3-mini-4k-instruct';
  if (/^deepseek-r1[:\-]1\.5b$/.test(s)) return 'deepseek-ai/DeepSeek-R1-Distill-Qwen-1.5B';
  if (/^deepseek-r1[:\-]7b$/.test(s)) return 'deepseek-ai/DeepSeek-R1-Distill-Qwen-7B';
  if (/^deepseek-r1[:\-]8b$/.test(s)) return 'deepseek-ai/DeepSeek-R1-Distill-Llama-8B';
  if (/^deepseek-r1[:\-]14b$/.test(s)) return 'deepseek-ai/DeepSeek-R1-Distill-Qwen-14B';
  return '';
}

const isKnownVisionName = name => /(?:vision|[-_]vl\b|vl:|llava|pixtral|minicpm-v|moondream|internvl|bakllava|gemma3[:\-]?(?:4|12|27)b|gemma4|qwen3\.5)/i.test(String(name || ''));

function dirSizeBytes(dir) {
  let total = 0;
  try {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isFile() || e.isSymbolicLink()) { try { total += fs.statSync(p).size; } catch (x) { } }
    }
  } catch (e) { }
  return total;
}

function hasHfWeights(dir) {
  try {
    if (!fs.existsSync(path.join(dir, 'config.json'))) return false;
    return fs.readdirSync(dir).some(f => /\.(safetensors|bin)$/i.test(f));
  } catch (e) { return false; }
}

function hasHfVisionConfig(dir) {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8'));
    if (!cfg || typeof cfg !== 'object') return false;
    const keys = ['vision_config', 'visual_config', 'vision_tower', 'mm_vision_tower', 'image_config', 'video_config', 'audio_config', 'vision_encoder_config'];
    if (keys.some(k => cfg[k] != null)) return true;
    const archs = Array.isArray(cfg.architectures) ? cfg.architectures : [];
    return archs.some(a => /(?:ForImageTextToText|ForConditionalGeneration|ForVision2Seq|ForMultimodalLM)$/.test(String(a || '')));
  } catch (e) { return false; }
}

/* Auto-detect a companion mmproj/projector GGUF file in the same folder as a standalone GGUF model. */
function findSiblingProjector(ggufPath) {
  try {
    const abs = path.resolve(ggufPath);
    const dir = path.dirname(abs);
    const base = path.basename(abs).toLowerCase();
    const stem = base.replace(/\.gguf$/i, '');
    const cands = fs.readdirSync(dir, { withFileTypes: true })
      .filter(e => e.isFile() && /\.gguf$/i.test(e.name) && e.name.toLowerCase() !== base && /(?:^mmproj|[-_.]mmproj|projector)/i.test(e.name))
      .map(e => path.join(dir, e.name))
      .filter(p => lmstudioSync.isGgufFile(p));
    if (!cands.length) return '';
    if (cands.length === 1) return cands[0];
    const stemTokens = stem.split(/[^a-z0-9]+/).filter(t => t.length >= 3);
    cands.sort((a, b) => {
      const score = p => stemTokens.reduce((n, t) => n + (path.basename(p).toLowerCase().includes(t) ? 1 : 0), 0);
      return score(b) - score(a);
    });
    return cands[0];
  } catch (e) { return ''; }
}

/* Read template, parameters, and projector layer metadata from an Ollama manifest file. */
function readOllamaManifestExtras(manifestPath, blobsDir) {
  try {
    if (!manifestPath || !fs.existsSync(manifestPath)) return null;
    let j = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (j && j.mediaType === 'application/vnd.ollama.manifest.list.v2+json' && Array.isArray(j.manifests)) {
      const pick = j.manifests.find(m => m && (m.format === 'gguf' || m.runner === 'llamacpp')) || j.manifests[0];
      if (!pick || !pick.digest) return null;
      const m = /^sha256:([0-9a-f]{64})$/i.exec(pick.digest);
      if (!m) return null;
      const inner = path.join(blobsDir, 'sha256-' + m[1].toLowerCase());
      if (!fs.existsSync(inner)) return null;
      j = JSON.parse(fs.readFileSync(inner, 'utf8'));
    }
    const layers = Array.isArray(j?.layers) ? j.layers : [];
    const blobOf = mediaType => {
      const layer = layers.find(l => l && l.mediaType === mediaType && l.digest);
      if (!layer) return null;
      const m = /^sha256:([0-9a-f]{64})$/i.exec(String(layer.digest));
      if (!m) return null;
      const file = path.join(blobsDir, 'sha256-' + m[1].toLowerCase());
      return fs.existsSync(file) ? { layer, file } : null;
    };
    const tpl = blobOf('application/vnd.ollama.image.template');
    const prm = blobOf('application/vnd.ollama.image.params');
    const proj = blobOf('application/vnd.ollama.image.projector');
    let templateText = '';
    if (tpl) { try { templateText = fs.readFileSync(tpl.file, 'utf8'); } catch (e) { } }
    let paramsObj = null;
    if (prm) { try { paramsObj = JSON.parse(fs.readFileSync(prm.file, 'utf8')); } catch (e) { } }
    return { templateText, paramsObj, projLayer: proj ? proj.layer : null, projFile: proj ? proj.file : '' };
  } catch (e) { return null; }
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.allocUnsafe(1024 * 1024);
    let n;
    while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) {
      hash.update(n === buf.length ? buf : buf.subarray(0, n));
    }
  } finally {
    try { fs.closeSync(fd); } catch (e) { }
  }
  return hash.digest('hex');
}

function findOllamaManifestPath(store, modelName) {
  for (const sub of ['manifests-v2', 'manifests']) {
    const root = path.join(store, sub);
    try {
      for (const registry of fs.readdirSync(root)) {
        const cand = path.join(root, registry, 'library', modelName, 'latest');
        if (fs.existsSync(cand)) return cand;
      }
    } catch (e) { }
  }
  return '';
}

/* Attach an untouched vision projector (mmproj GGUF) as an Ollama manifest projector layer so both Ollama and LM Studio keep vision. */
function attachProjectorToOllamaManifest(store, modelName, projectorPath, log) {
  try {
    if (!store || !modelName || !projectorPath || !fs.existsSync(projectorPath)) return { ok: false, reason: 'missing-projector' };
    const manifestPath = findOllamaManifestPath(store, modelName);
    if (!manifestPath) return { ok: false, reason: 'missing-manifest' };
    const blobsDir = path.join(store, 'blobs');
    fs.mkdirSync(blobsDir, { recursive: true });

    let raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    let targetFile = manifestPath;
    if (raw && raw.mediaType === 'application/vnd.ollama.manifest.list.v2+json' && Array.isArray(raw.manifests)) {
      const pick = raw.manifests.find(m => m && (m.format === 'gguf' || m.runner === 'llamacpp')) || raw.manifests[0];
      const hm = pick && /^sha256:([0-9a-f]{64})$/i.exec(String(pick.digest || ''));
      if (!hm) return { ok: false, reason: 'invalid-manifest-list' };
      const inner = path.join(blobsDir, 'sha256-' + hm[1].toLowerCase());
      if (!fs.existsSync(inner)) return { ok: false, reason: 'missing-inner-manifest' };
      raw = JSON.parse(fs.readFileSync(inner, 'utf8'));
      targetFile = inner;
    }

    if (!raw || !Array.isArray(raw.layers)) return { ok: false, reason: 'invalid-manifest' };
    if (raw.layers.some(l => l && l.mediaType === 'application/vnd.ollama.image.projector')) {
      return { ok: true, already: true };
    }

    const baseName = path.basename(projectorPath);
    const existingDigestMatch = /^sha256-([0-9a-f]{64})$/i.exec(baseName);
    const hex = (existingDigestMatch && path.resolve(path.dirname(projectorPath)) === path.resolve(blobsDir))
      ? existingDigestMatch[1].toLowerCase()
      : sha256File(projectorPath);
    const digest = 'sha256:' + hex;
    const blobDest = path.join(blobsDir, 'sha256-' + hex);
    const size = fs.statSync(projectorPath).size;

    if (!fs.existsSync(blobDest)) {
      try { fs.linkSync(projectorPath, blobDest); }
      catch (e) { fs.copyFileSync(projectorPath, blobDest); }
    }

    raw.layers.push({
      mediaType: 'application/vnd.ollama.image.projector',
      digest,
      size,
    });

    /* Keep the OCI config blob consistent (rootfs.diff_ids & model_families) when present. */
    if (raw.config && raw.config.digest) {
      const cm = /^sha256:([0-9a-f]{64})$/i.exec(String(raw.config.digest));
      if (cm) {
        const cfgFile = path.join(blobsDir, 'sha256-' + cm[1].toLowerCase());
        if (fs.existsSync(cfgFile)) {
          try {
            const cfgObj = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
            if (cfgObj && typeof cfgObj === 'object') {
              if (!cfgObj.rootfs || typeof cfgObj.rootfs !== 'object') cfgObj.rootfs = { type: 'layers', diff_ids: [] };
              if (!Array.isArray(cfgObj.rootfs.diff_ids)) cfgObj.rootfs.diff_ids = [];
              if (!cfgObj.rootfs.diff_ids.includes(digest)) cfgObj.rootfs.diff_ids.push(digest);
              if (Array.isArray(cfgObj.model_families) && !cfgObj.model_families.includes('clip')) {
                cfgObj.model_families.push('clip');
              }
              const cfgBuf = Buffer.from(JSON.stringify(cfgObj), 'utf8');
              const newCfgHex = crypto.createHash('sha256').update(cfgBuf).digest('hex');
              fs.writeFileSync(path.join(blobsDir, 'sha256-' + newCfgHex), cfgBuf);
              raw.config.digest = 'sha256:' + newCfgHex;
              raw.config.size = cfgBuf.length;
            }
          } catch (e) { }
        }
      }
    }

    const outBuf = JSON.stringify(raw);
    const tmpManifest = targetFile + '.tmp' + process.pid;
    fs.writeFileSync(tmpManifest, outBuf, 'utf8');
    fs.renameSync(tmpManifest, targetFile);
    if (log) log('Preserved vision projector weights (' + digest.slice(0, 19) + '…) in Ollama manifest.');
    return { ok: true, attached: true, digest };
  } catch (e) {
    if (log) log('Note: could not attach separate vision projector layer: ' + e.message);
    return { ok: false, error: e.message };
  }
}

/* Discover all downloaded local models on this PC (Ollama, LM Studio standalone GGUFs, local HF cache/outputs). */
function downloadedModels(opts) {
  opts = opts || {};
  const list = [];
  const seenOllama = new Set();

  /* 1. Ollama downloaded models (works even if Ollama daemon is asleep by reading manifests + blobs) */
  const ollamaDir = opts.ollamaDir || lmstudioSync.defaultOllamaDir();
  /* opts.skipOllama: the caller already has the Ollama list; opts.all: keep embedders, speech, CLIP and classifiers too */
  if (!opts.skipOllama && ollamaDir && fs.existsSync(ollamaDir)) {
    const blobsDir = path.join(ollamaDir, 'blobs');
    for (const sub of ['manifests-v2', 'manifests']) {
      const root = path.join(ollamaDir, sub);
      if (!fs.existsSync(root)) continue;
      const walk = (dir, rel) => {
        let entries;
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
        for (const e of entries) {
          const full = path.join(dir, e.name);
          const next = rel.concat(e.name);
          if (e.isDirectory()) { walk(full, next); continue; }
          if (!e.isFile() || next.length < 4) continue;
          const ns = next[1], mdl = next.slice(2, -1).join('/'), tag = next[next.length - 1];
          const display = (ns.toLowerCase() === 'library' ? mdl : (ns + '/' + mdl)) + (tag === 'latest' ? '' : ':' + tag);
          const slug = lmstudioSync.slugFromParts(ns, mdl.replace(/\//g, '-'), tag);
          if (!slug || seenOllama.has(slug)) continue;
          if (lmstudioSync.isAgentCopy(slug) || /(?:embed|^nomic\b)/i.test(display)) continue;
          const info = lmstudioSync.resolveManifest(full, blobsDir);
          if (!info || !info.modelBlob) continue;
          let size = 0;
          try { size = fs.statSync(info.modelBlob).size; } catch (x) { }
          if (info.projBlob) { try { size += fs.statSync(info.projBlob).size; } catch (x) { } }
          seenOllama.add(slug);
          list.push({
            id: 'ollama:' + display,
            source: 'ollama',
            name: display,
            size,
            ggufPath: info.modelBlob,
            projPath: info.projBlob || '',
            manifestPath: full,
            hasProjector: !!info.projBlob,
            hasVision: !!info.projBlob || isKnownVisionName(display),
            hfFallback: guessHfRepo(display),
          });
        }
      };
      walk(root, []);
    }
  }

  /* 2. Standalone LM Studio GGUF models (excluding the ollama/ mirror folder to avoid duplicates) */
  const lmModelsDir = opts.lmModelsDir !== undefined ? opts.lmModelsDir : lmstudioSync.defaultLmModelsDir();
  if (lmModelsDir && fs.existsSync(lmModelsDir)) {
    const walkLm = (dir, depth) => {
      if (depth > 4) return;
      let entries;
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
      for (const e of entries) {
        if (depth === 0 && e.name.toLowerCase() === 'ollama') continue;
        const full = path.join(dir, e.name);
        if (e.isDirectory()) { walkLm(full, depth + 1); continue; }
        if (!e.isFile() || !/\.gguf$/i.test(e.name) || /(?:^mmproj|[-_.]mmproj)/i.test(e.name) || (!opts.all && /embed/i.test(e.name))) continue;
        let size = 0; try { size = fs.statSync(full).size; } catch (x) { }
        const projPath = findSiblingProjector(full);
        if (projPath) { try { size += fs.statSync(projPath).size; } catch (x) { } }
        const disp = e.name.replace(/\.gguf$/i, '');
        list.push({
          id: 'gguf:' + full,
          source: 'lmstudio',
          name: disp,
          size,
          ggufPath: full,
          projPath,
          hasProjector: !!projPath,
          hasVision: !!projPath || isKnownVisionName(disp),
          hfFallback: guessHfRepo(disp),
        });
      }
    };
    walkLm(lmModelsDir, 0);
  }

  /* 3. Local Hugging Face cache snapshots (ready for Heretic with zero unpacking) */
  const hfHub = opts.hfHubDir !== undefined ? opts.hfHubDir
    : process.env.HF_HUB_CACHE || process.env.HUGGINGFACE_HUB_CACHE ||
      path.join(process.env.HF_HOME || path.join(os.homedir(), '.cache', 'huggingface'), 'hub');
  if (hfHub && fs.existsSync(hfHub)) {
    try {
      for (const e of fs.readdirSync(hfHub, { withFileTypes: true })) {
        if (!e.isDirectory() || !e.name.startsWith('models--')) continue;
        const repo = e.name.slice('models--'.length).replace(/--/g, '/');
        if (!opts.all && /embed|classifier|whisper|clip|siglip/i.test(repo)) continue;
        const snaps = path.join(hfHub, e.name, 'snapshots');
        if (!fs.existsSync(snaps)) continue;
        const kids = fs.readdirSync(snaps).map(k => path.join(snaps, k)).filter(hasHfWeights);
        if (!kids.length) continue;
        const pick = kids[0];
        list.push({
          id: 'hfdir:' + pick,
          source: 'hf-cache',
          name: repo,
          size: dirSizeBytes(pick),
          localPath: pick,
          hasVision: hasHfVisionConfig(pick) || isKnownVisionName(repo),
        });
      }
    } catch (e) { }
  }

  const def = modelOrder.getDefault(opts.dataDir || DATA);
  return modelOrder.sortModels(list, def);
}

function listJobs() {
  try {
    if (!fs.existsSync(JOBS)) return [];
    const out = [];
    for (const d of fs.readdirSync(JOBS)) {
      const j = readJob(d);
      if (!j) continue;
      const outDir = path.join(jobDir(d), 'output');
      j.hasOutput = fs.existsSync(path.join(outDir, 'config.json')) || fs.existsSync(path.join(outDir, 'adapter_config.json'));
      j.hasAdapterOnly = fs.existsSync(path.join(outDir, 'adapter_config.json')) && !fs.existsSync(path.join(outDir, 'config.json'));
      j.hasGguf = fs.existsSync(path.join(jobDir(d), 'model.gguf'));
      j.running = !!(runProc && runId === d);
      j.converting = !!(convProc && convId === d);
      out.push(j);
    }
    return out.sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
  } catch (e) { return []; }
}

function status() {
  return {
    installed: isInstalled(),
    installing: !!setupProc,
    repoPresent: fs.existsSync(path.join(REPO, 'pyproject.toml')),
    ftReady: fs.existsSync(path.join(RT, 'ft-ready')) && fs.existsSync(venvPy()),
    running: !!runProc,
    runId,
    converting: !!convProc,
    convertId: convId,
    defaultModel: modelOrder.getDefault(DATA),
    presets: PRESETS.map(p => ({ id: p.id, name: p.name, desc: p.desc })),
    suggestedModels: SUGGESTED_MODELS,
    downloaded: downloadedModels(),
    jobs: listJobs(),
  };
}

function install() {
  if (setupProc) return { ok: true, already: true };
  const script = setupScript();
  if (!fs.existsSync(script)) return { ok: false, error: 'Setup script ' + path.relative(ROOT, script) + ' is missing.' };
  fs.mkdirSync(RT, { recursive: true });
  const out = fs.openSync(SETUP_LOG, 'w');
  setupProc = platform.isWin()
    ? cp.spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script], { cwd: ROOT, windowsHide: true, stdio: ['ignore', out, out] })
    : cp.spawn(platform.which('bash') || '/bin/sh', [script], platform.spawnOpts({ cwd: ROOT, stdio: ['ignore', out, out] }));
  setupProc.on('exit', () => { try { fs.closeSync(out); } catch (e) { } setupProc = null; });
  setupProc.on('error', () => { try { fs.closeSync(out); } catch (e) { } setupProc = null; });
  return { ok: true, started: true };
}

const installLog = () => tailFile(SETUP_LOG, 120);

function validateModelRef(s) {
  const v = String(s || '').trim();
  if (!v || v.length > 4096 || /[\r\n\0]/.test(v)) return '';
  return v;
}

function buildArgs(cfg, dir) {
  const mode = ['modify', 'reproduce', 'evaluate'].includes(cfg.mode) ? cfg.mode : 'modify';
  const outDir = path.join(dir, 'output');
  const ckptDir = path.join(dir, 'checkpoints');
  const quant = cfg.quantization === 'none' ? 'none' : 'bnb_4bit';
  const exportStrategy = cfg.exportStrategy === 'adapter' ? 'adapter' : 'merge';
  const args = ['-u', HERETIC_CLI];

  if (mode === 'reproduce') {
    const rep = validateModelRef(cfg.reproduce);
    if (!rep) return { ok: false, error: 'Enter a reproduce.json URL or local file path.' };
    args.push('--reproduce', rep, '--ignore-mismatches', 'true', '--quantization', quant, '--trial-index', '0', '--model-action', 'save', '--export-strategy', exportStrategy, '--save-directory', outDir);
    return { ok: true, args, mode, outDir };
  }

  const model = validateModelRef(cfg.model);
  if (!model) return { ok: false, error: 'Choose a downloaded model, or enter a Hugging Face model ID / local folder.' };

  if (mode === 'evaluate') {
    const evalModel = validateModelRef(cfg.evaluateModel);
    if (!evalModel) return { ok: false, error: 'Enter the second model ID or folder to compare against the base model.' };
    args.push('--model', model, '--evaluate-model', evalModel, '--quantization', quant);
    return { ok: true, args, mode, outDir };
  }

  const nTrials = Math.max(1, Math.min(500, parseInt(cfg.nTrials, 10) || 50));
  const nStartup = Math.max(0, Math.min(nTrials, cfg.nStartupTrials === '' || cfg.nStartupTrials == null ? Math.min(15, nTrials) : parseInt(cfg.nStartupTrials, 10) || 0));
  const batchSize = Math.max(0, Math.min(256, parseInt(cfg.batchSize, 10) || 0));
  const maxResp = Math.max(16, Math.min(1024, parseInt(cfg.maxResponseLength, 10) || 100));
  const trialIdx = Math.max(0, Math.min(50, parseInt(cfg.trialIndex, 10) || 0));
  const ckptAction = cfg.checkpointAction === 'restart' ? 'restart' : 'continue';

  args.push(
    '--model', model,
    '--quantization', quant,
    '--n-trials', String(nTrials),
    '--n-startup-trials', String(nStartup),
    '--batch-size', String(batchSize),
    '--max-response-length', String(maxResp),
    '--study-checkpoint-dir', ckptDir,
    '--checkpoint-action', ckptAction,
    '--trial-index', String(trialIdx),
    '--model-action', 'save',
    '--export-strategy', exportStrategy,
    '--save-directory', outDir
  );
  if (cfg.seed !== '' && cfg.seed != null && /^\d+$/.test(String(cfg.seed).trim())) {
    args.push('--seed', String(cfg.seed).trim());
  }
  return { ok: true, args, mode, outDir, nTrials };
}

function resolveSelection(cfg) {
  const sel = String(cfg.selectedModel || '').trim();
  if (!sel || sel === '__custom__') {
    const ref = validateModelRef(cfg.model);
    if (!ref) return { error: 'Choose a model or enter its path or Hugging Face ID.' };
    let stat;
    try { stat = fs.statSync(ref, { throwIfNoEntry: false }); }
    catch (e) { return { error: 'Could not read the selected model path: ' + e.message }; }
    if (stat?.isFile() && /\.gguf$/i.test(ref)) {
      if (!lmstudioSync.isGgufFile(ref)) return { error: 'That file does not have a valid GGUF header.' };
      if (/-\d{5}-of-\d{5}\.gguf$/i.test(ref)) return { error: 'Split GGUF models require the matching Hugging Face model folder or ID.' };
      const absGguf = path.resolve(ref);
      const name = path.basename(ref, path.extname(ref));
      const projPath = findSiblingProjector(absGguf);
      return {
        display: name,
        hasVision: !!projPath || isKnownVisionName(name),
        gguf: { ggufPath: absGguf, projPath, hasProjector: !!projPath, name, source: 'local-gguf', hfFallback: guessHfRepo(name) },
      };
    }
    if (stat || path.isAbsolute(ref) || /^\.{1,2}[\\/]/.test(ref) || /\\|\.gguf$/i.test(ref)) {
      const dir = stat?.isFile() && /\.(safetensors|bin)$/i.test(ref) ? path.dirname(ref) : ref;
      if (!hasHfWeights(dir)) return { error: 'Choose a GGUF file or a Hugging Face folder containing config.json and model weights.' };
      const absDir = path.resolve(dir);
      return { display: path.basename(absDir), directModel: absDir, hasVision: hasHfVisionConfig(absDir), gguf: null };
    }
    return { display: ref, directModel: ref, hasVision: isKnownVisionName(ref), gguf: null };
  }
  const all = downloadedModels();
  const hit = all.find(m => m.id === sel || m.name === sel);
  if (!hit) return { error: 'That downloaded model could not be found on disk anymore. Refresh the list and try again.' };
  if (hit.localPath) return { display: hit.name, directModel: hit.localPath, hasVision: !!hit.hasVision, gguf: null };
  if (hit.ggufPath) {
    if (/-\d{5}-of-\d{5}\.gguf$/i.test(hit.ggufPath)) return { error: 'Split GGUF models require the matching Hugging Face model folder or ID.' };
    return { display: hit.name, directModel: '', hasVision: !!(hit.hasVision || hit.hasProjector), gguf: hit };
  }
  return { display: hit.name, directModel: hit.name, hasVision: !!hit.hasVision, gguf: null };
}

function start(cfg) {
  cfg = cfg || {};
  if (runProc) return { ok: false, error: 'A Heretic run is already in progress. Stop it or wait for it to finish.' };
  if (convProc) return { ok: false, error: 'A GGUF conversion is currently running. Wait for it to finish.' };
  if (!isInstalled()) return { ok: false, error: 'Heretic is not set up yet. Press "Set up Heretic" first.' };

  const id = cleanId(cfg.resumeId) || ('her' + Date.now().toString(36));
  const dir = jobDir(id);

  const mode = ['modify', 'reproduce', 'evaluate'].includes(cfg.mode) ? cfg.mode : 'modify';
  const resolved = mode === 'reproduce' ? { display: String(cfg.reproduce || '').trim(), directModel: '', gguf: null } : resolveSelection(cfg);
  if (resolved.error) return { ok: false, error: resolved.error };
  const exportStrategy = cfg.exportStrategy === 'adapter' ? 'adapter' : 'merge';
  if (mode === 'modify' && exportStrategy === 'adapter' && resolved.gguf && !cfg.preferHf) {
    return { ok: false, error: 'An adapter needs a permanent Hugging Face base. Select its model folder or ID, or use the merged export for this GGUF.' };
  }

  /* Validate non-model settings upfront so errors return immediately */
  const probeCfg = Object.assign({}, cfg, { model: resolved.directModel || (resolved.gguf && resolved.gguf.name) || cfg.model });
  const probe = buildArgs(probeCfg, dir);
  if (!probe.ok) return probe;
  fs.mkdirSync(dir, { recursive: true });

  const preset = PRESETS.some(p => p.id === cfg.preset) ? cfg.preset : 'default';
  const cfgPath = path.join(dir, 'config.toml');
  const tomlText = (typeof cfg.customToml === 'string' && cfg.customToml.trim())
    ? cfg.customToml
    : (presetToml(preset) || presetToml('default'));
  if (tomlText) fs.writeFileSync(cfgPath, tomlText, 'utf8');

  const autoImport = mode !== 'evaluate' && exportStrategy === 'merge' && cfg.autoImport !== false;
  const outputName = cleanModelName(cfg.outputName || ((resolved.display.split('/').pop() || 'model') + '-heretic'));
  const outtype = ['q8_0', 'f16', 'bf16'].includes(cfg.outtype) ? cfg.outtype : 'q8_0';

  const prev = readJob(id) || {};
  const job = Object.assign(prev, {
    id,
    mode: probe.mode,
    model: resolved.display || String(cfg.model || '').trim(),
    sourceKind: resolved.gguf ? resolved.gguf.source : (cfg.selectedModel && cfg.selectedModel.startsWith('hfdir:') ? 'hf-cache' : 'custom'),
    sourceGgufPath: resolved.gguf ? resolved.gguf.ggufPath : '',
    projectorPath: resolved.gguf?.projPath || '',
    sourceManifest: resolved.gguf?.manifestPath || '',
    hasVision: !!(resolved.hasVision || resolved.gguf?.hasProjector),
    hasEmbeddedVision: false,
    visionPreserved: false,
    evaluateModel: String(cfg.evaluateModel || '').trim(),
    reproduce: String(cfg.reproduce || '').trim(),
    preset,
    quantization: cfg.quantization === 'none' ? 'none' : 'bnb_4bit',
    nTrials: probe.nTrials || 0,
    exportStrategy,
    keepIntermediates: cfg.keepIntermediates === true,
    autoImport,
    ollamaModel: prev.ollamaModel || '',
    outtype,
    status: 'running',
    startedAt: Date.now(),
    finishedAt: 0,
    exitCode: null,
    error: '',
    saveDir: probe.outDir,
  });
  saveJob(id, job);

  const logPath = path.join(dir, 'run.log');
  const outFd = fs.openSync(logPath, 'w');
  const env = Object.assign({}, process.env, {
    PYTHONUNBUFFERED: '1',
    PYTHONIOENCODING: 'utf-8',
    HF_HUB_DISABLE_SYMLINKS_WARNING: '1',
    NO_COLOR: '1',
    TERM: 'dumb',
  });
  if (fs.existsSync(cfgPath)) env.HERETIC_CONFIG_FILE = cfgPath;

  const inputHfDir = path.join(dir, 'input_hf');
  const cleanupTempInput = () => {
    try { fs.rmSync(inputHfDir, { recursive: true, force: true }); } catch (e) { }
    try { fs.unlinkSync(path.join(dir, 'source_model.gguf')); } catch (e) { }
  };

  const launchHeretic = actualModel => {
    const finalBuilt = buildArgs(Object.assign({}, cfg, { model: actualModel }), dir);
    if (!finalBuilt.ok) {
      try { fs.closeSync(outFd); } catch (e) { }
      runProc = null;
      const j = readJob(id) || job; j.status = 'failed'; j.finishedAt = Date.now(); j.error = finalBuilt.error; saveJob(id, j);
      return;
    }
    const child = runProc = cp.spawn(venvPy(), finalBuilt.args, platform.spawnOpts({ cwd: dir, stdio: ['ignore', outFd, outFd], env }));
    runId = id;
    const finish = (code, errMsg) => {
      try { fs.closeSync(outFd); } catch (e) { }
      const wasStopped = child.hereticStopped;
      runProc = null;
      cleanupTempInput();
      const j = readJob(id) || job;
      j.finishedAt = Date.now();
      j.exitCode = code;
      const saved = exportStrategy === 'adapter'
        ? fs.existsSync(path.join(finalBuilt.outDir, 'adapter_config.json')) &&
          ['adapter_model.safetensors', 'adapter_model.bin'].some(name => fs.existsSync(path.join(finalBuilt.outDir, name)))
        : hasHfWeights(finalBuilt.outDir);
      if (wasStopped) { j.status = 'stopped'; j.error = 'Stopped by user.'; saveJob(id, j); return; }
      if (errMsg) { j.status = 'failed'; j.error = errMsg; saveJob(id, j); return; }
      if (code === 0 && (finalBuilt.mode === 'evaluate' || saved)) {
        if (hasHfVisionConfig(finalBuilt.outDir)) { j.hasVision = true; j.visionPreserved = true; }
        j.status = 'done'; j.error = ''; saveJob(id, j);
        if (j.autoImport && fs.existsSync(path.join(finalBuilt.outDir, 'config.json'))) {
          const imported = convertAndImport(id, { name: outputName, outtype });
          if (!imported.ok) { j.convertStatus = 'failed'; j.convertError = imported.error; saveJob(id, j); }
        }
      } else {
        j.status = 'failed';
        const tail = tailFile(logPath, 40);
        j.error = code === 0 ? 'Heretic did not save model weights. See the run log for details.'
          : /GatedRepoError|trying to access a gated repo/i.test(tail)
            ? 'Hugging Face rejected this gated model repo (401). Set HF_TOKEN or use a local GGUF/folder instead.'
            : /does not fit into the available device memory|out of memory/i.test(tail)
              ? 'This model did not fit in GPU VRAM. Try 4-bit quantization (bnb_4bit) or close other GPU apps.'
              : 'Heretic exited with code ' + code + '. Check the log for details.';
        saveJob(id, j);
      }
    };
    let spawnError = '';
    child.once('error', e => { spawnError = e.message; });
    child.once('close', code => finish(code == null ? -1 : code, spawnError));
  };

  if (resolved.gguf) {
    /* Stage 1: prepare local Ollama / LM Studio GGUF for Heretic (preserving vision metadata/projectors) */
    const resFile = path.join(dir, 'resolved_model.txt');
    const visFile = path.join(dir, 'vision_info.json');
    try { fs.unlinkSync(resFile); } catch (e) { }
    try { fs.unlinkSync(visFile); } catch (e) { }
    const pArgs = ['-u', PREPARE_PY, '--gguf', resolved.gguf.ggufPath, '--out', inputHfDir, '--result-file', resFile, '--ollama-name', resolved.gguf.name];
    if (resolved.gguf.hfFallback) pArgs.push('--hf-fallback', resolved.gguf.hfFallback);
    if (resolved.gguf.projPath) pArgs.push('--projector', resolved.gguf.projPath);
    if (cfg.preferHf) pArgs.push('--prefer-hf');

    const child = runProc = cp.spawn(venvPy(), pArgs, platform.spawnOpts({ cwd: dir, stdio: ['ignore', outFd, outFd], env }));
    runId = id;
    let spawnError = '';
    child.once('error', e => { spawnError = e.message; });
    child.once('close', code => {
      let nextModel = '';
      try { nextModel = fs.readFileSync(resFile, 'utf8').trim(); } catch (e) { }
      if (child.hereticStopped || spawnError || code !== 0 || !nextModel) {
        try { fs.closeSync(outFd); } catch (e) { }
        runProc = null;
        cleanupTempInput();
        const j = readJob(id) || job;
        j.status = child.hereticStopped ? 'stopped' : 'failed';
        j.finishedAt = Date.now();
        const detail = tailFile(logPath, 12).split('\n').find(line => line.startsWith('ERROR: '));
        j.error = child.hereticStopped ? 'Stopped by user.'
          : spawnError || detail?.slice(7) || 'Could not load this GGUF. See the log for details.';
        saveJob(id, j);
        return;
      }
      const visInfo = U.readJson(visFile, null);
      if (visInfo && typeof visInfo === 'object') {
        const j = readJob(id) || job;
        j.hasEmbeddedVision = !!visInfo.has_embedded_vision;
        if (visInfo.has_embedded_vision || visInfo.has_projector) j.hasVision = true;
        j.usedHfFallback = !!visInfo.used_hf_fallback;
        saveJob(id, j);
      }
      launchHeretic(nextModel);
    });
  } else {
    launchHeretic(resolved.directModel || cfg.model);
  }

  return { ok: true, id, job };
}

function parseProgress(log, totalFallback) {
  let trial = 0, total = totalFallback || 0, phase = '';
  for (const ln of String(log || '').split('\n')) {
    const m = /Running trial\s+(\d+)\s+of\s+(\d+)/i.exec(ln);
    if (m) { trial = +m[1]; total = +m[2]; phase = 'Optimizing trial ' + trial + ' of ' + total; continue; }
    if (/Preparing local model|Unpacking tokenizer|Unpacking (?:language )?model weights/i.test(ln)) phase = 'Unpacking local downloaded model for Heretic…';
    else if (/Falling back to upstream Hugging Face/i.test(ln)) phase = 'Loading full Hugging Face model (with vision weights)…';
    else if (/Loading model/i.test(ln)) phase = 'Loading model…';
    else if (/Determining optimal batch size/i.test(ln)) phase = 'Tuning batch size…';
    else if (/Computing .*direction|Extracting|Residual/i.test(ln)) phase = 'Computing steering directions…';
    else if (/Optimization finished/i.test(ln)) phase = 'Optimization finished — exporting model…';
    else if (/Saving .*model|Merging/i.test(ln)) phase = 'Saving modified model…';
    else if (/Model saved to/i.test(ln)) phase = 'Saved modified model.';
  }
  const pct = total > 0 ? Math.min(100, Math.round((trial / total) * 100)) : 0;
  return { trial, total, pct, phase };
}

function progress(id) {
  const cid = cleanId(id) || runId || convId;
  if (!cid) return { ok: false, error: 'No run selected.' };
  const j = readJob(cid);
  if (!j) return { ok: false, error: 'Run not found.' };
  const log = tailFile(path.join(jobDir(cid), 'run.log'), 180);
  const convLog = tailFile(path.join(jobDir(cid), 'convert.log'), 120);
  const p = parseProgress(log, j.nTrials);
  const outDir = path.join(jobDir(cid), 'output');
  return {
    ok: true,
    job: Object.assign({}, j, {
      running: !!(runProc && runId === cid),
      converting: !!(convProc && convId === cid),
      hasOutput: fs.existsSync(path.join(outDir, 'config.json')) || fs.existsSync(path.join(outDir, 'adapter_config.json')),
      hasAdapterOnly: fs.existsSync(path.join(outDir, 'adapter_config.json')) && !fs.existsSync(path.join(outDir, 'config.json')),
      hasGguf: fs.existsSync(path.join(jobDir(cid), 'model.gguf')),
    }),
    progress: p,
    log,
    convLog,
  };
}

function killTree(pid) {
  if (!pid) return;
  platform.killTree(pid);
}

function stop() {
  for (const child of [runProc, convProc]) {
    if (child?.pid) { child.hereticStopped = true; killTree(child.pid); }
  }
  return { ok: true };
}

/* Build a Modelfile pointing at source, optionally preserving template and parameters from an Ollama vision model. */
function buildModelfile(source, extras) {
  const lines = ['FROM "' + source.replace(/\\/g, '/') + '"'];
  if (extras && extras.templateText && !extras.templateText.includes('"""')) {
    lines.push('TEMPLATE """' + extras.templateText + '"""');
  }
  if (extras && extras.paramsObj && typeof extras.paramsObj === 'object') {
    for (const [k, v] of Object.entries(extras.paramsObj)) {
      if (!/^[a-z0-9_]+$/i.test(k)) continue;
      const vals = Array.isArray(v) ? v : [v];
      for (const item of vals) {
        if (typeof item === 'number' || typeof item === 'boolean') {
          lines.push('PARAMETER ' + k + ' ' + String(item));
        } else if (typeof item === 'string' && !/[\r\n]/.test(item)) {
          lines.push('PARAMETER ' + k + ' ' + JSON.stringify(item));
        }
      }
    }
  }
  return lines.join('\n') + '\n';
}

/* Import a merged result, preserving vision weights/projectors and retaining the export if the import fails. */
function convertAndImport(id, opts = {}) {
  const cid = cleanId(id);
  if (!cid) return { ok: false, error: 'Invalid run ID.' };
  if (runProc || convProc) return { ok: false, error: 'Another Heretic job or import is currently running.' };
  const j = readJob(cid);
  if (!j) return { ok: false, error: 'Run not found.' };
  const dir = jobDir(cid), outDir = path.join(dir, 'output');
  if (!hasHfWeights(outDir)) {
    return { ok: false, error: fs.existsSync(path.join(outDir, 'adapter_config.json'))
      ? 'This adapter needs its Hugging Face base. Use a merged export for a standalone import.'
      : 'No merged Hugging Face export is available for this run.' };
  }

  const outtype = ['q8_0', 'f16', 'bf16'].includes(opts.outtype) ? opts.outtype : 'q8_0';
  const compact = j.keepIntermediates === false;
  const canConvert = fs.existsSync(GGUF_CONV) && fs.existsSync(venvPy());
  const outputHasVision = hasHfVisionConfig(outDir);
  if (!canConvert && outtype !== 'q8_0' && !outputHasVision) {
    return { ok: false, error: 'The GGUF converter is missing. Set up Heretic again or choose q8_0.' };
  }

  const defaultSlug = cleanModelName((j.model.split('/').pop() || 'model') + '-heretic');
  const slug = cleanModelName(opts.name || defaultSlug);
  const store = lmstudioSync.defaultOllamaDir();
  const taken = name => ['manifests', 'manifests-v2'].some(sub => {
    const root = path.join(store, sub);
    try { return fs.readdirSync(root).some(registry => fs.existsSync(path.join(root, registry, 'library', name, 'latest'))); }
    catch (e) { return false; }
  });
  let modelName = slug;
  for (let suffix = 2; taken(modelName); suffix++) modelName = slug + '-' + suffix;
  if (compact) {
    try { lmstudioSync.preferLinks(modelName); }
    catch (e) { return { ok: false, error: 'Could not save the link-only setting for LM Studio: ' + e.message }; }
  }

  const needsProjector = !!(j.projectorPath && fs.existsSync(j.projectorPath) && !outputHasVision);
  const needsEmbeddedVision = !!(j.hasEmbeddedVision && j.sourceGgufPath && fs.existsSync(j.sourceGgufPath) && !outputHasVision && fs.existsSync(VISION_GGUF_PY));
  const sourceExtras = (!outputHasVision && j.sourceManifest)
    ? readOllamaManifestExtras(j.sourceManifest, path.join(store, 'blobs'))
    : null;

  const gguf = path.join(dir, 'model.gguf');
  const mf = path.join(dir, 'Modelfile');
  const logPath = path.join(dir, 'convert.log');
  const fd = fs.openSync(logPath, 'w');
  const log = line => { try { fs.writeSync(fd, line + '\n'); } catch (e) { } };
  j.convertStatus = 'converting';
  j.convertError = '';
  saveJob(cid, j);
  convId = cid;

  let directTried = false;
  let convertTried = false;
  let transplantedVision = false;

  const finish = (status, error = '') => {
    if (compact || status !== 'done') {
      for (const file of [gguf, mf]) {
        try { fs.rmSync(file, { force: true }); } catch (e) { log('Could not remove ' + path.basename(file) + ': ' + e.message); }
      }
    }
    if (status === 'done') {
      if (needsProjector) {
        const attached = attachProjectorToOllamaManifest(store, modelName, j.projectorPath, log);
        if (attached.ok) j.visionPreserved = true;
        if (!compact) {
          const projCopy = path.join(dir, 'mmproj.gguf');
          try {
            if (!fs.existsSync(projCopy)) {
              try { fs.linkSync(j.projectorPath, projCopy); }
              catch (e) { fs.copyFileSync(j.projectorPath, projCopy); }
            }
          } catch (e) { }
        }
      } else if (outputHasVision || transplantedVision) {
        j.visionPreserved = true;
      }
      if (compact) {
        try { fs.rmSync(outDir, { recursive: true, force: true }); }
        catch (e) { log('Ollama import succeeded. Could not remove the intermediate export: ' + e.message); }
      }
      try { lmstudioSync.syncAll(); } catch (e) { log('LM Studio sync: ' + e.message); }
      j.ollamaModel = modelName;
      log('Ready in Ollama as ' + modelName + (j.visionPreserved ? ' (vision preserved).' : '.'));
    }
    j.convertStatus = status;
    j.convertError = error;
    saveJob(cid, j);
    convProc = null;
    convId = '';
    fs.closeSync(fd);
  };

  const launch = (exe, args, next) => {
    const child = convProc = cp.spawn(exe, args, { cwd: dir, windowsHide: true, stdio: ['ignore', fd, fd] });
    let spawnError = '';
    child.once('error', e => { spawnError = e.message; });
    child.once('close', code => {
      if (child.hereticStopped) return finish('stopped', 'Stopped by user.');
      if (spawnError) return finish('failed', spawnError);
      try { next(code); } catch (e) { finish('failed', e.message); }
    });
  };

  const importModel = (source, quantize, next, withExtras) => {
    if (taken(modelName)) return finish('failed', 'An Ollama model now uses that name. Choose a different name to keep it intact.');
    fs.writeFileSync(mf, buildModelfile(source, withExtras ? sourceExtras : null), 'utf8');
    const args = ['create', modelName, '-f', mf];
    if (quantize) args.push('--quantize', quantize);
    launch(ollama.exe(), args, next);
  };

  const importConvertedGguf = () => {
    const doImport = () => importModel(gguf, '', result => {
      if (result === 0) return finish('done');
      if (!directTried) return runDirect(outtype === 'q8_0' ? 'int8' : '');
      finish('failed', 'Ollama could not import the GGUF. See the log.');
    }, true);

    if (needsEmbeddedVision) {
      log('Preserving embedded vision/audio weights from the source GGUF…');
      return launch(venvPy(), [VISION_GGUF_PY, 'transplant', '--source', j.sourceGgufPath, '--target', gguf], code => {
        if (code === 0) {
          transplantedVision = true;
          log('Embedded vision/audio weights transplanted into the modified GGUF.');
        } else {
          log('Note: could not transplant embedded vision tensors (code ' + code + '); continuing with language GGUF.');
        }
        doImport();
      });
    }
    return doImport();
  };

  const runConvert = (precision, retry) => {
    convertTried = true;
    fs.rmSync(gguf, { force: true });
    log('Converting the merged weights to GGUF (' + precision + ')…');
    launch(venvPy(), [GGUF_CONV, outDir, '--outfile', gguf, '--outtype', precision], code => {
      if (code === 0 && lmstudioSync.isGgufFile(gguf)) {
        return importConvertedGguf();
      }
      if (retry && precision !== 'f16') return runConvert('f16', false);
      if (!directTried) return runDirect(outtype === 'q8_0' ? 'int8' : '');
      finish('failed', 'The converter could not export this architecture. The merged weights are available in the run folder.');
    });
  };

  const runDirect = quantize => {
    directTried = true;
    log('Importing the merged weights directly into Ollama' + (quantize ? ' (' + quantize + ')' : ' (native precision)') + (outputHasVision ? ' with vision weights' : '') + '…');
    importModel(outDir, quantize, code => {
      if (code === 0) return finish('done');
      if (quantize === 'int8' && /unsupported.+quantiz|invalid.+quantiz/i.test(tailFile(logPath, 8))) {
        return runDirect('q8_0');
      }
      if (canConvert && !convertTried) return runConvert(outtype, true);
      finish('failed', 'Ollama could not import these weights directly. The merged export is available in the run folder.');
    }, needsProjector && !outputHasVision);
  };

  try {
    if (outputHasVision) {
      /* Full HF multimodal export: import directly into Ollama first so vision towers & projectors stay intact. */
      runDirect(outtype === 'q8_0' ? 'int8' : '');
    } else if (needsEmbeddedVision && canConvert) {
      /* Embedded-vision GGUF: convert language weights to GGUF so we can transplant untouched vision tensors back in. */
      runConvert(outtype, true);
    } else if ((compact || !canConvert) && outtype === 'q8_0') {
      runDirect('int8');
    } else {
      runConvert(outtype, true);
    }
  } catch (e) {
    finish('failed', e.message);
    return { ok: false, error: e.message };
  }
  return { ok: true, id: cid, modelName };
}

function openFolder(id) {
  const cid = cleanId(id);
  if (!cid) return { ok: false, error: 'Invalid run ID.' };
  const dir = jobDir(cid), out = path.join(dir, 'output');
  const target = fs.existsSync(out) ? out : dir;
  if (!fs.existsSync(target)) return { ok: false, error: 'Folder does not exist.' };
  try { if (!platform.open(target)) return { ok: false, error: 'Could not open folder.' }; return { ok: true }; }
  catch (e) { return { ok: false, error: e.message }; }
}

function remove(id) {
  const cid = cleanId(id);
  if (!cid) return { ok: false, error: 'Invalid run ID.' };
  if ((runProc && runId === cid) || (convProc && convId === cid)) return { ok: false, error: 'Stop this run before deleting it.' };
  try { fs.rmSync(jobDir(cid), { recursive: true, force: true }); return { ok: true }; }
  catch (e) { return { ok: false, error: e.message }; }
}

function stopAll() {
  stop();
  if (setupProc && setupProc.pid) { const pid = setupProc.pid; setupProc = null; killTree(pid); }
}

function setJobsDir(d) { if (d) JOBS = d; }

module.exports = {
  status, downloadedModels, guessHfRepo, presetToml, install, installLog, start, progress, stop, convertAndImport, openFolder, remove, stopAll,
  buildArgs, parseProgress, resolveSelection, setJobsDir, PRESETS, SUGGESTED_MODELS, listJobs,
  hasHfVisionConfig, findSiblingProjector, attachProjectorToOllamaManifest, buildModelfile,
};
