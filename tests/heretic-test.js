// Heretic (Studio > Heretic): argument building, preset loading, progress parsing, and route/UI wiring.
const fs = require('fs'), path = require('path');

module.exports = async ok => {
  const eq = (name, got, want) => ok(name, got === want, 'got ' + JSON.stringify(got) + ', wanted ' + JSON.stringify(want));
  const H = require(path.join(__dirname, '..', 'lib', 'heretic.js'));

  const st = H.status();
  ok('heretic: status reports presets and suggested models', Array.isArray(st.presets) && st.presets.length >= 8 && Array.isArray(st.suggestedModels) && st.suggestedModels.length >= 4);

  /* buildArgs validation and flags */
  const bad1 = H.buildArgs({ mode: 'modify', model: '' }, 'C:\\tmp\\j1');
  ok('heretic: refuses empty model in modify mode', !bad1.ok && !!bad1.error);
  const bad2 = H.buildArgs({ mode: 'modify', model: 'bad\nmodel' }, 'C:\\tmp\\j1');
  ok('heretic: refuses newline injection in model name', !bad2.ok);

  const mod = H.buildArgs({ mode: 'modify', model: 'Qwen/Qwen3-4B-Instruct-2507', quantization: 'bnb_4bit', nTrials: 40, nStartupTrials: 12, exportStrategy: 'merge', seed: '42' }, 'C:\\tmp\\j1');
  ok('heretic: uses the Windows-compatible CLI wrapper', path.basename(mod.args[1]) === 'heretic_cli.py' &&
    /DummyInput\(\).*DummyOutput\(\)/.test(fs.readFileSync(mod.args[1], 'utf8')));
  ok('heretic: modify args include non-interactive save flags', mod.ok && mod.args.includes('--model') && mod.args.includes('Qwen/Qwen3-4B-Instruct-2507') && mod.args.includes('--model-action') && mod.args.includes('save') && mod.args.includes('--trial-index') && mod.args.includes('--export-strategy') && mod.args.includes('merge') && mod.args.includes('--seed') && mod.args.includes('42'), JSON.stringify(mod.args));

  const rep = H.buildArgs({ mode: 'reproduce', reproduce: 'https://example.com/reproduce.json', exportStrategy: 'adapter' }, 'C:\\tmp\\j2');
  ok('heretic: reproduce args include --reproduce and --ignore-mismatches', rep.ok && rep.args.includes('--reproduce') && rep.args.includes('--ignore-mismatches') && rep.args.includes('adapter'), JSON.stringify(rep.args));

  const ev = H.buildArgs({ mode: 'evaluate', model: 'Qwen/Qwen2.5-1.5B-Instruct', evaluateModel: 'C:\\models\\mod' }, 'C:\\tmp\\j3');
  ok('heretic: evaluate args include --evaluate-model', ev.ok && ev.args.includes('--evaluate-model') && ev.args.includes('C:\\models\\mod'), JSON.stringify(ev.args));

  /* progress parser */
  const p = H.parseProgress('Preparing local model gemma4:e4b...\nLoading model...\nRunning trial 1 of 50...\nRunning trial 25 of 50...\n', 50);
  eq('heretic: progress parses trial number', p.trial, 25);
  eq('heretic: progress computes percent', p.pct, 50);
  const pUnpack = H.parseProgress('Unpacking model weights from local GGUF (offline)...\n', 50);
  ok('heretic: progress recognizes GGUF unpack phase', /Unpacking/i.test(pUnpack.phase));

  /* Ollama -> HF repo fallback mapping */
  eq('heretic: maps Qwen3.5:4b to Qwen/Qwen3.5-4B', H.guessHfRepo('Qwen3.5:4b'), 'Qwen/Qwen3.5-4B');
  eq('heretic: maps gemma4:e4b to google/gemma-4-E4B-it', H.guessHfRepo('gemma4:e4b'), 'google/gemma-4-E4B-it');
  eq('heretic: maps gemma4:12b to google/gemma-4-12b-it', H.guessHfRepo('gemma4:12b'), 'google/gemma-4-12b-it');
  eq('heretic: maps gemma3:12b to google/gemma-3-12b-it', H.guessHfRepo('gemma3:12b'), 'google/gemma-3-12b-it');
  eq('heretic: maps gemma12b to google/gemma-3-12b-it', H.guessHfRepo('gemma12b'), 'google/gemma-3-12b-it');
  eq('heretic: maps gemma3:270m to google/gemma-3-270m-it', H.guessHfRepo('gemma3:270m'), 'google/gemma-3-270m-it');
  eq('heretic: maps llama3.2-vision:11b to meta-llama/Llama-3.2-11B-Vision-Instruct', H.guessHfRepo('llama3.2-vision:11b'), 'meta-llama/Llama-3.2-11B-Vision-Instruct');
  eq('heretic: maps qwen2.5vl:7b to Qwen/Qwen2.5-VL-7B-Instruct', H.guessHfRepo('qwen2.5vl:7b'), 'Qwen/Qwen2.5-VL-7B-Instruct');
  eq('heretic: maps smollm2-135m to HuggingFaceTB/SmolLM2-135M-Instruct', H.guessHfRepo('smollm2-135m-instruct-iq3-xs'), 'HuggingFaceTB/SmolLM2-135M-Instruct');

  /* downloadedModels discovery and size sorting */
  const crypto = require('crypto'), os = require('os');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'heretic-dl-'));
  try {
    const oDir = path.join(tmp, 'ollama'), bDir = path.join(oDir, 'blobs');
    const lmDir = path.join(tmp, 'lmstudio', 'models'), hfDir = path.join(tmp, 'hf'), dataDir = path.join(tmp, 'data');
    fs.mkdirSync(bDir, { recursive: true }); fs.mkdirSync(lmDir, { recursive: true }); fs.mkdirSync(hfDir, { recursive: true }); fs.mkdirSync(dataDir, { recursive: true });
    const mkBlob = buf => { const h = crypto.createHash('sha256').update(buf).digest('hex'); fs.writeFileSync(path.join(bDir, 'sha256-' + h), buf); return 'sha256:' + h; };
    const bigB = mkBlob(Buffer.concat([Buffer.from('GGUF'), Buffer.alloc(5000)]));
    const smallB = mkBlob(Buffer.concat([Buffer.from('GGUF'), Buffer.alloc(500)]));
    const mkM = (ns, m, t, d) => { const f = path.join(oDir, 'manifests', 'registry.ollama.ai', ns, m, t); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify({ layers: [{ mediaType: 'application/vnd.ollama.image.model', digest: d }] })); };
    mkM('library', 'gemma3', '270m', smallB);
    mkM('library', 'gemma4', '12b', bigB);
    mkM('library', 'gemma4-12b-agent', 'latest', bigB);
    mkM('library', 'nomic-embed-text', 'latest', smallB);
    fs.mkdirSync(path.join(lmDir, 'community', 'custom'), { recursive: true });
    fs.writeFileSync(path.join(lmDir, 'community', 'custom', 'my-custom.gguf'), Buffer.concat([Buffer.from('GGUF'), Buffer.alloc(2000)]));
    const snap = path.join(hfDir, 'models--Qwen--Qwen2.5-0.5B-Instruct', 'snapshots', 'abc123');
    fs.mkdirSync(snap, { recursive: true });
    fs.writeFileSync(path.join(snap, 'config.json'), '{}');
    fs.writeFileSync(path.join(snap, 'model.safetensors'), Buffer.alloc(1000));
    const found = H.downloadedModels({ ollamaDir: oDir, lmModelsDir: lmDir, hfHubDir: hfDir, dataDir });
    eq('heretic: downloadedModels discovers Ollama + LM Studio + HF cache sorted largest first (skipping agent/embed)',
      found.map(m => m.name).join(','), 'gemma4:12b,my-custom,Qwen/Qwen2.5-0.5B-Instruct,gemma3:270m');
    const gguf = path.join(lmDir, 'community', 'custom', 'my-custom.gguf');
    eq('heretic: browsing a standalone GGUF uses the GGUF preparation path', H.resolveSelection({ model: gguf }).gguf?.ggufPath, gguf);
    eq('heretic: a selected safetensors file resolves to its model folder', H.resolveSelection({ model: path.join(snap, 'model.safetensors') }).directModel, snap);
    const split = path.join(tmp, 'model-00001-of-00002.gguf');
    fs.copyFileSync(gguf, split);
    ok('heretic: split GGUF files are rejected before processing an incomplete model', /Split GGUF/.test(H.resolveSelection({ model: split }).error));

    const jobs = path.join(tmp, 'jobs');
    const sync = require('../lib/lmstudio-sync');
    const cp = require('node:child_process'), { EventEmitter } = require('node:events');
    const originalSpawn = cp.spawn, originalStore = process.env.OLLAMA_MODELS;
    const originalData = process.env.MOUNDSHROUD_DATA || path.join(__dirname, '..', 'data');
    H.setJobsDir(jobs);
    sync.setData(dataDir);
    process.env.OLLAMA_MODELS = oDir;
    fs.writeFileSync(path.join(dataDir, 'lmstudio-sync.json'), '{"enabled":false}');
    try {
      for (const success of [true, false]) {
        const id = success ? 'compact-ok' : 'compact-failed';
        const run = path.join(jobs, id), weights = path.join(run, 'output');
        fs.mkdirSync(weights, { recursive: true });
        fs.writeFileSync(path.join(run, 'job.json'), JSON.stringify({ id, model: 'gemma3', keepIntermediates: false }));
        fs.writeFileSync(path.join(weights, 'config.json'), '{}');
        fs.writeFileSync(path.join(weights, 'model.safetensors'), 'test weights');
        fs.writeFileSync(path.join(run, 'model.gguf'), 'stale intermediate');
        const launched = [];
        let complete;
        const done = new Promise(resolve => { complete = resolve; });
        cp.spawn = (exe, args) => {
          const child = new EventEmitter();
          launched.push(args);
          queueMicrotask(() => {
            child.emit('close', success ? 0 : 1);
            if (!H.progress(id).job.converting) complete();
          });
          return child;
        };
        mkM('library', 'gemma3', 'latest', smallB);
        const result = H.convertAndImport(id, { name: 'gemma3' });
        if (result.ok) await done;
        const job = H.progress(id).job;
        ok('heretic: compact import ' + (success ? 'cleans scratch weights after success' : 'keeps merged weights for retry'),
          result.ok && result.modelName === 'gemma3-2' && launched[0]?.includes('--quantize') &&
          job.convertStatus === (success ? 'done' : 'failed') && fs.existsSync(weights) !== success &&
          !fs.existsSync(path.join(run, 'model.gguf')) && fs.existsSync(gguf), JSON.stringify(job));
      }

      /* Vision model support: Ollama projector discovery, LM Studio sibling mmproj, HF vision_config, and projector preservation */
      const projBuf = Buffer.concat([Buffer.from('GGUF'), Buffer.alloc(1200, 0x2a)]);
      const projDigest = mkBlob(projBuf);
      const projBlobPath = path.join(bDir, 'sha256-' + projDigest.slice(7));
      const tplDigest = mkBlob(Buffer.from('<start_of_turn>user\n{{ .Prompt }}<end_of_turn>\n'));
      const prmDigest = mkBlob(Buffer.from(JSON.stringify({ stop: ['<end_of_turn>'], temperature: 0.7 })));
      const visManifest = path.join(oDir, 'manifests', 'registry.ollama.ai', 'library', 'gemma3', '12b');
      fs.mkdirSync(path.dirname(visManifest), { recursive: true });
      fs.writeFileSync(visManifest, JSON.stringify({
        layers: [
          { mediaType: 'application/vnd.ollama.image.model', digest: bigB, size: 5004 },
          { mediaType: 'application/vnd.ollama.image.projector', digest: projDigest, size: projBuf.length },
          { mediaType: 'application/vnd.ollama.image.template', digest: tplDigest, size: 42 },
          { mediaType: 'application/vnd.ollama.image.params', digest: prmDigest, size: 44 },
        ],
      }));
      const foundVis = H.downloadedModels({ ollamaDir: oDir, lmModelsDir: lmDir, hfHubDir: hfDir, dataDir });
      const gemmaVis = foundVis.find(m => m.name === 'gemma3:12b');
      ok('heretic: discovers Ollama vision model with projector path and manifest path',
        !!gemmaVis && gemmaVis.hasProjector === true && gemmaVis.hasVision === true &&
        gemmaVis.projPath === projBlobPath && gemmaVis.manifestPath === visManifest, JSON.stringify(gemmaVis));

      /* LM Studio standalone GGUF with sibling mmproj auto-detection */
      const lmVisDir = path.join(lmDir, 'community', 'gemma-vis');
      fs.mkdirSync(lmVisDir, { recursive: true });
      const lmMainGguf = path.join(lmVisDir, 'gemma-3-12b-q4.gguf');
      const lmProjGguf = path.join(lmVisDir, 'mmproj-gemma-3-12b-f16.gguf');
      fs.writeFileSync(lmMainGguf, Buffer.concat([Buffer.from('GGUF'), Buffer.alloc(3000)]));
      fs.writeFileSync(lmProjGguf, projBuf);
      eq('heretic: finds sibling mmproj GGUF for standalone vision model', H.findSiblingProjector(lmMainGguf), lmProjGguf);
      const selLmVis = H.resolveSelection({ model: lmMainGguf });
      ok('heretic: resolveSelection attaches sibling projector and marks vision',
        selLmVis.hasVision === true && selLmVis.gguf?.hasProjector === true && selLmVis.gguf?.projPath === lmProjGguf);

      /* HF vision_config detection & direct Ollama import preference for multimodal exports */
      const hfVisSnap = path.join(hfDir, 'models--google--gemma-3-12b-it', 'snapshots', 'vis1');
      fs.mkdirSync(hfVisSnap, { recursive: true });
      fs.writeFileSync(path.join(hfVisSnap, 'config.json'), JSON.stringify({ model_type: 'gemma3', vision_config: { hidden_size: 1152 }, architectures: ['Gemma3ForConditionalGeneration'] }));
      fs.writeFileSync(path.join(hfVisSnap, 'model.safetensors'), Buffer.alloc(800));
      ok('heretic: detects HF vision_config on local multimodal folder', H.hasHfVisionConfig(hfVisSnap) === true && H.hasHfVisionConfig(snap) === false);

      /* Projector preservation on Ollama import (manifest + OCI config diff_ids + Modelfile template) */
      const visRunId = 'vision-proj-ok';
      const visRunDir = path.join(jobs, visRunId), visWeights = path.join(visRunDir, 'output');
      fs.mkdirSync(visWeights, { recursive: true });
      fs.writeFileSync(path.join(visRunDir, 'job.json'), JSON.stringify({
        id: visRunId, model: 'gemma3:12b', keepIntermediates: false,
        projectorPath: projBlobPath, sourceManifest: visManifest, hasVision: true,
      }));
      fs.writeFileSync(path.join(visWeights, 'config.json'), JSON.stringify({ model_type: 'gemma3_text' }));
      fs.writeFileSync(path.join(visWeights, 'model.safetensors'), 'abliterated text weights');
      let visDoneResolve;
      const visDone = new Promise(resolve => { visDoneResolve = resolve; });
      let capturedModelfile = '';
      cp.spawn = (exe, args) => {
        const child = new EventEmitter();
        if (args.includes('create')) {
          try { capturedModelfile = fs.readFileSync(path.join(visRunDir, 'Modelfile'), 'utf8'); } catch (e) { }
          const cfgBuf = Buffer.from(JSON.stringify({ model_families: ['gemma3'], rootfs: { type: 'layers', diff_ids: [bigB] } }));
          const cfgDig = mkBlob(cfgBuf);
          const outMan = path.join(oDir, 'manifests', 'registry.ollama.ai', 'library', 'gemma3-12b-heretic', 'latest');
          fs.mkdirSync(path.dirname(outMan), { recursive: true });
          fs.writeFileSync(outMan, JSON.stringify({
            schemaVersion: 2,
            config: { mediaType: 'application/vnd.docker.container.image.v1+json', digest: cfgDig, size: cfgBuf.length },
            layers: [{ mediaType: 'application/vnd.ollama.image.model', digest: bigB, size: 5004 }],
          }));
        }
        queueMicrotask(() => {
          child.emit('close', 0);
          if (!H.progress(visRunId).job.converting) visDoneResolve();
        });
        return child;
      };
      const visRes = H.convertAndImport(visRunId, { name: 'gemma3-12b-heretic', outtype: 'q8_0' });
      if (visRes.ok) await visDone;
      const visJob = H.progress(visRunId).job;
      const createdManifest = JSON.parse(fs.readFileSync(path.join(oDir, 'manifests', 'registry.ollama.ai', 'library', 'gemma3-12b-heretic', 'latest'), 'utf8'));
      const attachedProj = createdManifest.layers.find(l => l.mediaType === 'application/vnd.ollama.image.projector');
      const updatedCfg = JSON.parse(fs.readFileSync(path.join(bDir, 'sha256-' + createdManifest.config.digest.slice(7)), 'utf8'));
      ok('heretic: vision import attaches projector layer, updates config diff_ids, and preserves Modelfile template',
        visRes.ok && visJob.convertStatus === 'done' && visJob.visionPreserved === true &&
        attachedProj?.digest === projDigest && updatedCfg.rootfs.diff_ids.includes(projDigest) &&
        capturedModelfile.includes('TEMPLATE """<start_of_turn>user') && capturedModelfile.includes('PARAMETER stop "<end_of_turn>"'),
        JSON.stringify({ visJob, attachedProj, capturedModelfile }));

      /* Full HF multimodal export always uses direct Ollama import even with f16 + keepIntermediates */
      const hfVisRunId = 'hf-vision-direct';
      const hfVisRunDir = path.join(jobs, hfVisRunId), hfVisWeights = path.join(hfVisRunDir, 'output');
      fs.mkdirSync(hfVisWeights, { recursive: true });
      fs.writeFileSync(path.join(hfVisRunDir, 'job.json'), JSON.stringify({ id: hfVisRunId, model: 'google/gemma-3-12b-it', keepIntermediates: true, hasVision: true }));
      fs.writeFileSync(path.join(hfVisWeights, 'config.json'), JSON.stringify({ model_type: 'gemma3', vision_config: { hidden_size: 1152 } }));
      fs.writeFileSync(path.join(hfVisWeights, 'model.safetensors'), 'full vlm weights');
      let hfVisResolve;
      const hfVisDone = new Promise(resolve => { hfVisResolve = resolve; });
      const hfVisCalls = [];
      cp.spawn = (exe, args) => {
        const child = new EventEmitter();
        hfVisCalls.push({ exe, args });
        queueMicrotask(() => {
          child.emit('close', 0);
          if (!H.progress(hfVisRunId).job.converting) hfVisResolve();
        });
        return child;
      };
      const hfVisRes = H.convertAndImport(hfVisRunId, { name: 'gemma3-12b-vlm', outtype: 'f16' });
      if (hfVisRes.ok) await hfVisDone;
      const hfVisJob = H.progress(hfVisRunId).job;
      ok('heretic: full HF vision export imports directly into Ollama (preserving vision tower)',
        hfVisRes.ok && hfVisJob.convertStatus === 'done' && hfVisJob.visionPreserved === true &&
        hfVisCalls.length === 1 && hfVisCalls[0].args.includes('create') && !hfVisCalls[0].args.includes('--quantize'),
        JSON.stringify({ hfVisJob, hfVisCalls }));
    } finally {
      cp.spawn = originalSpawn;
      if (originalStore === undefined) delete process.env.OLLAMA_MODELS;
      else process.env.OLLAMA_MODELS = originalStore;
      sync.setData(originalData);
      H.setJobsDir(path.join(originalData, 'heretic'));
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }

  /* preset TOML loading when repo is cloned */
  if (st.repoPresent) {
    ok('heretic: reads real config.default.toml', /modified_model_type/.test(H.presetToml('default')));
    ok('heretic: reads real config.noslop.toml', /slop-reduced/.test(H.presetToml('noslop')));
  }

  /* UI & HTML wiring */
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'web', 'index.html'), 'utf8');
  const ui = fs.readFileSync(path.join(root, 'web', 'js', 'heretic.js'), 'utf8');
  const srv = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  ok('heretic: web/index.html loads /web/js/heretic.js', html.includes('/web/js/heretic.js'));
  ok('heretic: UI registers in Studio with A.studio.reg and includes downloaded model dropdown', ui.includes("A.studio.reg('heretic'") && ui.includes('id="hrlocal"'));
  ok('heretic: server wires /api/heretic/status, /api/heretic/models, and /api/heretic/start', srv.includes('/api/heretic/status') && srv.includes('/api/heretic/models') && srv.includes('/api/heretic/start'));
  const pack = require('../desktop/package.json').build.extraResources.find(entry => entry.to === 'app-core');
  ok('heretic: the Windows installer includes the setup and model-processing scripts',
    ['heretic-setup.ps1', 'heretic_cli.py', 'heretic_prepare.py', 'heretic_vision.py', 'heretic_gguf_vision.py', 'ft-setup.ps1'].every(name =>
      pack?.filter.includes('scripts/' + name) && fs.existsSync(path.join(root, 'scripts', name))));
};
