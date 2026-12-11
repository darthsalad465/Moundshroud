// Shared effort picker for the desktop shell, feature model pickers, and Phone access.
(() => {
  const phone = location.pathname === '/' && !document.querySelector('#nav') && !!document.querySelector('#lock');
  const route = phone ? '/r/api/model-effort' : '/api/model-effort';
  const selectors = [
    '#agmodel', '#agcmod', '#rfm', '#aecmodel', '#am-ai-model', '#codmodel', '#aimodel', '#swmodel', '#gymmodel', '#forma-chat-model', '#olj',
    '#compare-a', '#compare-b', '#cmodel', '#nkmodel', '[data-collab="model"]', '[data-f="m-model"]',
    '[data-manual="aimodel"]', '[data-team="default"]', 'input[data-field="model"]', '[data-k="model"]', '[data-effort-model]',
  ].join(',');
  const labels = new Map([['xhigh', 'Extra high'], ['max', 'Maximum'], ['none', 'None']]);
  const label = value => value === true ? 'On' : value === false ? 'Off' :
    (labels.get(value) || value.replace(/[-_]/g, ' ').replace(/^./, c => c.toUpperCase()));
  const dialog = document.createElement('dialog');
  dialog.className = 'model-effort-dialog';
  dialog.setAttribute('aria-labelledby', 'effort-title');
  dialog.innerHTML = `<form method="dialog" class="model-effort-form">
    <h2 id="effort-title">Reasoning effort</h2>
    <label>Model<input name="model" type="text" maxlength="1024" autocomplete="off" spellcheck="false" required></label>
    <label>Effort<select name="level" disabled></select></label>
    <p role="status" aria-live="polite"></p>
    <div class="model-effort-actions">
      <button type="button" data-effort-close>Close</button>
      <button type="button" data-effort-check>Check model</button>
      <button type="submit" class="pri" data-effort-save disabled>Save</button>
    </div>
  </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector('form');
  const model = form.elements.model;
  const level = form.elements.level;
  const status = form.querySelector('[role="status"]');
  const save = form.querySelector('[data-effort-save]');
  const check = form.querySelector('[data-effort-check]');
  let revision = 0, readyModel = '', saving = false;

  async function request(name, value) {
    const edit = value !== undefined;
    const response = await fetch(edit ? route : route + '?model=' + encodeURIComponent(name), {
      method: edit ? 'POST' : 'GET',
      headers: edit ? { 'X-MS': '1', 'Content-Type': 'application/json' } : { 'X-MS': '1' },
      body: edit ? JSON.stringify({ model: name, value }) : undefined,
    });
    const result = await response.json();
    if (!response.ok || result.error) throw new Error(result.error || 'Could not load reasoning effort.');
    return result;
  }

  async function load() {
    const token = ++revision;
    const name = model.value.trim();
    readyModel = '';
    level.replaceChildren(new Option('Automatic', ''));
    level.disabled = save.disabled = true;
    status.textContent = name ? 'Checking available levels…' : 'Choose or enter a model ID.';
    if (!name) return;
    try {
      const result = await request(name);
      if (token !== revision) return;
      for (const value of result.values) level.add(new Option(label(value), JSON.stringify(value)));
      level.value = result.selected !== null ? JSON.stringify(result.selected) : '';
      status.textContent = result.kind === 'prompt'
        ? 'Native effort controls are unavailable. Low, Medium, and High guide the model through the prompt.'
        : 'This model offers native effort controls.' + (result.default != null ? ' Model default: ' + label(result.default) + '.' : '');
      readyModel = name;
      level.disabled = save.disabled = false;
    } catch (error) {
      if (token === revision) status.textContent = error.message;
    }
  }

  function open(name, editable = false) {
    if (saving) return;
    model.value = name === '(no model)' ? '' : name || '';
    model.readOnly = !editable;
    check.hidden = !editable;
    if (!dialog.open) dialog.showModal();
    load();
  }

  form.onsubmit = async event => {
    event.preventDefault();
    if (saving) return;
    if (!readyModel) return load();
    if (readyModel !== model.value.trim()) return load();
    saving = model.disabled = check.disabled = level.disabled = save.disabled = true;
    try {
      await request(readyModel, level.value ? JSON.parse(level.value) : null);
      dialog.close();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      saving = model.disabled = check.disabled = level.disabled = save.disabled = false;
    }
  };
  check.onclick = load;
  form.querySelector('[data-effort-close]').onclick = () => { if (!saving) dialog.close(); };
  dialog.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
  dialog.addEventListener('close', () => { if (!dialog.open) revision++; });
  model.addEventListener('input', () => {
    revision++;
    readyModel = '';
    level.disabled = save.disabled = true;
    status.textContent = 'Select Check model to load its levels.';
  });

  const activeModel = () => document.querySelector('#model')?.value || '';
  document.querySelector('#model-effort')?.addEventListener('click', () => open(activeModel(), !phone));
  const attached = new WeakSet();
  function attach(picker) {
    if (attached.has(picker)) return;
    attached.add(picker);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ib model-effort-button';
    button.textContent = 'Effort';
    button.setAttribute('aria-label', 'Reasoning effort for this model');
    button.onclick = () => open(picker.value || activeModel(), !phone && (picker.matches('input') || !picker.value));
    const label = picker.closest('label');
    if (label) {
      const row = document.createElement('div');
      row.className = 'model-effort-picker';
      label.before(row);
      row.append(label, button);
    } else picker.after(button);
  }
  document.querySelectorAll(selectors).forEach(attach);
  new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) {
      if (node.nodeType !== 1) continue;
      if (node.matches(selectors)) attach(node);
      node.querySelectorAll(selectors).forEach(attach);
    }
  }).observe(document.body, { childList: true, subtree: true });
  if (phone) window.openModelEffort = open;
  else if (typeof A !== 'undefined') A.modelEffort = { open };
})();
