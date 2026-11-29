// Shared helpers and the tab system. Everything hangs off the global `A`.
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ls = {
  get(k, d) { try { const v = localStorage.getItem('oa_' + k); return v === null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('oa_' + k, v); } catch (e) { if (e.name === 'QuotaExceededError') throw e; } }
};
const A = { caps: {}, tabs: {}, order: [], cur: 'home', ready: [], version: '1.0.0', built: '2026-10-23' };
window.A = A;   // a top-level const is not on window; many modules check window.A (toasts, bars, dialogs)

A.api = async (path, body) => {
  const o = body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) };
  const r = await fetch(path, o); return r.json();
};
let toastT = null;
A.toast = (m, ms = 2400) => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); };

A.registerTab = (name, label, onShow, opts = {}) => { A.tabs[name] = { label, onShow, hidden: !!opts.hidden }; A.order.push(name); };
A.showTab = name => {
  if (!A.tabs[name]) return;
  A.cur = name; A.closePop();
  for (const n of A.order) { $('p-' + n).classList.toggle('on', n === name); }
  A.navMark();
  const ab = document.querySelector('#nav button.on'); if (ab && ab.scrollIntoView) ab.scrollIntoView({ block: 'nearest', inline: 'center' });       // keep the active tab visible in a narrow window
  if (A.tabs[name].onShow) A.tabs[name].onShow();
};
/* alphabetical order for lists and contents (switch: Settings > Appearance > Alphabetical order); the key ignores emoji and symbols */
A.az = (list, key) => { if (ls.get('alpha', '1') === '0') return list; const k = x => String(key ? key(x) : x).replace(/<[^>]*>/g, '').replace(/^[^\p{L}\p{N}]+/u, '').toLowerCase(); return list.slice().sort((a, b) => k(a).localeCompare(k(b), undefined, { numeric: true, sensitivity: 'base' })); };
/* top bar: related tabs fold into three menus (switch off in Settings > Appearance > Grouped top bar) */
A.NAVGROUPS = [{ id: 'know', label: 'Knowledge', tabs: ['lib', 'files', 'notes'] }, { id: 'learn', label: 'Learn', tabs: ['study', 'lang', 'studio', 'sky', 'lab', 'timeline', 'cyber'] }, { id: 'life', label: 'Life', tabs: ['kitchen', 'garden', 'money', 'journal'] }, { id: 'fun', label: 'Fun', tabs: ['play', 'music'] }];
A.NAVIC = {}; // text only, no emoji (DESIGN.md)
A.navOn = () => ls.get('navgroups', '1') !== '0';
A.groupOf = n => { if (!A.navOn()) return null; const g = A.NAVGROUPS.find(g => g.tabs.includes(n)); return g ? g.id : null; };
A.navMark = () => {
  document.querySelectorAll('#nav button').forEach(b => {
    if (b.dataset.grp) { const g = A.NAVGROUPS.find(x => x.id === b.dataset.grp), on = A.groupOf(A.cur) === g.id; b.classList.toggle('on', on); b.innerHTML = g.label + (on ? ': ' + esc(A.tabs[A.cur].label) : '') + ' <span class="mute" style="font-size:10px">&#9662;</span>'; }
    else b.classList.toggle('on', b.dataset.tab === A.cur);
  });
};
A.buildNav = () => {
  const tabBtn = n => '<button data-tab="' + n + '">' + (A.NAVIC[n] ? A.NAVIC[n] + '&nbsp;' : '') + esc(A.tabs[n].label) + '</button>', seen = {}, nav = $('nav');
  nav.innerHTML = A.order.filter(n => !A.tabs[n].hidden).map(n => { const g = A.groupOf(n); if (!g) return tabBtn(n); if (seen[g]) return ''; seen[g] = 1; return '<button data-grp="' + g + '"></button>'; }).join('');
  if (!nav._wired) {
    nav._wired = true;
    nav.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { nav.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
    nav.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; if (b.dataset.tab) return A.showTab(b.dataset.tab);
      const g = A.NAVGROUPS.find(x => x.id === b.dataset.grp); if (!g) return;
      const p = A.pop(b, '<div class="grp" style="margin-top:0">' + g.label + '</div>' + g.tabs.filter(t => A.tabs[t]).map(t => '<div class="hit row" data-t="' + t + '" style="cursor:pointer;gap:8px;padding:7px 8px;border-radius:8px' + (A.cur === t ? ';font-weight:700' : '') + '">' + esc(A.tabs[t].label) + '</div>').join(''), 'left');
      p.style.minWidth = '190px'; p.onclick = ev => { const it = ev.target.closest('[data-t]'); if (it) { A.closePop(); A.showTab(it.dataset.t); } };
    };
  }
  A.navMark();
};

/* feedback (Nov 3; CSS in anim.css): every button flashes on press; A.busy(btn, work) spins a button while work (promise or fn) runs and blocks double clicks;
   A.bar(host?, text?) -> { set(frac 0-1 | null = moving, text?), done() }: a thin loading bar at the top of host (fixed at the top of the window with no host) */
document.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('button'); if (!b || b.disabled) return; b.classList.remove('tap'); void b.offsetWidth; b.classList.add('tap'); setTimeout(() => b.classList.remove('tap'), 400); }, true);
A.busy = (btn, work) => {
  if (btn && btn.classList.contains('busy')) return Promise.resolve();
  if (btn) { btn.classList.add('busy'); btn.setAttribute('aria-busy', 'true'); }
  const off = () => { if (btn) { btn.classList.remove('busy'); btn.removeAttribute('aria-busy'); } };
  return Promise.resolve().then(() => typeof work === 'function' ? work() : work).then(v => { off(); return v; }, e => { off(); throw e; });
};
A.bar = (host, text) => {
  const w = document.createElement('div'), bar = document.createElement('div'), i = document.createElement('i'), t = document.createElement('div');
  bar.className = 'lbar ind' + (host ? '' : ' lbar-fixed'); bar.setAttribute('role', 'progressbar'); bar.appendChild(i); w.appendChild(bar); t.className = 'lbar-txt'; t.setAttribute('aria-live', 'polite'); if (host) w.appendChild(t);
  if (host) host.insertBefore(w, host.firstChild); else document.body.appendChild(w);
  const api = {
    set(f, tx) { if (f == null) bar.classList.add('ind'); else { bar.classList.remove('ind'); i.style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%'; bar.setAttribute('aria-valuenow', Math.round(f * 100)); } if (tx != null) { t.textContent = tx; bar.title = tx; } return api; },
    done() { w.remove(); }
  };
  return api.set(null, text || '');
};

/* dialog + popover */
// Leif, Nov 9: in a menu you never scroll down for submit or back. The header (.hd) stays put while the body scrolls, so the dialog's closing button row (the last row of .bd, when it holds only buttons) moves up into it: cancel / close / back to the left, the rest to the right. A dialog with no way back gets a Back button.
A.dlgTop = d => { try {
  let hd = d.querySelector(':scope > .hd'); const bd = d.querySelector(':scope > .bd'); if (!bd) return;
  if (!hd) { hd = document.createElement('div'); hd.className = 'hd'; d.insertBefore(hd, d.firstChild); }
  const L = document.createElement('span'), R = document.createElement('span'); L.className = 'dlg-l'; R.className = 'dlg-r';
  const row = bd.lastElementChild, kids = row && row.children.length ? [...row.children] : [];
  const pure = row && row !== bd.firstElementChild && kids.length && kids.length <= 4 && kids.every(k => k.tagName === 'BUTTON' || (k.tagName === 'SPAN' && !k.textContent.trim())) && [...row.childNodes].every(n => n.nodeType !== 3 || !n.nodeValue.trim());
  const backish = b => /^(\W*)(cancel|close|back|not now|no|later|done|ok)\b/i.test(b.textContent.trim());
  if (pure) { kids.filter(k => k.tagName === 'BUTTON').forEach(b => (backish(b) && !b.classList.contains('pri') ? L : R).appendChild(b)); row.remove(); }
  const hasX = L.children.length || [...hd.querySelectorAll('button,span,a')].some(e => /^(×|✕|x)$/i.test(e.textContent.trim()));
  if (!hasX) { const b = document.createElement('button'); b.className = 'ib'; b.textContent = '← Back'; b.onclick = () => A.closeDlg(); L.appendChild(b); }
  if (L.children.length) hd.insertBefore(L, hd.firstChild); if (R.children.length) hd.appendChild(R);
} catch (e) { } };
A.dlg = (html, wide) => { $('dlg').innerHTML = html; $('ov').classList.add('on'); $('dlg').style.width = wide ? 'min(760px,96vw)' : ''; A.dlgTop($('dlg')); };
A.closeDlg = () => { $('ov').classList.remove('on'); $('dlg').innerHTML = ''; };
/* in-page yes / no (instead of the browser's confirm): msg is plain text; yes() runs only on the main button */
A.confirm = (msg, yes, label) => {
  const e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  A.dlg('<div style="padding:16px"><div style="margin-bottom:14px;font-weight:600">' + e(msg) + '</div><div class="row" style="gap:8px;justify-content:flex-end"><button class="ib" id="cfn">Cancel</button><button class="pri" id="cfy">' + e(label || 'Yes') + '</button></div></div>');
  $('cfn').onclick = A.closeDlg; $('cfy').onclick = () => { A.closeDlg(); yes(); }; try { $('cfy').focus(); } catch (x) { }
};
$('ov').addEventListener('mousedown', e => { if (e.target.id === 'ov') A.closeDlg(); });
A.pop = (anchor, html, align) => {
  const p = $('pop'); p.innerHTML = html; p.style.display = 'block';
  const r = anchor.getBoundingClientRect(); p.style.maxWidth = Math.min(380, innerWidth - 20) + 'px'; p.style.minWidth = '240px';
  const w = p.offsetWidth, h = p.offsetHeight;
  let x = align === 'left' ? r.left : r.right - w; x = Math.max(8, Math.min(innerWidth - w - 8, x));
  let y = r.top - h - 6; if (y < 8) y = r.bottom + 6;
  p.style.left = x + 'px'; p.style.top = y + 'px'; return p;
};
A.closePop = () => { $('pop').style.display = 'none'; };
document.addEventListener('mousedown', e => { if (!e.target.closest('#pop') && !e.target.closest('[data-pop]')) A.closePop(); });

A.fmtDate = ms => new Date(ms).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
A.fmtAgo = ms => { const s = (Date.now() - ms) / 1000; if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago'; if (s < 86400) return Math.floor(s / 3600) + ' h ago'; return Math.floor(s / 86400) + ' d ago'; };
A.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
A.copy = async t => { try { await navigator.clipboard.writeText(t); A.toast('Copied'); } catch (e) { A.toast('Could not copy'); } };

/* a tiny event bus so tabs can talk to each other */
A.bus = {}; A.on = (e, f) => { (A.bus[e] = A.bus[e] || []).push(f); }; A.emit = (e, d) => (A.bus[e] || []).forEach(f => f(d));

addEventListener('error', e => { try { window.__lastErr = (e.message || '') + ' @ ' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || 0); } catch (x) { } });   // kept for Home > Report an issue
