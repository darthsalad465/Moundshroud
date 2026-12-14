// Ligolo-ng tunnel proxy control in the Cyber tab (A.cyberLabs.ligolo). Start/stop the proxy; shows the agent command.
(() => {
  function render(box) {
    box.innerHTML = '<div class="card" style="max-width:700px;margin:auto"><h3>🔗 Ligolo-ng</h3><p class="small mute">Network tunneling proxy for authorized penetration testing. Start the proxy here; run the agent on the target.</p>' +
      '<div id="lgstatus" style="margin:10px 0"></div>' +
      '<div style="display:flex;gap:8px;margin:10px 0"><label class="small">Port <input id="lgport" class="inp" type="number" value="11601" style="width:80px"></label>' +
      '<button id="lgstart" class="btn">Start proxy</button><button id="lgstop" class="btn btn-warn" style="display:none">Stop</button></div>' +
      '<div id="lgagent" style="margin:10px 0;display:none"><div class="small mute" style="margin-bottom:4px">Run this on the target machine:</div>' +
      '<code id="lgcmd" style="display:block;padding:8px;background:var(--bg2);border-radius:6px;user-select:all;word-break:break-all"></code></div>' +
      '<div id="lglog" class="mono small mute" style="margin-top:12px"></div></div>';
    const statusEl = box.querySelector('#lgstatus'), startBtn = box.querySelector('#lgstart'), stopBtn = box.querySelector('#lgstop');
    const portInp = box.querySelector('#lgport'), agentEl = box.querySelector('#lgagent'), cmdEl = box.querySelector('#lgcmd'), logEl = box.querySelector('#lglog');

    function refresh() {
      fetch('/api/ligolo/status').then(r => r.json()).then(s => {
        const dot = s.running ? '🟢' : '🔴';
        statusEl.innerHTML = dot + ' <b>' + (s.running ? 'Running on port ' + s.port : 'Stopped') + '</b>' +
          '<span class="mute small"> · proxy: ' + (s.ready ? '✓' : '✗') + '  agent: ' + (s.agentReady ? '✓' : '✗ (Defender quarantined it)') + '</span>';
        startBtn.style.display = s.running ? 'none' : '';
        stopBtn.style.display = s.running ? '' : 'none';
        if (s.running) {
          agentEl.style.display = '';
          fetch('/api/ligolo/agent-command?connect=YOUR_IP:' + s.port).then(r => r.json()).then(c => { cmdEl.textContent = c.command; });
        } else { agentEl.style.display = 'none'; }
      });
    }

    startBtn.onclick = () => {
      logEl.textContent = 'Starting…';
      fetch('/api/ligolo/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ port: Number(portInp.value) || 11601 }) })
        .then(r => r.json()).then(r => { logEl.textContent = r.ok ? 'Proxy started (PID ' + r.pid + ')' : 'Error: ' + r.error; refresh(); });
    };
    stopBtn.onclick = () => {
      fetch('/api/ligolo/stop', { method: 'POST' }).then(r => r.json()).then(() => { logEl.textContent = 'Stopped.'; refresh(); });
    };

    refresh();
  }

  if (!window.A) window.A = {};
  if (!A.cyberLabs) A.cyberLabs = {};
  A.cyberLabs.ligolo = render;
})();
