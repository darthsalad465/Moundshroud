// Pentest Copilot capability browser in the Cyber tab (A.cyberLabs.copilot). Reference for 112 security capabilities across 9 buckets.
(() => {
  function render(box) {
    box.innerHTML = '<div class="card" style="max-width:900px;margin:auto"><h3>🤖 Pentest Copilot</h3><p class="small mute">112 security capabilities from bugbasesecurity/pentest-copilot. Browse by category or search.</p>' +
      '<div style="display:flex;gap:8px;margin:10px 0"><input id="pcq" class="inp" placeholder="Search capabilities…" style="flex:1"></div>' +
      '<div id="pcbuckets" style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0"></div>' +
      '<div id="pcout" style="margin-top:12px"></div>' +
      '<details style="margin-top:16px"><summary class="small mute" style="cursor:pointer">40 agent tools</summary><div id="pctools" class="mono small" style="margin-top:8px"></div></details></div>';
    const inp = box.querySelector('#pcq'), bucketBox = box.querySelector('#pcbuckets'), out = box.querySelector('#pcout'), toolsBox = box.querySelector('#pctools');

    fetch('/api/copilot/status').then(r => r.json()).then(s => {
      if (!s.ready) { out.innerHTML = '<p class="mute">copilot.json not found.</p>'; return; }
      fetch('/api/copilot/buckets').then(r => r.json()).then(list => {
        list.forEach(b => {
          const btn = document.createElement('button');
          btn.className = 'ib'; btn.textContent = b.label;
          btn.title = b.desc;
          btn.onclick = () => search(b.id);
          bucketBox.appendChild(btn);
        });
      });
      fetch('/api/copilot/tools').then(r => r.json()).then(list => {
        toolsBox.innerHTML = list.map(t => '<span style="display:inline-block;margin:2px 6px;padding:2px 8px;background:var(--bg2);border-radius:4px">' + esc(t) + '</span>').join('');
      });
      search('');
    });

    function search(q) {
      fetch('/api/copilot/search?q=' + encodeURIComponent(q || inp.value)).then(r => r.json()).then(show);
    }

    function show(caps) {
      if (!caps.length) { out.innerHTML = '<p class="mute">No matches.</p>'; return; }
      out.innerHTML = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:8px">' +
        caps.map(c => '<div class="card" style="padding:10px"><b>' + esc(c.label) + '</b><div class="mute small" style="margin-top:4px">' + esc(c.desc) + '</div>' +
          '<div class="mono small mute" style="margin-top:4px">' + esc(c.name) + '</div></div>'
        ).join('') + '</div>';
    }

    function esc(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

    inp.addEventListener('input', debounce(() => search(), 250));
  }

  function debounce(fn, ms) { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; }

  if (!window.A) window.A = {};
  if (!A.cyberLabs) A.cyberLabs = {};
  A.cyberLabs.copilot = render;
})();
