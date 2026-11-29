// Settings extras (Leif, Nov 17): privacy / clear my data, language, accessibility, notifications.
// SettingsExtra.render(host) draws them in the Settings window style (classes xtra, hint, b from looks.js). Choices apply at load and at once; stored in ChessApp.store.
// SettingsExtra.notifyOn('ach'|'rem'): other code asks this before it shows an achievement or reminder pop-up. SettingsExtra.t(key, english): text hook for later translation.
(() => {
  const S = () => (window.ChessApp && ChessApp.store) || null;
  const get = (k, d) => { const s = S(); return s ? s.get(k, d) : d; };
  const put = (k, v) => { const s = S(); if (s) s.set(k, v); };
  const LANGS = [['en', 'English']];   // add [code, name] here and a table in STR when a real translation exists
  const STR = {};                       // STR[code][key] = text; empty on purpose: no fake translations
  const root = document.documentElement;
  const t = (key, en) => { const l = get('lang', 'en'); return (STR[l] && STR[l][key]) || en; };
  const skOn = k => !window.SkillRatings || SkillRatings.show()[k];
  const notifyOn = w => get(w === 'rem' ? 'notifyRem' : 'notifyAch', true) !== false;

  const style = document.createElement('style'); style.id = 'settings-extra-css';
  style.textContent = 'html[data-bigtext]{font-size:118%}html[data-noach] .achtoast{display:none!important}html[data-hc] *{--mute:var(--text)!important;--line:color-mix(in srgb,var(--text) 60%,var(--bg))!important}html[data-hc] .hint,html[data-hc] .small{opacity:1}';   // high contrast: grey text becomes full text colour, borders get stronger; only tokens, so every theme keeps its own colours
  document.head.appendChild(style);

  // reduce motion: motion.js / fx.js read OA_CUSTOM.cfg().anim (0 = off) and re-check when the body class changes
  const motion = () => { const off = get('reduceMotion', false) === true;
    if (!window.OA_CUSTOM) window.OA_CUSTOM = { cfg: () => ({ tx: 'slide', anim: get('reduceMotion', false) === true ? 0 : 1 }) };
    if (document.body) document.body.classList.toggle('reducemotion', off); };
  const apply = () => {
    root.lang = get('lang', 'en');
    if (get('bigText', false) === true) root.setAttribute('data-bigtext', ''); else root.removeAttribute('data-bigtext');
    if (get('highContrast', false) === true) root.setAttribute('data-hc', ''); else root.removeAttribute('data-hc');
    if (notifyOn('ach')) root.removeAttribute('data-noach'); else root.setAttribute('data-noach', '');
    motion();
  };
  apply(); if (!document.body) addEventListener('DOMContentLoaded', apply, { once: true });

  const dl = () => { const s = S(); if (!s) return false; try {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(s.exportAll())], { type: 'application/json' }));
    a.download = 'fianchetto-backup-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove(); return true; } catch (e) { return false; } };
  const clearAll = () => { const s = S(); if (s) s.keys().forEach(k => { if (KEEP.includes(k)) return; s.remove(k); }); };   // ChessApp.store keys only (prefix oa_); the board look (chset) is not touched
  const KEEP = ['CHESSAPP_LICHESS_TOKEN', 'lichess.token'];   // login tokens: same list as SECRET in app-core.js (not exported); the backup cannot restore them, so clearing leaves them

  const sw = (id, label, on, hint) => '<div class="xtra"><button class="b" id="' + id + '" aria-pressed="' + on + '">' + label + ': ' + (on ? 'On' : 'Off') + '</button></div>' + (hint ? '<div class="hint" style="margin:0 0 8px">' + hint + '</div>' : '');

  function render(host) {
    if (!host) return;
    const L = get('lang', 'en');
    host.innerHTML =
      '<h3>Language</h3><div class="xtra"><label>Language <select id="seLang">' + LANGS.map(l => '<option value="' + l[0] + '"' + (l[0] === L ? ' selected' : '') + '>' + l[1] + '</option>').join('') + '</select></label></div>' +
      '<div class="hint" style="margin:0 0 8px">English only for now. More languages come when real translations exist.</div>' +
      '<h3>Accessibility</h3>' + sw('seBig', 'Larger text', get('bigText', false) === true, 'Makes most text bigger.') +
      sw('seHc', 'High contrast', get('highContrast', false) === true, 'Stronger text and borders.') +
      sw('seMot', 'Reduce motion', get('reduceMotion', false) === true, 'Turns off page and dialog animation. The system setting is respected too.') +
      '<h3>Skills</h3>' + sw('seSkP', 'Show skill rating', skOn('perf'), 'Your rating per skill. It can go down. Also on Home (Trends).') + sw('seSkE', 'Show skill level', skOn('effort'), 'Your level per skill. It only goes up.') +
      (window.ChessCoach || window.ReviewWith ? '<h3>Coach</h3>' + (window.ChessCoach ? sw('seCoach', 'Coach on', ChessCoach.on(), 'Off = no coach text anywhere.') : '') : '') +
      (window.ReviewWith ? '<div class="xtra">' + ReviewWith.select(null).replace(/ <span.*$/, '') + '</div><div class="hint" style="margin:0 0 8px">Who comments when you review a game. Opponent works for games against a bot; other games use the coach.</div>' : '') +
      '<h3>Notifications</h3>' + sw('seAch', 'Achievement pop-ups', notifyOn('ach')) + sw('seRem', 'Reminders', notifyOn('rem'), 'Saved, but no reminders exist in the app yet. Nothing is sent outside the app.') +
      '<h3>Privacy</h3><div class="hint" style="margin:0 0 8px">Everything is saved on this device only. Clearing removes your saved progress, games and settings from this browser. Lichess login tokens stay in the browser (the backup file never holds them); other keys saved in Connections are cleared. Save a backup first.</div>' +
      '<div class="xtra"><button class="b" id="seExp">Save a backup file</button> <button class="b" id="seClr" disabled aria-describedby="seMsg">Clear my data</button></div><div class="hint" id="seMsg" role="status" style="margin:0 0 8px"></div>';
    const q = id => host.querySelector('#' + id), msg = m => { q('seMsg').textContent = m; };
    q('seLang').onchange = e => { put('lang', e.target.value); apply(); };
    // plain toggles: these keys default off (big text, motion) or on (notifications)
    const tog = (id, key, label, def) => { q(id).onclick = () => { const v = !(get(key, def) === true); put(key, v); q(id).setAttribute('aria-pressed', v); q(id).textContent = label + ': ' + (v ? 'On' : 'Off'); apply(); }; };
    tog('seBig', 'bigText', 'Larger text', false); tog('seMot', 'reduceMotion', 'Reduce motion', false); tog('seHc', 'highContrast', 'High contrast', false);
    if (window.ChessCoach) q('seCoach').onclick = () => { const v = !ChessCoach.on(); ChessCoach.setOn(v); q('seCoach').setAttribute('aria-pressed', v); q('seCoach').textContent = 'Coach on: ' + (v ? 'On' : 'Off'); };
    [['seSkP', 'perf', 'Show skill rating'], ['seSkE', 'effort', 'Show skill level']].forEach(([id, k, l]) => { if (!window.SkillRatings) return q(id).disabled = true; q(id).onclick = () => { const v = !SkillRatings.show()[k]; SkillRatings.setShow(k, v); q(id).setAttribute('aria-pressed', v); q(id).textContent = l + ': ' + (v ? 'On' : 'Off'); }; });
    tog('seAch', 'notifyAch', 'Achievement pop-ups', true); tog('seRem', 'notifyRem', 'Reminders', true);
    if (window.ReviewWith) ReviewWith.bind(host);
    let armed = 0;
    q('seExp').onclick = () => { if (dl()) { q('seClr').disabled = false; msg('Backup saved. You can now clear your data.'); } else msg('The backup could not be saved here, so nothing can be cleared.'); };
    q('seClr').onclick = () => {
      if (!armed) { armed = 1; q('seClr').textContent = 'Yes, clear everything'; msg('This cannot be undone. Press the button again to confirm, or leave this page to cancel.'); return; }
      clearAll(); msg('Your data is cleared. Reloading.'); setTimeout(() => location.reload(), 600);
    };
  }

  window.SettingsExtra = { render, notifyOn, t, apply, LANGS, clearAll };
})();
