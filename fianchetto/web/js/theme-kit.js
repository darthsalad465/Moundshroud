// theme-kit.js: small shared helpers that special themes MAY use (nothing forces a theme to). Sets window.ThemeKit. Self-check: node tools/themekit-test.js
// Pure (no DOM, tested in node): resultName, humanSide, place, typer, taskStatus, playBot (with a fake ChessUI in env)
//   ThemeKit.resultName('W'|'D'|'L') -> 'win'|'draw'|'loss'|null          ThemeKit.humanSide('white'|'black'|'random'|undefined, rnd?) -> 1 (white) | -1 (black)
//   ThemeKit.playBot(host, { name, rating, tc, color, flag, country, label, cont, cat, trick }, env?) -> Promise<'win'|'draw'|'loss'|null>   (trick: 'scholar' = the bot often tries Scholar's Mate, see Chess.trick)
//       A real bot game: ChessUI.sections.online + ChessUI.olx.genOpp (the Story / Coffeehouse / RPG way). Resolves when the player presses Continue
//       after the game; null if the game was left or the host was cleaned up before a result. Gives bot-game XP like the other modes (nocoach).
//       env (optional) = { UI, api, show, claim(host, stop) -> release }. ctx.playBot (from the shell) passes it, so the game is cleaned up on every switch.
//   ThemeKit.taskStatus(list, since, count?) -> { items:[{...task, have, done}], done, total, all }
//       list = [{ tool:'puzzles', n:3, text:'Solve 3 puzzles' }]. have = real uses since the start time (ModeTools.count). Add an id yourself if you want one.
//   ThemeKit.watchTasks(list, since, fn(status)) -> unsubscribe        calls fn now and after every real tool use (ModeTools.onUse)
//   ThemeKit.nextHtml({ what, where, why, go }) -> html   the What / Where / Why line (class tk-goal, button [data-tk-go]); ThemeKit.css() injects the default look
//   ThemeKit.lockText(name, how) -> 'X is locked. To open it: how.'   throws without how (rule: every lock says how to open it)
// DOM helpers (a theme styles them under html[data-mode=<id>] .tk-*):
//   ThemeKit.window(host, { title, onClose, closeText, bar }) -> inner      The shared tool window (the frame the shell's sheet and plain skin use): a title bar (title, optional `bar` html such as extra buttons, a Close button) and a body.
//       Appended to host; returns the BODY element: draw a tool into it (ctx.renderTool(tab, inner)). Uses the world's palette (var(--panel) --panel2 --line --text --bg: set from the world's `vars`), fits 380px.
//       onClose() runs on Close (default: the window removes itself). closeText defaults to 'Close'. inner.win = the frame element (inner.win.remove() closes it). Style it under html[data-mode=<id>] .tk-win / .tk-wt / .tk-wb.
//       To float it over your scene give the frame position:fixed and z-index above your dialogue (z-index ~60): the shell's fallback sheet is .mf-sheet (fixed, z-index 500).
//   ThemeKit.dialogue(host, { speed }) -> { say({ speaker, portrait, text, choices }) -> Promise<index>, hide(), destroy() }
//       A box with a speaker name, a portrait slot (html string, element, or function(speaker)), typed text (click skips the typing) and choices (strings or {label}).
//       No choices: click anywhere on the box to go on (resolves 0). Classes: .tk-dlg .tk-dn (name) .tk-dp (portrait) .tk-dt (text) .tk-dc (choices) .tk-next
//   ThemeKit.scene(host, { bg, characters:[{id,html,x,y,w,onClick,title}], hotspots:[{id,x,y,w,h,label,tool,into,onClick}], ratio }, ctx?) -> { el, stage, setBg, setChar, addChar, addHotspot, char(id), destroy }
//       A stage with a background (css background value or an html/svg string), characters standing at x,y (percent, feet at the point, w = width percent) and
//       hotspots (x,y,w,h in percent). A hotspot with tool opens it: ctx.open(tool, into) where into is a host element or function() -> host. Classes: .tk-stage .tk-bg .tk-char .tk-hot
//   ThemeKit.toast(text, { title, icon, ms }) -> element        small popup at the top, goes away by itself      ThemeKit.reward({ title, lines, icon, button }) -> Promise  a modal "you got this" card
(function (root) {
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const noop = () => { };

  /* ---------- pure ---------- */
  const RES = { W: 'win', D: 'draw', L: 'loss' };
  const resultName = r => RES[r] || null;
  const humanSide = (color, rnd) => /^w/i.test(color || '') ? 1 : /^b/i.test(color || '') ? -1 : ((rnd || Math.random)() < .5 ? 1 : -1);
  const pct = n => +(+n || 0).toFixed(2);
  const place = o => { o = o || {}; let s = 'left:' + pct(o.x) + '%;top:' + pct(o.y) + '%;'; if (o.w != null) s += 'width:' + pct(o.w) + '%;'; if (o.h != null) s += 'height:' + pct(o.h) + '%;'; return s; };
  // typed text: step(shown text) after every tick, done() at the end; skip() shows it all; timer = { set(fn, ms) -> id, clear(id) } so a test can drive it
  const typer = (text, o) => {
    o = o || {}; const t = String(text == null ? '' : text), timer = o.timer || { set: (f, m) => setTimeout(f, m), clear: i => clearTimeout(i) }, ms = Math.max(1, Math.round(1000 / (o.cps || 45)));
    let n = 0, id = null, over = false; const step = o.step || noop, done = o.done || noop;
    const fin = () => { if (over) return; over = true; if (id != null) timer.clear(id); id = null; step(t); done(); };
    const tick = () => { id = null; if (over) return; n++; if (n >= t.length) return fin(); step(t.slice(0, n)); id = timer.set(tick, ms); };
    if (!t.length) fin(); else { step(''); id = timer.set(tick, ms); }
    return { skip: fin, stop() { over = true; if (id != null) timer.clear(id); id = null; }, finished: () => over };
  };
  const mtools = () => root.ModeTools;
  const taskStatus = (list, since, count) => {
    const MT = mtools(), c = count || ((tool, s) => MT && MT.count ? MT.count(tool, s) : 0);
    const items = (list || []).map(t => { const have = c(t.tool, since || 0) || 0; return Object.assign({}, t, { have, done: have >= (t.n || 1) }); });
    const done = items.filter(i => i.done).length;
    return { items, done, total: items.length, all: items.length > 0 && done === items.length };
  };
  const watchTasks = (list, since, fn) => {
    const MT = mtools(), call = () => { try { fn(taskStatus(list, since)); } catch (e) { console.error(e); } };
    call(); return MT && MT.onUse ? MT.onUse(call) : noop;
  };

  // the What / Where / Why line: every way to play shows its next step this way. g = { what, where?, why?, go? (true = 'Go', or a label) } -> html ('' with no what). Click: [data-tk-go]
  const nextHtml = g => !g || !g.what ? '' : '<div class="tk-goal"><div class="tk-gw"><b>Next:</b> ' + esc(g.what) + (g.where ? ' <span class="tk-gp">&middot; ' + esc(g.where) + '</span>' : '') + '</div>' +
    (g.why ? '<div class="tk-gy">Why: ' + esc(g.why) + '</div>' : '') + (g.go ? '<button type="button" class="tk-gb" data-tk-go>' + esc(g.go === true ? 'Go' : g.go) + '</button>' : '') + '</div>';
  // a lock always says how to open it (throws without `how`, so no lock ships silent)
  const lockText = (name, how) => { if (!how) throw new Error('lockText: say how to open ' + name); return esc(name) + ' is locked. To open it: ' + esc(how) + '.'; };

  /* a real bot game; see the header */
  function playBot(host, o, env) {
    env = env || {}; o = o || {};
    return new Promise(resolve => {
      const UI = env.UI || root.ChessUI;
      if (!host || !UI || !UI.olx || !UI.sections || typeof UI.sections.online !== 'function') return resolve(null);
      const rating = Math.max(100, Math.min(2800, Math.round(+o.rating || 1200))), opp = UI.olx.genOpp(rating, o.cat || 'rapid');
      Object.assign(opp, { name: o.name || opp.name, rating, flag: o.flag || opp.flag, country: o.country || opp.country, manner: o.manner || 'friendly', disc: false, trick: o.trick, type: o.type });
      let res = null, stop = null, done = false, release = null;
      const finish = v => { if (done) return; done = true; if (release) { try { release(); } catch (e) { } release = null; } resolve(v); };
      const end = () => { const f = stop; stop = null; if (typeof f === 'function') { try { f(); } catch (e) { console.error(e); } } };
      const abort = () => { end(); finish(resultName(res)); };   // left mid-game: the result if it was already reported, else null
      if (env.claim) release = env.claim(host, abort);   // before drawing: the shell stops whatever was in this host
      const inner = env.wrap ? env.wrap(host) : host;
      try {
        stop = UI.sections.online(inner, env.api || UI.api, { show: env.show || noop }, {
          opp, tc: o.tc || '600+5', rated: false, nocoach: true, human: humanSide(o.color), label: o.label || ('Game against ' + opp.name), cont: o.cont || 'Continue',
          onResult: x => { res = x && x.res; },
          onContinue: () => { end(); finish(resultName(res)); }
        });
      } catch (e) { console.error(e); finish(null); }
    });
  }

  const TK = root.ThemeKit = { resultName, humanSide, place, typer, taskStatus, watchTasks, playBot, esc, nextHtml, lockText };
  if (!root.document) return;   // node self-check: the pure parts only
  const D = root.document;

  const CSS = '.tk-goal{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;padding:8px 12px;border:1px solid var(--line,#444);border-radius:10px;background:var(--panel,#222);color:var(--text,#eee)}.tk-gw{flex:1;min-width:0}.tk-gp{opacity:.8}.tk-gy{flex-basis:100%;order:3;font-size:13px;opacity:.8}.tk-gb{font:inherit;padding:4px 14px;border-radius:999px;border:0;background:var(--acc,#e8b84a);color:var(--onacc,#222);cursor:pointer}' +
    '.tk-dlg{position:relative;display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border:1px solid var(--line,#444);border-radius:12px;background:var(--panel,#222);color:var(--text,#eee);cursor:pointer;min-height:84px}' +
    '.tk-dlg[hidden]{display:none}.tk-dp{flex:none;width:72px;height:72px;border-radius:10px;overflow:hidden;background:rgba(128,128,128,.18)}.tk-dp:empty{display:none}.tk-dp>svg,.tk-dp>img{width:100%;height:100%;display:block}' +
    '.tk-db{flex:1;min-width:0}.tk-dn{font-weight:700;margin:0 0 4px}.tk-dt{white-space:pre-wrap;line-height:1.5;min-height:3em}.tk-dc{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}' +
    '.tk-next{position:absolute;right:12px;bottom:8px;font-size:12px;opacity:.7;animation:tkb 1s infinite}@keyframes tkb{50%{transform:translateY(3px)}}' +
    '.tk-stage{position:relative;width:100%;overflow:hidden;background:#222}.tk-bg{position:absolute;inset:0}.tk-bg>svg{width:100%;height:100%;display:block}' +
    '.tk-char{position:absolute;transform:translate(-50%,-100%);transform-origin:50% 100%}.tk-char>svg{width:100%;height:auto;display:block}.tk-char[data-click]{cursor:pointer}' +
    '.tk-hot{position:absolute;display:flex;align-items:flex-end;justify-content:center;cursor:pointer;border:0;padding:0;background:transparent;color:inherit;font:inherit}.tk-hot:hover,.tk-hot:focus-visible{outline:2px solid rgba(255,255,255,.75);outline-offset:-2px;background:rgba(255,255,255,.1)}' +
    '.tk-hot .tk-hl{margin:0 0 4px;padding:2px 8px;border-radius:999px;background:rgba(0,0,0,.65);color:#fff;font-size:12px;white-space:nowrap}' +
    '#tk-toasts{position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:1400;display:flex;flex-direction:column;gap:8px;align-items:center;pointer-events:none}' +
    '.tk-toast{display:flex;gap:10px;align-items:center;padding:8px 16px;border-radius:12px;background:var(--panel2,#333);color:var(--text,#eee);border:1px solid var(--line,#555);box-shadow:0 6px 24px #0008;animation:tkin .25s}.tk-toast b{display:block}.tk-toast i{font-style:normal;font-size:22px}' +
    '@keyframes tkin{from{opacity:0;transform:translateY(-8px)}}' +
    '.tk-rwb{position:fixed;inset:0;z-index:1400;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px}' +
    '.tk-rw{max-width:420px;width:100%;text-align:center;padding:22px 20px;border-radius:16px;background:var(--panel,#222);color:var(--text,#eee);border:1px solid var(--acc,#888);box-shadow:0 10px 40px #000a;animation:tkin .3s}.tk-rw h3{margin:6px 0 10px}.tk-rw .tk-ri{font-size:44px;line-height:1}.tk-rw p{margin:4px 0}.tk-rw button{margin-top:14px}' +
    '.tk-win{display:flex;flex-direction:column;min-height:0;min-width:0;background:var(--panel,#222);color:var(--text,#eee);border:1px solid var(--line,#444);border-radius:12px;overflow:hidden;box-sizing:border-box}' +
    '.tk-wt{flex:none;display:flex;align-items:center;gap:8px;padding:8px 10px 8px 14px;background:var(--panel2,#2a2a2a);border-bottom:1px solid var(--line,#444)}.tk-wt b{flex:1;min-width:0;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.tk-wb{flex:1;min-height:0;overflow:auto;padding:12px;background:var(--bg,#1a1a1a);color:var(--text,#eee);box-sizing:border-box}@media(max-width:480px){.tk-wt{padding:6px 8px 6px 10px}.tk-wb{padding:8px}}';
  let cssIn = false; const css = () => { if (cssIn || !D.head) return; cssIn = true; const s = D.createElement('style'); s.id = 'tkcss'; s.textContent = CSS; D.head.appendChild(s); };
  TK.css = css;   // a theme that draws nextHtml itself calls this once for the default .tk-goal look
  const fill = (el, v, arg) => { if (typeof v === 'function') v = v(arg); if (v && v.nodeType) { el.innerHTML = ''; el.appendChild(v); } else el.innerHTML = v == null ? '' : String(v); };

  TK.dialogue = (host, o) => {
    css(); o = o || {}; const box = D.createElement('div'); box.className = 'tk-dlg'; box.hidden = true;
    box.innerHTML = '<div class="tk-dp"></div><div class="tk-db"><div class="tk-dn"></div><div class="tk-dt"></div><div class="tk-dc"></div></div>';
    host.appendChild(box); const q = c => box.querySelector(c); let ty = null, wait = null, dead = false;
    const stopTy = () => { if (ty) ty.stop(); ty = null; };
    const hide = () => { stopTy(); box.hidden = true; if (wait) { const w = wait; wait = null; w(-1); } };
    return {
      el: box, hide,
      say(line) {
        return new Promise(resolve => {
          if (dead) return resolve(-1);
          line = typeof line === 'string' ? { text: line } : (line || {}); stopTy(); if (wait) { const w = wait; wait = null; w(-1); }
          const ch = (line.choices || []).map(c => typeof c === 'string' ? { label: c } : c);
          box.hidden = false; q('.tk-dn').textContent = line.speaker || ''; q('.tk-dn').style.display = line.speaker ? '' : 'none'; fill(q('.tk-dp'), line.portrait, line.speaker);
          const txt = q('.tk-dt'), cs = q('.tk-dc'); cs.innerHTML = ''; const nx = box.querySelector('.tk-next'); if (nx) nx.remove();
          const go = i => { if (wait !== go) return; wait = null; cs.innerHTML = ''; resolve(i); };
          wait = go;
          const shown = () => {
            if (ch.length) ch.forEach((c, i) => { const b = D.createElement('button'); b.className = 'ib tk-ch'; b.textContent = c.label; b.onclick = e => { e.stopPropagation(); go(i); }; cs.appendChild(b); });
            else { const n = D.createElement('span'); n.className = 'tk-next'; n.textContent = '▶'; box.appendChild(n); }
          };
          ty = typer(line.text, { cps: o.speed || 45, step: s => { txt.textContent = s; }, done: shown });
          box.onclick = () => { if (ty && !ty.finished()) ty.skip(); else if (!ch.length) go(0); };
        });
      },
      destroy() { dead = true; hide(); box.remove(); }
    };
  };

  TK.window = (host, o) => {
    css(); o = o || {}; const w = D.createElement('div'); w.className = 'tk-win'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', o.title || 'Tool');
    w.innerHTML = '<div class="tk-wt"><b></b>' + (o.bar || '') + '<button class="ib tk-wx">' + esc(o.closeText || 'Close') + '</button></div><div class="tk-wb"></div>'; w.querySelector('b').textContent = o.title || '';
    w.querySelector('.tk-wx').onclick = () => { if (o.onClose) o.onClose(); else w.remove(); };
    host.appendChild(w); const inner = w.querySelector('.tk-wb'); inner.win = w; return inner;
  };

  TK.scene = (host, o, ctx) => {
    css(); o = o || {}; const el = D.createElement('div'); el.className = 'tk-stage'; el.style.aspectRatio = String(o.ratio || 16 / 9);
    el.innerHTML = '<div class="tk-bg"></div>'; host.appendChild(el);
    const bg = el.firstChild, chars = {};
    const setBg = v => { if (typeof v === 'string' && /^\s*</.test(v)) { bg.style.background = ''; bg.innerHTML = v; } else { bg.innerHTML = ''; bg.style.background = v || ''; } };
    const setChar = (id, html) => { const c = chars[id]; if (c) fill(c, html); };
    const addChar = c => {
      const d = D.createElement('div'); d.className = 'tk-char'; d.style.cssText = place(c) + (c.z != null ? 'z-index:' + c.z + ';' : ''); if (c.title) d.title = c.title; fill(d, c.html);
      if (c.onClick) { d.dataset.click = '1'; d.onclick = () => c.onClick(c); } el.appendChild(d); chars[c.id] = d; return d;
    };
    const addHotspot = h => {
      const b = D.createElement('button'); b.className = 'tk-hot'; b.style.cssText = place(h); b.title = h.label || ''; b.setAttribute('aria-label', h.label || h.id || 'Open');
      if (h.label) b.innerHTML = '<span class="tk-hl">' + esc(h.label) + '</span>';
      b.onclick = () => {
        if (h.onClick) return h.onClick(h);
        if (h.tool && ctx && ctx.open) { const into = typeof h.into === 'function' ? h.into() : h.into; if (into) ctx.open(h.tool, into); }
      };
      el.appendChild(b); return b;
    };
    setBg(o.bg); (o.characters || []).forEach(addChar); (o.hotspots || []).forEach(addHotspot);
    return { el, stage: el, setBg, setChar, addChar, addHotspot, char: id => chars[id] || null, destroy() { el.remove(); } };
  };

  TK.toast = (text, o) => {
    css(); o = o || {}; let box = D.getElementById('tk-toasts'); if (!box) { box = D.createElement('div'); box.id = 'tk-toasts'; D.body.appendChild(box); }
    const t = D.createElement('div'); t.className = 'tk-toast'; t.innerHTML = (o.icon ? '<i>' + esc(o.icon) + '</i>' : '') + '<div>' + (o.title ? '<b>' + esc(o.title) + '</b>' : '') + '<span>' + esc(text) + '</span></div>';
    box.appendChild(t); setTimeout(() => t.remove(), o.ms || 3200); return t;
  };

  TK.reward = o => {
    css(); o = o || {};
    return new Promise(resolve => {
      const b = D.createElement('div'); b.className = 'tk-rwb';
      b.innerHTML = '<div class="tk-rw" role="dialog">' + (o.icon ? '<div class="tk-ri">' + esc(o.icon) + '</div>' : '') + '<h3>' + esc(o.title || 'Well done') + '</h3>' + (o.lines || []).map(l => '<p>' + esc(l) + '</p>').join('') + '<button class="pri">' + esc(o.button || 'OK') + '</button></div>';
      const close = () => { b.remove(); resolve(); }; b.querySelector('button').onclick = close; b.onclick = e => { if (e.target === b) close(); }; D.body.appendChild(b);
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
