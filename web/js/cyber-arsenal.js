// Arsenal-ng cheat sheet browser in the Cyber tab (A.cyberLabs.arsenal). Searchable command reference with 254 tools.
(() => {
  const TAG_COLORS = ['#e74c3c','#3498db','#2ecc71','#e67e22','#9b59b6','#1abc9c','#f39c12','#e91e63'];

  function tagColor(tag) { let h = 0; for (let i = 0; i < tag.length; i++) h = ((h << 5) - h + tag.charCodeAt(i)) | 0; return TAG_COLORS[Math.abs(h) % TAG_COLORS.length]; }

  function render(box) {
    box.innerHTML = '<div class="card" style="max-width:900px;margin:auto"><h3>🗡️ Arsenal</h3><p class="small mute">254 security tool cheat sheets from arsenal-ng. Search by tool name, tag or command.</p>' +
      '<div style="display:flex;gap:8px;margin:10px 0"><input id="arq" class="inp" placeholder="Search tools, tags or commands…" style="flex:1"><select id="artag" class="inp" style="width:140px"><option value="">All tags</option></select></div>' +
      '<div id="artags" style="margin:6px 0;display:flex;flex-wrap:wrap;gap:4px"></div>' +
      '<div id="arout" class="mono small" style="margin-top:12px"></div></div>';
    const inp = box.querySelector('#arq'), sel = box.querySelector('#artag'), tagBox = box.querySelector('#artags'), out = box.querySelector('#arout');
    let tags = [];

    fetch('/api/arsenal/tags').then(r => r.json()).then(list => {
      tags = list;
      list.slice(0, 30).forEach(t => {
        sel.innerHTML += '<option value="' + t.tag + '">' + t.tag + ' (' + t.count + ')</option>';
      });
      list.slice(0, 12).forEach(t => {
        const chip = document.createElement('span');
        chip.className = 'chip'; chip.style.cssText = 'cursor:pointer;border:1px solid ' + tagColor(t.tag) + ';color:' + tagColor(t.tag) + ';padding:2px 8px;border-radius:12px;font-size:11px';
        chip.textContent = t.tag + ' ' + t.count;
        chip.onclick = () => { inp.value = t.tag; go(); };
        tagBox.appendChild(chip);
      });
      go();
    });

    function go() {
      const q = inp.value.trim() || sel.value;
      fetch('/api/arsenal/search?q=' + encodeURIComponent(q) + '&limit=40').then(r => r.json()).then(show);
    }

    function show(results) {
      if (!results.length) { out.innerHTML = '<p class="mute">No matches.</p>'; return; }
      out.innerHTML = results.map(r => '<details class="card" style="margin:6px 0;padding:8px"><summary style="cursor:pointer"><b>' + esc(r.tool) + '</b> <span class="mute small">' +
        r.tags.map(t => '<span style="color:' + tagColor(t) + '">' + esc(t) + '</span>').join(' ') +
        ' · ' + (r.total || r.actions) + ' commands</span></summary>' +
        '<div style="margin-top:8px">' + (r.actions || []).map(a =>
          '<div style="margin:6px 0;padding:6px;background:var(--bg2);border-radius:6px"><div class="small" style="margin-bottom:4px">' + esc(a.title) + '</div>' +
          '<code style="display:block;padding:4px 8px;background:var(--bg);border-radius:4px;word-break:break-all;user-select:all">' + esc(a.cmd) + '</code>' +
          (a.desc ? '<div class="mute" style="font-size:11px;margin-top:4px">' + esc(a.desc.slice(0, 160)) + '</div>' : '') +
          '</div>'
        ).join('') + '</div></details>'
      ).join('');
    }

    function esc(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

    inp.addEventListener('input', debounce(go, 250));
    sel.addEventListener('change', go);
  }

  function debounce(fn, ms) { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; }

  if (!window.A) window.A = {};
  if (!A.cyberLabs) A.cyberLabs = {};
  A.cyberLabs.arsenal = render;
})();
