// P9 screens: Ways to play > Skills (grid of 12 skills, total level, XP tracker, mode toggles; tabs Diaries and Collection log; title picker, unlocks), XP drop pop-ups and the level-up / unlock banner. Logic is in progression.js.
(() => {
  const P = window.Progression, UI = window.ChessUI; if (!P) return;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), fmt = n => Math.round(n).toLocaleString();
  const css = document.createElement('style');
  css.textContent = '.pgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:10px 0}.pgs{padding:8px 10px;margin:0}.pgs .pgt{display:flex;align-items:center;gap:6px}.pgs .pgl{margin-left:auto;font-size:20px;font-weight:800}' +
    '.pgb{height:7px;border-radius:5px;background:color-mix(in srgb,var(--line) 80%,transparent);margin:6px 0 3px;overflow:hidden}.pgb i{display:block;height:100%;background:linear-gradient(90deg,var(--acc),var(--acc2,var(--acc)))}' +
    '.pgm{display:flex;gap:10px;flex-wrap:wrap;margin:8px 0}.pgm label{display:flex;gap:6px;align-items:center;min-height:44px}.pgm .off{opacity:.55}' +
    '#pgpop{position:fixed;left:50%;bottom:70px;transform:translateX(-50%);z-index:10001;display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:none;max-width:92vw}' +
    '#pgpop div{padding:6px 12px;border-radius:14px;background:var(--panel2,var(--panel));border:1px solid var(--line);font-size:14px;box-shadow:0 6px 18px -8px #0008;animation:pgup 2.6s ease forwards}' +
    '#pgpop div.lv{border-color:var(--acc);font-weight:700;font-size:16px;animation-duration:4s}@keyframes pgup{0%{opacity:0;transform:translateY(10px)}12%,80%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-8px)}}' +
    '.pgt2{display:flex;gap:6px;margin:8px 0}.pgt2 button.on{border-color:var(--acc);font-weight:700}.pgc{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:6px}.pgc div{padding:6px 8px;border:1px solid var(--line);border-radius:8px;font-size:13px}.pgc div.no{opacity:.4;filter:grayscale(1)}.pgd li.ok{color:var(--ok)}' +
    '@media (prefers-reduced-motion:reduce){#pgpop div{animation:none}}';
  document.head.appendChild(css);
  const name = id => (P.config.skills.find(s => s.id === id) || { name: id }).name, icon = id => (P.config.skills.find(s => s.id === id) || { icon: '' }).icon || (window.Icons ? Icons.svg(SKI[id]) : '');
  /* a drawn icon for each skill (the skill table has no icon of its own) and the status symbols, which explain themselves on tap (ChessApp.sym) */
  const SKI = { vision: 'eye', memory: 'brain', calculation: 'abacus', tactics: 'fork', defence: 'shield', candidates: 'compass', evaluation: 'scale', structure: 'wall', conversion: 'flag', clock: 'clock', openings: 'book-open', study: 'books' };
  const sy = k => (window.ChessApp && ChessApp.sym ? ChessApp.sym.html(k) : { done: '✓', locked: '✗' }[k] || '');

  /* pop-ups: in the normal app and the RPG world, hidden in the other special themes; the ledger records either way */
  let pop = null;
  const show = (html, cls) => {
    const CM = window.ChessMode; if (!P.rpgOn() && CM && CM.cur().id !== 'free') return; if (!pop) { pop = document.createElement('div'); pop.id = 'pgpop'; document.body.appendChild(pop); }
    const d = document.createElement('div'); if (cls) d.className = cls; d.innerHTML = html; pop.appendChild(d); while (pop.children.length > 4) pop.firstChild.remove(); setTimeout(() => d.remove(), cls ? 4000 : 2600);
  };
  const A = window.ChessApp; if (A && A.bus) {
    A.bus.on('prog:xp', e => show(e.gains.map(g => '+' + g.xp + ' ' + icon(g.skill) + ' ' + esc(name(g.skill))).join(' &nbsp; ')));
    A.bus.on('prog:unlock', e => show('Unlocked: ' + esc(e.label) + ' <span class="small mute">(' + esc(e.kind) + ')</span>', 'lv'));
    A.bus.on('prog:diary', e => show('Diary done: ' + esc(e.label) + ' &middot; XP lamp ready', 'lv'));
    A.bus.on('prog:levelUp', e => { show('' + esc(e.name) + ' level ' + e.after + ' &middot; total ' + e.total, 'lv'); try { A.sfx && A.sfx.play('levelup'); } catch (x) { } });   // sfx honours the app's sound switch
  }

  if (!UI || !UI.sections) return;
  UI.sections.skills = host => {
    let view = 'skills';
    const tabs = () => '<div class="pgt2">' + [['skills', 'Skills'], ['diaries', 'Diaries'], ['col', 'Collection log']].map(t => '<button class="ib' + (view === t[0] ? ' on' : '') + '" data-pv="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>';
    const diaryHtml = () => '<div class="pgd">' + P.diaries().map(d => '<div class="card"><b>' + esc(d.name) + '</b>' + d.tiers.map(t => '<div style="margin-top:6px"><b>' + esc(t.name) + '</b> ' + (t.done ? sy('done') : '') + ' <span class="small mute">XP lamp ' + fmt(t.lamp) + ' + title ' + esc(d.name + ' ' + t.name) + '</span><ul style="margin:2px 0 0 18px;padding:0">' + t.tasks.map(k => '<li class="' + (k.done ? 'ok' : '') + '">' + (k.done ? sy('done') + ' ' : '') + esc(k.label) + ' <span class="small mute">' + Math.min(k.have, k.need) + ' / ' + k.need + '</span></li>').join('') + '</ul></div>').join('') + '</div>').join('') + '</div>';
    const lampHtml = () => P.lamps().map(k => '<div class="card" style="padding:8px 10px">XP lamp (' + esc(k.replace(':', ' ')) + '): <select data-lamp="' + k + '"><option value="">pick a skill</option>' + P.config.skills.map(s => '<option value="' + s.id + '">' + esc(s.name) + '</option>').join('') + '</select></div>').join('');
    const colHtml = () => { const c = P.collection(); return '<div class="card" style="padding:8px 12px">Collection log <b>' + c.got + ' / ' + c.total + '</b></div>' + c.groups.map(g => '<h3 style="margin:10px 0 4px">' + esc(g.name) + ' <span class="small mute">' + g.items.filter(i => i.got).length + ' / ' + g.items.length + '</span></h3><div class="pgc">' + g.items.map(i => '<div class="' + (i.got ? '' : 'no') + '">' + esc(i.label) + '</div>').join('') + '</div>').join(''); };
    const extrasHtml = () => { const ts = P.titles(), cur = P.title(), un = P.config.unlocks, lock = P.config.lockContent;
      return '<div class="card" style="padding:8px 12px">Title: <select data-title><option value="">none</option>' + ts.map(t => '<option value="' + t.id + '"' + (cur && cur.id === t.id ? ' selected' : '') + '>' + esc(t.label) + '</option>').join('') + '</select> <span class="small mute">' + ts.length + ' earned</span></div>' +
        '<div class="card small" style="padding:8px 12px"><b>Unlocks</b>' + (lock ? '' : ' <span class="mute">(games stay open: lockContent is off)</span>') + '<br>' + un.filter(u => u.kind !== 'title').map(u => (u.coming ? '' : P.unlocked().includes(u) ? sy('done') : sy('locked')) + ' ' + esc(u.label) + ' <span class="mute">' + (u.coming ? 'coming' : esc(u.step != null ? 'Journey step ' + u.step : (u.skill === 'total' ? 'Total' : name(u.skill)) + ' ' + u.level)) + '</span>').join(' &middot; ') + '</div>'; };
    // Patterns: hidden motif familiarity (SkillRatings.motifs), folded; it can fall, the level and XP never do
    const patternsHtml = open => { const SR = window.SkillRatings; if (!SR || !SR.motifs) return ''; const m = SR.motifs();
      return '<details class="card small" data-pat style="padding:8px 12px"' + (open ? ' open' : '') + '><summary style="min-height:44px;display:flex;align-items:center;cursor:pointer"><b>Patterns</b></summary><div class="mute" style="margin-bottom:6px">How well you know each tactic pattern. It goes up when you solve one and down when you miss one. Puzzles that suit you come from it.</div><div class="pgc">' + m.map(x => '<div><b>' + esc(x.name) + '</b><br>' + (x.f == null ? 'not seen yet' : 'Familiarity ' + x.f + ' <span class="mute">(' + x.n + ' puzzles)</span>') + '</div>').join('') + '</div></details>'; };
    const draw = () => {
      if (view !== 'skills') { host.innerHTML = '<div class="wpw"><h2 class="pbh">Skills</h2>' + tabs() + (view === 'diaries' ? lampHtml() + diaryHtml() : colHtml()) + '</div>'; return; }
      const SR = window.SkillRatings, sh = SR ? SR.show() : { perf: false, effort: true }, ra = sh.perf ? SR.all() : {}, tr = P.tracker(), md = P.modes(), tot = P.totalLevel(), max = P.config.skills.length * P.config.curve.max, sum = o => Object.keys(o).reduce((s, k) => s + o[k], 0), ov = sh.perf && SR ? SR.overall(ra) : null, pat = host.querySelector('[data-pat]'), patOpen = pat ? pat.open : false;
      host.innerHTML = '<div class="wpw"><h2 class="pbh">Skills</h2>' + tabs() + '<div class="small mute">' + (sh.effort ? 'Level = effort, it only grows. ' : '') + (sh.perf ? 'Rating = how well you play, it can fall. ' : '') + 'The monthly Trial measures real progress.</div>' +
        (SR ? '<div class="pgm"><label><input type="checkbox" data-sh="perf"' + (sh.perf ? ' checked' : '') + '> Show rating</label><label><input type="checkbox" data-sh="effort"' + (sh.effort ? ' checked' : '') + '> Show level</label></div>' : '') +
        (() => { try { const J = window.Staircase, p = J && J.load && J.load(); if (!p) return ''; const b = p.last && p.last.bonus, m = J.bonusMult(p);   // Leif, Nov 9: the bonus for doing the recommended journey choice shows here too, not only on Home
          return '<div class="card" style="margin:10px 0;padding:10px 12px"><b>Recommended-choice bonus</b><div class="small" style="margin-top:4px">' + (b && b.xp > 0 ? 'Last step: <b>+' + b.xp + ' bonus XP</b> (x' + (Math.round(b.mult * 10) / 10).toFixed(1) + '). ' : 'No bonus earned yet. ') + 'The next recommended choice on Your journey earns <b>x' + (Math.round(m * 10) / 10).toFixed(1) + '</b> XP. Each recommended one in a row adds a little more.</div></div>'; } catch (e) { return ''; } })() +
        '<div class="row" style="gap:8px;flex-wrap:wrap;margin:10px 0">' + (sh.effort ? '<div class="card" style="margin:0;padding:8px 12px">Combat level <b>' + P.combatLevel() + '</b></div><div class="card" style="margin:0;padding:8px 12px">Total level <b>' + tot + '</b> / ' + max + '</div>' : '') +
        (!sh.effort && sh.perf && ov != null ? '<div class="card" style="margin:0;padding:8px 12px">Overall rating <b>' + ov + '</b></div>' : '') +
        '<div class="card" style="margin:0;padding:8px 12px">XP today <b>' + fmt(sum(tr.today)) + '</b> &middot; this week <b>' + fmt(sum(tr.week)) + '</b></div></div>' +
        
        (md.classic && P.classic ? P.classic.metersHtml() : '') +
        '<div class="pgrid">' + P.config.skills.map(s => {
          const n = P.toNext(s.id), by = P.trainedBy(s.id), r = ra[s.id], ch = r && SR.change(s.id, 30, ra);
          return '<div class="card pgs" title="' + esc(s.desc) + '"><div class="pgt"><span>' + icon(s.id) + '</span><b>' + esc(s.name) + '</b><span class="pgl">' + (sh.effort ? n.level : '') + '</span></div>' +
            (sh.perf ? '<div class="small"><b>Rating ' + (r ? r.r : 'not measured yet') + '</b>' + (ch ? ' (' + (ch > 0 ? '+' : '') + ch + ' in 30 days)' : '') + '</div>' : '') +
            (sh.effort ? '<div class="pgb"><i style="width:' + Math.round(n.frac * 100) + '%"></i></div>' +
            '<div class="small mute">' + (n.level >= P.config.curve.max ? fmt(n.xp) + ' XP (max)' : fmt(n.xp) + ' XP &middot; ' + fmt(n.to - n.xp) + ' to next') + '</div>' : '') +
            '<div class="small">Today +' + fmt(tr.today[s.id] || 0) + ' &middot; week +' + fmt(tr.week[s.id] || 0) + '</div>' +
            '<div class="small mute">' + (by.length ? 'Trained by: ' + esc(by.map(b => b.name + (b.rate < 1 ? ' (half)' : '')).join(', ')) : 'Trained by: coming soon') + '</div></div>';
        }).join('') + '</div>' + patternsHtml(patOpen) + extrasHtml() + '</div>';
    };
    host.onclick = e => { const v = e.target.closest('[data-pv]'); if (v) { view = v.dataset.pv; draw(); } };
    host.onchange = e => { const h = e.target.closest('[data-sh]'); if (h) { window.SkillRatings.setShow(h.dataset.sh, h.checked); draw(); return; } const l = e.target.closest('[data-lamp]'); if (l) { if (l.value) { P.useLamp(l.dataset.lamp, l.value); draw(); } return; } const t = e.target.closest('[data-title]'); if (t) { P.setTitle(t.value || null); return; } };
    const later = () => setTimeout(draw, 0);   // a miss gives no XP: redraw on round end / failed puzzle too, after SkillRatings has taken the result
    const offs = A && A.bus ? [A.bus.on('prog:xp', draw), A.bus.on('bs:roundEnd', later), A.bus.on('puzzle:failed', later)] : [];
    draw();
    return () => { host.onchange = null; host.onclick = null; offs.forEach(f => { if (f) f(); }); };
  };
})();
