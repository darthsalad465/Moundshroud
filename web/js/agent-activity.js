// Agent activity panel beside an Agent chat (A.agentActivity.mount): Terminal, Browser and Screen views that show
// a command's output as it runs, the page the agent read, and what it sees on screen.
(() => {
  const views = ['terminal', 'browser', 'screen'];
  const label = { terminal: 'Terminal', browser: 'Browser', screen: 'Screen' };

  function mount(host, toggle, refresh, setWeb) {
    host.innerHTML = '<header class="agactivity-head"><b>Agent activity</b>' +
      '<button type="button" class="ib" data-close aria-label="Collapse activity">×</button></header>' +
      '<div class="agactivity-tabs" aria-label="Activity view">' +
        views.map(view => '<button type="button" class="ib" data-view="' + view + '" aria-pressed="false">' + label[view] + '</button>').join('') +
      '</div><div class="agactivity-content" data-panel="terminal">' +
        '<div class="agactivity-meta"><span data-terminal-status></span><small data-cwd></small></div>' +
        '<pre class="agactivity-command" data-command hidden></pre><pre class="agactivity-output" data-output></pre>' +
      '</div><div class="agactivity-content" data-panel="browser" hidden>' +
        '<div class="agactivity-meta"><span data-browser-status></span><a data-url target="_blank" rel="noopener noreferrer" hidden>Open page ↗</a></div>' +
        '<div data-target class="agactivity-target" hidden></div><pre class="agactivity-page" data-page></pre>' +
        '<button type="button" class="ib" data-web hidden></button>' +
      '</div><div class="agactivity-content agactivity-screen" data-panel="screen" hidden>' +
        '<video data-screen muted autoplay playsinline hidden></video><p class="small mute" data-screen-status role="status">Preview a window or screen locally. Video and audio are never sent to the agent.</p>' +
        '<div><button type="button" class="ib" data-share>Preview screen</button> <button type="button" class="ib dang" data-end-share hidden>Stop preview</button></div>' +
      '</div>';
    const $ = name => host.querySelector('[data-' + name + ']');
    const video = $('screen');
    let open = false, visible = false, view = 'terminal', stream = null, screenRequest = 0, screenPending = false;
    let identity, webEnabled = false;
    const known = new Map();
    let terminal = null, browser = null;

    function closeScreen() {
      screenRequest++;
      screenPending = false;
      if (stream) stream.getTracks().forEach(track => track.stop());
      stream = null;
      video.srcObject = null;
      video.hidden = $('end-share').hidden = true;
      $('share').disabled = false;
      $('screen-status').textContent = 'Preview a window or screen locally. Video and audio are never sent to the agent.';
    }

    function syncVisibility() {
      host.hidden = !(open && visible);
      host.closest('.agx')?.classList.toggle('activity-open', !host.hidden);
      toggle.setAttribute('aria-expanded', String(!host.hidden));
      if (host.hidden) closeScreen();
    }

    function select(next) {
      view = next;
      for (const name of views) {
        host.querySelector('[data-panel="' + name + '"]').hidden = name !== view;
        host.querySelector('[data-view="' + name + '"]').setAttribute('aria-pressed', String(name === view));
      }
      if (next !== 'screen') closeScreen();
    }

    function setOpen(next) {
      open = next;
      syncVisibility();
      if (open) refresh();
    }

    toggle.onclick = () => setOpen(!open);
    $('close').onclick = () => { setOpen(false); toggle.focus(); };
    host.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || host.hidden) return;
      event.stopPropagation();
      setOpen(false);
      toggle.focus();
    });
    host.querySelector('.agactivity-tabs').addEventListener('click', event => {
      const next = event.target.closest('[data-view]')?.dataset.view;
      if (views.includes(next)) select(next);
    });
    $('end-share').onclick = closeScreen;
    $('web').onclick = async () => {
      const button = $('web');
      button.disabled = true;
      try { await setWeb(!webEnabled); } finally { button.disabled = false; }
    };
    $('share').onclick = async () => {
      if (host.hidden || view !== 'screen' || stream || screenPending) return;
      if (!navigator.mediaDevices?.getDisplayMedia) {
        $('screen-status').textContent = 'Screen preview is unavailable in this window.';
        return;
      }
      const id = ++screenRequest;
      screenPending = true;
      $('share').disabled = true;
      try {
        const next = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        if (id !== screenRequest || view !== 'screen' || host.hidden) {
          next.getTracks().forEach(track => track.stop());
          return;
        }
        stream = next;
        video.srcObject = next;
        video.hidden = $('end-share').hidden = false;
        $('screen-status').textContent = 'Screen preview is active in this window.';
        next.getVideoTracks()[0]?.addEventListener('ended', () => { if (stream === next) closeScreen(); }, { once: true });
      } catch (_) {
        if (id === screenRequest) $('screen-status').textContent = 'Screen capture was canceled or blocked.';
      } finally {
        if (id === screenRequest) { screenPending = false; $('share').disabled = Boolean(stream); }
      }
    };

    function text(name, value, scroll = false) {
      const node = $(name);
      const next = String(value ?? '');
      if (node.textContent === next) return;
      const atEnd = node.scrollHeight - node.scrollTop - node.clientHeight < 40;
      node.textContent = next;
      if (scroll && atEnd) node.scrollTop = node.scrollHeight;
    }

    function update(sessionKey, events, live, state) {
      if (identity !== sessionKey) {
        identity = sessionKey;
        known.clear();
        terminal = browser = null;
      }
      for (const event of events || []) {
        if (event.kind === 'tool' && event.toolId) {
          const args = event.input || {};
          let item;
          if (/^(?:Bash|powershell|shell|run_command)$/i.test(event.name)) {
            const command = typeof args === 'string' ? args : args.command || args.cmd || '';
            item = terminal = { command, status: 'requested' };
          } else if (/^(?:web_(?:search|fetch)|open_browser|WebFetch|WebSearch|mcp__.*browser)/i.test(event.name)) {
            const action = /search/i.test(event.name) ? 'Search the web' : /fetch/i.test(event.name) ? 'Read page' : 'Browser action';
            item = browser = { action, target: args.url || args.query || '', status: 'requested' };
          }
          if (item) known.set(event.toolId, item);
        } else if (event.kind === 'result' && known.has(event.toolId)) {
          const item = known.get(event.toolId);
          item.output = item.text = event.text;
          item.status = event.isError ? 'error' : 'finished';
          known.delete(event.toolId);
        }
      }
      if (known.size > 40) known.delete(known.keys().next().value);
      if (host.hidden) return;
      const command = live?.terminal || terminal;
      const page = live?.browser || browser;
      const status = { requested: 'Requested', running: 'Running', finished: 'Finished', error: 'Failed', refused: 'Refused' };
      text('terminal-status', command ? status[command.status] + (command.exitCode == null ? '' : ' · exit ' + command.exitCode) : 'No terminal commands yet');
      text('cwd', command?.cwd);
      text('command', command?.command);
      $('command').hidden = !command?.command;
      text('output', command?.output ?? (command ? '' : 'Command output appears here while the agent works.'), true);
      text('browser-status', page ? page.action + ' · ' + status[page.status] : 'No browser activity yet');
      webEnabled = Boolean(state?.web);
      $('web').hidden = !setWeb || state?.harness !== 'native';
      text('web', webEnabled ? 'Turn off agent web access' : 'Enable agent web access');
      text('target', page?.url || page?.target);
      $('target').hidden = !(page?.url || page?.target);
      text('page', page?.text || (page ? '' : 'Public pages and search results the agent reads appear here.'));
      const link = $('url');
      let url;
      try { url = new URL(page?.url); } catch (_) { }
      link.hidden = url?.protocol !== 'https:' || !!url.username || !!url.password;
      if (link.hidden) link.removeAttribute('href');
      else link.href = url.href;
    }

    select('terminal');
    syncVisibility();
    return {
      visible(next) { visible = next; syncVisibility(); },
      isOpen: () => !host.hidden,
      collapse: () => setOpen(false),
      update,
      closeScreen,
    };
  }

  A.agentActivity = { mount };
})();
