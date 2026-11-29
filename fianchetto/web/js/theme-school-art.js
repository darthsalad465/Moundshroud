// School theme art (drawn in code, original): anime-style characters (SVG) and school scenes. Sets window.SchoolArt. Used by theme-school.js. No images, no downloads.
//   Characters: quill, pip, ada, mei, ryo, kit (Kit = the visitor with fox ears).
//   SchoolArt.EXPR  expressions: neutral, happy, surprised, thinking, sad (+ smug)      SchoolArt.POSES: idle, wave, point, cheer, think, hold
//   SchoolArt.char(id, expr, pose) -> svg string (viewBox 240x420)   SchoolArt.scene(id) -> svg string (viewBox 960x540)   SchoolArt.BOARD = blackboard area in percent
//   SchoolArt.sky(hour) -> { id, a, b, glow }     SchoolArt.crest() -> svg     SchoolArt.petals(n) -> html of falling blossom petals
(function (root) {
  const INK = '#4a3340';
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (c, t, k) => { const a = hex(c), b = hex(t); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const dark = (c, k) => mix(c, '#2a1830', k == null ? .22 : k), light = (c, k) => mix(c, '#ffffff', k == null ? .3 : k);
  const rng = seed => { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };
  let uid = 0;

  const EXPR = ['neutral', 'happy', 'surprised', 'thinking', 'sad', 'smug'], POSES = ['idle', 'wave', 'point', 'cheer', 'think', 'hold'];
  // Original characters. style = hair shape; outfit = uniform type.
  const CHARS = {
    quill: { name: 'Miss Quill', skin: '#ffe2d0', hair: '#7a4a6e', style: 'bun', eye: '#9a62c8', outfit: 'blazer', top: '#7d4f86', bottom: '#40304f', accent: '#f0b84a', glasses: 1, blush: .35, pointer: 1 },
    pip: { name: 'Pip', skin: '#ffe8d6', hair: '#b07a46', style: 'messy', eye: '#4f9be0', outfit: 'cardigan', top: '#efdcae', bottom: '#56628c', accent: '#d98c5f', freckles: 1, blush: .5 },
    ada: { name: 'Ada', skin: '#fbdcc8', hair: '#2f2b55', style: 'long', eye: '#7a52c9', outfit: 'sailor', top: '#ffffff', collar: '#2f4a86', bottom: '#2f4a86', accent: '#ee5f8f', ribbon: 1, blush: .4 },
    mei: { name: 'Mei', skin: '#ffe0cc', hair: '#e58c3f', style: 'twin', eye: '#2fb59b', outfit: 'blazer', top: '#4a7bc4', bottom: '#3b4a74', accent: '#ff8fb1', blush: .6, clip: 1 },
    ryo: { name: 'Ryo', skin: '#f6d3bd', hair: '#86aadb', style: 'spiky', eye: '#e0505a', outfit: 'gakuran', top: '#2b3050', bottom: '#2b3050', accent: '#ee5f8f', blush: .15 },
    kit: { name: 'Kit', skin: '#ffe3d2', hair: '#d9622b', style: 'messy', eye: '#e0a020', outfit: 'cardigan', top: '#f2a05a', bottom: '#4a4a6a', accent: '#7a4a2a', blush: .5, ears: 1 }   // the visitor with the one trick (Fennel's trick): fox ears
  };

  /* ---------- faces ---------- */
  const eyes = (c, ex, id) => {
    const LX = 94, RX = 146, Y = 130, iris = c.eye, g = 'ig' + id;
    const defs = '<linearGradient id="' + g + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + dark(iris, .55) + '"/><stop offset=".55" stop-color="' + iris + '"/><stop offset="1" stop-color="' + light(iris, .45) + '"/></linearGradient>';
    const brow = (x, dir, kind) => {   // dir -1 left, +1 right
      const col = dark(c.hair, .35);
      let d;
      if (kind === 'up') d = 'M' + (x - 14) + ',' + (Y - 40) + ' Q' + x + ',' + (Y - 47) + ' ' + (x + 14) + ',' + (Y - 40);
      else if (kind === 'sad') d = dir < 0 ? 'M' + (x - 14) + ',' + (Y - 30) + ' L' + (x + 13) + ',' + (Y - 38) : 'M' + (x - 13) + ',' + (Y - 38) + ' L' + (x + 14) + ',' + (Y - 30);
      else if (kind === 'high') d = 'M' + (x - 14) + ',' + (Y - 38) + ' Q' + x + ',' + (Y - 50) + ' ' + (x + 14) + ',' + (Y - 36);
      else d = 'M' + (x - 14) + ',' + (Y - 33) + ' Q' + x + ',' + (Y - 37) + ' ' + (x + 14) + ',' + (Y - 33);
      return '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="3.4" stroke-linecap="round"/>';
    };
    const open = (x, o) => {
      const rx = 16 * (o.sx || 1), ry = 21 * (o.sy || 1), ix = x + (o.dx || 0), iy = Y + 2 + (o.dy || 0);
      return '<ellipse cx="' + x + '" cy="' + Y + '" rx="' + rx + '" ry="' + ry + '" fill="#fff" stroke="' + INK + '" stroke-width="1.6"/>' +
        '<ellipse cx="' + ix + '" cy="' + iy + '" rx="' + (o.ir || 12) + '" ry="' + (o.iy || 17) + '" fill="url(#' + g + ')"/>' +
        '<ellipse cx="' + ix + '" cy="' + (iy + 1) + '" rx="' + (o.pr || 6) + '" ry="' + (o.py || 9) + '" fill="#2a1d30"/>' +
        '<circle cx="' + (ix - 4.5) + '" cy="' + (iy - 6) + '" r="' + (o.hl || 4.2) + '" fill="#fff"/><circle cx="' + (ix + 5) + '" cy="' + (iy + 7) + '" r="2" fill="#fff" opacity=".9"/>' +
        (o.tear ? '<ellipse cx="' + x + '" cy="' + (Y + ry - 5) + '" rx="' + (rx - 4) + '" ry="3" fill="#bfe6ff" opacity=".8"/>' : '') +
        '<path d="M' + (x - rx) + ',' + (Y - 3) + ' Q' + x + ',' + (Y - ry - 6) + ' ' + (x + rx) + ',' + (Y - 3) + '" fill="none" stroke="' + INK + '" stroke-width="3.6" stroke-linecap="round"/>' +
        '<path d="M' + (x + (x < 120 ? -rx : rx)) + ',' + (Y - 3) + ' l' + (x < 120 ? -5 : 5) + ',-4" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/>' +
        (o.lid ? '<path d="M' + (x - rx - 1) + ',' + (Y - ry - 2) + ' L' + (x + rx + 1) + ',' + (Y - ry - 2) + ' L' + (x + rx + 1) + ',' + (Y - 5) + ' Q' + x + ',' + (Y - 10 + o.lid) + ' ' + (x - rx - 1) + ',' + (Y - 5) + ' Z" fill="' + c.skin + '"/><path d="M' + (x - rx) + ',' + (Y - 5) + ' Q' + x + ',' + (Y - 10 + o.lid) + ' ' + (x + rx) + ',' + (Y - 5) + '" fill="none" stroke="' + INK + '" stroke-width="3.4" stroke-linecap="round"/>' : '');
    };
    const shut = x => '<path d="M' + (x - 15) + ',' + (Y + 6) + ' Q' + x + ',' + (Y - 16) + ' ' + (x + 15) + ',' + (Y + 6) + '" fill="none" stroke="' + INK + '" stroke-width="4.2" stroke-linecap="round"/>';
    let e, b;
    if (ex === 'happy') { e = shut(LX) + shut(RX); b = brow(LX, -1, 'up') + brow(RX, 1, 'up'); }
    else if (ex === 'surprised') { const o = { sx: 1.08, sy: 1.15, ir: 9, iy: 13, pr: 4, py: 6, hl: 4.6 }; e = open(LX, o) + open(RX, o); b = brow(LX, -1, 'high') + brow(RX, 1, 'high'); }
    else if (ex === 'thinking') { const o = { dx: -5, dy: -6 }; e = open(LX, o) + open(RX, o); b = brow(LX, -1, 'flat') + brow(RX, 1, 'high'); }
    else if (ex === 'sad') { const o = { tear: 1, hl: 5, iy: 16, dy: 1, lid: 3 }; e = open(LX, o) + open(RX, o); b = brow(LX, -1, 'sad') + brow(RX, 1, 'sad'); }
    else if (ex === 'smug') { const o = { lid: 11, dx: 2 }; e = open(LX, o) + open(RX, o); b = brow(LX, -1, 'flat') + brow(RX, 1, 'up'); }
    else { e = open(LX, {}) + open(RX, {}); b = brow(LX, -1, 'flat') + brow(RX, 1, 'flat'); }
    return '<defs>' + defs + '</defs><g class="blink">' + e + '</g>' + b;
  };
  const mouth = ex => {
    const o = '#7a2e45', t = '#ff8f9f';
    if (ex === 'happy') return '<path d="M107,163 Q120,184 133,163 Q120,168 107,163 Z" fill="' + o + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/><path d="M113,172 Q120,177 127,172 Q120,170 113,172 Z" fill="' + t + '"/>';
    if (ex === 'surprised') return '<ellipse cx="120" cy="171" rx="5.5" ry="8" fill="' + o + '" stroke="' + INK + '" stroke-width="2"/>';
    if (ex === 'thinking') return '<path d="M113,171 Q118,168 122,171 T128,170" fill="none" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/>';
    if (ex === 'sad') return '<path d="M110,173 Q120,164 130,173" fill="none" stroke="' + INK + '" stroke-width="2.8" stroke-linecap="round"/>';
    if (ex === 'smug') return '<path d="M109,168 Q122,176 133,163" fill="none" stroke="' + INK + '" stroke-width="2.8" stroke-linecap="round"/><path d="M128,168 l3,5 l-6,-2 Z" fill="#fff" stroke="' + INK + '" stroke-width="1"/>';
    return '<path d="M112,168 Q120,172 128,168" fill="none" stroke="' + INK + '" stroke-width="2.8" stroke-linecap="round"/>';
  };

  /* ---------- hair ---------- */
  const FACE = 'M66,118 C66,70 90,56 120,56 C150,56 174,70 174,118 C174,150 152,188 120,192 C88,188 66,150 66,118 Z';
  const backHair = c => {
    const h = dark(c.hair, .3), s = c.style, st = ' stroke="' + INK + '" stroke-width="2"';
    if (s === 'bun') return '<ellipse cx="120" cy="104" rx="68" ry="76" fill="' + h + '"' + st + '/><circle cx="120" cy="30" r="26" fill="' + c.hair + '"' + st + '/><path d="M104,24 Q120,14 138,26" fill="none" stroke="' + light(c.hair, .35) + '" stroke-width="4" stroke-linecap="round"/><rect x="100" y="50" width="40" height="8" rx="4" fill="' + c.accent + '" stroke="' + INK + '" stroke-width="1.6"/>';
    if (s === 'long') return '<path d="M52,112 C26,200 34,300 52,352 L98,336 L104,200 Z M188,112 C214,200 206,300 188,352 L142,336 L136,200 Z" fill="' + h + '"' + st + '/><ellipse cx="120" cy="104" rx="68" ry="76" fill="' + h + '"' + st + '/>';
    if (s === 'twin') return '<path d="M64,96 C20,126 18,236 44,318 C54,330 70,322 66,306 C58,242 66,170 80,124 Z" fill="' + c.hair + '"' + st + '/><path d="M176,96 C220,126 222,236 196,318 C186,330 170,322 174,306 C182,242 174,170 160,124 Z" fill="' + c.hair + '"' + st + '/><ellipse cx="120" cy="104" rx="66" ry="74" fill="' + h + '"' + st + '/><rect x="48" y="86" width="26" height="14" rx="7" fill="' + c.accent + '" stroke="' + INK + '" stroke-width="1.6" transform="rotate(-24 61 93)"/><rect x="166" y="86" width="26" height="14" rx="7" fill="' + c.accent + '" stroke="' + INK + '" stroke-width="1.6" transform="rotate(24 179 93)"/>';
    return '<ellipse cx="120" cy="104" rx="66" ry="74" fill="' + h + '"' + st + '/>';
  };
  const foxEars = c => ['M70,70 L72,10 L114,44 Z', 'M170,70 L168,10 L126,44 Z'].map((d, i) => '<path d="' + d + '" fill="' + c.hair + '" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/><path d="' + (i ? 'M160,56 L160,28 L138,44 Z' : 'M80,56 L80,28 L102,44 Z') + '" fill="#ffb9a0"/>').join('');   // drawn behind the head
  const bangs = c => {
    const h = c.hair, s = c.style, hl = '<path d="M84,50 Q112,34 144,42" fill="none" stroke="' + light(h, .4) + '" stroke-width="6" stroke-linecap="round" opacity=".75"/>';
    let d;
    if (s === 'bun') d = 'M120,34 C84,34 56,66 58,128 C70,106 78,92 96,84 C106,96 116,100 120,100 C130,92 138,84 150,80 C166,90 176,106 182,128 C184,66 156,34 120,34 Z';
    else if (s === 'messy') d = 'M118,32 C80,32 52,66 58,126 L70,98 L76,124 L90,90 L100,116 L112,86 L124,114 L138,88 L148,118 L160,92 L170,122 L182,126 C190,66 160,32 118,32 Z';
    else if (s === 'long') d = 'M58,132 C46,60 84,28 120,28 C156,28 194,60 182,132 L180,206 L164,206 L166,112 C150,98 136,102 120,102 C104,102 90,98 74,112 L76,206 L60,206 Z';
    else if (s === 'twin') d = 'M58,126 C50,62 86,30 120,30 C154,30 190,62 182,126 C176,100 164,88 142,84 C132,102 108,104 84,96 C72,104 64,114 58,126 Z';
    else d = 'M56,130 L50,72 L74,86 L70,38 L96,64 L104,24 L122,56 L142,22 L150,60 L174,36 L170,82 L192,70 L184,130 L172,102 L158,116 L144,92 L124,114 L108,92 L92,116 L78,102 Z';
    const ahoge = s === 'twin' ? '<path d="M118,32 Q108,6 128,2 Q122,16 130,30" fill="' + h + '" stroke="' + INK + '" stroke-width="2"/>' : '';
    return ahoge + '<path d="' + d + '" fill="' + h + '" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/>' + hl;
  };

  /* ---------- body ---------- */
  const torso = c => {
    const t = c.top, ts = dark(t, .2), o = c.outfit, B = 'stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"';
    let s = '<path d="M64,212 Q70,200 100,196 L140,196 Q170,200 176,212 L184,420 L56,420 Z" fill="' + t + '" ' + B + '/>' +
      '<path d="M150,200 Q172,204 176,214 L184,420 L158,420 Z" fill="' + ts + '" opacity=".35"/>';
    if (o === 'blazer') s += '<path d="M104,198 L136,198 L120,262 Z" fill="#fff" ' + B + '/><path d="M100,196 L120,264 L94,254 L82,214 Z" fill="' + ts + '" ' + B + '/><path d="M140,196 L120,264 L146,254 L158,214 Z" fill="' + ts + '" ' + B + '/>' +
      '<path d="M120,236 L94,222 L94,248 Z M120,236 L146,222 L146,248 Z" fill="' + c.accent + '" ' + B + '/><circle cx="120" cy="236" r="6" fill="' + dark(c.accent, .15) + '" ' + B + '/>' +
      '<circle cx="120" cy="300" r="4.5" fill="' + c.accent + '" stroke="' + INK + '" stroke-width="1.4"/><circle cx="120" cy="338" r="4.5" fill="' + c.accent + '" stroke="' + INK + '" stroke-width="1.4"/>';
    else if (o === 'cardigan') s += '<path d="M104,198 L136,198 L120,252 Z" fill="#fff" ' + B + '/><path d="M104,198 L120,252 L120,420" fill="none" ' + B + '/><path d="M136,198 L120,252" fill="none" ' + B + '/>' +
      [286, 322, 358].map(y => '<circle cx="127" cy="' + y + '" r="4.5" fill="' + c.accent + '" stroke="' + INK + '" stroke-width="1.4"/>').join('') + '<rect x="74" y="330" width="34" height="30" rx="6" fill="' + ts + '" ' + B + ' opacity=".7"/><rect x="132" y="330" width="34" height="30" rx="6" fill="' + ts + '" ' + B + ' opacity=".7"/>';
    else if (o === 'sailor') s += '<path d="M70,210 Q100,196 120,252 Q140,196 170,210 L178,264 Q148,238 120,266 Q92,238 62,264 Z" fill="' + c.collar + '" ' + B + '/><path d="M74,230 Q100,224 116,262 M166,230 Q140,224 124,262" fill="none" stroke="#fff" stroke-width="3"/>' +
      '<path d="M120,256 L100,288 L120,280 L140,288 Z" fill="' + c.accent + '" ' + B + '/><circle cx="120" cy="260" r="6" fill="' + dark(c.accent, .15) + '" ' + B + '/>';
    else s += '<path d="M104,198 L136,198 L120,218 Z" fill="#fff" ' + B + '/><rect x="92" y="190" width="14" height="26" rx="4" fill="' + ts + '" ' + B + '/><rect x="134" y="190" width="14" height="26" rx="4" fill="' + ts + '" ' + B + '/><path d="M120,216 L120,420" fill="none" stroke="' + INK + '" stroke-width="2"/>' +
      [240, 276, 312, 348].map(y => '<circle cx="109" cy="' + y + '" r="4.5" fill="#f2c14e" stroke="' + INK + '" stroke-width="1.4"/>').join('') + '<circle cx="99" cy="204" r="4" fill="#f2c14e" stroke="' + INK + '" stroke-width="1.2"/><circle cx="141" cy="204" r="4" fill="#f2c14e" stroke="' + INK + '" stroke-width="1.2"/>' +
      '<rect x="48" y="296" width="30" height="14" rx="3" fill="' + c.accent + '" stroke="' + INK + '" stroke-width="1.8"/>';
    s += '<rect x="56" y="392" width="128" height="28" fill="' + c.bottom + '" ' + B + '/><path d="M80,392 l-4,28 M104,392 l-2,28 M128,392 l2,28 M152,392 l4,28" stroke="' + dark(c.bottom, .3) + '" stroke-width="2"/>';
    return s;
  };
  const neck = c => '<path d="M106,182 L134,182 L136,204 Q120,216 104,204 Z" fill="' + c.skin + '" stroke="' + INK + '" stroke-width="2"/><path d="M106,184 L134,184 L134,196 Q120,204 106,196 Z" fill="' + dark(c.skin, .12) + '" opacity=".7"/>';
  const limb = (d, c, hand) => '<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="31" stroke-linecap="round" stroke-linejoin="round"/><path d="' + d + '" fill="none" stroke="' + c.top + '" stroke-width="25" stroke-linecap="round" stroke-linejoin="round"/>' +
    (hand ? '<circle cx="' + hand[0] + '" cy="' + hand[1] + '" r="12" fill="' + c.skin + '" stroke="' + INK + '" stroke-width="2.2"/>' : '');
  const armDefs = {   // [path, hand]
    idleL: ['M68,224 Q50,300 62,364', [62, 378]], idleR: ['M172,224 Q190,300 178,364', [178, 378]],
    waveR: ['M172,224 Q220,236 208,176', [208, 166]], pointR: ['M172,224 Q212,252 226,292', [227, 300]],
    cheerL: ['M68,224 Q26,206 38,122', [38, 110]], cheerR: ['M172,224 Q214,206 202,122', [202, 110]],
    holdL: ['M68,226 Q54,304 94,332', [96, 334]], holdR: ['M172,226 Q186,304 146,332', [144, 334]],
    thinkR: ['M172,224 Q206,310 164,308 Q150,262 146,206', [146, 198]]
  };
  const arms = (c, pose) => {
    const A = k => limb(armDefs[k][0], c, armDefs[k][1]);
    if (pose === 'wave') return { back: A('idleL') + A('waveR'), front: '' };
    if (pose === 'point') {
      const stick = c.pointer ? '<path d="M228,296 L214,150" stroke="#8b5a33" stroke-width="5" stroke-linecap="round"/><circle cx="214" cy="148" r="4" fill="#e8588a"/>' : '';
      return { back: A('idleL') + stick + A('pointR'), front: '' };
    }
    if (pose === 'cheer') return { back: A('cheerL') + A('cheerR'), front: '' };
    if (pose === 'think') return { back: A('idleL'), front: A('thinkR') };
    if (pose === 'hold') return { back: '', front: '<g transform="rotate(-4 120 332)"><rect x="86" y="306" width="68" height="48" rx="4" fill="' + c.accent + '" stroke="' + INK + '" stroke-width="2.2"/><rect x="90" y="310" width="60" height="40" rx="2" fill="#fff8e8" stroke="' + INK + '" stroke-width="1.4"/><path d="M120,310 L120,350" stroke="' + INK + '" stroke-width="1.6"/></g>' + A('holdL') + A('holdR') };
    return { back: A('idleL') + A('idleR'), front: '' };
  };
  const extras = c => {
    let s = '';
    if (c.glasses) s += '<g fill="rgba(200,230,255,.18)" stroke="' + INK + '" stroke-width="2.6"><ellipse cx="94" cy="130" rx="22" ry="24"/><ellipse cx="146" cy="130" rx="22" ry="24"/></g><path d="M116,128 Q120,124 124,128" fill="none" stroke="' + INK + '" stroke-width="2.6"/><path d="M80,112 l8,-6" stroke="#fff" stroke-width="3" opacity=".7" stroke-linecap="round"/>';
    if (c.ribbon) s += '<g transform="translate(176 62)"><path d="M0,0 L22,-12 L22,12 Z M0,0 L-22,-12 L-22,12 Z" fill="' + c.accent + '" stroke="' + INK + '" stroke-width="2"/><circle r="5" fill="' + dark(c.accent, .15) + '" stroke="' + INK + '" stroke-width="1.6"/></g>';
    if (c.clip) s += '<g transform="translate(78 62) rotate(-20)"><rect x="0" y="0" width="22" height="8" rx="3" fill="#fff" stroke="' + INK + '" stroke-width="1.6"/><circle cx="6" cy="4" r="2.4" fill="' + c.accent + '"/><circle cx="14" cy="4" r="2.4" fill="' + c.accent + '"/></g>';
    return s;
  };
  const face = (c, ex, id) => {
    const bl = (c.blush || .3) * (ex === 'happy' ? 1.5 : ex === 'sad' ? .6 : 1), sk = dark(c.skin, .14);
    return '<path d="' + FACE + '" fill="' + c.skin + '" stroke="' + INK + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M66,128 C66,150 88,186 120,192 C100,176 92,150 94,118 C78,114 70,118 66,128 Z" fill="' + sk + '" opacity=".55"/>' +
      '<ellipse cx="66" cy="132" rx="6" ry="11" fill="' + c.skin + '" stroke="' + INK + '" stroke-width="2"/><ellipse cx="174" cy="132" rx="6" ry="11" fill="' + c.skin + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<ellipse cx="82" cy="152" rx="13" ry="7" fill="#ff7a9a" opacity="' + bl.toFixed(2) + '"/><ellipse cx="158" cy="152" rx="13" ry="7" fill="#ff7a9a" opacity="' + bl.toFixed(2) + '"/>' +
      (c.freckles ? '<g fill="#c98a6a" opacity=".8"><circle cx="78" cy="148" r="1.6"/><circle cx="85" cy="152" r="1.6"/><circle cx="90" cy="146" r="1.6"/><circle cx="150" cy="146" r="1.6"/><circle cx="155" cy="152" r="1.6"/><circle cx="162" cy="148" r="1.6"/></g>' : '') +
      '<path d="M120,148 l-2.5,6 l4,0" fill="none" stroke="' + dark(c.skin, .35) + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' + eyes(c, ex, id) + '<g class="mouth">' + mouth(ex) + '</g>';
  };
  const char = (id, ex, pose) => {
    const c = CHARS[id]; if (!c) return ''; ex = EXPR.includes(ex) ? ex : 'neutral'; pose = POSES.includes(pose) ? pose : 'idle'; const n = ++uid, a = arms(c, pose);
    return '<svg class="sch-char" viewBox="0 0 240 420" xmlns="http://www.w3.org/2000/svg" aria-label="' + c.name + '">' +
      (c.ears ? foxEars(c) : '') + backHair(c) + torso(c) + neck(c) + a.back + face(c, ex, n) + '<path d="M70,102 C80,90 100,86 120,86 C140,86 160,90 170,102 C160,100 140,100 120,100 C100,100 80,100 70,102 Z" fill="' + dark(c.skin, .2) + '" opacity=".5"/>' + bangs(c) + extras(c) + a.front + '</svg>';
  };

  /* ---------- sky and blossoms ---------- */
  const sky = hour => {
    const h = hour == null ? new Date().getHours() + new Date().getMinutes() / 60 : hour;
    if (h < 6 || h >= 21) return { id: 'night', a: '#27325f', b: '#6d62a8', glow: '#e9e4ff' };
    if (h < 10) return { id: 'morning', a: '#98d6ff', b: '#fff1dc', glow: '#fff4c2' };
    if (h < 15) return { id: 'day', a: '#63c0ff', b: '#d9f2ff', glow: '#fffbe0' };
    if (h < 18) return { id: 'afternoon', a: '#f6b27c', b: '#ffe6bf', glow: '#fff0b8' };
    return { id: 'evening', a: '#6a68b3', b: '#f7a889', glow: '#ffd3a1' };
  };
  const petals = n => { const r = rng(7); let s = ''; for (let i = 0; i < (n || 14); i++) s += '<i style="left:' + Math.round(r() * 100) + '%;animation-delay:-' + (r() * 14).toFixed(1) + 's;animation-duration:' + (9 + r() * 8).toFixed(1) + 's;--sw:' + Math.round(20 + r() * 50) + 'px;--sz:' + Math.round(8 + r() * 8) + 'px"></i>'; return '<div class="sch-petals" aria-hidden="true">' + s + '</div>'; };
  const crest = () => '<svg viewBox="0 0 48 48" class="sch-crest" xmlns="http://www.w3.org/2000/svg"><path d="M24 3 L42 9 V25 C42 35 33 42 24 45 C15 42 6 35 6 25 V9 Z" fill="#2f4a86" stroke="#fff" stroke-width="2"/><g fill="#ffd1df" transform="translate(24 21)">' + [0, 72, 144, 216, 288].map(a => '<ellipse rx="3.6" ry="7" transform="rotate(' + a + ') translate(0 -6)"/>').join('') + '</g><circle cx="24" cy="21" r="3" fill="#f2b84b"/><path d="M14 36 h20" stroke="#fff" stroke-width="2"/></svg>';

  /* ---------- scenes ---------- */
  const R = (x, y, w, h, f, x2) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + f + '"' + (x2 || '') + '/>';
  const SK = ' stroke="' + INK + '" stroke-width="3"';
  const skyDef = id => '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sk1,#63c0ff)"/><stop offset="1" style="stop-color:var(--sk2,#d9f2ff)"/></linearGradient></defs>';
  const cloud = (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" fill="#fff" opacity=".92"><ellipse cx="0" cy="0" rx="50" ry="18"/><ellipse cx="-26" cy="-10" rx="26" ry="16"/><ellipse cx="14" cy="-18" rx="30" ry="20"/><ellipse cx="38" cy="-4" rx="22" ry="12"/></g>';
  const blossomTree = (x, y, s, seed) => {
    const r = rng(seed); let c = '';
    const cols = ['#f9b8cf', '#ffd1df', '#f48fb1', '#ffe3ec'];
    for (let i = 0; i < 34; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 118; c += '<circle cx="' + Math.round(Math.cos(a) * d * 1.2) + '" cy="' + Math.round(Math.sin(a) * d * .8 - 150) + '" r="' + Math.round(20 + r() * 20) + '" fill="' + cols[i % 4] + '"/>'; }
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-14,0 C-10,-60 -18,-100 -40,-150 L-26,-154 C-8,-120 0,-96 4,-70 C10,-100 22,-130 50,-160 L58,-148 C34,-120 22,-84 20,0 Z" fill="#6b4a3a"' + SK + '/>' + c + '</g>';
  };
  const win = (x, y, w, h) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#a9dcf5" stroke="#6b5a66" stroke-width="3"/><path d="M' + (x + w / 2) + ',' + y + ' v' + h + ' M' + x + ',' + (y + h / 2) + ' h' + w + '" stroke="#6b5a66" stroke-width="2.5"/><path d="M' + (x + 4) + ',' + (y + h - 8) + ' l' + (w * .3).toFixed(0) + ',-' + (h * .5).toFixed(0) + '" stroke="#fff" stroke-width="4" opacity=".5"/>';
  const SVG = (inner, id) => '<svg class="sch-bg" data-scene="' + id + '" viewBox="0 0 960 540" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">' + inner + '</svg>';

  const SCENES = {
    gate: () => {
      let s = skyDef('gsky') + R(0, 0, 960, 540, 'url(#gsky)') + '<circle cx="780" cy="110" r="70" fill="var(--sun,#fffbe0)" opacity=".55"/><circle cx="780" cy="110" r="38" fill="var(--sun,#fffbe0)"/>' + cloud(150, 90, 1) + cloud(560, 60, .7) + cloud(860, 190, .8);
      s += '<path d="M0,330 C140,250 260,300 380,270 C520,240 640,300 780,262 C860,244 920,270 960,280 V400 H0 Z" fill="#b8e0cc"/><path d="M0,360 C160,300 300,350 460,320 C620,292 780,350 960,320 V420 H0 Z" fill="#9fd4b4"/>';
      s += R(250, 230, 460, 170, '#f8ecd9', SK) + R(250, 370, 460, 30, '#ead3b4') + '<path d="M226,236 L480,150 L734,236 Z" fill="#b95f56"' + SK + '/><path d="M270,234 L480,166 L690,234" fill="none" stroke="#d98074" stroke-width="5"/>';
      s += R(430, 80, 100, 170, '#f3e2c8', SK) + '<path d="M420,86 L480,24 L540,86 Z" fill="#b95f56"' + SK + '/><circle cx="480" cy="128" r="30" fill="#fffdf4"' + SK + '/><path d="M480,128 V108 M480,128 L494,136" stroke="' + INK + '" stroke-width="3.4" stroke-linecap="round"/>';
      for (let i = 0; i < 4; i++) s += win(280 + i * 50, 262, 38, 52) + win(520 + i * 50, 262, 38, 52);
      s += win(430, 190, 100, 40) + R(444, 320, 72, 80, '#8b5a33', SK) + '<path d="M480,320 V400" stroke="' + INK + '" stroke-width="2.5"/><circle cx="470" cy="364" r="3" fill="#f2c14e"/><circle cx="490" cy="364" r="3" fill="#f2c14e"/>';
      s += R(0, 420, 960, 120, '#a8dba0') + '<path d="M360,420 H600 L760,540 H200 Z" fill="#f2dfc2"/><path d="M420,420 L480,540 M540,420 L480,540" stroke="#e5ccaa" stroke-width="2"/>';
      for (let i = 0; i < 9; i++) s += '<path d="M' + (150 + i * 78) + ',420 v-46" stroke="#4a4a5c" stroke-width="3"/><circle cx="' + (150 + i * 78) + '" cy="372" r="3.5" fill="#4a4a5c"/>';
      s += '<path d="M150,396 H846" stroke="#4a4a5c" stroke-width="3"/>' + R(90, 346, 40, 96, '#d8d2c6', SK) + R(830, 346, 40, 96, '#d8d2c6', SK) + R(86, 338, 48, 14, '#c5bdae', SK) + R(826, 338, 48, 14, '#c5bdae', SK);
      s += R(402, 404, 156, 22, '#fdf7e8', ' rx="4" stroke="' + INK + '" stroke-width="2.5"') + '<text x="480" y="420" text-anchor="middle" font-size="13" font-weight="700" fill="' + INK + '" font-family="Georgia,serif">FIANCHETTO ACADEMY</text>';
      s += blossomTree(110, 470, 1.15, 11) + blossomTree(860, 480, 1.2, 23);
      return SVG(s, 'gate');
    },
    classroom: () => {
      let s = R(0, 0, 960, 540, '#f6e7cf') + R(0, 0, 960, 38, '#e8d3b0') + R(0, 340, 960, 60, '#dcbf94') + R(0, 396, 960, 8, '#b98a58');
      s += win(30, 70, 120, 190) + win(810, 70, 120, 190) + '<path d="M26,66 h30 v200 h-30 Z M124,66 h30 v200 h-30 Z M806,66 h30 v200 h-30 Z M904,66 h30 v200 h-30 Z" fill="#f3a9bf" stroke="' + INK + '" stroke-width="2.5" opacity=".92"/>';
      s += '<rect x="190" y="48" width="580" height="300" rx="8" fill="#9b6a3f"' + SK + '/><rect x="204" y="62" width="552" height="272" rx="3" fill="#2f5d50" stroke="#1d3a31" stroke-width="3"/><path d="M204,62 h552 v60 C600,100 400,130 204,110 Z" fill="#3a6e5f" opacity=".5"/>';
      s += '<rect x="212" y="338" width="536" height="12" rx="3" fill="#7d522e" stroke="' + INK + '" stroke-width="2.4"/><rect x="250" y="333" width="26" height="6" rx="2" fill="#fff"/><rect x="290" y="333" width="20" height="6" rx="2" fill="#ffd1df"/><rect x="640" y="334" width="30" height="8" rx="2" fill="#e8e8e8"/>';
      s += R(0, 404, 960, 136, '#c99a63') + '<g stroke="#a8763f" stroke-width="2.5">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => '<path d="M' + (480 + (i - 5.5) * 24) + ',404 L' + (480 + (i - 5.5) * 150) + ',540"/>').join('') + '<path d="M0,440 H960 M0,484 H960"/></g>';
      const desk = (x, y, k) => '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><rect x="-70" y="0" width="140" height="14" rx="5" fill="#b9814a" stroke="' + INK + '" stroke-width="2.6"/><rect x="-62" y="14" width="124" height="30" rx="4" fill="#9a6a3c" stroke="' + INK + '" stroke-width="2.6"/><rect x="-12" y="-6" width="26" height="6" rx="2" fill="#fff" stroke="' + INK + '" stroke-width="1.6"/><path d="M-58,44 v40 M58,44 v40" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/></g>';
      s += desk(150, 410, .8) + desk(810, 410, .8) + desk(270, 470, 1) + desk(690, 470, 1) + desk(90, 520, 1.15) + desk(870, 520, 1.15);
      return SVG(s, 'classroom');
    },
    library: () => {
      let s = R(0, 0, 960, 540, '#5b6a68') + R(0, 0, 960, 540, '#6f5a4a', ' opacity=".35"');
      s += '<path d="M360,310 V120 Q480,10 600,120 V310 Z" fill="#bfe6fb" stroke="' + INK + '" stroke-width="4"/><path d="M480,40 V310 M360,180 H600" stroke="#6b5a66" stroke-width="4"/><path d="M420,320 L300,540 H660 L540,320 Z" fill="#fff6c8" opacity=".25"/>';
      const shelf = (x, w) => { let t = R(x, 40, w, 400, '#7d5030', SK); const r = rng(x + 5), cols = ['#d9534f', '#4a7bc4', '#5cb85c', '#f0ad4e', '#8e5ec9', '#4fb6b0', '#e8588a', '#e9d8a6'];
        for (let row = 0; row < 5; row++) { const y = 60 + row * 76; t += R(x + 6, y + 62, w - 12, 8, '#5d3a20'); let bx = x + 10; while (bx < x + w - 20) { const bw = 10 + r() * 12, bh = 36 + r() * 24; t += '<rect x="' + bx.toFixed(0) + '" y="' + (y + 62 - bh).toFixed(0) + '" width="' + bw.toFixed(0) + '" height="' + bh.toFixed(0) + '" fill="' + cols[Math.floor(r() * cols.length)] + '" stroke="' + INK + '" stroke-width="1.6"/>'; bx += bw + 1.5; } } return t; };
      s += shelf(0, 330) + shelf(630, 330);
      s += R(0, 440, 960, 100, '#8a5f43') + R(0, 440, 960, 8, '#5d3a20');
      const tbl = (x, y) => '<g transform="translate(' + x + ' ' + y + ')"><rect x="-120" y="0" width="240" height="18" rx="6" fill="#c9965d"' + SK + '/><path d="M-100,18 v50 M100,18 v50" stroke="' + INK + '" stroke-width="6"/><path d="M-60,0 l30,-12 l30,6 l30,-6 l-30,12 Z" fill="#fff8e8" stroke="' + INK + '" stroke-width="2"/><path d="M70,0 v-34" stroke="' + INK + '" stroke-width="4"/><path d="M52,-34 h36 l-6,-22 h-24 Z" fill="#3f9d6c" stroke="' + INK + '" stroke-width="2.5"/><circle cx="70" cy="-46" r="20" fill="#fff6c8" opacity=".45"/></g>';
      s += tbl(250, 470) + tbl(710, 470);
      return SVG(s, 'library');
    },
    club: () => {
      let s = R(0, 0, 960, 540, '#d9d0f0') + R(0, 330, 960, 210, '#b7a6d6') + R(0, 326, 960, 10, '#8f7bbb');
      s += win(60, 70, 150, 200) + '<path d="M60,70 h150 v200 h-150 Z" fill="#ffd3a1" opacity=".25"/>';
      const board = (x, y, sz) => { let b = R(x - 4, y - 4, sz + 8, sz + 8, '#6b4a2f', SK); const q = sz / 8; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) b += R(x + i * q, y + j * q, q, q, (i + j) % 2 ? '#7a9a6a' : '#f0e4c8'); return b; };
      s += board(380, 60, 200) + '<text x="408" y="116" font-size="34" fill="' + INK + '">&#9822;</text><text x="494" y="150" font-size="34" fill="' + INK + '">&#9812;</text><text x="440" y="206" font-size="34" fill="#fff" stroke="' + INK + '" stroke-width="1">&#9823;</text>';
      s += '<path d="M330,40 Q480,10 630,40 L620,64 Q480,40 340,64 Z" fill="#e8588a"' + SK + '/><text x="480" y="46" text-anchor="middle" font-size="16" font-weight="700" fill="#fff" font-family="Georgia,serif">CHESS CLUB</text>';
      s += R(700, 70, 200, 160, '#c9965d', ' rx="6" stroke="' + INK + '" stroke-width="3"') + R(708, 78, 184, 144, '#e8c791') + [['#fff', 724, 100], ['#ffd1df', 790, 130], ['#cfeaff', 740, 168], ['#fff6c8', 820, 90]].map(a => '<rect x="' + a[1] + '" y="' + a[2] + '" width="52" height="40" fill="' + a[0] + '" stroke="' + INK + '" stroke-width="2" transform="rotate(' + (a[1] % 7 - 3) + ' ' + a[1] + ' ' + a[2] + ')"/><circle cx="' + (a[1] + 26) + '" cy="' + (a[2] - 2) + '" r="3.4" fill="#d9534f"/>').join('');
      s += R(220, 250, 120, 12, '#8b5a33', ' stroke="' + INK + '" stroke-width="2.5"') + [[240, '#f2b84b'], [276, '#e0e0e8'], [312, '#cd7f32']].map(a => '<g transform="translate(' + a[0] + ' 250)"><path d="M-12,0 v-12 q0,-22 12,-22 q12,0 12,22 v12 Z" fill="' + a[1] + '" stroke="' + INK + '" stroke-width="2.2"/><rect x="-8" y="-4" width="16" height="4" fill="' + dark(a[1], .25) + '"/></g>').join('');
      s += '<g transform="translate(480 450)"><ellipse cx="0" cy="40" rx="190" ry="26" fill="#000" opacity=".12"/><ellipse cx="0" cy="0" rx="180" ry="44" fill="#c9965d"' + SK + '/><path d="M-60,-14 L60,-14 L72,12 L-72,12 Z" fill="#f0e4c8" stroke="' + INK + '" stroke-width="2.4"/><path d="M-60,-14 L-30,12 M-30,-14 L0,12 M0,-14 L30,12 M30,-14 L60,12" stroke="#7a9a6a" stroke-width="10" opacity=".8"/><circle cx="-120" cy="0" r="10" fill="#fff" stroke="' + INK + '" stroke-width="2"/><circle cx="122" cy="4" r="10" fill="#fff" stroke="' + INK + '" stroke-width="2"/></g>';
      return SVG(s, 'club');
    },
    rooftop: () => {
      let s = skyDef('rsky') + R(0, 0, 960, 540, 'url(#rsky)') + '<circle cx="200" cy="120" r="64" fill="var(--sun,#fffbe0)" opacity=".5"/><circle cx="200" cy="120" r="34" fill="var(--sun,#fffbe0)"/>' + cloud(620, 90, 1.2) + cloud(380, 170, .8) + cloud(860, 150, .7);
      s += '<path d="M0,330 C100,290 180,320 260,300 C340,280 420,330 520,300 C640,264 760,320 960,290 V420 H0 Z" fill="#a8d5c2"/>';
      const rr = rng(9); for (let i = 0; i < 26; i++) { const w = 22 + rr() * 30, h = 40 + rr() * 90, x = i * 38 - 10; s += R(x, 400 - h, w, h, i % 3 ? '#9aa8c8' : '#b7a6d6', ' opacity=".8"') + R(x + 4, 400 - h + 8, 4, 4, '#fff6c8') + R(x + 12, 400 - h + 18, 4, 4, '#fff6c8'); }
      s += R(0, 396, 960, 144, '#c9d4e4') + '<g stroke="#aebad0" stroke-width="2">' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => '<path d="M' + (i * 120) + ',396 L' + (480 + (i - 4) * 260) + ',540"/>').join('') + '<path d="M0,440 H960 M0,490 H960"/></g>';
      for (let i = 0; i < 40; i++) s += '<path d="M' + (i * 24) + ',304 L' + (i * 24 + 24) + ',396 M' + (i * 24 + 24) + ',304 L' + (i * 24) + ',396" stroke="#7d8db0" stroke-width="1.4" opacity=".7"/>';
      s += '<path d="M0,300 H960 M0,396 H960" stroke="#4a5a72" stroke-width="5"/><path d="M0,300 V400 M960,300 V400" stroke="#4a5a72" stroke-width="6"/>';
      s += '<g transform="translate(790 230)"><rect x="-44" y="0" width="88" height="110" rx="8" fill="#e8588a"' + SK + '/><rect x="-34" y="12" width="52" height="70" fill="#cfeaff" stroke="' + INK + '" stroke-width="2.4"/><circle cx="28" cy="30" r="6" fill="#f2c14e"/><circle cx="28" cy="52" r="6" fill="#4fb6b0"/><rect x="-30" y="92" width="60" height="10" rx="2" fill="#7b2f4c"/></g>';
      s += '<g transform="translate(110 330)"><rect x="-6" y="0" width="12" height="64" fill="#8b5a33" stroke="' + INK + '" stroke-width="2.4"/><rect x="-60" y="-20" width="120" height="22" rx="6" fill="#b9814a"' + SK + '/><path d="M-50,2 v36 M50,2 v36" stroke="' + INK + '" stroke-width="5"/><rect x="-26" y="-40" width="32" height="20" rx="4" fill="#ffd1df" stroke="' + INK + '" stroke-width="2.4"/><circle cx="-10" cy="-30" r="5" fill="#fff6c8"/></g>';
      return SVG(s, 'rooftop');
    },
    festival: () => {
      let s = skyDef('fsky') + R(0, 0, 960, 540, 'url(#fsky)') + '<circle cx="480" cy="90" r="80" fill="var(--sun,#fffbe0)" opacity=".4"/>' + cloud(150, 80, 1) + cloud(820, 110, .9);
      s += '<path d="M0,330 C160,280 320,320 480,300 C660,276 800,320 960,296 V420 H0 Z" fill="#b8e0cc"/>';
      s += R(300, 200, 360, 160, '#f8ecd9', SK) + '<path d="M286,206 L480,140 L674,206 Z" fill="#b95f56"' + SK + '/>';
      for (let i = 0; i < 5; i++) s += win(324 + i * 64, 230, 40, 56);
      const cols = ['#e8588a', '#f2b84b', '#4fb6b0', '#4a7bc4', '#8e5ec9'];
      [[60, 90], [20, 56]].forEach((a, k) => { s += '<path d="M0,' + a[0] + ' Q480,' + a[1] + ' 960,' + a[0] + '" fill="none" stroke="' + INK + '" stroke-width="2.4"/>'; for (let i = 0; i < 18; i++) { const t = (i + .5) / 18, x = t * 960, y = (1 - t) * (1 - t) * a[0] + 2 * t * (1 - t) * a[1] + t * t * a[0]; s += '<path d="M' + (x - 12).toFixed(0) + ',' + y.toFixed(0) + ' l24,0 l-12,26 Z" fill="' + cols[(i + k) % 5] + '" stroke="' + INK + '" stroke-width="1.6"/>'; } });
      s += R(0, 400, 960, 140, '#f2dfc2') + '<path d="M0,420 H960" stroke="#e5ccaa" stroke-width="3"/>';
      const stall = (x, c) => '<g transform="translate(' + x + ' 300)"><rect x="-70" y="60" width="140" height="90" fill="#c9965d"' + SK + '/><path d="M-84,60 L-70,10 H70 L84,60 Z" fill="#fff"' + SK + '/>' + [0, 1, 2, 3].map(i => '<path d="M' + (-70 + i * 35) + ',10 h17.5 l-4,50 h-9.5 Z" fill="' + c + '"/>').join('') + '<path d="M-84,60 Q-64,78 -42,60 Q-21,78 0,60 Q21,78 42,60 Q64,78 84,60" fill="' + c + '" stroke="' + INK + '" stroke-width="2.4"/><circle cx="-24" cy="104" r="10" fill="#f2b84b"/><circle cx="10" cy="106" r="10" fill="#ffd1df"/><circle cx="40" cy="104" r="10" fill="#cfeaff"/></g>';
      s += stall(130, '#e8588a') + stall(830, '#4a7bc4');
      s += '<g transform="translate(480 420)"><rect x="-130" y="0" width="260" height="20" rx="4" fill="#9b6a3f"' + SK + '/><path d="M-100,20 v70 M100,20 v70" stroke="' + INK + '" stroke-width="7"/><path d="M-16,0 v-12 q0,-34 16,-34 q16,0 16,34 v12 Z" fill="#f2b84b" stroke="' + INK + '" stroke-width="2.6"/><path d="M-26,-34 q-14,0 -14,14 q0,10 12,12 M26,-34 q14,0 14,14 q0,10 -12,12" fill="none" stroke="#f2b84b" stroke-width="4"/><rect x="-14" y="-6" width="28" height="6" fill="#c8901c"/></g>';
      s += '<path d="M330,236 Q480,260 630,236 L630,276 Q480,300 330,276 Z" fill="#e8588a"' + SK + '/><text x="480" y="266" text-anchor="middle" font-size="22" font-weight="800" fill="#fff" font-family="Georgia,serif">CHESS FESTIVAL</text>';
      [[250, 150, '#e8588a'], [710, 150, '#f2b84b'], [400, 120, '#4fb6b0'], [560, 120, '#8e5ec9']].forEach(a => { s += '<path d="M' + a[0] + ',' + (a[1] - 40) + ' v18" stroke="' + INK + '" stroke-width="2"/><ellipse cx="' + a[0] + '" cy="' + a[1] + '" rx="26" ry="32" fill="' + a[2] + '" opacity=".18"/><ellipse cx="' + a[0] + '" cy="' + a[1] + '" rx="18" ry="24" fill="' + a[2] + '" stroke="' + INK + '" stroke-width="2.6"/>'; });
      const cr = rng(5); for (let i = 0; i < 40; i++) s += '<rect x="' + Math.round(cr() * 960) + '" y="' + Math.round(cr() * 400) + '" width="6" height="10" fill="' + cols[i % 5] + '" opacity=".85" transform="rotate(' + Math.round(cr() * 90) + ' 100 100)"/>';
      s += blossomTree(60, 500, .9, 31) + blossomTree(910, 500, .9, 37);
      return SVG(s, 'festival');
    }
  };
  const scene = id => { const f = SCENES[id]; return f ? f() : ''; };
  // the blackboard slate inside the classroom scene, in percent of the stage
  const BOARD = { left: 21.25, top: 11.5, width: 57.5, height: 50.4 };

  root.SchoolArt = { CHARS, EXPR, POSES, char, scene, SCENES: Object.keys(SCENES), BOARD, sky, petals, crest, mix, dark, light, ink: INK };
})(typeof window !== 'undefined' ? window : globalThis);
