// Games > Learn by Playing.
//  - 16 learning games from Game-Anything (HKUDS, MIT; copied into web/games/learn by scripts/import-learn-games.js)
//  - "Make a learning game": the chosen AI model turns a topic into a one-page browser game whose rules teach it,
//    following Game-Anything's loop (learn, build, play, reflect, improve). It writes a design, then the page; the page
//    is checked (syntax, nothing loaded from the internet, a smoke run for errors) and sent back for fixes up to twice.
//  - Made games are kept in data\learn-games and can be changed by describing what to change.
// Every game runs from the library's separate address (lib/learn-games.js), so its scripts cannot reach the app.
(() => {
  const P = A.play; if (!P || !P.sec) return;
  const L = A.learnplay = { job: null };
  const libOrigin = () => (A.libframe && A.libframe.origin) ? A.libframe.origin() : (location.protocol + '//' + location.hostname + ':' + ((+location.port || 80) + 9));

  /* ---------- playing one game: a single registered game whose page is chosen just before it starts ---------- */
  let pick = null;
  P.games.learnplay = {
    name: 'Learning game', icon: '🎓', cat: 'learn', desc: 'A game from Learn by Playing.',
    mount(el) {
      const g = pick || {}; el.style.padding = '0'; el.style.alignItems = 'stretch';
      el.innerHTML = '<iframe id="lpframe" title="' + esc(g.title || 'Learning game') + '" allow="autoplay; fullscreen" sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms" style="flex:1;width:100%;min-height:0;height:100%;border:0;background:#111"></iframe>';
      const f = el.querySelector('#lpframe'); f.src = libOrigin() + g.path;
      f.addEventListener('load', () => { try { f.contentWindow.focus(); } catch (e) { } });
      el.addEventListener('click', () => { try { f.contentWindow.focus(); } catch (e) { } });
      try { A.music && A.music.stop(); } catch (e) { }                 // the games have their own sound
      return () => { try { f.src = 'about:blank'; } catch (e) { } };
    }
  };
  L.play = (title, pth) => { pick = { title, path: pth }; P.games.learnplay.name = title; P.start('learnplay'); };

  /* ---------- prompts (Game-Anything's method, cut down to what a local model can follow) ---------- */
  const DESIGN_SYS = 'You design small browser games that teach a real topic. The knowledge must live in the rules: the player wins only by applying the ideas correctly, and every choice shows its consequence right away. No quizzes, no multiple-choice questions, no text lectures. Pick an original setting (not a copy of any existing game) where the player has a concrete job and makes repeated decisions. Keep it small enough to finish in 5 to 10 minutes.\n\n' +
    'Answer with ONLY a JSON object, no other text:\n{"title": "short catchy game name", "blurb": "one sentence: what the player does", "setting": "where and who the player is", "goal": "how to win, in one sentence", "rules": [{"rule": "a real fact or formula from the topic, stated exactly", "in_game": "how this rule decides an outcome in the game"}], "turn": "what the player does each turn or moment", "feedback": "what the player sees after each choice", "lose": "how the player can fail", "rounds": "how many rounds or how long a run lasts", "reflect": "what the end screen shows so the player learns from the run"}\nGive 3 to 5 rules. Every rule must be true; if unsure of a number, use a simpler rule you are sure of.';
  const BUILD_SYS = 'You are an expert front-end game developer. Write ONE complete, self-contained HTML file for the game described. Requirements:\n' +
    '1. Everything inside the one file: CSS in <style>, code in one plain <script> at the end of <body>. No external files, CDNs, fonts, images or network requests. Draw with HTML/CSS, inline SVG or <canvas>.\n' +
    '2. Start on a ready screen showing the title, the goal and the rules that decide it, with a Start button. Include a Pause button (and P key) and a result screen with the score, what happened and why (the "reflect" part), plus a Play again button. Mouse and touch must work; keyboard is a bonus.\n' +
    '3. The rules from the design must decide outcomes in code. After each choice show immediate feedback that names the rule involved.\n' +
    '4. Fill the window (100vw x 100vh, no page scroll), readable on a dark background, large clickable controls.\n' +
    '5. Plain modern JavaScript, no modules, no frameworks. Wrap localStorage use in try/catch. Avoid alert(), prompt() and confirm().\n' +
    '6. Finish the whole file: never leave TODOs or placeholders.\n' +
    'Answer with only the HTML file, starting with <!doctype html> and ending with </html>.';
  const FIX_SYS = 'You fix and improve a self-contained HTML learning game. Keep everything in the one file (no external files or network requests). Return the COMPLETE corrected file, starting with <!doctype html> and ending with </html>, and nothing else.';

  /* ---------- talking to the model (the same /api/chat every feature uses; streams) ---------- */
  const model = () => { const m = $('model'); return (m && m.value) || ''; };
  async function ask(messages, onText, opts) {
    const r = await fetch('/api/chat', { method: 'POST', body: JSON.stringify({ model: model(), stream: true, think: false, keep_alive: '10m', options: Object.assign({ temperature: 0.4, num_ctx: 16384, num_predict: 14000 }, opts || {}), messages }), signal: L.job && L.job.ctl.signal });
    if (!r.ok) { let t = ''; try { t = (await r.json()).error; } catch (e) { } throw new Error(t || 'The AI model did not answer (' + r.status + ')'); }
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', out = '';
    for (;;) {
      const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const ln = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!ln) continue;
        let j; try { j = JSON.parse(ln); } catch (e) { continue; }
        if (j.error) throw new Error(j.error);
        const piece = (j.message && j.message.content) || j.response || '';
        if (piece) { out += piece; onText && onText(out); }
      }
    }
    return out;
  }
  const pullJson = t => { const s = String(t).replace(/```(?:json)?/gi, ''); const a = s.indexOf('{'), b = s.lastIndexOf('}'); if (a < 0 || b <= a) throw new Error('The model did not return a design'); return JSON.parse(s.slice(a, b + 1)); };
  const pullHtml = t => {
    let s = String(t); const f = s.match(/```(?:html)?\s*([\s\S]*?)```/i); if (f && /<html/i.test(f[1])) s = f[1];
    const a = s.search(/<!doctype html|<html[\s>]/i); if (a > 0) s = s.slice(a);
    const b = s.toLowerCase().lastIndexOf('</html>'); if (b >= 0) s = s.slice(0, b + 7);
    return s.trim();
  };

  /* A smoke run: the page loads in a sandboxed frame with no access to anything (opaque origin), and any error it
     throws in its first few seconds, or after a click on its first button, is reported back. */
  function smoke(html) {
    return new Promise(done => {
      const key = 'lg' + Math.random().toString(36).slice(2), errs = [];
      const probe = '<script>(function(){var k=' + JSON.stringify(key) + ';function s(m){try{parent.postMessage({lgsmoke:k,err:String(m).slice(0,300)},"*")}catch(e){}}' +
        'try{var mem={},st={getItem:function(x){return x in mem?mem[x]:null},setItem:function(x,v){mem[x]=String(v)},removeItem:function(x){delete mem[x]},clear:function(){mem={}},key:function(i){return Object.keys(mem)[i]||null},get length(){return Object.keys(mem).length}};Object.defineProperty(window,"localStorage",{value:st,configurable:true});Object.defineProperty(window,"sessionStorage",{value:st,configurable:true})}catch(e){}' +
        'window.alert=window.confirm=window.prompt=function(){};' +
        'addEventListener("error",function(e){s((e.message||"error")+(e.lineno?" (line "+e.lineno+")":""))});addEventListener("unhandledrejection",function(e){s("Unhandled promise rejection: "+(e.reason&&e.reason.message||e.reason))});' +
        'addEventListener("load",function(){setTimeout(function(){var b=document.querySelector("button");try{b&&b.click()}catch(e){s(e.message)}setTimeout(function(){parent.postMessage({lgsmoke:k,done:1,text:(document.body&&document.body.innerText||"").length},"*")},1200)},700)})})();<\/script>';
      const page = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + probe) : probe + html;
      const fr = document.createElement('iframe'); fr.setAttribute('sandbox', 'allow-scripts'); fr.style.cssText = 'position:fixed;left:-3000px;top:0;width:900px;height:640px;border:0;visibility:hidden';
      let fin = false; const end = (r) => { if (fin) return; fin = true; removeEventListener('message', on); fr.remove(); done(r); };
      const on = e => { const m = e.data || {}; if (m.lgsmoke !== key || e.source !== fr.contentWindow) return; if (m.err && errs.length < 6) errs.push(m.err); if (m.done) end({ errs, text: m.text }); };
      addEventListener('message', on); fr.srcdoc = page; document.body.appendChild(fr);
      setTimeout(() => end({ errs, text: -1 }), 9000);
    });
  }

  /* ---------- the make pipeline: design, build, check and fix, save ---------- */
  async function make(topic, extra, rerender) {
    if (L.job && L.job.busy) return A.toast('A game is already being made');
    if (!model()) return A.toast('Choose an AI model first (the model menu at the top)');
    const job = L.job = { busy: true, topic, step: 'design', log: [], live: '', ctl: new AbortController(), model: model() };
    const upd = () => rerender && rerender();
    const say = t => { job.log.push(t); job.live = ''; upd(); };
    try {
      say('Designing the rules for "' + topic + '" with ' + job.model + '...');
      const dtxt = await ask([{ role: 'system', content: DESIGN_SYS }, { role: 'user', content: 'Topic to learn: ' + topic + (extra ? '\nWhat I want: ' + extra : '') }], t => { job.live = t; upd(); }, { temperature: 0.7, num_predict: 2000 });
      let d; try { d = pullJson(dtxt); } catch (e) { say('The design was not valid JSON; asking again...'); d = pullJson(await ask([{ role: 'system', content: DESIGN_SYS }, { role: 'user', content: 'Topic to learn: ' + topic + '\nReturn ONLY the JSON object.' }], t => { job.live = t; upd(); }, { temperature: 0.3, num_predict: 2000 })); }
      job.design = d; job.title = String(d.title || topic).slice(0, 80); say('Design: ' + job.title + '. ' + (d.blurb || ''));
      job.step = 'build'; say('Writing the game (this is the long part)...');
      const designText = JSON.stringify(d, null, 1);
      let html = pullHtml(await ask([{ role: 'system', content: BUILD_SYS }, { role: 'user', content: 'Topic: ' + topic + '\nDesign:\n' + designText }], t => { job.live = t; upd(); }));
      html = await checkAndFix(job, html, designText, say, upd);
      job.step = 'save';
      const r = await A.api('/api/learn/save', { title: job.title, topic, blurb: d.blurb || '', design: designText, model: job.model, html });
      if (!r.ok) throw new Error('It could not be saved: ' + (r.problems || []).join(' '));
      job.slug = r.slug; job.step = 'done'; say('Saved. Press Play to try it, then use "Change it" to improve it.');
    } catch (e) { job.step = 'failed'; job.error = e.name === 'AbortError' ? 'Stopped.' : e.message; say(job.error); }
    job.busy = false; job.live = ''; upd();
  }
  async function checkAndFix(job, html, context, say, upd) {
    for (let round = 0; ; round++) {
      job.step = 'check'; say('Checking the page' + (round ? ' again' : '') + '...');
      let problems = (await A.api('/api/learn/check', { html })).problems || [];
      if (!problems.length) { const s = await smoke(html); problems = s.errs.map(x => 'When the page runs: ' + x); if (s.text === 0) problems.push('The page shows no text when it loads; the ready screen is missing.'); }
      if (!problems.length) { say('The page passed the checks.'); return html; }
      say('Problems found: ' + problems.join(' '));
      if (round >= 2) { if ((await A.api('/api/learn/check', { html })).problems.length) throw new Error('The model could not make a working page. Try again, or pick a stronger model.'); say('Saving it anyway; it may have bugs. Use "Change it" to describe them.'); return html; }
      job.step = 'fix'; say('Asking the model to fix them...');
      html = pullHtml(await ask([{ role: 'system', content: FIX_SYS }, { role: 'user', content: (context ? 'Design:\n' + context + '\n\n' : '') + 'Problems to fix:\n- ' + problems.join('\n- ') + '\n\nCurrent file:\n' + html }], t => { job.live = t; upd(); }, { temperature: 0.2 }));
    }
  }
  async function revise(slug, change, rerender) {
    if (L.job && L.job.busy) return A.toast('A game is already being made');
    if (!model()) return A.toast('Choose an AI model first (the model menu at the top)');
    const g = await A.api('/api/learn/read?slug=' + encodeURIComponent(slug)); if (!g || !g.html) return A.toast('That game could not be read');
    const job = L.job = { busy: true, topic: g.meta.topic, step: 'build', log: [], live: '', ctl: new AbortController(), model: model(), title: g.meta.title };
    const upd = () => rerender && rerender(); const say = t => { job.log.push(t); job.live = ''; upd(); };
    try {
      say('Changing "' + g.meta.title + '": ' + change);
      let html = pullHtml(await ask([{ role: 'system', content: FIX_SYS }, { role: 'user', content: 'Design:\n' + (g.meta.design || '') + '\n\nChange requested by the player:\n' + change + '\n\nCurrent file:\n' + g.html }], t => { job.live = t; upd(); }, { temperature: 0.3 }));
      html = await checkAndFix(job, html, g.meta.design || '', say, upd);
      const r = await A.api('/api/learn/save', { slug, title: g.meta.title, topic: g.meta.topic, model: job.model, html });
      if (!r.ok) throw new Error('It could not be saved: ' + (r.problems || []).join(' '));
      job.slug = slug; job.step = 'done'; say('Saved the new version.');
    } catch (e) { job.step = 'failed'; job.error = e.name === 'AbortError' ? 'Stopped.' : e.message; say(job.error); }
    job.busy = false; job.live = ''; upd();
  }

  /* ---------- the section ---------- */
  const IDEAS = ['How vaccines train the immune system', 'Compound interest and debt', 'Photosynthesis and plant growth', 'Binary search', 'Supply and demand pricing', 'First aid: the recovery position and CPR order', 'Plate tectonics and earthquakes', 'Spanish verb endings (present tense)'];
  P.sec.learn = (b, my) => {
    let data = { bundled: [], made: [] };
    const card = (title, blurb, sub, img, attrs, extra) => '<div class="card lgcard" ' + attrs + ' style="padding:0;overflow:hidden;display:flex;flex-direction:column">' +
      (img ? '<div style="aspect-ratio:16/9;background:#000 url(' + img + ') center/cover no-repeat"></div>' : '<div style="aspect-ratio:16/9;display:flex;align-items:center;justify-content:center;font-size:42px;background:linear-gradient(135deg,var(--acc),var(--acc2))">🎓</div>') +
      '<div style="padding:8px 10px;flex:1"><b>' + esc(title) + '</b><div class="small mute" style="margin-top:2px">' + esc(blurb) + '</div>' + (sub ? '<div class="small" style="margin-top:4px;color:var(--acc2)">' + esc(sub) + '</div>' : '') + (extra || '') + '</div></div>';
    const jobHtml = () => {
      const j = L.job; if (!j) return '';
      const tail = j.live ? esc(j.live.slice(-600)) : '';
      return '<div class="card" style="margin-top:10px"><div class="row" style="gap:8px"><b style="flex:1">' + (j.busy ? '⏳ Making' : j.step === 'done' ? '✅ Made' : '⚠️ Stopped') + ': ' + esc(j.title || j.topic) + '</b>' +
        (j.busy ? '<button class="ib dang" id="lgstop">■ Stop</button>' : '') + (j.step === 'done' && j.slug ? '<button class="ib" id="lgplaynew">▶ Play</button>' : '') + (!j.busy ? '<button class="ib" id="lgclear">✕</button>' : '') + '</div>' +
        '<div class="small" style="margin-top:6px">' + j.log.map(x => '<div>• ' + esc(x) + '</div>').join('') + '</div>' +
        (j.busy && tail ? '<pre class="small mute" style="max-height:120px;overflow:auto;white-space:pre-wrap;margin:6px 0 0;padding:6px;background:var(--bg2,rgba(0,0,0,.2));border-radius:6px">…' + tail + ' (' + j.live.length + ' characters)</pre>' : '') + '</div>';
    };
    const draw = () => {
      if (my !== undefined && !b.isConnected) return;
      const base = '/web/games/learn/';
      b.innerHTML = '<div class="scroll pad" style="flex:1"><h2>🎓 Learn by Playing</h2><div class="mute small">Games where the rules are the lesson: to win you have to use the idea. Pick one below, or have your AI make a new one about anything you want to learn. Press <kbd>Esc</kbd> to leave a game.</div>' +
        '<div class="card" style="margin-top:12px"><b>✨ Make a learning game</b><div class="small mute" style="margin:2px 0 8px">Your AI model (' + esc(model() || 'none chosen') + ') designs the rules from the topic, writes the game, checks it and fixes what breaks. A bigger model makes better games; a small one can take a few minutes and may need a "Change it" or two.</div>' +
        '<input id="lgtopic" type="text" placeholder="What do you want to learn? e.g. how compound interest works" style="width:100%">' +
        '<input id="lgextra" type="text" placeholder="Optional: what the player should do, or a setting you like" style="width:100%;margin-top:6px">' +
        '<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button class="ib on" id="lggo"' + (L.job && L.job.busy ? ' disabled' : '') + '>🎮 Make the game</button><span class="chips" style="margin:0">' + IDEAS.slice(0, 5).map(x => '<span class="chip" data-idea="' + esc(x) + '">' + esc(x) + '</span>').join('') + '</span></div>' +
        '<div id="lgjob">' + jobHtml() + '</div></div>' +
        (data.made.length ? '<h3 style="margin-top:16px">Your games</h3><div class="mode lggrid">' + data.made.map(g => card(g.title, g.blurb || g.topic, 'Made ' + String(g.made || '').slice(0, 10) + (g.revisions ? ' · changed ' + g.revisions + '×' : '') + (g.model ? ' · ' + g.model : ''), '', 'data-made="' + esc(g.slug) + '"',
          '<div class="row" style="gap:6px;margin-top:6px"><button class="ib" data-rev="' + esc(g.slug) + '">✏️ Change it</button><button class="ib" data-del="' + esc(g.slug) + '">🗑</button></div>')).join('') + '</div>' : '') +
        '<h3 style="margin-top:16px">Game-Anything collection</h3><div class="mode lggrid">' + data.bundled.map(g => card(g.title, g.blurb, g.topic + (g.minutes ? ' · about ' + g.minutes + ' min' : ''), g.cover ? base + 'covers/' + g.cover : '', 'data-lg="' + esc(g.id) + '"')).join('') + '</div>' +
        '<div class="small mute" style="margin-top:14px">These 16 games come from <b>Game-Anything</b> by HKUDS (MIT licence; notices in web\\games\\learn). They run from the library\'s separate address, so a game cannot reach your files or the app.</div></div>';
      const g2 = b.querySelectorAll('.lggrid'); g2.forEach(x => { x.style.gridTemplateColumns = 'repeat(auto-fill,minmax(230px,1fr))'; });
    };
    const drawJob = () => { const el = $('lgjob'); if (el) { el.innerHTML = jobHtml(); const go = $('lggo'); if (go) go.disabled = !!(L.job && L.job.busy); } };
    const reload = async () => { try { data = await A.api('/api/learn/list'); } catch (e) { } draw(); };
    const after = () => { drawJob(); if (L.job && !L.job.busy) reload(); };
    b.onclick = async e => {
      const t = e.target;
      const idea = t.closest('[data-idea]'); if (idea) { $('lgtopic').value = idea.dataset.idea; return; }
      if (t.closest('#lggo')) { const topic = $('lgtopic').value.trim(); if (!topic) return A.toast('Type what you want to learn first'); make(topic, $('lgextra').value.trim(), after); return; }
      if (t.closest('#lgstop')) { try { L.job.ctl.abort(); } catch (x) { } return; }
      if (t.closest('#lgclear')) { L.job = null; drawJob(); return; }
      if (t.closest('#lgplaynew')) { const j = L.job; return L.play(j.title, '/learn-made/' + j.slug + '/'); }
      const del = t.closest('[data-del]'); if (del) { const g = data.made.find(x => x.slug === del.dataset.del); if (await A.confirm('Delete "' + (g ? g.title : del.dataset.del) + '"? This removes the game from this PC.')) { await A.api('/api/learn/delete', { slug: del.dataset.del }); reload(); } return; }
      const rev = t.closest('[data-rev]'); if (rev) { const g = data.made.find(x => x.slug === rev.dataset.rev); const ch = await A.prompt('What should change in "' + (g ? g.title : '') + '"? Describe bugs you saw or what to add.', ''); if (ch && ch.trim()) revise(rev.dataset.rev, ch.trim(), after); return; }
      const m = t.closest('[data-made]'); if (m) { const g = data.made.find(x => x.slug === m.dataset.made); return L.play(g ? g.title : 'Your game', '/learn-made/' + m.dataset.made + '/'); }
      const c = t.closest('[data-lg]'); if (c) { const g = data.bundled.find(x => x.id === c.dataset.lg); if (g) L.play(g.title, '/learn/' + g.id + '/index.html' + (g.query || '')); }
    };
    b.onkeydown = e => { if (e.key === 'Enter' && e.target && e.target.id === 'lgtopic') { const go = $('lggo'); go && go.click(); } };
    draw(); reload();
    /* a job keeps running when you leave the page; coming back shows where it is */
    if (L.job && L.job.busy) { const iv = setInterval(() => { if (!b.isConnected || !$('lgjob')) return clearInterval(iv); drawJob(); if (!L.job || !L.job.busy) { clearInterval(iv); reload(); } }, 1000); }
  };
})();
