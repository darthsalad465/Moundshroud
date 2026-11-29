// App modes = special themes: a special theme takes over the WHOLE UI (mode-frame.js draws a full-page root and hides the normal app chrome) and sets html[data-mode] for its own CSS.
// Pick one in Settings > Themes > Special themes (looks.js); picking any normal theme is mode 'free'. Saved in ls 'appmode'. Load before looks.js.
// To add a special theme, from the theme's own file (same id replaces the stub below; the stub's special/icon/label/colors carry over when the new entry leaves them out):
//   ChessMode.register({ id, name, label?, icon?, desc, special: 1, css?: '...', colors?: [c1, c2, c3], preview?: 'html mock', mount(root, ctx)? , ways(host, ctx)? })
//   special:1 = it shows under Special themes. mount(root, ctx) draws the whole screen (ctx: see docs/THEMES.md) and returns a cleanup. Without mount, ways(host, ctx) is drawn in a plain full-page skin
//   with a mode bar; without both, the skin lists every ModeTools tool. css = one string, injected once for the active mode (scope every rule with html[data-mode=<id>]).
//   colors/preview = the card in Settings (colors paint the mock; preview replaces it). soon: 1 = shown but cannot be picked yet.
//   vars: { bg, panel, panel2, line, text, mute, acc, onacc, sqL, sqD } = the world's palette. The shell sets them as CSS custom properties on #mf-root (and the page), so every tool drawn inside the world
//   (sheet, renderTool hosts, cards, buttons, board squares) uses them. Optional: a stub gets a fallback from its colors (ChessMode.varsFrom).
// 'free' is the normal-theme state. The Staircase (id 'staircase') is NOT a special theme: it is the way to play in 'free' and is drawn by Home and Ways to play (ModeFrame.staircase).
(() => {
  const pack = () => { const L = window.LOOKS; return !L || !L.worldsPack || L.worldsPack(); };   // worlds pack off = no special theme exists (looks-data.js); no LOOKS (Node tests) = on
  const preview = () => { try { return /[?&]preview=1\b/.test(location.search || ''); } catch (e) { return false; } };   // the Settings preview frame always shows the normal app
  const M = window.ChessMode = {
    list: [],
    register(m) {
      const i = M.list.findIndex(x => x.id === m.id), old = i >= 0 ? M.list[i] : null;
      if (old && old.stub) { m = Object.assign({}, m); ['special', 'icon', 'label', 'colors', 'vars'].forEach(k => { if (m[k] == null && old[k] != null) m[k] = old[k]; }); }   // a real entry keeps what its stub said
      if (i >= 0) M.list[i] = m; else M.list.push(m);
      const c = M.cur(); if (c && c.id === m.id) apply();
    },
    cur() { const id = preview() ? 'free' : ls.get('appmode', 'free'); return M.list.find(m => m.id === id && (m.id === 'free' || (m.special && pack()))) || M.list[0]; },   // a mode that is not special (the Staircase) counts as free
    specials() { return pack() ? M.list.filter(m => m.special) : []; },
    set(id) { if (!M.list.some(m => m.id === id && (id === 'free' || (m.special && pack()))) || id === M.cur().id) return false; ls.set('appmode', id); location.reload(); return true; },   // reload: the theme's look and menu apply from the start
    pack,
    setPack(on) { ls.set('worldspack', on ? '1' : '0'); location.reload(); }   // world saves are kept either way
  };
  /* fallback palette from a world's [c1,c2,c3] colours: c1 is the background, the more contrasting of c2/c3 the accent. Pure; the real theme file replaces it with its own vars. */
  const lum = c => { const m = /^#([0-9a-f]{6})$/i.exec(c || ''); if (!m) return .5; const n = parseInt(m[1], 16); return (.2126 * (n >> 16) + .7152 * (n >> 8 & 255) + .0722 * (n & 255)) / 255; };
  M.varsFrom = cs => {
    if (!Array.isArray(cs) || !cs[0]) return null;
    const bg = cs[0], dark = lum(bg) < .5, tx = dark ? '#f2efe6' : '#1a1a1a', hi = dark ? '#fff' : '#000', mix = (p, c) => 'color-mix(in srgb,' + c + ' ' + p + '%,' + bg + ')';
    const acc = [cs[1], cs[2]].filter(Boolean).sort((a, b) => Math.abs(lum(b) - lum(bg)) - Math.abs(lum(a) - lum(bg)))[0] || tx;
    return { bg, panel: mix(10, hi), panel2: mix(17, hi), line: mix(28, hi), text: tx, mute: 'color-mix(in srgb,' + tx + ' 62%,' + bg + ')', acc, acc2: acc, onacc: lum(acc) > .5 ? '#1a1a1a' : '#ffffff' };
  };
  const stub = (m) => M.register(Object.assign({ stub: 1 }, m, m.special && !m.vars ? { vars: M.varsFrom(m.colors) } : null));
  stub({ id: 'free', name: 'Ways to play', desc: 'No special theme: every way to play in one list, with Your journey on top.' });
  stub({ id: 'rpg', name: 'RPG', label: 'World', special: 1, icon: '\u{1F5FA}️', colors: ['#2d5a3d', '#8b6b3d', '#e0c068'], desc: 'Walk your character through a chess world. People give fights and puzzles.' });
  stub({ id: 'staircase', name: 'Your journey', desc: 'One training task at a time, toward real milestones.' });
  stub({ id: 'classroom', name: 'Classroom', label: 'School', special: 1, icon: '\u{1F3EB}', colors: ['#1d3b6e', '#c0392b', '#f4efe0'], desc: 'Lessons and homework in a chess school, with teachers and classmates.' });
  stub({ id: 'coffeehouse', name: 'Coffeehouse', label: 'Café', special: 1, icon: '☕', colors: ['#3b2418', '#8a5a3a', '#e9d3b0'], desc: 'Win standing with the regulars of a chess café.' });
  stub({ id: 'career', name: 'Career', special: 1, icon: '\u{1F3C6}', colors: ['#1f1a10', '#b8892b', '#f2d98a'], desc: 'A chess career: tournaments, titles and a rating you earn.' });
  stub({ id: 'express', name: 'Night Express', special: 1, icon: '\u{1F682}', colors: ['#0e1a33', '#1f3560', '#c79a4a'], desc: 'A night train through the great chess cities. Clear each stop to move on.' });

  /* the active theme's css: one <style>, replaced when the real entry registers, absent when the mode has none */
  function inject() {
    const m = M.cur(), d = window.document; if (!d || !d.createElement || !d.head || !d.getElementById) return;
    let st = d.getElementById('modecss');
    if (!m.css) { if (st) st.remove(); return; }
    if (!st) { st = d.createElement('style'); st.id = 'modecss'; d.head.appendChild(st); }
    if (st.textContent !== m.css) st.textContent = m.css;
  }
  function apply() { const m = M.cur(), L = window.LOOKS, g = L && L.groups.find(x => x.id === 'ways'); if (g) g.label = m.special ? (m.label || m.name) : 'Ways to play'; document.documentElement.dataset.mode = m.id; inject(); }   // register() calls it when the active mode's entry is replaced
  /* Loads only the active special theme's files, in order, before the scripts after the call. Called inline from index.html; the list is <script id=theme-files> there ({ modeId: [file names in /web/js] }).
     document.write inside the parser keeps the order and finishes before looks.js; switching theme reloads (M.set), so the right files are always in the next page. Works from file:// (plain tags, no fetch). */
  M.load = () => {
    const d = document, el = d.getElementById('theme-files'); if (!el) return;
    let map = {}; try { map = JSON.parse(el.textContent); } catch (e) { }
    (map[M.cur().id] || []).forEach(f => {
      if (d.readyState === 'loading') d.write('<script src="/web/js/' + f + '.js"><\/script>');
      else { const s = d.createElement('script'); s.src = '/web/js/' + f + '.js'; s.async = false; d.head.appendChild(s); }
    });
  };
  apply();
})();
