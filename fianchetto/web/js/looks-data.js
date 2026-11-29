// The list of looks. Loaded in <head> so the saved look is applied before anything is drawn.
//
// LAYOUT = page structure (menu, header, how the tabs are grouped). Each one lives in web/layouts/<id>/ (layout.css + layout.js).
// THEME  = colours, an optional background image and the board colours. Works with any layout.
// GROUPS = how the chess tabs are grouped in the menu (used by every layout except 'moundshroud').
//
// To add a layout: make web/layouts/<id>/layout.css and layout.js (see classic/layout.js), then add one line to LAYOUTS below.
// To add a theme:  add one entry to THEMES below. 'image' is any CSS background-image value, e.g. "url(/web/themes/images/my.jpg)".
(function () {
  var LOOKS = window.LOOKS = { impl: {} };

  LOOKS.layouts = [
    { id: 'fianchetto', name: 'Fianchetto', desc: 'Our own look, made from the logo: charcoal with a little cream, gold on the next step.', defaultTheme: 'fianchetto' },
    { id: 'dragon', name: 'Dragon', desc: 'The dragon logo look: plum, a little light, peach on the next step.', defaultTheme: 'dragon', hidden: true },
    { id: 'classic', name: 'Classic', desc: 'Plain and simple. A grouped menu, no emojis, no decoration.', defaultTheme: 'plain', noImage: true },
    { id: 'moundshroud', name: 'Moundshroud', desc: 'The original look from the app, with every tab in one row.', defaultTheme: 'midnight' },
    { id: 'webtheme1', name: 'Webtheme 1', desc: 'Side menu, the board in the middle, game panel on the right.', defaultTheme: 'greenboard' },
    { id: 'webtheme2', name: 'Webtheme 2', desc: 'Slim top bar with drop-down menus. Flat and light.', defaultTheme: 'paper' },
    { id: 'toprail', name: 'Top rail', desc: 'One slim top bar with the sections; the pages of the open section in a strip under it.', defaultTheme: 'slate' },
    { id: 'leftrail', name: 'Left rail', desc: 'A narrow icon rail on the left; the pages of the open section in a strip above the content.', defaultTheme: 'ocean' }
  ];

  // [id, label] pairs are chess tabs inside the chess page. 'library' is the separate Library page.
  LOOKS.groups = [
    { id: 'home', label: 'Home', tabs: [['home', 'Home']] },
    { id: 'play', label: 'Play', tabs: [['online', 'Online'], ['play', 'Bots']] },
    { id: 'ways', label: 'Ways to play', tabs: [['ways', 'Overview'], ['skills', 'Skills'], ['career', 'Career'], ['story', 'Story']] },
    { id: 'puzzles', label: 'Puzzles', tabs: [['smart', 'Smart puzzles'], ['puzzles', 'Puzzles and rush'], ['psets', 'Puzzle sets']] },   // Smart puzzles is the main format (Leif, Nov 18); normal puzzles and Rush share one page, sets last
    { id: 'learn', label: 'Learn', tabs: [['courses', 'Courses'], ['basics', 'Board basics'], ['gameshub', 'Games'], ['coach', 'Coach'], ['trainer', 'Training plan'], ['history', 'History'], ['glossary', 'Glossary']] },
    { id: 'analyze', label: 'Analysis', tabs: [['analysis', 'Analysis']] },
    { id: 'library', label: 'Library', page: 'library', tabs: [['library', 'Chess books']] },
    { id: 'me', label: 'Me', tabs: [['profile', 'Profile'], ['mygames', 'My games'], ['research', 'Player research'], ['trophies', 'Trophies'], ['settings', 'Settings']] }
  ];
  // menu entries that have a row of sub-tabs inside the page
  LOOKS.subs = {
    courses: [['courses', 'Courses'], ['openings', 'Openings'], ['endgames', 'Endgames']],
    analysis: [['analysis', 'Analysis'], ['explorer', 'Explorer']],
    puzzles: [['puzzles', 'Puzzles'], ['rush', 'Puzzle rush']]
  };
  LOOKS.parent = {};   // sub-tab id -> menu entry it belongs to
  Object.keys(LOOKS.subs).forEach(function (k) { LOOKS.subs[k].forEach(function (t) { LOOKS.parent[t[0]] = k; }); });
  LOOKS.parent.boardsense = 'gameshub'; LOOKS.parent.minis = 'basics'; LOOKS.parent.games = 'history';   // old tabs now live inside Games, Board basics and History
  LOOKS.parent.glossary = 'history';   // Glossary row in Learn: has no tab of its own, opens History on its Glossary part (ChessHistory.openGlossary)
  // Glossary has no tab: wrap ChessUI.show once it exists (now, at load, and for 10 s after, in case it is set or replaced late)
  LOOKS.hookGlossary = function () { var U = window.ChessUI; if (!U || !U.show || U.show._gl) return; var s = U.show; U.show = function (t) { if (t === 'glossary' && window.ChessHistory) return window.ChessHistory.openGlossary(); return s.apply(this, arguments); }; U.show._gl = 1; };
  LOOKS.hookGlossary(); if (window.addEventListener) window.addEventListener('load', LOOKS.hookGlossary); if (window.setInterval) { var gn = 0, gt = setInterval(function () { LOOKS.hookGlossary(); if (++gn > 20) clearInterval(gt); }, 500); if (gt && gt.unref) gt.unref(); }
  LOOKS.parent.instructor = 'home'; LOOKS.parent.daily = 'play'; LOOKS.parent.tourney = 'play';   // Daily game and Tournament are modes inside Play bots (the menu keeps Play highlighted)
  // 'soon' groups are hidden until their page exists
  LOOKS.groups = LOOKS.groups.filter(function (g) { return !g.soon; });
  // Worlds pack (Leif, Nov 8): the worlds (RPG, School, Café, Career, Night Express) and Story mode come later as a free update. Off = their files never load (app-mode.js) and every way in is hidden.
  // Saved in 'oa_worldspack' ('1'/'0'). Unset: on only for an install that already entered a world ('oa_appmode' exists), so testers keep theirs; a new install starts without it.
  LOOKS.packTabs = ['career', 'story'];
  LOOKS.worldsPack = function () { try { var v = localStorage.getItem('oa_worldspack'); return v !== null ? v === '1' : localStorage.getItem('oa_appmode') !== null; } catch (e) { return false; } };
  if (!LOOKS.worldsPack()) LOOKS.groups.forEach(function (g) { g.tabs = g.tabs.filter(function (t) { return LOOKS.packTabs.indexOf(t[0]) < 0; }); });

  // small line icons for the menus that use them (24x24 grid)
  LOOKS.icons = {
    home: '<path d="M4 11l8-7 8 7M6 10v10h12V10"/>',
    play: '<path d="M7 5l12 7-12 7z"/>',
    ways: '<path d="M8 4h8v5a4 4 0 01-8 0zM8 6H4v2a3 3 0 003 3M16 6h4v2a3 3 0 01-3 3M12 13v4M8 20h8"/>',
    learn: '<path d="M4 5h6a2 2 0 012 2v12a2 2 0 00-2-2H4zM20 5h-6a2 2 0 00-2 2v12a2 2 0 012-2h6z"/>',
    puzzles: '<path d="M5 5h5v2a2 2 0 004 0V5h5v5h-2a2 2 0 000 4h2v5H5z"/>',
    analyze: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="M15 15l5 5"/>',
    library: '<path d="M5 4v16M10 4v16M15 6l4 14"/>',
    me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.5 3.5-7 8-7s8 2.5 8 7"/>'
  };

  // colours: bg page, panel cards, panel2 raised bits, line borders, text, mute secondary text, acc main accent, acc2 second accent, user chat bubble,
  //          ok good, bad error, warn caution, onacc text on accent, sqL/sqD light and dark board squares
  function T(id, name, v, image) { LOOKS.themes.push({ id: id, name: name, vars: v, image: image || '' }); }
  LOOKS.themes = [];
  T('fianchetto', 'Fianchetto', { bg: '#232327', panel: '#2b2b30', panel2: '#35353b', line: '#45454c', text: '#f3ead8', mute: '#b3ab9a', acc: '#d4a017', acc2: '#e2b53a', user: '#3b3528', ok: '#8fcf6e', bad: '#ec7f76', warn: '#e9b44c', onacc: '#2b2b30', sqL: '#f3ead8', sqD: '#8c7a5c' },   // the X4 logo: charcoal base; cream areas and gold-only-for-actions live in style.css (html[data-theme=fianchetto])
    'linear-gradient(135deg,#26262b 0%,#232327 60%,#211f1c 100%)');
  T('dragon', 'Dragon', { bg: '#1d1624', panel: '#261d2f', panel2: '#30243b', line: '#45365a', text: '#efe8f2', mute: '#a89cb2', acc: '#ffb38a', acc2: '#c86bff', user: '#3a2a3e', ok: '#7fc97a', bad: '#ff6b5a', warn: '#ffc266', onacc: '#1d1020', sqL: '#d9cde0', sqD: '#5e4a72' },
    'radial-gradient(900px 500px at 85% -10%,#3a2450,transparent 60%),linear-gradient(135deg,#1d1624,#151019)');
  LOOKS.themes[LOOKS.themes.length - 1].hidden = true;   // shown only after the dragon logo was used once (right-click the logo)
  T('plain', 'Plain', { bg: '#f2f2f2', panel: '#ffffff', panel2: '#ececec', line: '#c9c9c9', text: '#1a1a1a', mute: '#666666', acc: '#2b5fb4', acc2: '#2b5fb4', user: '#dfe8f7', ok: '#2d7931', bad: '#c62828', warn: '#995b00', onacc: '#ffffff', sqL: '#f0d9b5', sqD: '#b58863' });
  T('greenboard', 'Green board', { bg: '#312e2b', panel: '#262421', panel2: '#2f2c29', line: '#44403b', text: '#f1efe9', mute: '#a8a39a', acc: '#81b64c', acc2: '#a3d160', user: '#3b4a2c', ok: '#81b64c', bad: '#e67570', warn: '#e6a23c', onacc: '#10140a', sqL: '#eeeed2', sqD: '#769656' });
  T('wood', 'Walnut', { bg: '#2a2018', panel: '#352a20', panel2: '#413427', line: '#58452f', text: '#f4ead8', mute: '#b8a68a', acc: '#d9a441', acc2: '#f0c36a', user: '#4a3a24', ok: '#9fcf6a', bad: '#e78573', warn: '#e9b44c', onacc: '#241a0c', sqL: '#f0d9b5', sqD: '#b58863' },
    'repeating-linear-gradient(92deg,rgba(255,255,255,.025) 0 2px,rgba(0,0,0,.05) 2px 5px),repeating-linear-gradient(88deg,rgba(0,0,0,.06) 0 11px,rgba(255,255,255,.02) 11px 23px)');
  T('midnight', 'Midnight', { bg: '#0e1016', panel: '#161923', panel2: '#1d212e', line: '#2a3042', text: '#eceef5', mute: '#9aa3ba', acc: '#8b7cff', acc2: '#46d7c8', user: '#2b2f55', ok: '#5ee6a8', bad: '#ff6b81', warn: '#ffc266', onacc: '#0a0c12', sqL: '#dee3e6', sqD: '#8ca2ad' },
    'radial-gradient(1.5px 1.5px at 12% 18%,#fff8,transparent),radial-gradient(1.5px 1.5px at 64% 32%,#fff6,transparent),radial-gradient(1px 1px at 82% 74%,#fff7,transparent),radial-gradient(1px 1px at 30% 80%,#fff5,transparent),radial-gradient(900px 500px at 85% -10%,#241f4d,transparent 60%)');
  T('coffeehouse', 'Coffeehouse', { bg: '#2a1a0e', panel: '#3b2616', panel2: '#4a301b', line: '#6b4423', text: '#f3e6d0', mute: '#bfa583', acc: '#ce934e', acc2: '#e8c58a', user: '#5a3a20', ok: '#9fcf6a', bad: '#e78573', warn: '#e9b44c', onacc: '#2a1a0e', sqL: '#ecd5ae', sqD: '#a9703a' });
  T('paper', 'Paper', { bg: '#ebe8e1', panel: '#ffffff', panel2: '#f4f2ed', line: '#d3cfc5', text: '#262626', mute: '#696760', acc: '#36743f', acc2: '#3d7345', user: '#e3efe5', ok: '#2b762f', bad: '#bc382a', warn: '#8d5d0a', onacc: '#ffffff', sqL: '#f0d9b5', sqD: '#b58863' });
  T('slate', 'Slate', { bg: '#1e2328', panel: '#272d33', panel2: '#30373e', line: '#434c55', text: '#e6e9ec', mute: '#9aa4ad', acc: '#7aa2f7', acc2: '#9ec1ff', user: '#33445f', ok: '#8ccf7e', bad: '#f17c83', warn: '#e5c07b', onacc: '#0d1320', sqL: '#e1e4e8', sqD: '#7b8794' });
  T('ocean', 'Ocean', { bg: '#0a232d', panel: '#10323f', panel2: '#163e4d', line: '#25596b', text: '#e6f4f6', mute: '#b2d3db', acc: '#38c6c0', acc2: '#6fe0da', user: '#1c4c5a', ok: '#6fdc9a', bad: '#ff7b7b', warn: '#ffc46b', onacc: '#04181d', sqL: '#e6f1f2', sqD: '#4f8a96' },
    'radial-gradient(1200px 500px at 20% 110%,#0f4a5c,transparent 65%),radial-gradient(900px 400px at 90% -10%,#0d4658,transparent 60%),repeating-linear-gradient(0deg,rgba(255,255,255,.015) 0 3px,transparent 3px 9px)');
  T('forest', 'Forest', { bg: '#101c14', panel: '#17271c', panel2: '#1e3224', line: '#2f4a38', text: '#e8f2ea', mute: '#93ad9a', acc: '#8bd17c', acc2: '#b7e6a8', user: '#25402c', ok: '#8bd17c', bad: '#f07f6f', warn: '#e6c05c', onacc: '#0a1a0f', sqL: '#e8ecd0', sqD: '#6f8f55' },
    'radial-gradient(800px 500px at 10% 0%,#1d3a26,transparent 60%),radial-gradient(700px 500px at 100% 100%,#183222,transparent 60%)');
  T('sunset', 'Sunset', { bg: '#241030', panel: '#331845', panel2: '#411f56', line: '#5e3478', text: '#fbeef0', mute: '#cfb0c4', acc: '#ff9f5a', acc2: '#ffc08a', user: '#5a2a5e', ok: '#8be3a5', bad: '#ff7e8a', warn: '#ffd166', onacc: '#2a1208', sqL: '#f7e7d8', sqD: '#d98259' },
    'linear-gradient(160deg,#2a1233 0%,#4b1c47 45%,#64233f 100%)');
  // From the Moundshroud app (Leif, Nov 9): its colour themes we did not have yet.
  T('aurora', 'Aurora', { bg: '#06121a', panel: '#0d1c26', panel2: '#12273a', line: '#1d3a4d', text: '#e8f6f4', mute: '#8fb3b8', acc: '#3ee0b0', acc2: '#7a8bff', user: '#13404a', ok: '#5ee6a8', bad: '#ff7b8f', warn: '#ffd27a', onacc: '#04221a', sqL: '#b6dfd3', sqD: '#3d8a85' },
    'radial-gradient(40% 35% at 25% 30%,rgba(62,224,176,.22),transparent 70%),radial-gradient(35% 40% at 75% 25%,rgba(122,139,255,.22),transparent 70%)');
  T('nebula', 'Nebula', { bg: '#05030f', panel: '#0f0b22', panel2: '#17113a', line: '#2a2160', text: '#f1ecff', mute: '#a79fd0', acc: '#a78bfa', acc2: '#f472b6', user: '#2f2370', ok: '#6ee7b7', bad: '#fb7185', warn: '#fcd34d', onacc: '#150a33', sqL: '#cbbff5', sqD: '#6a54b8' },
    'radial-gradient(900px 500px at 20% 0%,#1b1250 0%,transparent 60%),radial-gradient(800px 500px at 90% 100%,#3a0f48 0%,transparent 60%)');
  T('cyber', 'Neon City', { bg: '#07050f', panel: '#0d0a1c', panel2: '#150f2b', line: '#3a1a5c', text: '#f4eaff', mute: '#a98fd0', acc: '#ff2bd6', acc2: '#00f0ff', user: '#3a1260', ok: '#39ffb0', bad: '#ff3d71', warn: '#ffe14a', onacc: '#12001a', sqL: '#d7b8ee', sqD: '#7a2e9c' },
    'repeating-linear-gradient(rgba(255,43,214,.06) 0 1px,transparent 1px 38px),repeating-linear-gradient(90deg,rgba(0,240,255,.05) 0 1px,transparent 1px 38px),radial-gradient(900px 500px at 80% -10%,#3a0f55,transparent 60%)');
  T('terminal', 'Terminal', { bg: '#020a04', panel: '#06140a', panel2: '#0a1d10', line: '#124a22', text: '#9dffb0', mute: '#4fb06a', acc: '#2bff6a', acc2: '#b6ff3d', user: '#0f3a1c', ok: '#2bff6a', bad: '#ff5f5f', warn: '#e6ff4a', onacc: '#01140a', sqL: '#6fbf84', sqD: '#1d6b34' },
    'repeating-linear-gradient(0deg,rgba(0,0,0,.25) 0 1px,transparent 1px 3px)');
  T('royal', 'Royal', { bg: '#0b0a08', panel: '#15130e', panel2: '#1e1b13', line: '#3a3320', text: '#f6efdc', mute: '#b3a67f', acc: '#d4af37', acc2: '#f3e3a1', user: '#3a3116', ok: '#9be0a8', bad: '#ff8a80', warn: '#f3e3a1', onacc: '#1a1405', sqL: '#ecdcae', sqD: '#8b6d1f' },
    'radial-gradient(900px 500px at 50% -20%,#2c2410 0%,transparent 65%)');
  T('frost', 'Frost', { bg: '#e9f0fa', panel: '#ffffff', panel2: '#eef3fb', line: '#d3deee', text: '#14213a', mute: '#455779', acc: '#3661e7', acc2: '#09778a', user: '#dbe6ff', ok: '#0f7b50', bad: '#c72f54', warn: '#926119', onacc: '#fff', sqL: '#dfe9f7', sqD: '#7b9bd1' },
    'radial-gradient(900px 500px at 85% -10%,#d3e2ff 0%,transparent 60%),radial-gradient(700px 400px at 0% 100%,#d7f3f7 0%,transparent 60%)');

  /* ---------- storage and applying ---------- */
  var KEY = 'oa_look';
  LOOKS.saved = function () { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  LOOKS.save = function (s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { } };
  LOOKS.find = function (list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; };

  /* ---------- logo: bishop (default) or dragon (unlocked by a hidden gesture, see looks.js) ---------- */
  // same shapes as web/logo.svg and web/logo-dragon.svg (keep them in step)
  var ART = {   // inner markup of each logo = web/logo.svg and web/logo-dragon.svg without the tile; both keep their own colours (bishop = X4 split square, Nov 8)
    bishop: '<defs><clipPath id="x4c-a"><path d="M0 0H64V64Z"/></clipPath><clipPath id="x4c-b"><path d="M0 0V64H64Z"/></clipPath><clipPath id="x4c-t"><rect width="64" height="64" rx="14"/></clipPath></defs><g clip-path="url(#x4c-t)"><path d="M0 0H64V64Z" fill="#f3ead8"/><path d="M0 0V64H64Z" fill="#2b2b30"/><path clip-path="url(#x4c-a)" d="M32 15C24 23 21 31 24 38C25 41 27 42 27 44H23V48H41V44H37C37 42 39 41 40 38C43 31 40 23 32 17ZM20 50H44V55H20Z" fill="#2b2b30"/><path clip-path="url(#x4c-b)" d="M32 17C24 23 21 31 24 38C25 41 27 42 27 44H23V48H41V44H37C37 42 39 41 40 38C43 31 40 23 32 17ZM20 50H44V55H20Z" fill="#f3ead8"/></g><circle cx="32" cy="9" r="4" fill="#d4a017"/><rect x="1" y="1" width="62" height="62" rx="13" fill="none" stroke="#8a8478" stroke-width="2"/>',
    dragon: '<pattern id="fdragb" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#30243b"/><rect x="8" y="8" width="8" height="8" fill="#30243b"/></pattern><clipPath id="fdragc"><rect width="64" height="64" rx="14"/></clipPath><g clip-path="url(#fdragc)"><rect width="64" height="64" fill="#261d2f"/><rect width="64" height="64" fill="url(#fdragb)"/><g transform="translate(0 64) scale(1.2) translate(0 -64)"><g transform="translate(14 44) rotate(-45) scale(1.45)"><g transform="scale(.78 1)"><path d="M-1 -1Q4 -2.4 9 -.6T18 .4T27 .8T36 1.8L43.5 2.8L36 3.6Q31 5.4 27 3.8T18 4.4T9 5.2T-1 5.8Z" fill="#ffb38a"/><path d="M-1 .9Q5 .3 10 1.2T19 2.2L24 2.5L19 2.9Q14 3.5 10 3.6T-1 3.8Z" fill="#fffaf0" opacity=".9"/></g></g><g fill="#c86bff" transform="translate(-.7 -.7)"><path d="M5 64C6 58 8 52 11 46C16 45.500 21 46.500 25 48C25.500 54 26.500 59 27 64Z"/><path d="M10.500 46.500L2.500 44.500L8.500 52ZM9 53L1 54L7 59.500ZM25.500 49L31.500 52.500L25.800 56ZM26.300 58L31 62.500L26.800 64Z"/><g transform="translate(14 44) rotate(-45) scale(1.45)"><g transform="translate(-7 .5) scale(0.680) translate(7 -.5)"><path d="M-9-4C-9-7-8-10-6-11C-4-10-3-10-1-10.500C1-12 5-12.500 8-10.500C10-9.500 12-8 14-6.800C17-5.800 19-4.800 22-3.200Q23.500-1.800 21.500-.2C18 0 14.500-.5 11-.8C8 .5 0 2-9 5Z"/><path d="M-5 4C0 3.500 3 3.200 5 3.800C8 6 11.500 9.500 16 13C12.500 13.500 10 12.500 8 11.500L5.500 15L3 11C0 11-2.500 10-5 8.500Z"/><path d="M-5-9L-8-16L-1-10ZM2-11.500L1-19L7.500-12Z"/></g></g></g><g fill="#0c0810"><path d="M5 64C6 58 8 52 11 46C16 45.500 21 46.500 25 48C25.500 54 26.500 59 27 64Z"/><path d="M10.500 46.500L2.500 44.500L8.500 52ZM9 53L1 54L7 59.500ZM25.500 49L31.500 52.500L25.800 56ZM26.300 58L31 62.500L26.800 64Z"/><g transform="translate(14 44) rotate(-45) scale(1.45)"><g transform="translate(-7 .5) scale(0.680) translate(7 -.5)"><path d="M-9-4C-9-7-8-10-6-11C-4-10-3-10-1-10.500C1-12 5-12.500 8-10.500C10-9.500 12-8 14-6.800C17-5.800 19-4.800 22-3.200Q23.500-1.800 21.500-.2C18 0 14.500-.5 11-.8C8 .5 0 2-9 5Z"/><path d="M-5 4C0 3.500 3 3.200 5 3.800C8 6 11.500 9.500 16 13C12.500 13.500 10 12.500 8 11.500L5.500 15L3 11C0 11-2.500 10-5 8.500Z"/><path d="M-5-9L-8-16L-1-10ZM2-11.500L1-19L7.500-12Z"/></g></g></g><g transform="translate(14 44) rotate(-45) scale(1.45)"><g transform="translate(-7 .5) scale(0.680) translate(7 -.5)"><path d="M11-.8L12.500 3L14-.8ZM15.500-1L17 2.500L18.500-1Z" fill="#e8e2d0"/><path d="M2.500-4.500C4.500-6 7-6 9-5.200L6.500-3.500Z" fill="#ffb38a"/></g></g></g></g><rect x="1" y="1" width="62" height="62" rx="13" fill="none" stroke="#7a6a8c" stroke-width="2"/>'
  };
  // shortcut: the logo lives under its own key because something rewrites oa_look as {layout, theme} while the Settings preview frame loads; find that writer before adding more fields to oa_look
  var KEYL = 'oa_logo', lg = function () { try { return JSON.parse(localStorage.getItem(KEYL) || '{}'); } catch (e) { return {}; } };
  LOOKS.logoId = function () { return lg().logo === 'dragon' ? 'dragon' : 'bishop'; };
  LOOKS.dragonUnlocked = function () { return !!lg().dragonUnlocked; };
  var LN = 0;
  LOOKS.logo = function (id, size) {
    size = size || 34; var k = '-' + (++LN);   // own ids per copy: a hidden first copy (e.g. the header in side-menu layouts) must not break the clip paths of the visible one
    return '<svg class="app-logo" data-logo="' + id + '" role="img" aria-label="Fianchetto" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="' + size + '" height="' + size + '">' + ART[id].replace(/id="([^"]+)"/g, 'id="$1' + k + '"').replace(/url\(#([^)]+)\)/g, 'url(#$1' + k + ')') + '</svg>';
  };
  LOOKS.OWN = { bishop: 'fianchetto', dragon: 'dragon' };   // our two layouts are locked to their logo
  LOOKS.setLogo = function (id, keepLook) {
    var s = lg(), ico = document.querySelector('link[rel=icon]');
    if (id === 'dragon' && !s.dragonUnlocked) { try { localStorage.setItem('oa_dragon-reveal', '1'); } catch (e) { } }   // first time only; the dragon layout plays the sweep (after the reload, if any)
    s.logo = id; s.dragonUnlocked = s.dragonUnlocked || id === 'dragon'; try { localStorage.setItem(KEYL, JSON.stringify(s)); } catch (e) { }
    if (ico) ico.href = id === 'dragon' ? '/web/logo-dragon.svg?v=zb' : '/web/logo.svg?v=x4';   // ?v= busts the browser's favicon cache (Ctrl+F5 does not)
    document.querySelectorAll('.app-logo').forEach(function (e) { e.outerHTML = LOOKS.logo(id, e.getAttribute('width')); });
    var own = LOOKS.OWN[id];   // in Fianchetto or Dragon, the other logo brings its own layout, colours and board, each unless locked; other layouts only swap the logo
    if (keepLook || LOOKS.preview || (LOOKS.layout !== 'fianchetto' && LOOKS.layout !== 'dragon')) return;
    var lk = LOOKS.locks(), th = document.documentElement.dataset.theme || LOOKS.layout, nl = lk.layout ? LOOKS.layout : own, nt = lk.theme ? th : own;
    if (nl !== LOOKS.layout) { LOOKS.save({ layout: nl, theme: nt }); location.reload(); return; }
    if (nt !== th) { LOOKS.save({ layout: nl, theme: nt }); LOOKS.applyTheme(nt); }   // layout locked: the colours change in place
    try { if (window.ChessSet && window.ChessSet.follow) window.ChessSet.follow(own); } catch (e) { }   // follow() keeps a locked board
  };
  // Locks (Leif, Nov 10): what switching the logo may change. The board's own lock is ChessSet's boardLock.
  LOOKS.locks = function () { var s = lg(); return { layout: !!s.lockLayout, theme: !!s.lockTheme }; };
  LOOKS.setLock = function (what, on) { var s = lg(); s[what === 'layout' ? 'lockLayout' : 'lockTheme'] = on ? 1 : 0; try { localStorage.setItem(KEYL, JSON.stringify(s)); } catch (e) { } };
  LOOKS.toggleLogo = function () { LOOKS.setLogo(LOOKS.logoId() === 'dragon' ? 'bishop' : 'dragon'); };
  LOOKS.layoutsVisible = function () { var u = LOOKS.dragonUnlocked(); return LOOKS.layouts.filter(function (l) { return !l.hidden || u; }); };
  LOOKS.themesVisible = function () { var u = LOOKS.dragonUnlocked(); return LOOKS.themes.filter(function (t) { return !t.hidden || u; }); };
  document.addEventListener('DOMContentLoaded', function () { var i = document.querySelector('link[rel=icon]'); if (i && LOOKS.logoId() === 'dragon') i.href = '/web/logo-dragon.svg?v=zb'; });

  LOOKS.applyTheme = function (id) {
    var t = LOOKS.find(LOOKS.themes, id) || LOOKS.themes[0], el = document.getElementById('look-theme');
    if (!el) { el = document.createElement('style'); el.id = 'look-theme'; document.head.appendChild(el); }
    var v = Object.keys(t.vars).map(function (k) { return '--' + k + ':' + t.vars[k]; }).join(';');
    var lu = function (h) { var c = [1, 3, 5].map(function (i) { var x = parseInt(h.slice(i, i + 2), 16) / 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
    if (/^#[0-9a-f]{6}$/i.test(t.vars.sqL) && /^#[0-9a-f]{6}$/i.test(t.vars.sqD)) v += ';--coL:' + (lu(t.vars.sqL) > .179 ? '#000' : '#fff') + ';--coD:' + (lu(t.vars.sqD) > .179 ? '#000' : '#fff');   // board coordinates: black or white by each square's lightness
    el.textContent = 'html:root{' + v + '}body{background-color:var(--bg)!important;' + (t.image ? 'background-image:' + t.image + '!important;background-attachment:fixed;background-size:cover;' : 'background-image:none!important;') + '}' +
      'html[data-look="classic"] body{background-image:none!important}';
    document.documentElement.dataset.theme = t.id; return t;
  };

  // at start-up: apply the saved look (or a default underneath the start screen)
  var q = new URLSearchParams(location.search);
  if (q.get('resetlook') === '1') { try { localStorage.removeItem(KEY); } catch (e) { } history.replaceState(null, '', location.pathname); }   // escape hatch: add ?resetlook=1 to the address
  LOOKS.preview = q.get('preview') === '1';                                                                              // the settings preview loads the app in a frame with ?preview=1&look=..&theme=..
  var s = LOOKS.preview ? { layout: q.get('look'), theme: q.get('theme') } : LOOKS.saved(), lay = (s && LOOKS.find(LOOKS.layouts, s.layout)) || null, h = document.documentElement;
  if (LOOKS.preview) h.classList.add('lookpreview');
  var use = lay || LOOKS.find(LOOKS.layouts, 'fianchetto');   // nothing saved yet: our own look
  if (!lay && !LOOKS.preview) h.classList.add('nolook');
  LOOKS.layout = use.id; h.dataset.look = use.id;
  LOOKS.applyTheme((s && s.theme) || use.defaultTheme);
  document.write('<link rel="stylesheet" id="look-css" href="/web/layouts/' + use.id + '/layout.css">');
  document.write('<script src="/web/layouts/' + use.id + '/layout.js"><\/script>');
})();
