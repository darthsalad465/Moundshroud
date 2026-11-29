/* One drawn icon set: Icons.svg(name, { size, title }) -> inline SVG string (currentColor, line style, 24 grid).
   size: number = px, string = any CSS size (default '1em', so it follows the font size around it).
   title: gives the icon a name for screen readers; without it the icon is hidden from them (put the text next to it).
   Unknown name -> ''. Icons.names lists every name. Plain script, window.Icons. */
(function () {
  const P = {
    trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3',
    medal: 'M8 3l4 6 4-6M12 9a6 6 0 1 0 0 12 6 6 0 0 0 0-12z',
    dice: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 8h.01M16 8h.01M8 16h.01M16 16h.01M12 12h.01',
    home: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6',
    flame: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z',
    crown: 'M3 8l4 4 5-7 5 7 4-4-2 11H5zM5 19h14',
    leaf: 'M5 19C5 9 11 5 20 4c0 9-4 15-13 15zM5 19l8-8',
    tree: 'M12 3l6 8h-3l4 6H5l4-6H6zM12 17v4',
    wing: 'M3 19c0-8 6-14 18-14-1 8-5 11-10 11M3 19l6-6',
    gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1',
    moon: 'M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z',
    bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
    smile: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01',
    frown: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 16s1.5-2 4-2 4 2 4 2M9 9h.01M15 9h.01',
    runner: 'M14 5a1.5 1.5 0 1 0 .01 0M5 13l4-1 3-4 3 2 4 1M10 21l2-6-3-3M12 15l3 2 1 4',
    puzzle: 'M10 4a2 2 0 1 1 4 0v2h4v4h-2a2 2 0 1 0 0 4h2v4H4V6h6z',
    brain: 'M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V4a3 3 0 0 0-3 0zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1',
    target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 12h.01',
    'check-circle': 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12l3 3 5-6',
    robot: 'M5 8h14v11H5zM12 8V4M9 13h.01M15 13h.01M9 17h6M3 12v3M21 12v3',
    star: 'M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.3L12 17l-5.6 3.2 1.2-6.3L3 9.6l6.3-.8z',
    trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
    telescope: 'M3 13l14-6 2 5L5 18zM10 15l-3 6M14 14l3 7',
    abacus: 'M4 4h16v16H4zM4 12h16M8 8h.01M12 8h.01M15 8h.01M9 16h.01M14 16h.01',
    dumbbell: 'M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12',
    'eye-off': 'M3 3l18 18M10 6a9 9 0 0 1 11 6 12 12 0 0 1-3 4M6 8a12 12 0 0 0-3 4s3 7 9 7a8 8 0 0 0 3-.6',
    fork: 'M7 3v7a3 3 0 0 0 6 0V3M10 3v18M18 3c-2 2-2 6 0 8v10',
    pin: 'M9 3h6l-1 6 3 3H7l3-3zM12 12v9',
    wall: 'M3 4h18v16H3zM3 9.3h18M3 14.7h18M9 4v5.3M15 9.3v5.4M9 14.7V20',
    tools: 'M15 4a5 5 0 0 0-4 7L4 18l2 2 7-7a5 5 0 0 0 7-4l-3 3-3-1-1-3z',
    book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11',
    books: 'M5 4h4v16H5zM11 4h4v16h-4zM17 7l3 .8-3.6 12.2-3-.8',
    cap: 'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5',
    'book-open': 'M12 6c-2-2-6-2-9-1v14c3-1 7-1 9 1 2-2 6-2 9-1V5c-3-1-7-1-9 1zM12 6v14',
    question: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17h.01',
    flag: 'M5 21V4M5 4h12l-2 4 2 4H5',
    microscope: 'M8 3h3l1 6H7zM6 21h12M10 21a6 6 0 0 0 0-12M7 18h6',
    upload: 'M12 15V4M7 9l5-5 5 5M4 20h16',
    archive: 'M3 4h18v4H3zM5 8v12h14V8M10 12h4',
    compass: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z',
    sparkle: 'M12 3l2 6 6 3-6 3-2 6-2-6-6-3 6-3z',
    gem: 'M6 3h12l4 6-10 12L2 9zM2 9h20M9 3l-2 6 5 12 5-12-2-6',
    user: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21a8 8 0 0 1 16 0',
    school: 'M12 4V2h4M3 21h18M5 21V10l7-5 7 5v11M10 21v-6h4v6',
    backpack: 'M8 8a4 4 0 0 1 8 0M6 8h12v13H6zM9 14h6M9 21v-4h6v4',
    gamepad: 'M6 8h12a4 4 0 0 1 4 4v2a3 3 0 0 1-5 2l-1-2H8l-1 2a3 3 0 0 1-5-2v-2a4 4 0 0 1 4-4zM8 10v4M6 12h4M16 11h.01M18 13h.01',
    horse: 'M7 21h11c0-8 1-14-6-17l-1 3-4 4 2 2 3-2c-3 3-4 5-5 10z',
    eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    rocket: 'M5 19c0-3 1-4 3-4l-1 5zM14 4c4 0 6 2 6 6-2 4-5 7-9 8l-5-5c1-4 4-7 8-9zM15 9h.01',
    calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
    owl: 'M5 4l3 2h8l3-2v11a7 7 0 0 1-14 0zM9 11h.01M15 11h.01M12 14l-1 2h2z',
    rainbow: 'M3 18a9 9 0 0 1 18 0M7 18a5 5 0 0 1 10 0',
    stadium: 'M3 8c0-2 4-3 9-3s9 1 9 3v8c0 2-4 3-9 3s-9-1-9-3zM3 8c0 2 4 3 9 3s9-1 9-3M12 11v8',
    tent: 'M3 20L12 4l9 16zM12 4v3M9 20l3-6 3 6',
    suitcase: 'M4 8h16v12H4zM9 8V5h6v3M4 14h16',
    cross: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
    cycle: 'M4 12a8 8 0 0 1 14-5M20 4v4h-4M20 12a8 8 0 0 1-14 5M4 20v-4h4',
    swords: 'M4 4l9 9M4 4v4M4 4h4M20 4l-9 9M20 4v4M20 4h-4M8 17l-3 3M16 17l3 3M7 14l3 3M17 14l-3 3',
    dagger: 'M5 5l9 9M5 5h4M5 5v4M12 12l5 5M15 19l4-4M17 17l3 3',
    users: 'M9 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2 21a7 7 0 0 1 14 0M17 4a3.5 3.5 0 0 1 0 7M18 14a7 7 0 0 1 4 7',
    globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
    coffee: 'M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10h2a2 2 0 0 1 0 5h-2M7 3v3M11 3v3',
    anchor: 'M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 7v14M5 13a7 7 0 0 0 14 0M8 10h8',
    volcano: 'M3 20l6-12h6l6 12zM9 8l-1-4M15 8l1-4M12 8V3',
    elephant: 'M4 10a6 6 0 0 1 11-3h3v9a3 3 0 0 1-3 3 3 3 0 0 1-3-3M4 10v8M7 10v8M18 14c2 0 3 1 3 3',
    pawn: 'M12 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM9 21l1-6c-2-1-2-4 0-4h4c2 0 2 3 0 4l1 6zM7 21h10', shield: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4', scale: 'M12 4v16M6 20h12M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
    // bot avatar silhouettes (filled, see FILLED): pieces for a bot picture when no portrait or monogram is wanted
    'av-pawn': 'M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM9 12l-2 8h10l-2-8z',
    'av-knight': 'M6 20h12c0-8 1-14-6-16l-1 3-5 4 2 3 3-1c-3 3-4 4-5 7z',
    'av-bishop': 'M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 7c-4 3-5 6-3 9h6c2-3 1-6-3-9zM7 20h10l-1.5-4h-7z',
    'av-rook': 'M6 4h3v2h2V4h2v2h2V4h3v6l-2 2v6l2 2H6l2-2v-6l-2-2z',
    'av-queen': 'M12 3a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM4 7l3 6 2-6 3 6 3-6 2 6 3-6-2 13H6z',
    'av-king': 'M11 2h2v2h2v2h-2v2h-2V6H9V4h2zM5 12c0-3 3-4 7-4s7 1 7 4l-2 8H7z'
  };
  const FILLED = /^av-/;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  window.Icons = {
    names: Object.keys(P),
    has: n => Object.prototype.hasOwnProperty.call(P, n),
    svg(name, o) {
      const d = P[name]; if (!d) return '';
      o = o || {}; const s = o.size == null ? '1em' : typeof o.size === 'number' ? o.size + 'px' : o.size, f = FILLED.test(name);
      return '<svg class="icn" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="' + (f ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="' + (f ? 1 : 1.8) + '" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-.125em;flex:none"' +
        (o.title ? ' role="img" aria-label="' + esc(o.title) + '"><title>' + esc(o.title) + '</title>' : ' aria-hidden="true" focusable="false">') + '<path d="' + d + '"/></svg>';
    }
  };
})();
