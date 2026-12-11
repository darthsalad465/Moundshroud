// Agent › Team page: set up the roles and models of an mcode team, pick its project folder, start it, and follow
// each member's work live through /api/mcode-team/.
(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const prefix = '/api/mcode-team/';

  function render(root, options = {}) {
    root.innerHTML = `<div class="teamwork">
      <header class="teamhead">
        <div><h2>Team workspace</h2><div class="teamstatus" data-team="status" role="status">Ready</div></div>
        <div class="teamactions">
          <button type="button" class="ib" data-act="edit" aria-expanded="true">Edit team</button>
          <button type="button" class="ib" data-act="pc" aria-pressed="false">PC monitor</button>
          <button type="button" class="ib dang" data-act="stop" hidden>Stop team</button>
        </div>
      </header>
      <div class="teamsurface">
      <section class="teamsetup" data-team="setup" aria-label="Team setup">
        <div class="teamfolder">
          <label class="teamfield">Project folder<input data-team="dir" placeholder="Use the Agent workspace"></label>
          <button type="button" class="ib" data-act="browse">Choose folder</button>
        </div>
        <label class="teamfield">Default local model<input data-team="default" list="team-models" placeholder="Choose an installed tool-capable model"></label>
        <datalist id="team-models"></datalist>
        <datalist id="team-role-models"></datalist>
        <details class="team-model-picker">
          <summary>Choose models for this team</summary>
          <p class="small mute">Each selected model gets its own agent. Hosted agents receive relevant task and project context.</p>
          <label class="teamfield">Filter models<input type="search" data-team="model-filter" spellcheck="false"></label>
          <div class="teamactions">
            <button type="button" class="ib" data-act="select-featured">Select MiniMax and DeepSeek</button>
            <button type="button" class="ib" data-act="select-hosted">Select all connected online models</button>
            <button type="button" class="ib" data-act="clear-models">Clear selection</button>
          </div>
          <div class="team-model-list" data-team="model-choices"></div>
          <div class="teamactions">
            <span class="small mute" data-team="model-count" role="status"></span>
            <button type="button" class="ib" data-act="add-models">Add selected to team</button>
            <button type="button" class="ib on" data-act="use-models">Replace roster with selected</button>
          </div>
        </details>
        <div data-team="roles"></div>
        <div class="teamactions">
          <button type="button" class="ib" data-act="add">Add agent</button>
          <button type="button" class="ib" data-act="save">Save team</button>
        </div>
        <details>
          <summary>Provider connections</summary>
          <div class="small mute" data-team="providers">Checking provider connections…</div>
          <p class="small mute">Assign a hosted model as <code>provider/model-id</code>. Hosted runs send relevant task context, tool results, and shared reports to their configured providers.</p>
          <div class="teamkey">
            <label class="teamfield">Provider<select data-team="provider"></select></label>
            <label class="teamfield">API key<input data-team="key" type="password" autocomplete="off" spellcheck="false"></label>
            <button type="button" class="ib" data-act="key-save">Save encrypted key</button>
            <button type="button" class="ib" data-act="key-remove">Remove saved key</button>
          </div>
          <button type="button" class="ib" data-act="refresh">Refresh models and connections</button>
        </details>
      </section>
      <section class="teammonitor" data-team="pc" aria-label="Live PC monitor" hidden>
        <div class="teamhead"><h3>Live PC monitor</h3><span class="small mute" data-team="pctime"></span></div>
        <dl class="teamspecs" data-team="specs"></dl>
      </section>
      <section class="teamcards" data-team="cards" aria-label="Agent activity"></section>
      <section class="teamapproval" data-team="approvals" aria-label="Pending tool approvals" hidden></section>
      <section class="teamconsole" aria-label="Team activity">
        <div class="teamhead"><h3 data-team="logTitle">Team activity</h3><button type="button" class="ib" data-act="all" hidden>All agents</button></div>
        <div class="teamlog" data-team="log" tabindex="0" aria-label="Activity log"></div>
      </section>
      </div>
      <section class="teamconsole teamcompose" aria-label="Workflow and agent messages">
        <form data-team="form">
          <textarea data-team="input" rows="3" maxlength="8000" aria-label="Workflow or agent message" placeholder="Describe the workflow you want the team to complete"></textarea>
          <div class="teamactions">
            <span class="small mute" data-team="hint"></span>
            <label class="chk small"><input type="checkbox" data-team="thinking"> Show thinking</label>
            <button type="submit" class="ib on" data-team="send">Start workflow</button>
          </div>
        </form>
        <div class="teamerror small" data-team="message" role="status"></div>
      </section>
    </div>`;
    const get = name => root.querySelector('[data-team="' + name + '"]');
    const action = name => root.querySelector('[data-act="' + name + '"]');
    const api = (name, body) => A.api(prefix + name, body);
    const message = text => { get('message').textContent = text || ''; };
    const write = (el, html) => { if (el._teamHtml !== html) { el.innerHTML = html; el._teamHtml = html; } };
    let visible = false, initialized = false, settingsPending, polling = false, sampling = false;
    let models = [], connections = [], run, sequence = 0, entries = [], focus = '', logKey = '', sending = false;
    let hostedModels = [];
    const selectedModels = new Set();
    let inventoryAt = 0;
    const fields = () => [...get('roles').querySelectorAll('.teamrole')];
    const field = (row, name) => row.querySelector('[data-field="' + name + '"]');
    get('dir').value = options.dir?.() || '';

    function roster() {
      return fields().map(row => ({ name: field(row, 'name').value.trim(), model: field(row, 'model').value.trim(), job: field(row, 'job').value.trim(),
        lead: field(row, 'lead').checked, route: field(row, 'route').value }));
    }
    function routes() {
      const names = [...new Set(fields().filter(row => field(row, 'lead').checked).map(row => field(row, 'name').value.trim().toLowerCase()).filter(Boolean))];
      for (const row of fields()) {
        const select = field(row, 'route'), preferred = select.dataset.route || select.value;
        delete select.dataset.route;
        select.innerHTML = '<option value="">All orchestrators</option>' + names.map(name => '<option value="' + esc(name) + '">' + esc(name) + '</option>').join('');
        select.value = names.includes(preferred) ? preferred : '';
        select.disabled = field(row, 'lead').checked;
      }
    }
    function drawRoles(next) {
      get('roles').innerHTML = next.map(role => `<div class="teamrole">
        <label class="teamfield">Role<input data-field="name" maxlength="16" value="${esc(role.name)}"></label>
        <label class="teamfield">Model<input data-field="model" list="team-role-models" value="${esc(role.model)}" placeholder="Default local model"></label>
        <label class="teamfield">Job<input data-field="job" maxlength="200" value="${esc(role.job)}"></label>
        <label class="chk small"><input type="checkbox" data-field="lead" ${role.lead ? 'checked' : ''}> Orchestrator</label>
        <label class="teamfield">Direction from<select data-field="route" data-route="${esc(role.route)}"></select></label>
        <button type="button" class="ib" data-act="remove" aria-label="Remove ${esc(role.name)}">Remove</button>
      </div>`).join('');
      routes();
    }
    function addRole(name, job = '') {
      const current = roster();
      if (!name) {
        let n = current.length + 1;
        while (current.some(agent => agent.name === 'agent-' + n)) n++;
        name = 'agent-' + n;
      }
      current.push({ name, model: '', job, lead: false, route: '' });
      drawRoles(current);
      fields().at(-1).querySelector('[data-field="name"]').focus();
    }
    const teamModels = () => [...hostedModels, ...models.map(name => ({ name, label: name, provider: 'local' }))];

    function modelSelectionStatus() {
      get('model-count').textContent = selectedModels.size + ' selected';
      action('add-models').disabled = action('use-models').disabled = !selectedModels.size;
      action('select-featured').disabled = !hostedModels.some(model => model.featuredOrder);
      action('select-hosted').disabled = !hostedModels.length;
    }
    function drawModelChoices() {
      const query = get('model-filter').value.trim().toLowerCase();
      const choices = teamModels().filter(model => !query || (model.label + ' ' + model.name).toLowerCase().includes(query));
      write(get('model-choices'), choices.map(model => '<label class="chk"><input type="checkbox" data-model-choice="' +
        esc(model.name) + '"' + (selectedModels.has(model.name) ? ' checked' : '') + '> ' + esc(model.label) + '</label>').join('') ||
        '<span class="small mute">No models match.</span>');
      modelSelectionStatus();
    }
    function applyModelSelection(replace, selected = teamModels().filter(model => selectedModels.has(model.name))) {
      const current = replace ? [] : roster();
      const added = McodeSwarm.addModelRoles(current, selected);
      if (!added.length) { message('The selected models are already assigned to this team.'); return; }
      drawRoles([...current, ...added]);
      selectedModels.clear();
      drawModelChoices();
      message(added.length + ' agents ready in the roster. Enter a task to start.');
    }
    async function loadSettings() {
      if (settingsPending) return settingsPending;
      settingsPending = (async () => {
        try {
          const response = await api('settings');
          if (!response?.ok) throw new Error(response?.error || 'Could not load the team.');
          models = response.models;
          hostedModels = response.hostedModels || [];
          connections = response.providers;
          write(root.querySelector('#team-models'), models.map(model => '<option value="' + esc(model) + '"></option>').join(''));
          write(root.querySelector('#team-role-models'), root.querySelector('#team-models').innerHTML +
            hostedModels.map(model => '<option value="' + esc(model.name) + '">' + esc(model.label) + '</option>').join(''));
          const available = new Set(teamModels().map(model => model.name));
          for (const name of selectedModels) if (!available.has(name)) selectedModels.delete(name);
          drawModelChoices();
          if (!initialized) {
            drawRoles(response.roles);
            get('default').value = models.includes(options.model?.()) ? options.model() : models[0] || '';
          }
          initialized = true;
          write(get('providers'), (response.offline ? '<p>App Offline Lockdown is on.</p>' : '') +
            connections.map(provider => '<div><strong>' + esc(provider.label) + '</strong> · ' +
              (provider.anonymous ? 'No key needed' : provider.configured ? 'Key configured' : 'Set ' + esc(provider.variables.join(' or ')) + ' before opening Moundshroud') +
              ' · <code>' + (provider.catalogOnly ? 'free:' : '') + esc(provider.id) + '/&lt;model-id&gt;</code></div>').join(''));
          const chosen = get('provider').value;
          write(get('provider'), connections.filter(provider => !provider.anonymous).map(provider => '<option value="' + esc(provider.id) + '">' + esc(provider.label) + '</option>').join(''));
          if (connections.some(provider => provider.id === chosen && !provider.anonymous)) get('provider').value = chosen;
          keyControls();
        } catch (error) { message(error.message); }
      })().finally(() => { settingsPending = null; });
      return settingsPending;
    }
    function keyControls() {
      const selected = connections.find(provider => provider.id === get('provider').value);
      action('key-save').disabled = !selected;
      action('key-remove').disabled = !selected?.saved;
    }
    async function updateKey(remove) {
      const id = get('provider').value, key = get('key').value.trim();
      if (!id || (!remove && !key)) { message('Choose a provider and enter its key.'); return; }
      if (remove && !(await A.confirm('Remove the key saved for this team provider?'))) return;
      get('key').value = '';
      try {
        const result = await api('provider', remove ? { id, remove: true } : { id, key });
        if (!result?.ok) throw new Error(result?.error || 'Could not update the key.');
        await loadSettings();
        message(remove ? 'Saved key removed.' : 'Provider key saved encrypted.');
      } catch (error) { message(error.message); }
    }
    function showSetup(open) {
      get('setup').hidden = !open;
      action('edit').setAttribute('aria-expanded', String(open));
    }
    function select(name) {
      focus = name;
      logKey = '';
      draw();
    }
    function draw() {
      const members = run?.members || [];
      if (focus && !members.some(member => member.role.name === focus)) focus = '';
      const ready = !!run?.accepting;
      const running = !!run?.active;
      const workers = members.filter(member => ['Working', 'Approval', 'Queued'].includes(member.status)).length;
      const status = run ? run.phase + ' · ' + workers + ' active / ' + members.length : 'Ready';
      if (get('status').textContent !== status) get('status').textContent = status;
      action('stop').hidden = !ready;
      const cards = get('cards'), keyboardRole = cards.contains(document.activeElement) ? document.activeElement.dataset.role : '';
      write(cards, members.map(m => `<button type="button" class="teamcard" data-role="${esc(m.role.name)}" data-state="${esc(m.status.toLowerCase())}" aria-pressed="${m.role.name === focus}">
        <span class="teamcardhead"><strong>${esc(m.role.name)}${m.lead ? ' ◈' : ''}</strong><span class="teamstatus">${esc(m.status)}${m.pending ? ' +' + m.pending : ''}</span></span>
        <span class="teammodel">${esc(m.role.model)}${m.route ? ' ← ' + esc(m.route) : ''}</span>
        <span class="teamactivity">${esc(m.activity)}</span>
        <span class="teamcardtext">${esc(options.think?.() && m.thought && !m.live ? 'Thinking · ' + m.thought : m.live || m.last || m.role.job)}</span>
      </button>`).join(''));
      if (keyboardRole && !cards.contains(document.activeElement)) {
        [...cards.children].find(card => card.dataset.role === keyboardRole)?.focus({ preventScroll: true });
      }
      const approvals = run?.approvals || [];
      get('approvals').hidden = approvals.length === 0;
      write(get('approvals'), '<h3>Tool approvals</h3>' + approvals.map(approval => `<div class="teamapprovalitem">
        <strong>#${approval.number} · ${esc(approval.role)} · ${esc(approval.tool)}</strong>
        <pre>${esc(approval.request)}</pre><span class="small mute">${esc(approval.why)}</span>
        <div class="teamactions"><button type="button" class="ib on" data-approval="${approval.number}" data-allow="yes">Allow once</button>
        <button type="button" class="ib dang" data-approval="${approval.number}" data-allow="no">Deny</button></div>
      </div>`).join(''));
      const title = focus ? focus + ' activity' : 'Team activity';
      if (get('logTitle').textContent !== title) get('logTitle').textContent = title;
      action('all').hidden = !focus;
      const log = get('log'), atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
      const active = focus ? members.find(member => member.role.name === focus) : null;
      const thought = options.think?.() && active?.thought;
      const key = sequence + ':' + focus + ':' + (active?.live || '') + ':' + (thought || '') + ':' + options.think?.();
      if (key !== logKey) {
        logKey = key;
        const items = entries.filter(entry => !focus || !entry.swarmRole || entry.swarmRole === focus).slice(-180);
        write(log, items.map(entry => `<article data-kind="${esc(entry.kind)}"><span class="teamlogtime">${esc(new Date(entry.at).toLocaleTimeString())}</span>${entry.kind === 'thought'
          ? '<details class="think"' + (options.think?.() ? ' open' : '') + '><summary>Thinking</summary><div>' + esc(entry.text) + '</div></details>'
          : '<pre>' + esc(entry.text) + '</pre>'}</article>`).join('') +
          (thought ? '<article><details class="think" open><summary>Thinking</summary><div>' + esc(thought) + '</div></details></article>' : '') +
          (active?.live ? '<article><pre>' + esc(active.live) + '</pre></article>' : ''));
        if (atEnd) log.scrollTop = log.scrollHeight;
      }
      get('send').disabled = sending || (focus ? !ready : running);
      get('send').textContent = focus ? 'Send to ' + focus : 'Start workflow';
      get('input').placeholder = focus ? 'Message ' + focus : 'Describe the workflow you want the team to complete';
      get('hint').textContent = focus ? 'Messages wait for the agent’s current turn.' :
        running ? 'Select an agent card to send it a message.' : 'Enter to send · Shift+Enter for a new line';
    }
    async function poll() {
      if (!visible || polling) return;
      polling = true;
      try {
        const next = await api('state?since=' + sequence);
        if (!next) return;
        if (next.run?.id !== run?.id) { entries = []; focus = ''; logKey = ''; }
        if (next.seq < sequence) { entries = []; logKey = ''; }
        sequence = next.seq;
        run = next.run;
        entries = entries.concat(next.events || []).slice(-350);
        draw();
      } catch (error) { message(error.message); }
      finally { polling = false; }
    }
    async function sample() {
      if (!visible || get('pc').hidden || sampling || Date.now() - inventoryAt < 1700) return;
      sampling = true;
      try {
        const current = await api('pc');
        if (!current?.rows) throw new Error('The PC monitor did not return a sample.');
        inventoryAt = Date.now();
        get('pctime').textContent = new Date(current.at).toLocaleTimeString();
        write(get('specs'), current.rows.map(([label, value]) => '<div><dt>' + esc(label) + '</dt><dd>' + esc(value) + '</dd></div>').join(''));
      } catch (error) { message(error.message); }
      finally { sampling = false; }
    }
    function showPc(on = get('pc').hidden) {
      get('pc').hidden = !on;
      action('pc').setAttribute('aria-pressed', String(on));
      if (on) sample();
    }
    async function send(text, target = focus) {
      if (sending || !text.trim() || (!target && run?.active)) return false;
      if (!initialized && !target) await loadSettings();
      if (!initialized && !target) return false;
      sending = true;
      draw();
      try {
        const result = target ? await api('tell', { role: target, text }) : await api('start', {
          roles: roster(), dir: get('dir').value.trim(), defaultModel: get('default').value.trim(), task: text,
          ctx: options.ctx?.(), guard: options.guard?.(), think: !!options.think?.(),
        });
        if (!result?.ok) throw new Error(result?.error || 'Could not send the request.');
        message(result.warning);
        if (!target) showSetup(false);
        await poll();
        return true;
      } catch (error) { message(error.message); return false; }
      finally { sending = false; draw(); }
    }
    async function perform(name, body) {
      try {
        const result = await api(name, body);
        if (!result?.ok) throw new Error(result?.error || 'That request did not complete.');
        message(name === 'save' ? 'Team saved.' : '');
        await poll();
      } catch (error) { message(error.message); }
    }
    async function command(line) {
      const parts = line.trim().match(/^(\/\S+)(?:\s+(\S+))?(?:\s+([\s\S]+))?$/);
      if (!parts) return false;
      const [, cmd, verb = '', tail = ''] = parts;
      const [name, ...rest] = tail.trim().split(/\s+/);
      if (['/pc', '/specs'].includes(cmd)) { showPc(verb === 'off' ? false : verb ? true : undefined); return true; }
      if (cmd === '/think') { options.changeThinking?.(verb !== 'off'); return true; }
      if (cmd === '/swarm' && (!verb || verb === 'board')) return true;
      if (cmd === '/swarm' && ['models', 'use', 'add-models'].includes(verb)) {
        if (!initialized) await loadSettings();
        if (!initialized) return true;
        showSetup(true);
        get('model-choices').closest('details').open = true;
        if (verb === 'models') get('model-filter').focus();
        else {
          const selected = McodeSwarm.selectModelGroup(teamModels(), tail);
          if (selected?.length) applyModelSelection(verb === 'use', selected);
          else message('Choose featured, all, a provider, or exact connected model IDs.');
        }
        return true;
      }
      if (cmd === '/swarm' && verb === 'hide') { options.close?.(); return true; }
      if (cmd === '/swarm' && ['run', 'start'].includes(verb)) { await send(tail, ''); return true; }
      if (cmd === '/swarm' && verb === 'tell') { await send(rest.join(' '), name); return true; }
      if (cmd === '/swarm' && verb === 'view') {
        if (name === 'all' || run?.members.some(member => member.role.name === name)) select(name === 'all' ? '' : name);
        else message('No agent named ' + name + '.');
        return true;
      }
      if (cmd === '/stop' || (cmd === '/swarm' && verb === 'stop')) { await perform('stop', {}); return true; }
      if (cmd === '/swarm' && ['yes', 'no'].includes(verb)) {
        await perform('answer', { number: Number(name) || (run?.approvals.length === 1 ? run.approvals[0].number : 0), allow: verb === 'yes' });
        return true;
      }
      if (cmd === '/swarm' && verb === 'approvals') {
        if (run?.approvals.length) get('approvals').scrollIntoView({ block: 'nearest' });
        else message('No approvals are pending.');
        return true;
      }
      if (cmd === '/swarm' && ['roles', 'list', 'providers', 'edit'].includes(verb)) {
        showSetup(true);
        if (verb === 'providers') get('providers').closest('details').open = true;
        return true;
      }
      if (cmd === '/swarm' && verb === 'reset') {
        if (await A.confirm('Reset the team editor to planner, coder, and tester?')) {
          drawRoles(McodeSwarm.createState().roles);
          showSetup(true);
        }
        return true;
      }
      if (cmd === '/swarm' && ['add', 'rm', 'set', 'job', 'lead', 'unlead', 'route'].includes(verb)) {
        if (!initialized) await loadSettings();
        if (!initialized) return true;
        const current = roster();
        const words = [name, ...rest].filter(Boolean).map(word => word.toLowerCase());
        const target = current.find(role => role.name.toLowerCase() === words[0]);
        if (verb === 'add') {
          if (!name || target) message('Give the new agent a unique role name.');
          else addRole(name, rest.join(' '));
        } else if (verb === 'lead' || verb === 'unlead') {
          if (!words.length || words[0] === 'list') {
            message('Orchestrators · ' + (current.filter(role => role.lead).map(role => role.name).join(', ') || 'none'));
            return true;
          }
          if (words[0] === 'off') current.forEach(role => { role.lead = false; role.route = ''; });
          else if (words.every(word => current.some(role => role.name.toLowerCase() === word))) {
            current.filter(role => words.includes(role.name.toLowerCase())).forEach(role => { role.lead = verb === 'lead'; });
          } else { message('Choose existing agent roles.'); return true; }
          drawRoles(current);
        } else if (!target) message('Choose an existing agent role.');
        else if (verb === 'rm') {
          if (current.length > 1) drawRoles(current.filter(role => role !== target));
          else message('Keep at least one agent.');
        } else {
          if (verb === 'route' && (!words[1] || (words[1] !== 'all' && !current.some(role => role.lead && role.name.toLowerCase() === words[1])))) {
            message('Choose one of the orchestrators or all.'); return true;
          }
          if (verb === 'route') target.route = words[1] === 'all' ? '' : words[1];
          if (verb === 'job') target.job = rest.join(' ');
          if (verb === 'set') {
            const pick = rest.join(' ').trim();
            if (!pick) { message('Enter a model name or provider/model-id.'); return true; }
            if (/^(default|auto)$/i.test(pick)) target.model = '';
            else if (/^\d+$/.test(pick)) {
              if (!models[Number(pick) - 1]) { message('No local model at that number.'); return true; }
              target.model = models[Number(pick) - 1];
            } else target.model = models.find(model => model.toLowerCase() === pick.toLowerCase()) ||
              models.find(model => model.toLowerCase().includes(pick.toLowerCase())) || pick;
          }
          drawRoles(current);
        }
        showSetup(true);
        return true;
      }
      if (cmd === '/help' || (cmd === '/swarm' && verb === 'help')) {
        message('/swarm models · /swarm use featured|all · /swarm add-models · /swarm set · /swarm run · /swarm tell · /swarm approvals · /swarm stop · /pc');
        return true;
      }
      return false;
    }
    root.addEventListener('click', async e => {
      const button = e.target.closest('button');
      if (!button || !root.contains(button)) return;
      const { act, role, approval, allow } = button.dataset;
      if (role) { select(focus === role ? '' : role); get('input').focus(); return; }
      if (approval) { await perform('answer', { number: Number(approval), allow: allow === 'yes' }); return; }
      if (act === 'all') select('');
      if (act === 'edit') showSetup(get('setup').hidden);
      if (act === 'pc') showPc();
      if (act === 'add') addRole();
      if (act === 'add-models' || act === 'use-models') applyModelSelection(act === 'use-models');
      if (['select-featured', 'select-hosted', 'clear-models'].includes(act)) {
        selectedModels.clear();
        if (act !== 'clear-models') {
          for (const model of hostedModels) if (act === 'select-hosted' || model.featuredOrder) selectedModels.add(model.name);
        }
        drawModelChoices();
      }
      if (act === 'remove' && fields().length > 1) { button.closest('.teamrole').remove(); routes(); }
      if (act === 'save') await perform('save', { roles: roster() });
      if (act === 'stop') await perform('stop', {});
      if (act === 'refresh') await loadSettings();
      if (act === 'key-save' || act === 'key-remove') await updateKey(act === 'key-remove');
      if (act === 'browse') {
        try {
          const folder = await A.api('/api/pick-folder', {});
          if (folder?.path || folder?.dir) get('dir').value = folder.path || folder.dir;
        } catch (error) { message(error.message); }
      }
    });
    get('roles').addEventListener('change', event => {
      if (['name', 'lead'].includes(event.target.dataset.field)) routes();
    });
    get('model-filter').addEventListener('input', drawModelChoices);
    get('model-choices').addEventListener('change', event => {
      const name = event.target.dataset.modelChoice;
      if (!name) return;
      if (event.target.checked) selectedModels.add(name);
      else selectedModels.delete(name);
      modelSelectionStatus();
    });
    get('provider').addEventListener('change', () => { get('key').value = ''; keyControls(); });
    get('thinking').checked = !!options.think?.();
    get('thinking').onchange = () => options.changeThinking?.(get('thinking').checked);
    get('form').addEventListener('submit', async e => {
      e.preventDefault();
      const input = get('input'), text = input.value.trim();
      if (text.startsWith('/')) {
        if (await command(text)) input.value = '';
        else message('Unknown command. Type /help for team commands.');
      } else if (await send(text)) input.value = '';
    });
    get('input').addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        get('form').requestSubmit();
      }
    });
    modelSelectionStatus();
    draw();
    const timer = setInterval(() => { if (visible && root.getClientRects().length) { poll(); sample(); } }, 550);
    return {
      show: async on => { visible = on; if (on) { if (!initialized) loadSettings(); await poll(); } },
      command,
      setThinking: on => {
        get('thinking').checked = on;
        draw();
        if (run?.accepting) api('thinking', { on }).catch(error => message(error.message));
      },
      destroy: () => { visible = false; clearInterval(timer); },
    };
  }
  A.agentTeam = { render };
})();
