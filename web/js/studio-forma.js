// Studio's Forma CAD editor, four-view preview, blueprints, and model exports.
(() => {
  const upstream = 'https://github.com/wrong-nebula/forma';
  const base = '/api/studio/forma';
  const maxSource = 256 * 1024;
  const samples = {
    flange: { label: 'Mounting flange', source: `units("mm")
flange = box(60, 40, 6)
  | mat("blue_steel", color=(0.25, 0.58, 0.82), metallic=0.75)
  | cut(cyl(8, 14))
  | cut(cyl(3, 14), at=[(-22,-13,0), (-22,13,0), (22,-13,0), (22,13,0)])
` },
    spacer: { label: 'Tubular spacer', source: `units("mm")
spacer = cyl(12, 24)
  | mat("bronze", color=(0.78, 0.48, 0.23), metallic=0.7)
  | cut(cyl(5, 32))
` },
    solids: { label: 'Two-part assembly', source: `units("mm")
base = box(45, 30, 6)
  | mat("blue", color=(0.28, 0.52, 0.8))
pin = cyl(4, 22)
  | mat("gold", color=(0.87, 0.61, 0.24))
` },
  };
  const mime = { png: 'image/png', svg: 'image/svg+xml', glb: 'model/gltf-binary' };
  const sceneFormats = new Set(['glb', 'png', 'svg']);

  function download(contents, name, type = 'application/octet-stream') {
    const url = URL.createObjectURL(new Blob([contents], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }

  function mountChat(get, workspace) {
    const picker = get('chat-model'), input = get('chat-input'), transcript = get('transcript');
    const toggle = get('chat-toggle'), pane = get('chat');
    const history = [];
    let models = [], loading = false, request;
    const system = [
      'You are a parametric CAD partner in Forma Studio. Chat normally for questions.',
      'For requests to create or change geometry, respond with a brief explanation and exactly one fenced forma code block containing the complete replacement Forma-Pipe program. Preserve unrelated geometry when revising.',
      'Use named solid assignments and preserve the current units unless asked otherwise. For new models prefer mm. Pipes start with |. box(width, depth, height) and cyl(radius, height) are centered on their axes. A cut must pass all the way through for a through-hole.',
      'The installed Forma engine validates the result in strict mode. Use Forma-Pipe syntax and supported operations. Here is a working example:',
      samples.flange.source,
    ].join('\n');
    const program = /```[ \t]*forma(?:-pipe)?[ \t]*\r?\n([\s\S]*?)\r?\n?[ \t]*```/i;

    function setVisible(visible) {
      pane.hidden = !visible;
      toggle.setAttribute('aria-expanded', String(visible));
      toggle.classList.toggle('on', visible);
      ls.set('forma_chat_open', visible ? '1' : '0');
    }
    function status(text) { get('chat-status').textContent = text; }
    function update() {
      const selected = models.find(model => model.name === picker.value);
      picker.disabled = loading || Boolean(request) || !models.length;
      get('refresh-models').disabled = loading || Boolean(request);
      get('send').disabled = Boolean(request) || !workspace.available() || !selected || !input.value.trim();
      get('stop').disabled = !request || request.signal.aborted;
      get('model-notice').textContent = selected?.cloud
        ? 'This online model receives your messages and the current Forma source.'
        : selected ? 'Runs on this PC.' : '';
    }
    async function refresh() {
      loading = true;
      status('Loading models…');
      update();
      try {
        const result = await A.api('/api/models');
        models = (result.models || []).filter(model => typeof model.name === 'string' && !/embed|rerank/i.test(model.name));
        const local = models.filter(model => !model.cloud);
        const online = models.filter(model => model.cloud);
        picker.replaceChildren(new Option('Choose a model', ''));
        for (const [label, list] of [['On this PC', local], ['Online', online]]) {
          if (!list.length) continue;
          const group = document.createElement('optgroup');
          group.label = label;
          group.append(...list.map(model => new Option(model.label || model.name, model.name)));
          picker.append(group);
        }
        const saved = ls.get('forma_chat_model', '');
        picker.value = models.find(model => model.name === saved)?.name
          || local.find(model => model.name === A.ai.model())?.name
          || local.find(model => model.name === result.defaultModel)?.name
          || local[0]?.name || '';
        status(models.length ? '' : 'No chat models available.');
      } catch (error) {
        status('Could not load models. Try refreshing.');
      } finally {
        loading = false;
        update();
      }
    }
    function append(label, content) {
      const item = document.createElement('div');
      item.className = 'forma-message';
      const title = document.createElement('strong');
      title.textContent = label;
      const text = document.createElement('p');
      text.textContent = content;
      item.append(title, text);
      transcript.append(item);
      return text;
    }
    function scrollToLatest() { transcript.scrollTop = transcript.scrollHeight; }
    async function send(event) {
      event.preventDefault();
      if (get('send').disabled) return;
      const model = models.find(item => item.name === picker.value);
      const prompt = input.value.trim();
      const { source, revision } = workspace.snapshot();
      if (source.length > 24_000) {
        status('The editor exceeds the 24,000-character chat limit.');
        return;
      }
      request = new AbortController();
      const { signal } = request;
      input.value = '';
      update();
      append('You', prompt);
      const reply = append(model.label || model.name, 'Waiting for the model…');
      scrollToLatest();
      status('Waiting for the model…');
      const messages = [
        { role: 'system', content: system },
        ...history.slice(-8),
        { role: 'user', content: 'Current Forma-Pipe source (for context):\n' + source + '\n\nDesign request:\n' + prompt },
      ];
      const stream = () => A.ai.stream(messages, text => {
        if (signal.aborted) return;
        reply.textContent = text;
        status('Model is replying…');
        scrollToLatest();
      }, signal, { model: model.name, localOnly: !model.cloud, temp: .25, maxTokens: 4096, reportErrors: true });
      try {
        let response = await stream();
        signal.throwIfAborted();
        if (!response.trim()) throw new Error('The model returned an empty reply.');
        let built = false;
        for (let attempt = 0; attempt < 2; attempt++) {
          const match = response.match(program);
          if (!match && attempt === 0) break;
          if (!match || !match[1].trim()) throw new Error('The model did not return a complete Forma program.');
          status('Checking geometry in Forma…');
          try {
            const conflict = await workspace.applyProposal(match[1].trim() + '\n', revision, signal);
            if (conflict) { status(conflict); return; }
            built = true;
            break;
          } catch (error) {
            signal.throwIfAborted();
            if (attempt) throw new Error('Forma could not build the proposal. ' + error.message);
            status('Asking the model to repair the build…');
            messages.push({ role: 'assistant', content: response.slice(0, 16_000) }, {
              role: 'user', content: 'Forma rejected that program with this diagnostic:\n' + error.message.slice(0, 2400)
                + '\nFix it and return the complete Forma-Pipe source in a fenced forma block.',
            });
            response = await stream();
            signal.throwIfAborted();
          }
        }
        const answer = response.replace(program, '').trim() || (built ? 'The model is built.' : response.trim());
        reply.textContent = answer;
        history.push({ role: 'user', content: prompt }, { role: 'assistant', content: answer.slice(0, 4000) });
        if (history.length > 8) history.splice(0, history.length - 8);
        status(built ? 'Built and applied to the editor.' : 'Reply complete.');
      } catch (error) {
        if (!input.value) input.value = prompt;
        status(signal.aborted ? 'Stopped.' : error.message);
        if (reply.textContent === 'Waiting for the model…') reply.textContent = signal.aborted ? 'Stopped.' : 'The model request ended.';
      } finally {
        request = null;
        update();
        scrollToLatest();
      }
    }
    toggle.onclick = () => setVisible(pane.hidden);
    picker.onchange = () => { ls.set('forma_chat_model', picker.value); update(); };
    get('refresh-models').onclick = refresh;
    get('stop').onclick = () => { request?.abort(); status('Stopping…'); update(); };
    input.oninput = update;
    input.onkeydown = event => {
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        get('chat-form').requestSubmit();
      }
    };
    get('chat-form').onsubmit = send;
    setVisible(ls.get('forma_chat_open', '1') !== '0');
    refresh();
    return { update, stop: () => request?.abort() };
  }

  function render(panel) {
    panel.innerHTML = `
      <section class="forma-workspace" aria-label="Forma CAD">
        <header class="forma-header">
          <div><h2>Forma CAD</h2><p class="mute">Parametric 3D modeling with Forma-Pipe</p></div>
          <div class="forma-actions">
            <a href="${upstream}" target="_blank" rel="noopener noreferrer">Language reference</a>
            <button class="ib" data-forma="chat-toggle" aria-controls="forma-chat" aria-expanded="true">Model chat</button>
            <button class="ib" data-forma="open">Open .forma</button>
            <button class="ib" data-forma="save">Save .forma</button>
            <button class="pri" data-forma="build" title="Ctrl+Enter" disabled>Checking engine…</button>
            <input data-forma="file" type="file" accept=".forma,.txt" hidden>
          </div>
        </header>
        <div class="forma-layout">
        <div class="forma-design">
        <div class="forma-columns">
          <section class="forma-card forma-source">
            <div class="forma-cardbar"><label for="forma-source">Model source</label>
              <select data-forma="sample" aria-label="Load a sample model">
                <option value="">Load a sample…</option>
                ${Object.entries(samples).map(([id, sample]) => '<option value="' + id + '">' + sample.label + '</option>').join('')}
              </select>
            </div>
            <textarea id="forma-source" data-forma="source" spellcheck="false" autocapitalize="off" autocomplete="off" maxlength="${maxSource}"></textarea>
            <div class="forma-cardbar forma-editor-footer"><span class="mute" data-forma="filename"></span><span class="mute">Ctrl+Enter to build</span></div>
          </section>
          <section class="forma-card forma-output">
            <div class="forma-cardbar"><strong>Viewport</strong>
              <div class="forma-actions" role="group" aria-label="Preview type">
                <button class="ib on" data-forma="model" aria-pressed="true">Four views</button>
                <button class="ib" data-forma="blueprint" aria-pressed="false" disabled>Blueprint</button>
              </div>
            </div>
            <div class="forma-viewport">
              <span class="forma-placeholder mute" data-forma="placeholder">Preparing Forma…</span>
              <img data-forma="image" alt="Forma model in four views" hidden>
            </div>
            <div class="forma-cardbar forma-export">
              <select data-forma="part" aria-label="Part to export" disabled></select>
              <select data-forma="format" aria-label="Export format" disabled>
                <option value="glb">GLB</option><option value="step">STEP</option><option value="3mf">3MF</option>
                <option value="stl">STL</option><option value="obj">OBJ</option><option value="png">PNG</option><option value="svg">SVG</option>
              </select>
              <button class="ib" data-forma="export" disabled>Export</button>
            </div>
          </section>
        </div>
        <section class="forma-card forma-diagnostics" aria-label="Build diagnostics">
          <div class="forma-cardbar"><strong>Build diagnostics</strong><span class="mute" data-forma="version"></span></div>
          <p data-forma="status" role="status" aria-live="polite">Checking local engine…</p>
          <pre data-forma="details" hidden></pre>
        </section>
        </div>
        <aside id="forma-chat" class="forma-card forma-chat" aria-label="Forma model chat" data-forma="chat">
          <div class="forma-cardbar"><strong>Model chat</strong><button class="ib" data-forma="undo" disabled>Undo AI edit</button></div>
          <div class="forma-chat-model">
            <label for="forma-chat-model">Model</label>
            <select id="forma-chat-model" data-forma="chat-model" disabled></select>
            <button class="ib" data-forma="refresh-models" aria-label="Refresh models" title="Refresh models">↻</button>
            <small data-forma="model-notice" class="mute"></small>
          </div>
          <div class="forma-transcript" data-forma="transcript" role="log" aria-label="Design conversation">
            <p class="mute">Describe a part to build, ask for a revision, or ask about the current design.</p>
          </div>
          <form class="forma-chat-form" data-forma="chat-form">
            <label for="forma-chat-input">Message</label>
            <textarea id="forma-chat-input" data-forma="chat-input" rows="3" maxlength="4000" placeholder="Make the flange 8 mm thick and move the bolt holes inward."></textarea>
            <div class="forma-actions">
              <button class="pri" type="submit" data-forma="send" disabled>Send</button>
              <button class="ib" type="button" data-forma="stop" disabled>Stop</button>
              <span class="mute" data-forma="chat-status" role="status"></span>
            </div>
          </form>
        </aside>
        </div>
      </section>`;
    const get = name => panel.querySelector('[data-forma="' + name + '"]');
    const source = get('source'), image = get('image'), part = get('part'), format = get('format');
    const draft = ls.get('forma_draft', samples.flange.source);
    source.value = typeof draft === 'string' ? draft : samples.flange.source;
    let filename = ls.get('forma_filename', 'mounting-flange.forma') || 'untitled.forma';
    get('filename').textContent = filename;
    let installed = false, busy = true, builtSource = null, parts = [];
    let pngUrl, svgUrl, worker, stopJob;
    let view = 'model';
    let sourceRevision = 0, undoEdit, chat;

    function report(message, details = '', error = false) {
      get('status').textContent = message;
      get('status').classList.toggle('forma-error', error);
      get('details').textContent = details;
      get('details').hidden = !details;
    }
    function controls() {
      const valid = builtSource !== null && source.value === builtSource && parts.length > 0;
      get('build').disabled = busy;
      get('blueprint').disabled = busy || !valid;
      get('export').disabled = part.disabled = format.disabled = busy || !valid;
      const names = sceneFormats.has(format.value) ? ['', ...parts] : parts;
      if (part.options.length !== names.length || names.some((name, i) => part.options[i].value !== name)) {
        const selected = part.value;
        part.replaceChildren(...names.map(name => new Option(name || 'Whole scene', name)));
        if (names.includes(selected)) part.value = selected;
      }
      get('undo').disabled = busy || !undoEdit || source.value !== undoEdit.after;
      chat?.update();
    }
    function preview(next) {
      view = next;
      const url = next === 'model' ? pngUrl : svgUrl;
      image.hidden = !url;
      if (url) image.src = url;
      else image.removeAttribute('src');
      image.alt = next === 'model' ? 'Forma model in four views' : 'Forma engineering blueprint';
      get('placeholder').hidden = Boolean(url);
      for (const key of ['model', 'blueprint']) {
        get(key).classList.toggle('on', key === next);
        get(key).setAttribute('aria-pressed', String(key === next));
      }
    }
    function clearPreview() {
      if (pngUrl) URL.revokeObjectURL(pngUrl);
      if (svgUrl) URL.revokeObjectURL(svgUrl);
      pngUrl = svgUrl = null;
      preview('model');
    }
    function run(data) {
      return new Promise((resolve, reject) => {
        worker ??= new Worker('/web/js/studio-forma-worker.js', { type: 'module' });
        const timer = setTimeout(() => {
          worker.terminate();
          worker = null;
          builtSource = null;
          finish(reject, new Error('Forma exceeded the 20-second limit. Simplify the model and build again.'));
        }, 20_000);
        function finish(callback, value) {
          clearTimeout(timer);
          stopJob = null;
          callback(value);
        }
        stopJob = () => finish(reject, new Error('The Forma workspace was closed.'));
        worker.onmessage = ({ data: result }) => result.error ? finish(reject, new Error(result.error)) : finish(resolve, result);
        worker.onerror = () => {
          worker.terminate();
          worker = null;
          builtSource = null;
          finish(reject, new Error('The Forma worker stopped. Try building again.'));
        };
        worker.postMessage(data);
      });
    }
    async function compile(input) {
      const output = await run({ action: 'build', source: input });
      const result = output.result;
      if (!output.png) throw new Error(result.ok ? 'The source did not produce a solid part.' : result.text || result.warnings?.join('\n') || 'Forma could not build this model.');
      return output;
    }
    function showBuild(input, { result, png }) {
      worker.postMessage({ action: 'accept' });
      clearPreview();
      parts = Object.keys(result.parts);
      builtSource = input;
      pngUrl = URL.createObjectURL(new Blob([png], { type: mime.png }));
      preview('model');
      const stats = parts.map(name => {
        const info = result.parts[name];
        return name + '   ·   ' + info.tris.toLocaleString() + ' triangles   ·   ' +
          (info.watertight ? 'Watertight' : 'Open mesh') + '   ·   ' +
          info.size.map(n => Number(n.toPrecision(5))).join(' × ');
      });
      report(source.value === input ? 'Built ' + parts.length + (parts.length === 1 ? ' part.' : ' parts.') : 'Source changed during the build. Build again to export.',
        [...stats, ...(result.warnings || [])].join('\n'));
    }
    async function build() {
      if (busy) return;
      busy = true;
      builtSource = null;
      parts = [];
      clearPreview();
      controls();
      try {
        if (!installed) {
          report('Downloading the Forma engine…');
          const state = await A.api(base + '/install', {});
          if (!state.ok || !state.installed) throw new Error(state.error || 'Forma could not be installed.');
          ready(state);
        }
        const input = source.value;
        get('placeholder').textContent = 'Building preview…';
        report('Checking geometry and rendering four views…');
        showBuild(input, await compile(input));
      } catch (error) {
        get('placeholder').textContent = 'No preview available';
        report('Build unavailable', error.message, true);
      } finally {
        busy = false;
        controls();
      }
    }
    async function applyProposal(candidate, revision, signal) {
      if (revision !== sourceRevision) return 'The editor changed while the model was working. Send the request again to use the current source.';
      if (busy) return 'The workspace is finishing another operation. Send the request again when it is ready.';
      if (candidate === source.value && candidate === builtSource) return '';
      busy = true;
      controls();
      try {
        const output = await compile(candidate);
        if (signal.aborted || revision !== sourceRevision) {
          worker.postMessage({ action: 'discard' });
          signal.throwIfAborted();
          return 'The editor changed while the model was working. Send the request again to use the current source.';
        }
        undoEdit = { before: source.value, after: candidate };
        source.value = candidate;
        changed();
        showBuild(candidate, output);
        return '';
      } finally {
        busy = false;
        controls();
      }
    }
    async function output(action) {
      if (busy || builtSource !== source.value) return;
      if (action === 'blueprint' && svgUrl) return preview('blueprint');
      const isBlueprint = action === 'blueprint';
      const type = isBlueprint ? 'svg' : format.value;
      const selected = isBlueprint ? '' : part.value;
      busy = true;
      controls();
      try {
        const result = await run({ action: 'export', format: type, part: selected });
        if (builtSource !== source.value) return;
        if (isBlueprint) {
          svgUrl = URL.createObjectURL(new Blob([result.svg], { type: mime.svg }));
          preview('blueprint');
        } else {
          const name = (selected || filename.replace(/\.forma$/i, '')).replace(/[^a-z0-9_.-]/gi, '_') || 'model';
          download(result.bytes || result.svg, name + '.' + type, mime[type]);
        }
      } catch (error) {
        report(isBlueprint ? 'Blueprint unavailable' : 'Export failed', error.message, true);
      } finally {
        busy = false;
        controls();
      }
    }
    function changed() {
      sourceRevision++;
      ls.set('forma_draft', source.value);
      if (builtSource !== null) {
        report(source.value === builtSource ? 'Preview matches the source.' : 'Source changed. Build again to update the preview and exports.');
      }
      controls();
    }
    function load(input, name) {
      source.value = input;
      filename = name;
      ls.set('forma_filename', name);
      get('filename').textContent = name;
      changed();
    }
    function ready(state) {
      installed = state.installed;
      get('version').textContent = 'Forma ' + state.version;
      get('build').textContent = installed ? 'Build model' : 'Install Forma';
    }

    get('build').onclick = build;
    get('model').onclick = () => { if (view !== 'model') preview('model'); };
    get('blueprint').onclick = () => output('blueprint');
    get('export').onclick = () => output('export');
    format.onchange = controls;
    get('undo').onclick = () => {
      if (busy || !undoEdit || source.value !== undoEdit.after) return;
      source.value = undoEdit.before;
      undoEdit = null;
      changed();
      build();
    };
    source.oninput = changed;
    source.onkeydown = event => {
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        build();
      }
    };
    get('open').onclick = () => get('file').click();
    get('file').onchange = async event => {
      const file = event.target.files[0];
      event.target.value = '';
      if (!file) return;
      if (file.size > maxSource) return report('Source file exceeds 256 KB.', '', true);
      try { load(await file.text(), file.name.replace(/\.(?:txt|forma)$/i, '') + '.forma'); }
      catch (error) { report('Could not open the source file.', error.message, true); }
    };
    get('save').onclick = () => download(source.value, filename, 'text/plain;charset=utf-8');
    get('sample').onchange = async event => {
      const sample = samples[event.target.value];
      event.target.value = '';
      if (!sample) return;
      if (source.value.trim() && !Object.values(samples).some(item => item.source === source.value)
        && !await A.confirm('Replace the current source with this sample?', { title: 'Load Forma sample' })) return;
      load(sample.source, sample.label.toLowerCase().replace(/ /g, '-') + '.forma');
      if (installed) build();
    };
    chat = mountChat(get, {
      snapshot: () => ({ source: source.value, revision: sourceRevision }),
      available: () => installed && !busy,
      applyProposal,
    });
    panel._cleanup = () => {
      chat.stop();
      worker?.terminate();
      stopJob?.();
      clearPreview();
    };
    A.api(base + '/status').then(state => {
      busy = false;
      ready(state);
      if (installed) return build();
      get('placeholder').textContent = 'Install Forma to build a preview';
      report('Install Forma once to build and export models offline.');
      controls();
    }).catch(error => {
      busy = false;
      get('build').textContent = 'Install Forma';
      report('Could not check the local engine.', error.message, true);
      controls();
    });
  }

  A.studio.reg('forma', 'Forma CAD', render, 2.5);
  A.cmd?.reg([{ title: 'Forma CAD', sub: 'Write parametric models in Forma-Pipe', group: 'Studio',
    tags: 'cad forma 3d parametric stl step blueprint', run: () => A.studio.go('forma') }]);
})();
