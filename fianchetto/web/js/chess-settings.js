// Chess board look and feel: size, board themes, piece sets, coordinates, highlights, motion and sound. Loaded before the board is built (play-chess-study.js).
// Settings live in localStorage key chset. Every Board registers itself here and redraws when a setting changes.
(() => {
  const KEY = 'chset';
  const DEF = { size: 0, maxsz: 92, theme: 'app', lightC: '#eeeed2', darkC: '#769656', tex: 'flat', frame: 'boxdark', radius: 10, grid: 0,
    pieces: 'fianchetto', pstate: '', reward: 0, lookFor: '', boardLock: 0, pw: '', pb: '', outline: 'auto', pscale: 100, pshadow: 1,
    coords: 'in', coordSize: 100, hl: 'yellow', dots: 'dot', legal: 1, check: 1, premove: 1, anim: 'normal', sound: 1, vol: 70 };
  const THEMES = [
    ['app', 'App colours', null, null], ['green', 'Classic green', '#eeeed2', '#769656'], ['wood', 'Tournament wood', '#f0d9b5', '#b58863'], ['walnut', 'Walnut', '#e6cfa6', '#8a5a34'],
    ['blue', 'Steel blue', '#dee3e6', '#8ca2ad'], ['ice', 'Ice', '#eaf4fb', '#7fa9c9'], ['purple', 'Amethyst', '#e9e1f3', '#8b78b8'], ['rose', 'Rose', '#f8e5ea', '#c97b8f'],
    ['coral', 'Coral', '#f7e7d8', '#d98259'], ['sand', 'Desert sand', '#f3e6c4', '#c4a15c'], ['forest', 'Forest', '#dde8cf', '#5d7f4b'], ['slate', 'Slate', '#d2d7df', '#5b6577'],
    ['mono', 'Newsprint', '#ffffff', '#9c9c9c'], ['contrast', 'High contrast', '#ffffff', '#4a4a4a'], ['midnight', 'Midnight', '#4d5578', '#222744'], ['neon', 'Neon grid', '#17263f', '#0b1426'],
    ['coffee', 'Coffee', '#dbc6a4', '#9a7650'], ['olive', 'Olive', '#e4e2c2', '#8f9459'], ['cherry', 'Cherry', '#f3dcdc', '#a65252'], ['teal', 'Teal', '#d8eef0', '#3f8c95'], ['navy', 'Navy and cream', '#efe6d2', '#3e5370'], ['marble', 'Grey marble', '#e4e4e4', '#a3a3a3'], ['orange', 'Tangerine', '#fce4b2', '#d08c3a'], ['mint', 'Mint', '#e6f2e6', '#7fb38f'], ['dragon', 'Dragon plum', '#d9cde0', '#5e4a72'], ['fgold', 'Fianchetto gold', '#f3ead8', '#c9a13c'], ['fchar', 'Fianchetto charcoal', '#f3ead8', '#4a4a50'], ['ftan', 'Fianchetto tan', '#e9dfc8', '#a8946a'], ['fnight', 'Fianchetto night', '#8f8468', '#2b2b30'],
    ['custom', 'Custom...', null, null]];
  const HL = { yellow: 'rgba(255,214,10,.42)', green: 'rgba(80,200,120,.45)', blue: 'rgba(79,168,255,.42)', orange: 'rgba(255,150,40,.5)', pink: 'rgba(255,105,180,.42)', purple: 'rgba(160,120,255,.45)', ember: 'rgba(255,106,61,.45)', off: 'transparent' };
  const SETS = [['fianchetto', 'Fianchetto', 'Classic shapes in our cream and charcoal (default, Leif Nov 8; made by tools/make-fianchetto-pieces.js)'], ['glyph', 'Classic glyphs', 'Typeset chess characters'], ['classic', 'Outlined', 'Clean drawn pieces with an outline'], ['flat', 'Flat', 'Soft modern silhouettes'], ['neon', 'Neon', 'Glowing outlines'], ['letters', 'Letters', 'Discs with K Q R B N P']];
  // picture sets: SVG files in web/pieces/<id>/ (wK.svg ... bP.svg). Licences and authors: docs/BEFORE-PUBLIC.md. Their colours are fixed; the colour pickers do not change them.
  const IMG = [['fianchetto', 'Fianchetto'], ['cburnett', 'Classic'], ['fantasy', 'Fantasy'], ['spatial', 'Spatial'], ['celtic', 'Celtic'], ['chessnut', 'Chessnut'], ['shapes', 'Shapes'], ['rhosgfx', 'Pixel'], ['papercut', 'Papercut'], ['totoy', 'Totoy'], ['firi', 'Firi'], ['kiwen-suwi', 'Kiwen-suwi'], ['shahi-ivory-brown', 'Shahi']];
  if (window.PieceSets && window.PieceSets.length) IMG.splice(0, IMG.length, ...window.PieceSets.map(s => [s.id, s.name]));   // the full list made by tools/piece-sets-index.js; the list above is the fallback
  const EXT = {}; (window.PieceSets || []).forEach(s => { if (s.ext) EXT[s.id] = s.ext; });   // 3D sets are PNG; the rest SVG
  const imgUrl = (S, k) => '/web/pieces/' + S + '/' + k + '.' + (EXT[S] || 'svg');
  IMG.forEach(s => { if (!SETS.some(x => x[0] === s[0])) SETS.push([s[0], s[1], 'Picture set (fixed colours)']); });   // fianchetto is listed first, above
  const SETD = { glyph: { pw: '#ffffff', pb: '#14161c' }, classic: { pw: '#fbfbfd', pb: '#2d2e38' }, flat: { pw: '#f4f4f7', pb: '#34353f' }, neon: { pw: '#5ff3ff', pb: '#ff6ad5' }, letters: { pw: '#f1f1f4', pb: '#30313b' } };
  IMG.forEach(s => { SETD[s[0]] = { pw: '#ffffff', pb: '#222222' }; });
  const LOOKS = [
    ['Fianchetto', 'The original look', { theme: 'app', pieces: 'fianchetto', tex: 'flat', frame: 'boxdark', coords: 'in' }],
    ['Dragon', 'Plum board, ember last move', { theme: 'dragon', pieces: 'classic', tex: 'soft', frame: 'thin', coords: 'in', hl: 'ember' }],
    ['Tournament', 'Warm wood, outlined pieces', { theme: 'wood', pieces: 'classic', tex: 'soft', frame: 'wood', coords: 'in', radius: 6 }],
    ['Classic green', 'The familiar online look', { theme: 'green', pieces: 'classic', tex: 'flat', frame: 'none', coords: 'in', radius: 8 }],
    ['Neon night', 'Glowing pieces on a dark grid', { theme: 'neon', pieces: 'neon', tex: 'flat', frame: 'glow', coords: 'in', grid: 1, hl: 'purple' }],
    ['Ice', 'Cool and flat', { theme: 'ice', pieces: 'flat', tex: 'soft', frame: 'thin', coords: 'out', hl: 'blue' }],
    ['Newsprint', 'Black and white like a book diagram', { theme: 'mono', pieces: 'classic', tex: 'flat', frame: 'thin', coords: 'out', hl: 'off', radius: 0, grid: 1 }],
    ['Midnight', 'Deep blues, flat pieces', { theme: 'midnight', pieces: 'flat', tex: 'soft', frame: 'thin', coords: 'in', hl: 'orange' }],
  ];
  // piece states earned on Your journey (staircase-ui.js army(): one tier per full army of 16). Drawn over any set: a filter, plus cracks for the first two. '' / Original = the set as made.
  const TIERS = [
    { name: 'Broken', f: 'grayscale(.75) sepia(.35) brightness(.78) contrast(.8)', crack: 2 }, { name: 'Worn', f: 'grayscale(.5) sepia(.18) brightness(.9) contrast(.88)', crack: 1 },
    { name: 'Restored', f: 'grayscale(.2) brightness(.97)' }, { name: 'Original', f: 'none' }, { name: 'Polished', f: 'contrast(1.08) saturate(1.15) drop-shadow(0 0 1.5px rgba(255,255,255,.8))' },
    { name: 'Gilded', f: 'sepia(.45) saturate(1.7) hue-rotate(-10deg) brightness(1.05) drop-shadow(0 0 2px var(--pglw,rgba(212,160,23,.8)))' },
    { name: 'Legendary', f: 'sepia(.6) saturate(2.2) hue-rotate(-10deg) brightness(1.1) contrast(1.05) drop-shadow(0 0 3px var(--pglw,rgba(212,160,23,.95)))', glow: 1 }];
  // cracks in a 45x45 box: white shows the piece, black cuts it away (an SVG mask; the board uses it as a CSS mask image)
  const crackMask = i => { const c = (TIERS[i] || {}).crack; if (!c) return '';
    return '<rect width="45" height="45" fill="white"/>' + (c > 1 ? '<path d="M22 3L19 12 24 17 20 25 25 31 22 42M24 17L31 21 36 19M20 25L13 28" fill="none" stroke="black" stroke-width="1.5" stroke-linejoin="bevel"/><path d="M32 0H45V13ZM0 37L9 45H0Z" fill="black"/>' : '') +
      '<path d="M14 14L20 19M27 29L33 25M17 35L23 37M29 9L31 14" fill="none" stroke="black" stroke-width=".8"/>'; };
  const crackUrl = i => 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45"><mask id="m">' + crackMask(i) + '</mask><rect width="45" height="45" mask="url(#m)"/></svg>') + '")';
  let cfg = Object.assign({}, DEF);
  try { cfg = Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
  const boards = new Set(); let st = null;

  /* ---------- piece drawing (original simple shapes) ---------- */
  const SV = {
    1: '<circle class="ps" cx="22.5" cy="13.5" r="5.2"/><path class="ps" d="M15.5 36C16 29 18.5 25 22.5 22.5 26.5 25 29 29 29.5 36Z"/><ellipse class="ps" cx="22.5" cy="21.5" rx="6.6" ry="2"/><path class="ps" d="M12 39.5C12 37 14 36 16 36H29C31 36 33 37 33 39.5Z"/>',
    2: '<path class="ps" d="M13 39.5C13 33 14 28.5 18 24.5 19.5 23 20.5 21.5 20 19.5 18 20.2 16.5 21.5 15 23.5L12.5 22C13.5 18 16 15.5 19 13.2L18.2 9.5 22.2 11.8C23.3 11.5 24.4 11.4 25.6 11.5 32 12 35 18 34.5 26 34.2 31 33.5 35 33 39.5Z"/><circle class="pd" cx="22.8" cy="16.8" r="1.25"/><circle class="pd" cx="14.7" cy="21.6" r=".85"/><path class="pl" d="M26 14.5C29 16 30.5 19 30.5 23"/>',
    3: '<circle class="ps" cx="22.5" cy="9" r="2.5"/><path class="ps" d="M22.5 12C28 15.5 29.5 20 27.5 24.5 26.5 26.5 24.5 27.5 22.5 27.5 20.5 27.5 18.5 26.5 17.5 24.5 15.5 20 17 15.5 22.5 12Z"/><path class="pl" d="M22.5 15.5V21M20 18.2H25"/><path class="ps" d="M16 28H29L30.5 31.5H14.5Z"/><path class="ps" d="M18.5 31.5H26.5L27.5 35H17.5Z"/><path class="ps" d="M12.5 39.5C12.5 37.5 14 35 16 35H29C31 35 32.5 37.5 32.5 39.5Z"/>',
    4: '<path class="ps" d="M13 10.5H17.2V13.5H20.6V10.5H24.4V13.5H27.8V10.5H32V17H13Z"/><path class="ps" d="M15.2 17H29.8L28.6 31H16.4Z"/><path class="ps" d="M13.5 31H31.5V35H13.5Z"/><path class="ps" d="M11.5 39.5C11.5 37.5 12.5 35 14 35H31C32.5 35 33.5 37.5 33.5 39.5Z"/>',
    5: '<path class="ps" d="M10.5 14L14 29H31L34.5 14 28.7 22 26.7 11 22.5 21 18.3 11 16.3 22Z"/><circle class="ps" cx="10.5" cy="12.5" r="2.2"/><circle class="ps" cx="16.3" cy="9" r="2.2"/><circle class="ps" cx="22.5" cy="7.8" r="2.2"/><circle class="ps" cx="28.7" cy="9" r="2.2"/><circle class="ps" cx="34.5" cy="12.5" r="2.2"/><path class="ps" d="M14 29H31V32.5H14Z"/><path class="ps" d="M16.5 32.5H28.5L30 36H15Z"/><path class="ps" d="M11.5 39.5C11.5 37.5 12.5 36 15 36H30C32.5 36 33.5 37.5 33.5 39.5Z"/>',
    6: '<path class="ps" d="M21 3.5H24V6.5H27V9.5H24V12.5H21V9.5H18V6.5H21Z"/><path class="ps" d="M22.5 14C30 14 33 19 32 24.5 31.5 27.5 30 29 29.5 31H15.5C15 29 13.5 27.5 13 24.5 12 19 15 14 22.5 14Z"/><path class="ps" d="M14 31H31V34H14Z"/><path class="ps" d="M11.5 39.5C11.5 37 13 34 15 34H30C32 34 33.5 37 33.5 39.5Z"/>',
  };
  const LET = { 1: 'P', 2: 'N', 3: 'B', 4: 'R', 5: 'Q', 6: 'K' }, GL = { 1: '♟︎', 2: '♞', 3: '♝', 4: '♜', 5: '♛', 6: '♚' };
  // the player's own sets (Piece maker, piece-maker-ui.js): ChessApp.store 'piece-mine', drawn only as <img src="data:..."> (an SVG's scripts run when put in the page, never in an img).
  // Not in SETS or IMG: bot-rewards.js picks bot looks by index in SETS. A set that is gone (deleted, other device) draws as fianchetto.
  let myC = null, myHook = 0;
  const myRefresh = () => { myC = null; redraw(); };
  const myAll = () => { const CA = window.ChessApp; if (!myHook && CA && CA.bus) { myHook = 1; myC = null; CA.bus.on('store:piece-mine', myRefresh); }
    if (myC) return myC; let L = []; try { L = CA && CA.store ? CA.store.get('piece-mine', []) : JSON.parse(localStorage.getItem('oa_piece-mine') || '[]'); } catch (e) { } if (!Array.isArray(L)) L = [];
    const u = {}, K = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP', 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP'];
    L.forEach(s => { if (s && s.svgs && K.every(k => typeof s.svgs[k] === 'string')) { u[s.id] = {}; K.forEach(k => { const v = s.svgs[k]; u[s.id][k] = /^data:image\/(png|webp);base64,[A-Za-z0-9+/]+=*$/.test(v) ? v : 'data:image/svg+xml,' + encodeURIComponent(v); }); } });
    return myC = { L, u }; };
  addEventListener('storage', e => { if (!e.key || e.key === 'oa_piece-mine') myRefresh(); });   // saved in another tab
  const myId = S => /^my-/.test(S) && !myAll().u[S] ? 'fianchetto' : S;
  const html = (p, set) => {
    const t = Math.abs(p), c = p > 0 ? 'w' : 'b', S = myId(set || cfg.pieces);
    if (/^my-/.test(S)) return '<span class="pc ' + c + ' svg img"><img src="' + myAll().u[S][c + LET[t]] + '" alt="" draggable="false"></span>';
    if (IMG.some(s => s[0] === S)) return '<span class="pc ' + c + ' svg img"><img src="' + imgUrl(S, c + LET[t]) + '" alt="" draggable="false" onerror="ChessSet.miss(this,' + p + ')"></span>';   // a file that cannot load (offline, not saved): drawn piece instead
    if (S === 'glyph') return '<span class="pc ' + c + '">' + GL[t] + '</span>';
    if (S === 'letters') return '<span class="pc ' + c + ' svg letters"><svg viewBox="0 0 45 45"><circle class="ps" cx="22.5" cy="22.5" r="17.5"/><text class="pt" x="22.5" y="29.5" text-anchor="middle">' + LET[t] + '</text></svg></span>';
    return '<span class="pc ' + c + ' svg ' + S + '"><svg viewBox="0 0 45 45">' + SV[t] + '</svg></span>';
  };

  /* ---------- the style sheet ---------- */
  const th = () => THEMES.find(x => x[0] === cfg.theme) || THEMES[0];
  const css = () => {
    const D = SETD[cfg.pieces] || SETD.glyph, pw = cfg.pw || D.pw, pb = cfg.pb || D.pb, o = [], R = ':root';
    const sz = cfg.size ? 'min(' + cfg.size + 'px,calc((100vw - 44px)/8))' : 'clamp(34px,min(calc((100vw - clamp(24px,7.5vw,56px))/8),calc((100vh - 280px)/8)),' + cfg.maxsz + 'px)';
    const kw = cfg.outline === 'none' ? 0 : cfg.outline === 'bold' ? 2.6 : 1.6;
    const t = th(); let L = t[2], Dk = t[3]; if (cfg.theme === 'custom') { L = cfg.lightC; Dk = cfg.darkC; }
    const v = ['--csz:' + sz, '--cps:' + cfg.pscale / 100, '--pw:' + pw, '--pb:' + pb, '--pkw:' + kw, '--cbr:' + cfg.radius + 'px', '--hlast:' + (HL[cfg.hl] || HL.yellow), '--cco:' + cfg.coordSize / 100];
    if (L && Dk) v.push('--sqL:' + L, '--sqD:' + Dk);
    { const lu = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }; const cl = L, cd = Dk; if (/^#[0-9a-f]{6}$/i.test(cl) && /^#[0-9a-f]{6}$/i.test(cd)) v.push('--coL:' + (lu(cl) > .179 ? '#000' : '#fff'), '--coD:' + (lu(cd) > .179 ? '#000' : '#fff')); }   // coordinates: black or white by each square's own lightness, so they read on every board colour (app colours: LOOKS.applyTheme sets them)
    o.push('html:root{' + v.join(';') + '}');
    o.push('.acb{--sz:min(var(--csz,56px),var(--fit,9999px));border-radius:var(--cbr,10px)}');
    o.push('.acb .pc.w{--pf:var(--pw);--pk:color-mix(in srgb,var(--pw) 18%,#000)}.acb .pc.b{--pf:var(--pb);--pk:color-mix(in srgb,var(--pb) 30%,#fff)}');
    o.push('.acb .pc:not(.svg){font-size:calc(var(--sz)*.82*var(--cps,1));color:var(--pf);-webkit-text-stroke:calc(var(--pkw,1.6)*.55px) var(--pk)}');
    o.push('.acb .pc.svg{width:calc(var(--sz)*.94*var(--cps,1));height:calc(var(--sz)*.94*var(--cps,1));display:block;font-size:0}.acb .pc.svg svg{width:100%;height:100%;overflow:visible;display:block}');
    o.push('.acb .pc.svg .ps{fill:var(--pf);stroke:var(--pk);stroke-width:var(--pkw,1.6);stroke-linejoin:round;stroke-linecap:round}.acb .pc.svg .pd{fill:var(--pk);stroke:none}.acb .pc.svg .pl{fill:none;stroke:var(--pk);stroke-width:1.4;stroke-linecap:round}.acb .pc.svg .pt{fill:var(--pk);stroke:none;font:700 21px Georgia,serif}');
    o.push('.acb .pc.flat .ps{stroke:none}.acb .pc.flat svg{filter:drop-shadow(0 1.5px 1.5px rgba(0,0,0,.4))}.acb .pc.flat .pd{fill:color-mix(in srgb,var(--pf) 30%,#000)}.acb .pc.flat.b .pd{fill:color-mix(in srgb,var(--pf) 30%,#fff)}.acb .pc.flat .pl{stroke:color-mix(in srgb,var(--pf) 40%,#000)}.acb .pc.flat.b .pl{stroke:color-mix(in srgb,var(--pf) 40%,#fff)}');
    o.push('.acb .pc.neon .ps{fill:var(--pf);fill-opacity:.16;stroke:var(--pf);stroke-width:2.2}.acb .pc.neon .pd{fill:var(--pf)}.acb .pc.neon .pl{stroke:var(--pf)}.acb .pc.neon svg{filter:drop-shadow(0 0 3px var(--pf)) drop-shadow(0 0 7px var(--pf))}');
    o.push('.acb .pc.letters .ps{stroke-width:var(--pkw,1.6)}');
    o.push('.acb .pc.img img{width:100%;height:100%;display:block;pointer-events:none;user-select:none}');
    /* piece states: .pst-N in the journey army; on every board once one is chosen */
    TIERS.forEach((t, i) => { o.push('.pst-' + i + '{filter:' + t.f + '}'); if (t.glow) o.push('html.mo .pst-' + i + '{animation:pst-glow 2.4s ease-in-out infinite alternate}'); });
    o.push('@keyframes pst-glow{from{filter:' + TIERS[6].f + '}to{filter:' + TIERS[6].f.replace('3px', '6px') + ' brightness(1.12)}}');
    const ps = TIERS[cfg.pstate];
    const on = ps && cfg.pstate !== '';
    if (on) { o.push(':root .acb .pc.pc{filter:' + ps.f + '}'); /* beats the looks' own piece shadow on .acb .pc */ if (ps.glow) o.push('html.mo .acb .pc.pc{animation:pst-glow 2.4s ease-in-out infinite alternate}'); if (ps.crack) o.push('.acb .pc{-webkit-mask:' + crackUrl(+cfg.pstate) + ' center/100% 100% no-repeat;mask:' + crackUrl(+cfg.pstate) + ' center/100% 100% no-repeat}'); }
    if (!cfg.pshadow) o.push(on ? '.acb .pc svg{filter:none!important}' : '.acb .pc,.acb .pc svg{filter:none!important}');   // a piece state keeps its own filter
    /* highlights */
    o.push('.acb .chs.last::after{background:var(--hlast)}');
    if (!cfg.legal) o.push('.acb .bdot,.acb .bring{display:none}');
    if (cfg.dots === 'ring') o.push('.acb .bdot{width:70%;height:70%;background:transparent;border:5px solid rgba(20,30,20,.3)}');
    if (cfg.dots === 'square') o.push('.acb .bdot,.acb .bring{inset:0;width:auto;height:auto;border-radius:0;border:0;background:rgba(20,30,20,.22)!important;position:absolute}.acb .bring{inset:0}');
    if (cfg.dots === 'big') o.push('.acb .bdot{width:44%;height:44%;background:rgba(20,30,20,.3)}');
    if (!cfg.check) o.push('.acb .chs.chk{box-shadow:none}');
    /* board surface */
    const T = { soft: 'linear-gradient(rgba(255,255,255,.14),rgba(0,0,0,.08))', grain: 'radial-gradient(rgba(0,0,0,.07) 1px,transparent 1.2px)', wood: 'repeating-linear-gradient(90deg,rgba(0,0,0,.05) 0 2px,transparent 2px 9px),linear-gradient(rgba(255,255,255,.1),rgba(0,0,0,.06))' }[cfg.tex];
    if (T) o.push('.acb .chs.l,.acb .chs.d{background-image:' + T + (cfg.tex === 'grain' ? ';background-size:4px 4px' : '') + '}');
    if (cfg.grid) o.push('.acb .chs{box-shadow:inset 0 0 0 .5px rgba(0,0,0,.28)}');
    const F = { none: '0 0 0 0 transparent', thin: '0 0 0 2px var(--line)', thick: '0 0 0 8px var(--panel2)', box: '0 0 0 10px #8a8478,0 0 0 11px #6e6a60', boxdark: '0 0 0 10px #2b2b30,0 0 0 11px #1f1f23', wood: '0 0 0 9px #6b4a2b,0 0 0 11px #3d2a18', glow: '0 0 0 2px var(--acc),0 0 22px color-mix(in srgb,var(--acc) 60%,transparent)' }[cfg.frame];
    const fw = { none: 0, thin: 2, thick: 8, box: 11, boxdark: 11, wood: 11, glow: 2 }[cfg.frame];
    o.push('.acb{border:0!important;box-shadow:' + F + ',0 12px 30px rgba(0,0,0,.35)!important}.acbw{--fw:' + fw + 'px}');
    /* coordinates */
    o.push('.acbw{--sz:min(var(--csz,56px),var(--fit,9999px));display:grid;grid-template-columns:auto auto;grid-template-rows:auto auto;width:max-content;margin:' + (/^(wood|box|boxdark)$/.test(cfg.frame) ? 12 : 4) + 'px}.acbw .acb{grid-column:2;grid-row:1}.acbw .ranks,.acbw .files{display:none;color:var(--mute);font-weight:600;font-size:calc(var(--sz)*.2*var(--cco,1))}');
    o.push('.acbw[data-co=out] .ranks{display:grid;grid-column:1;grid-row:1;grid-template-rows:repeat(8,var(--sz));align-items:center;justify-items:center;padding-right:calc(var(--fw) + 5px);min-width:calc(var(--sz)*.4)}.acbw[data-co=out] .files{display:grid;grid-column:2;grid-row:2;grid-template-columns:repeat(8,var(--sz));justify-items:center;padding-top:calc(var(--fw) + 3px)}');
    o.push('.acb .co{position:absolute;font-weight:700;line-height:1;pointer-events:none;z-index:1;font-size:calc(var(--sz)*.19*var(--cco,1));}.acb .co.r{top:6%;left:7%}.acb .co.f{bottom:5%;right:7%}.acb .chs.l .co{color:var(--coL,var(--sqD))}.acb .chs.d .co{color:var(--coD,var(--sqL))}');
    /* Settings > Board in a narrow window (a rail layout at 600 px, content about 520): the preview column took its full width and squeezed the cards to 120 px; it stays beside them but at under half the row, with the preview board scaled to it (ui2.css makes .acw the container) */
    o.push('@media(min-width:600px) and (max-width:1699px){@container (max-width:760px){.acw:has(>#sbcol)>#sbcol{flex:0 1 46cqw;max-width:46cqw;min-width:0}.acw:has(>#sbcol) :is(.acbw,.acb){--sz:min(var(--csz,56px),var(--fit,9999px),max(24px,calc((46cqw - 16px)/8)))}}}');
    return o.join('\n');
  };
  // Army reward (Leif, Nov 9): finishing the Original army (the 4th) unlocks a special board and a capture effect. Gold in every look but Dragon, fire in Dragon. rwPrev = try it before it is earned (this page load only).
  let rwPrev = 0; const rewardOn = () => !!(cfg.reward || rwPrev);
  const rewardPreview = v => { rwPrev = v ? 1 : 0; apply(); };
  // capFx(board, sq): the effect over the square where a piece was just taken. Fixed to the screen, because the board redraws under it; gone after 1 s. Motion only (html.mo).
  const capFx = (b, sq) => { try { const r = document.documentElement; if (!rewardOn() || !r.classList.contains('mo') || !b || !b.el) return; const cell = b.el.querySelectorAll('.chs')[b.flipped ? 63 - sq : sq]; if (!cell) return; const q = cell.getBoundingClientRect(), e = document.createElement('div');
    e.className = 'rwfx ' + (r.dataset.look === 'dragon' ? 'fire' : 'gold'); e.style.cssText = 'left:' + q.left + 'px;top:' + q.top + 'px;width:' + q.width + 'px;height:' + q.height + 'px'; e.innerHTML = '<i></i><i></i><i></i><i></i><b></b>'; document.body.appendChild(e); setTimeout(() => e.remove(), 1000); } catch (e) { } };
  const apply = () => {
    if (!st) { st = document.createElement('style'); st.id = 'chset-css'; document.head.appendChild(st); }
    st.textContent = css(); const r = document.documentElement; r.dataset.cps = cfg.pshadow ? 'on' : 'off'; if (r.classList) r.classList.toggle('rwd', rewardOn());   // the army reward board (ui2.css .rwd rules)
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { } };
  const redraw = () => boards.forEach(b => { try { b.draw(); } catch (e) { } });
  const evb = (k, v) => { try { window.ChessAch && ChessAch.event('boardset', { k, v }); } catch (e) { } };
  const set = (k, v) => { cfg[k] = v; save(); apply(); redraw(); evb(k, v); };
  const setMany = o => { Object.assign(cfg, o); save(); apply(); redraw(); for (const k in o) evb(k, o[k]); };
  const look = o => { const keep = { sound: cfg.sound, vol: cfg.vol, anim: cfg.anim, size: cfg.size, maxsz: cfg.maxsz, pstate: cfg.pstate, reward: cfg.reward, lookFor: cfg.lookFor, boardLock: cfg.boardLock }; cfg = Object.assign({}, DEF, keep, o); save(); apply(); redraw(); };
  const reset = () => { cfg = Object.assign({}, DEF); save(); apply(); redraw(); };

  /* ---------- coordinates (called by Board.draw) ---------- */
  const labels = flipped => { const f = [], r = []; for (let i = 0; i < 8; i++) { f.push('abcdefgh'[flipped ? 7 - i : i]); r.push(flipped ? i + 1 : 8 - i); } return { f, r }; };

  /* ---------- sound: the voices live in sfx.js; this only applies the board's own on/off and volume ---------- */
  const sound = (kind, opp) => { if (!cfg.sound) return; try { if (typeof A !== 'undefined' && A.sfx) A.sfx.chess(kind, !!opp, cfg.vol / 100); } catch (e) { } };
  const animMs = () => ({ off: 0, fast: 120, normal: 240, slow: 440 }[cfg.anim] || 0);

  // every board shrinks to fit from its top down to the bottom of the visible area (board and instructions on one screen); --csz stays the upper limit
  const scrollerOf = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if (o === 'auto' || o === 'scroll') return p; } return null; };
  const floats = (e, b) => { for (let x = e; x && !x.contains(b); x = x.parentElement) { const p = getComputedStyle(x).position; if (p === 'fixed' || p === 'sticky') return true; } return false; };   // a bar laid over the page, not page content
  let fitQ = 0;
  const fitAll = () => {
    fitQ = 0;
    document.querySelectorAll('.acb').forEach(b => {
      const w = b.closest('.acbw') || b; if (!b.offsetParent || w.closest('.bkp')) return;
      const s = scrollerOf(w), sr = s ? s.getBoundingClientRect() : { top: 0, bottom: innerHeight }, br = b.getBoundingClientRect();
      const below = Math.max(0, w.getBoundingClientRect().bottom - br.bottom) + 10, top = br.top + (s ? s.scrollTop : 0);
      let bot = Math.min(sr.bottom, innerHeight) - 1; const x = br.left + br.width / 2;
      for (let k = 0; k < 50 && bot > br.top; k++, bot -= 8) { const e = document.elementFromPoint(x, bot); if (!e || !floats(e, b)) break; }   // step up past bars floating over the bottom
      const full = Math.floor((Math.min(sr.bottom, innerHeight) - Math.max(0, sr.top) - below - 16) / 8);   // Leif Nov 6: one big board, never a small second board
      const v = Math.max(24, full, Math.floor((bot - top - below - 6) / 8)) + 'px';
      if (w.style.getPropertyValue('--fit') !== v) w.style.setProperty('--fit', v);
    });
  };
  const fitSoon = () => { if (!fitQ) fitQ = requestAnimationFrame(fitAll); };
  addEventListener('resize', fitSoon);
  new MutationObserver(fitSoon).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  window.ChessSet = { rewardOn, rewardPreview, capFx, cfg: () => cfg, DEF, THEMES, HL, SETS, SETD, LOOKS, set, setMany, look, reset, apply, html, labels, sound, animMs, boards, GL, SV, TIERS, crackMask, fitAll, src: (t, white) => { const S = myId(cfg.pieces); return /^my-/.test(S) ? myAll().u[S][(white ? 'w' : 'b') + LET[t]] : IMG.some(s => s[0] === S) ? imgUrl(S, (white ? 'w' : 'b') + LET[t]) : null; },
    miss: (img, p) => { img.onerror = null; const s = img.parentNode, d = document.createElement('div'); if (!s) return; d.innerHTML = html(p, 'classic'); s.className = d.firstChild.className; s.innerHTML = d.firstChild.innerHTML; },   // the drawn 'classic' shape in the same span, once   // src(type 1-6, white): the picture of the player's set, null for drawn sets
    mine: () => myAll().L, mineRefresh: myRefresh,
   
    exportJson: () => JSON.stringify(cfg), importJson: s => { const j = JSON.parse(s), n = {}; for (const k in DEF) if (k in j && typeof j[k] === typeof DEF[k]) n[k] = j[k]; cfg = Object.assign({}, DEF, n); save(); apply(); redraw(); } };
  // the board follows the app look (Leif, Nov 9): a new app look brings its own board, unless the board is locked (the lock beside Apply in the look picker, looks.js)
  const FOR = { fianchetto: 'Fianchetto', dragon: 'Dragon', classic: 'Classic green', moundshroud: 'Midnight', webtheme1: 'Classic green', webtheme2: 'Newsprint' };
  const follow = lk => { const P = LOOKS.find(x => x[0] === FOR[lk]); if (!P || cfg.boardLock || cfg.lookFor === lk) return false; look(P[2]); cfg.lookFor = lk; save(); return true; };
  window.ChessSet.follow = follow; window.ChessSet.FOR = FOR;
  // in our two layouts the board follows the logo: the layout may be locked while the logo switches (looks-data.js locks)
  const lookKey = () => { const lk = document.documentElement.dataset.look, G = window.LOOKS; try { if ((lk === 'fianchetto' || lk === 'dragon') && G && G.OWN && G.logoId) return G.OWN[G.logoId()] || lk; } catch (e) { } return lk; };
  follow(lookKey());
  apply();
})();
