(() => {
  const setup = window.moundshroudLibrarySetup;
  const trigger = document.createElement('button');
  trigger.className = 'ib';
  trigger.id = 'edition-library-setup';
  trigger.textContent = 'Offline setup';
  document.querySelector('body > header').append(trigger);

  const panel = document.createElement('dialog');
  panel.id = 'edition-library-dialog';
  panel.setAttribute('aria-labelledby', 'edition-library-title');
  panel.innerHTML = `
    <h2 id="edition-library-title">Set up offline reading</h2>
    <p>Use your existing Kiwix Server and ZIM archives. Library reads the files from their current location.</p>
    <div class="edition-setup-field">
      <div><strong>Kiwix Server</strong><div data-path="engine"></div></div>
      <button type="button" data-pick="engine">Choose executable</button>
      <a href="https://get.kiwix.org/en/solutions/applications/download-options/" target="_blank" rel="noopener">Get Kiwix Server</a>
    </div>
    <div class="edition-setup-field">
      <div><strong>ZIM archives</strong><div data-path="archives"></div></div>
      <button type="button" data-pick="archives">Choose folder</button>
      <a href="https://library.kiwix.org/" target="_blank" rel="noopener">Browse downloads</a>
    </div>
    <p role="status"></p>
    <form method="dialog">
      <button type="submit" autofocus>Close</button>
      <button type="button" id="edition-library-apply" disabled>Save and reopen</button>
    </form>`;
  document.body.append(panel);

  const message = panel.querySelector('[role="status"]');
  const apply = panel.querySelector('#edition-library-apply');
  const pickers = [...panel.querySelectorAll('[data-pick]')];
  let selection;
  let busy = false;

  function render() {
    if (!selection) return;
    panel.querySelector('[data-path="engine"]').textContent =
      selection.engineFound ? selection.engine : 'Select kiwix-serve.exe from the extracted Kiwix Server download.';
    panel.querySelector('[data-path="archives"]').textContent =
      selection.archiveCount ? selection.archives : 'Choose a folder containing at least one .zim file.';
    const ready = selection.engineFound && selection.archiveCount;
    const count = selection.archiveCount;
    message.textContent = ready ? `${count} ${count === 1 ? 'archive' : 'archives'} ready. Open Browser to read offline.` : '';
    if (ready && selection.changed) message.textContent = `${count} ${count === 1 ? 'archive selected' : 'archives selected'}.`;
    apply.disabled = busy || !ready || !selection.changed;
  }

  async function act(action) {
    busy = true;
    pickers.forEach(button => { button.disabled = true; });
    apply.disabled = true;
    try {
      const next = await setup(action);
      if (action === 'apply') {
        message.textContent = 'Reopening Library…';
        return;
      }
      selection = next;
      busy = false;
      render();
    } catch (error) {
      busy = false;
      render();
      message.textContent = error.message.replace(/^Error invoking remote method '[^']+': Error: /, '');
    } finally {
      pickers.forEach(button => { button.disabled = busy; });
    }
  }

  for (const button of pickers) button.addEventListener('click', () => act(button.dataset.pick));
  apply.addEventListener('click', () => act('apply'));
  trigger.addEventListener('click', () => {
    panel.showModal();
    if (!busy) void act('status');
  });
  A.ready.push(async () => {
    await act('status');
    if (selection && (!selection.engineFound || !selection.archiveCount) && !panel.open &&
        !sessionStorage.getItem('offline-library-setup-offered')) {
      sessionStorage.setItem('offline-library-setup-offered', '1');
      panel.showModal();
    }
  });
})();
