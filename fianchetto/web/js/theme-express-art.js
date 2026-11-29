// Night Express art (all drawn in code, original): window scenery (canvas, parallax, day and night), passengers (SVG with expressions and poses), city stamps, postcards, train cars, carriage decorations.
// Sets window.ExpressArt. The string makers (person, stamp, carIcon, deco, SYMS) need no DOM: node tools/express-art-test.js
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const hashS = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const HX = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const rgb = (c, a) => a == null ? 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')' : 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')';
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  /* ---------- city symbols (40x40 line drawings, used in stamps, postcards and the map) ---------- */
  const SYMS = {
    pier: 'M3 30h34M3 34q4-3 8 0t8 0 8 0 8 0M7 30v-9M15 30v-9M23 30v-9M31 30v-9M5 21h30M12 21v-6h16v6M20 15v-5M16 10h8',
    tower: 'M14 36V14h12v22zM14 14l6-9 6 9M20 18m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M20 18v-2M20 18h2M14 26h12',
    arch: 'M20 3L13 36M20 3l7 33M15.5 22h9M17 14h6M10 36h20M13 36q7-9 14 0M20 3v-2',
    house: 'M9 36V17l4-2v-3l4-2h6l4 2v3l4 2v19zM15 20h3v4h-3zM22 20h3v4h-3zM15 28h3v4h-3zM22 28h3v8M20 12v-3',
    peaks: 'M3 34L15 12l6 10 4-6 12 18zM12 17l3 4 3-3M22 20l3-1 2 3',
    dome: 'M8 35h24M10 35v-9h20v9M12 26a8 8 0 0 1 16 0M20 18v-6M18 12h4M20 12v-4M16 35v-5h8v5',
    bridge: 'M3 28h34M10 28V10M30 28V10M8 10h4M28 10h4M10 11Q20 28 30 11M3 22Q8 14 10 11M30 11q2 3 7 11M3 34q4-3 8 0t8 0 8 0 8 0',
    spires: 'M7 35V20l3-9 3 9v15M16 35V15l4-12 4 12v20M27 35V22l3-8 3 8v13M5 35h30M20 15v6M19 25h2v3h-2z',
    needle: 'M20 2v22M17 24h6M8 33l5-5h14l5 5zM14 28V25M26 28V25M3 35q4-3 8 0t8 0 8 0 8 0M20 2l-2 4h4z',
    onion: 'M20 3c-1 4-9 7-9 15 0 5 4 7 9 7s9-2 9-7c0-8-8-11-9-15zM15 25h10v10H15zM18 29h4v6h-4zM20 1v3M18 3h4',
    plume: 'M20 35V18M20 18c-8-2-10-10-5-13M20 18c8-2 10-10 5-13M20 18v-14M11 35h18M7 35q4-4 8-1M25 34q4-3 8 1',
    sun: 'M20 20m-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0M20 5v5M20 30v5M5 20h5M30 20h5M9 9l4 4M27 27l4 4M31 9l-4 4M13 27l-4 4',
    windmill: 'M20 16L9 6M20 16l11-10M20 16L9 26M20 16l11 10M16 36l2-20h4l2 20zM12 36h16M20 16m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
    gateway: 'M5 36C6 12 34 12 35 36M10 36C11 20 29 20 30 36M3 36h34',
    tree: 'M20 37V25M20 25c-9 0-12-8-8-12 0-6 8-8 11-4 6 0 8 8 4 11-1 4-4 5-7 5zM15 18q3 2 5 0',
    island: 'M3 31q4-3 8 0t8 0 8 0 8 0M13 31q7-8 14 0M20 24V15M18 15l2-6 2 6zM20 9v-3M3 36q4-3 8 0t8 0 8 0 8 0',
    cup: 'M9 17h18v8a9 9 0 0 1-18 0zM27 19h3a3 3 0 0 1 0 6h-3M6 36h26M15 14q-2-3 0-6M21 14q-2-3 0-6',
    flame: 'M9 36C6 26 12 20 12 12c3 3 5 6 4 12 2-4 3-8 3-14 5 6 8 13 5 20 2-3 3-5 3-8 3 4 3 10 1 14zM5 36h30',
    temple: 'M6 36h28M9 36V30h22v6M12 30v-5h16v5M15 25v-5h10v5M18 20v-4h4v4M20 16V9M18 9h4M20 36v-4h0'
  };

  /* ---------- window scenery ---------- */
  const PAL = {
    coast: { far: ['#8fb0cf', '#15244a'], mid: ['#6f9c78', '#0d1b2c'], near: ['#4d7a4a', '#0a1620'], ground: ['#6d8a52', '#0b1a1c'], sea: ['#4f8fc4', '#0a1d42'] },
    alps: { far: ['#b4c2d8', '#1c2848'], mid: ['#4e6f5a', '#0c1b26'], near: ['#2f5240', '#08141a'], ground: ['#587a4e', '#0a1a1a'], rock: ['#7f8ba2', '#232d4a'] },
    plains: { far: ['#9fb4c8', '#19243f'], mid: ['#8da85e', '#101d28'], near: ['#5f7f3c', '#0c1a20'], ground: ['#7a9440', '#0b191a'], field: ['#c3ab5c', '#17222c'] },
    north: { far: ['#b8c6da', '#212d4e'], mid: ['#6f8296', '#111d32'], near: ['#2e4a44', '#0a171c'], ground: ['#dfe8f2', '#233054'], snow: ['#eef3fa', '#2d3a60'] }
  };
  Object.keys(PAL).forEach(r => Object.keys(PAL[r]).forEach(k => { PAL[r][k] = [HX(PAL[r][k][0]), HX(PAL[r][k][1])]; }));
  const SKY = { nightT: [4, 9, 26], nightB: [17, 29, 64], dayT: [58, 128, 205], dayB: [190, 226, 246], twT: [44, 42, 98], twB: [244, 142, 92] };
  const PL = 2000;   // length of one repeat of a layer
  const FEAT = {};   // cached random features per region and layer
  const feats = (region, layer, count, kinds) => {
    const key = region + layer; if (FEAT[key]) return FEAT[key]; const r = rng(hashS(key)), out = [];
    for (let i = 0; i < count; i++) out.push({ x: (i + r() * 0.8) * PL / count, k: kinds[Math.floor(r() * kinds.length)], s: 0.7 + r() * 0.7, v: r() });
    return (FEAT[key] = out);
  };
  const prof = (u, seeds) => { let y = 0; for (let i = 0; i < seeds.length; i++) { const s = seeds[i]; y += s[0] * Math.sin(TAU * s[1] * u / PL + s[2]); } return y; };
  const RIDGE = (u, seeds) => { let y = 0; for (let i = 0; i < seeds.length; i++) { const s = seeds[i]; y += s[0] * (1 - Math.abs(Math.sin(TAU * s[1] * u / PL * 0.5 + s[2]))); } return y; };

  function paint(c, W, H, s) {
    const light = s.light, night = 1 - light, region = s.region, P = PAL[region] || PAL.plains, t = s.t || 0, off = s.off || 0;
    const col = k => mix(P[k][1], P[k][0], light), hy = H * 0.6;
    const tw = 1 - Math.abs(2 * light - 1), top = mix(mix(SKY.nightT, SKY.dayT, light), SKY.twT, tw * 0.75), bot = mix(mix(SKY.nightB, SKY.dayB, light), SKY.twB, tw * 0.8);
    const g = c.createLinearGradient(0, 0, 0, hy + 10); g.addColorStop(0, rgb(top)); g.addColorStop(1, rgb(bot)); c.fillStyle = g; c.fillRect(0, 0, W, H);
    // stars
    if (night > 0.15) { const r = rng(7); c.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { const x = r() * W, y = r() * hy * 0.8, tws = 0.5 + 0.5 * Math.sin(t * (1 + r() * 2) + i); c.globalAlpha = clamp((night - 0.15) * 1.3, 0, 1) * (0.35 + 0.65 * tws) * (r() * 0.6 + 0.4); c.fillRect(x, y, 1.4, 1.4); } c.globalAlpha = 1; }
    // aurora (north, at night)
    if (region === 'north' && night > 0.5) { for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(0, hy * 0.5); for (let x = 0; x <= W; x += 20) c.lineTo(x, hy * (0.18 + 0.1 * k) + Math.sin(x * 0.012 + t * 0.4 + k * 2) * 18); for (let x = W; x >= 0; x -= 20) c.lineTo(x, hy * (0.36 + 0.1 * k) + Math.sin(x * 0.01 + t * 0.3 + k) * 22); const ag = c.createLinearGradient(0, hy * 0.15, 0, hy * 0.6); ag.addColorStop(0, 'rgba(90,255,170,0)'); ag.addColorStop(0.5, 'rgba(90,255,170,' + (0.2 * (night - 0.5) * 2) + ')'); ag.addColorStop(1, 'rgba(120,120,255,0)'); c.fillStyle = ag; c.fill(); } }
    // sun and moon on an arc by the real hour
    const h = s.hour == null ? 12 : s.hour, rise = s.rise || 6.5, set = s.set || 18.5, dayLen = set - rise;
    const dt = (h - rise) / dayLen; if (dt > -0.08 && dt < 1.08) { const x = W * (0.12 + 0.76 * clamp(dt, 0, 1)), y = hy * 0.92 - Math.sin(clamp(dt, 0, 1) * Math.PI) * hy * 0.7, rr = Math.min(W, H) * 0.05; const sg = c.createRadialGradient(x, y, 0, x, y, rr * 4); sg.addColorStop(0, 'rgba(255,230,150,' + (0.55 * light) + ')'); sg.addColorStop(1, 'rgba(255,230,150,0)'); c.fillStyle = sg; c.fillRect(x - rr * 4, y - rr * 4, rr * 8, rr * 8); c.fillStyle = rgb(mix([255, 150, 80], [255, 245, 200], sm(Math.sin(clamp(dt, 0, 1) * Math.PI) * 1.6))); c.beginPath(); c.arc(x, y, rr, 0, TAU); c.fill(); }
    const nt = (((h - set) % 24 + 24) % 24) / (24 - dayLen); if (night > 0.2 && nt < 1) { const x = W * (0.12 + 0.76 * nt), y = hy * 0.9 - Math.sin(nt * Math.PI) * hy * 0.65, rr = Math.min(W, H) * 0.04; c.globalAlpha = clamp(night * 1.2, 0, 1); const mg = c.createRadialGradient(x, y, 0, x, y, rr * 5); mg.addColorStop(0, 'rgba(200,215,255,0.35)'); mg.addColorStop(1, 'rgba(200,215,255,0)'); c.fillStyle = mg; c.fillRect(x - rr * 5, y - rr * 5, rr * 10, rr * 10); c.fillStyle = '#eef0ff'; c.beginPath(); c.arc(x, y, rr, 0, TAU); c.fill(); c.fillStyle = rgb(mix(top, bot, 0.5)); c.beginPath(); c.arc(x + rr * 0.45, y - rr * 0.15, rr * 0.9, 0, TAU); c.fill(); c.globalAlpha = 1; }
    // clouds
    { const r = rng(hashS('cl' + region)); const cc = mix(mix([40, 50, 90], [255, 255, 255], light), top, 0.15); c.fillStyle = rgb(cc, region === 'north' ? 0.55 : 0.4); for (let i = 0; i < 6; i++) { const base = r() * PL, y = hy * (0.12 + r() * 0.4), w = 70 + r() * 90, x = ((base - t * 6 - off * 0.02) % PL + PL) % PL - 200; for (let j = 0; j < 4; j++) { c.beginPath(); c.ellipse(x + j * w * 0.28, y + (j % 2) * 5, w * 0.3, w * 0.12, 0, 0, TAU); c.fill(); } } }
    // far layer
    const offF = off * 0.05, farC = col('far');
    const hillPath = (offL, base, amp, seeds, fill, ridge) => { c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) { const u = x + offL; c.lineTo(x, base - (ridge ? RIDGE(u, seeds) : prof(u, seeds)) * amp); } c.lineTo(W, H); c.closePath(); c.fillStyle = fill; c.fill(); };
    if (region === 'alps') {
      const sd = [[1, 2, 0.4], [0.7, 3, 1.3], [0.45, 5, 2.1], [0.3, 7, 0.2]], amp = H * 0.24, base = hy + 6;
      const gr = c.createLinearGradient(0, base - amp * 2, 0, base); const snow = mix([235, 240, 255], [60, 70, 110], night * 0.8);
      gr.addColorStop(0, rgb(snow)); gr.addColorStop(0.5, rgb(snow)); gr.addColorStop(0.53, rgb(col('rock'))); gr.addColorStop(1, rgb(farC)); hillPath(offF, base, amp, sd, gr, true);
      c.globalAlpha = 0.18; hillPath(offF * 1.2 + 90, base + 4, amp * 0.8, sd, rgb(mix(farC, [10, 20, 50], 0.6)), true); c.globalAlpha = 1;
    } else if (region === 'north') { hillPath(offF, hy + 2, H * 0.06, [[1, 2, 0.2], [0.6, 5, 1], [0.3, 9, 2]], rgb(farC), false); const f = feats(region, 'farp', 90, ['p']); c.fillStyle = rgb(mix(farC, [20, 40, 60], 0.45)); f.forEach(o => { const d = ((o.x - offF) % PL + PL) % PL, sx = d; if (sx > W + 20) return; const u = sx + offF, y = hy + 2 - prof(u, [[1, 2, 0.2], [0.6, 5, 1], [0.3, 9, 2]]) * H * 0.06, hh = 12 + o.v * 12; c.beginPath(); c.moveTo(sx - 5, y); c.lineTo(sx, y - hh); c.lineTo(sx + 5, y); c.fill(); }); }
    else if (region === 'coast') { hillPath(offF, hy - 2, H * 0.05, [[1, 1, 0.5], [0.5, 3, 2]], rgb(farC), false); }
    else hillPath(offF, hy + 2, H * 0.07, [[1, 2, 0.9], [0.5, 4, 0.3], [0.3, 7, 1.7]], rgb(farC), false);
    // coast: the sea
    if (region === 'coast') {
      const sg = c.createLinearGradient(0, hy - 4, 0, hy + H * 0.2); const sc = col('sea'); sg.addColorStop(0, rgb(mix(sc, bot, 0.5))); sg.addColorStop(1, rgb(sc)); c.fillStyle = sg; c.fillRect(0, hy - 4, W, H * 0.22);
      c.lineWidth = 1.2; for (let i = 0; i < 26; i++) { const yy = hy + 2 + (i / 26) * H * 0.2, ph = t * 0.8 + i * 1.7, len = 20 + i * 3; const x0 = ((i * 137 - off * (0.1 + i * 0.012)) % (W + 100) + W + 100) % (W + 100) - 50; c.strokeStyle = night > 0.4 ? 'rgba(200,220,255,' + (0.1 + 0.08 * Math.sin(ph)) * night + ')' : 'rgba(255,255,255,' + (0.14 + 0.1 * Math.sin(ph)) + ')'; c.beginPath(); c.moveTo(x0, yy); c.lineTo(x0 + len, yy); c.stroke(); }
    }
    // generic feature painter
    const drawF = (list, offL, f, base) => { list.forEach(o => { const d = ((o.x - offL) % PL + PL) % PL; [d, d - PL].forEach(sx => { if (sx > -160 && sx < W + 160) base(o, sx); }); }); };
    const lit = night > 0.3, glow = clamp(night * 1.4, 0, 1);
    const tri = (x, y, hw, hh, fill) => { c.fillStyle = fill; c.beginPath(); c.moveTo(x - hw, y); c.lineTo(x, y - hh); c.lineTo(x + hw, y); c.closePath(); c.fill(); };
    const spruce = (x, y, h, fill, snowy) => { const w = h * 0.3; c.fillStyle = fill; for (let i = 0; i < 3; i++) { const yy = y - h * (0.18 + i * 0.27); c.beginPath(); c.moveTo(x - w * (1 - i * 0.28), yy); c.lineTo(x, yy - h * 0.38); c.lineTo(x + w * (1 - i * 0.28), yy); c.closePath(); c.fill(); } c.fillRect(x - 1.5, y - h * 0.18, 3, h * 0.18); if (snowy) { c.fillStyle = 'rgba(255,255,255,' + (0.5 * light + 0.15) + ')'; for (let i = 0; i < 3; i++) { const yy = y - h * (0.18 + i * 0.27); c.beginPath(); c.moveTo(x - w * (1 - i * 0.28) * 0.55, yy - h * 0.1); c.lineTo(x, yy - h * 0.38); c.lineTo(x + w * (1 - i * 0.28) * 0.55, yy - h * 0.1); c.closePath(); c.fill(); } } };
    const round = (x, y, h, fill) => { c.fillStyle = rgb(mix(HX('#3a2a1a'), [8, 10, 14], night * 0.6)); c.fillRect(x - 1.5, y - h * 0.35, 3, h * 0.35); c.fillStyle = fill; c.beginPath(); c.arc(x, y - h * 0.55, h * 0.3, 0, TAU); c.arc(x - h * 0.17, y - h * 0.42, h * 0.2, 0, TAU); c.arc(x + h * 0.17, y - h * 0.42, h * 0.2, 0, TAU); c.fill(); };
    const house = (x, y, w, h, wall, roof, snowy) => { c.fillStyle = wall; c.fillRect(x - w / 2, y - h, w, h); c.fillStyle = roof; c.beginPath(); c.moveTo(x - w / 2 - 3, y - h); c.lineTo(x, y - h - h * 0.6); c.lineTo(x + w / 2 + 3, y - h); c.closePath(); c.fill(); if (snowy) { c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.moveTo(x - w / 2 - 3, y - h); c.lineTo(x, y - h - h * 0.6); c.lineTo(x + w / 2 + 3, y - h); c.lineTo(x + w / 2, y - h - 2); c.lineTo(x, y - h - h * 0.52); c.lineTo(x - w / 2, y - h - 2); c.fill(); } c.fillStyle = lit ? 'rgba(255,205,110,' + (0.35 + glow * 0.65) + ')' : 'rgba(40,50,70,.55)'; const ws = Math.max(2, w * 0.18); c.fillRect(x - w * 0.28, y - h * 0.7, ws, ws * 1.2); c.fillRect(x + w * 0.1, y - h * 0.7, ws, ws * 1.2); if (lit) { const lg = c.createRadialGradient(x, y - h * 0.5, 0, x, y - h * 0.5, w); lg.addColorStop(0, 'rgba(255,200,100,' + (0.18 * glow) + ')'); lg.addColorStop(1, 'rgba(255,200,100,0)'); c.fillStyle = lg; c.fillRect(x - w, y - h * 1.5, w * 2, h * 2); } };
    // mid layer (hills with things on them)
    const offM = off * 0.16, midC = col('mid'), baseM = hy + H * 0.06;
    if (region === 'alps') hillPath(offM, baseM, H * 0.07, [[1, 3, 0.4], [0.6, 5, 2]], rgb(midC), false);
    else if (region === 'north') hillPath(offM, baseM, H * 0.05, [[1, 2, 1.1], [0.5, 6, 0.4]], rgb(col('snow')), false);
    else if (region === 'plains') { hillPath(offM, baseM, H * 0.04, [[1, 2, 0.1], [0.5, 5, 1.2]], rgb(midC), false); c.lineWidth = 1; const fc = col('field'); for (let k = 0; k < 8; k++) { c.fillStyle = rgb(k % 2 ? fc : midC, 0.35); c.beginPath(); const yy = baseM + 2 + k * H * 0.012; c.fillRect(0, yy, W, H * 0.012); } }
    else hillPath(offM, baseM + 2, H * 0.03, [[1, 2, 2.1], [0.4, 6, 1]], rgb(midC), false);
    const fm = feats(region, 'mid', region === 'north' ? 34 : region === 'alps' ? 22 : 16, region === 'coast' ? ['boat', 'boat', 'boat', 'boat', 'cliff', 'cliff', 'boat', 'lh'] : region === 'plains' ? ['mill', 'farm', 'poplar', 'poplar', 'church'] : region === 'alps' ? ['pine', 'pine', 'chalet', 'pine'] : ['spruce', 'spruce', 'cabin', 'spruce']);
    drawF(fm, offM, 0.16, (o, sx) => {
      const prof2 = (u, a, sds) => prof(u, sds) * a; let y;
      if (region === 'coast') { y = hy + H * 0.1; if (o.k === 'lh') { const x = sx; c.fillStyle = rgb(mix([230, 230, 235], [14, 20, 36], night * 0.8)); const hh = H * 0.2 * o.s; c.fillRect(x - 5, hy - hh + H * 0.02, 10, hh); c.fillStyle = rgb(mix([200, 60, 60], [40, 20, 30], night * 0.8)); c.fillRect(x - 5, hy - hh * 0.55 + H * 0.02, 10, hh * 0.18); c.fillStyle = rgb(mix([60, 60, 70], [10, 10, 20], night)); c.fillRect(x - 7, hy - hh + H * 0.02 - 6, 14, 6); if (night > 0.2) { const a = t * 0.9; const beam = c.createLinearGradient(x, 0, x + Math.cos(a) * 200, 0); c.save(); const dir = Math.sign(Math.cos(a) || 1), by = hy - hh + H * 0.02 - 3, bg = c.createLinearGradient(x, 0, x + 300 * dir, 0); bg.addColorStop(0, 'rgba(255,243,176,' + (0.5 * clamp(night, 0, 1) * Math.abs(Math.cos(a))) + ')'); bg.addColorStop(1, 'rgba(255,243,176,0)'); c.fillStyle = bg; c.beginPath(); c.moveTo(x, by); c.lineTo(x + 300 * dir, by - 26); c.lineTo(x + 300 * dir, by + 26); c.closePath(); c.fill(); c.restore(); c.fillStyle = '#fff6c8'; c.beginPath(); c.arc(x, by, 3, 0, TAU); c.fill(); } c.fillStyle = rgb(mix([110, 120, 100], [10, 18, 28], night * 0.85)); c.beginPath(); c.moveTo(x - 40, hy + H * 0.05); c.lineTo(x - 18, hy - H * 0.01); c.lineTo(x + 20, hy - H * 0.01); c.lineTo(x + 45, hy + H * 0.05); c.fill(); }
        else if (o.k === 'boat') { const x = sx, yb = hy + H * 0.07 + o.v * H * 0.1 + Math.sin(t + o.x) * 1.5; c.fillStyle = rgb(mix([240, 240, 235], [150, 160, 190], night * 0.8)); c.beginPath(); c.moveTo(x, yb - 22 * o.s); c.lineTo(x + 12 * o.s, yb - 3); c.lineTo(x, yb - 3); c.fill(); c.fillStyle = rgb(mix([120, 70, 40], [20, 18, 24], night * 0.8)); c.beginPath(); c.moveTo(x - 12 * o.s, yb - 3); c.lineTo(x + 16 * o.s, yb - 3); c.lineTo(x + 11 * o.s, yb + 3); c.lineTo(x - 8 * o.s, yb + 3); c.fill(); if (night > 0.25) { c.fillStyle = '#ffd78a'; c.fillRect(x - 1, yb - 7, 2, 2); } }
        return; }
      if (region === 'alps') { y = baseM - prof(sx + offM, [[1, 3, 0.4], [0.6, 5, 2]]) * H * 0.07 + 2; if (o.k === 'pine') spruce(sx, y + 8, 30 * o.s, rgb(mix(col('near'), midC, 0.4))); else house(sx, y + 6, 22 * o.s, 12 * o.s, rgb(mix([150, 100, 60], [20, 20, 30], night * 0.8)), rgb(mix([90, 50, 40], [14, 14, 22], night * 0.8)), light > 0.4 && false); return; }
      if (region === 'north') { y = baseM - prof(sx + offM, [[1, 2, 1.1], [0.5, 6, 0.4]]) * H * 0.05 + 4; if (o.k === 'cabin') { house(sx, y, 26 * o.s, 12 * o.s, rgb(mix([120, 80, 50], [18, 18, 28], night * 0.8)), rgb(mix([235, 240, 248], [60, 70, 100], night)), false); c.fillStyle = 'rgba(220,225,235,' + (0.35 + 0.1 * light) + ')'; for (let k = 0; k < 4; k++) { const ph = (t * 0.5 + k * 0.25 + o.v) % 1; c.beginPath(); c.arc(sx + 6 + ph * 14, y - 24 * o.s - ph * 40, 3 + ph * 6, 0, TAU); c.globalAlpha = 0.35 * (1 - ph); c.fill(); c.globalAlpha = 1; } } else spruce(sx, y + 6, 34 * o.s, rgb(mix(col('near'), [30, 60, 55], 0.3)), true); return; }
      y = baseM + 4; if (o.k === 'mill') { const x = sx; c.fillStyle = rgb(mix([225, 215, 195], [20, 24, 36], night * 0.85)); c.beginPath(); c.moveTo(x - 7 * o.s, y); c.lineTo(x - 4 * o.s, y - 34 * o.s); c.lineTo(x + 4 * o.s, y - 34 * o.s); c.lineTo(x + 7 * o.s, y); c.fill(); c.strokeStyle = rgb(mix([240, 235, 220], [30, 34, 48], night * 0.85)); c.lineWidth = 2; const cx = x, cy = y - 34 * o.s, ang = t * 0.5 + o.x; for (let k = 0; k < 4; k++) { const a = ang + k * TAU / 4; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * 26 * o.s, cy + Math.sin(a) * 26 * o.s); c.stroke(); } }
      else if (o.k === 'farm') house(sx, y, 24 * o.s, 12 * o.s, rgb(mix([220, 200, 160], [24, 28, 40], night * 0.85)), rgb(mix([170, 70, 50], [26, 16, 22], night * 0.85)), false);
      else if (o.k === 'church') { const x = sx; c.fillStyle = rgb(mix([225, 220, 205], [24, 28, 42], night * 0.85)); c.fillRect(x - 8 * o.s, y - 14 * o.s, 16 * o.s, 14 * o.s); c.fillRect(x - 4 * o.s, y - 34 * o.s, 8 * o.s, 20 * o.s); tri(x, y - 34 * o.s, 6 * o.s, 14 * o.s, rgb(mix([120, 60, 50], [24, 16, 24], night * 0.85))); if (lit) { c.fillStyle = 'rgba(255,205,110,' + glow + ')'; c.fillRect(x - 1.5, y - 26 * o.s, 3, 5); } }
      else { c.fillStyle = rgb(mix(col('near'), midC, 0.5)); c.fillRect(sx - 2, y - 26 * o.s, 4, 26 * o.s); c.beginPath(); c.ellipse(sx, y - 28 * o.s, 4, 16 * o.s, 0, 0, TAU); c.fill(); }
    });
    // near layer
    const offN = off * 0.42, nearC = col('near'), gC = col('ground'), baseN = H * 0.76;
    hillPath(offN, baseN, H * 0.025, [[1, 3, 0.7], [0.5, 8, 2.2]], rgb(region === 'north' ? col('snow') : mix(gC, nearC, 0.35)), false);
    const fn = feats(region, 'near', 30, region === 'coast' ? ['round', 'round', 'house', 'fence', 'shrub'] : region === 'alps' ? ['pine', 'pine', 'chalet', 'pine'] : region === 'north' ? ['spruce', 'spruce', 'spruce', 'cabin'] : ['round', 'round', 'poplar', 'house', 'shrub']);
    drawF(fn, offN, 0.42, (o, sx) => {
      const y = baseN - prof(sx + offN, [[1, 3, 0.7], [0.5, 8, 2.2]]) * H * 0.025 + 3, nc = rgb(mix(nearC, [20, 40, 30], 0.2));
      if (o.k === 'round') round(sx, y, 56 * o.s, nc); else if (o.k === 'pine' || o.k === 'spruce') spruce(sx, y, 62 * o.s, nc, region === 'north'); else if (o.k === 'poplar') { c.fillStyle = nc; c.beginPath(); c.ellipse(sx, y - 34 * o.s, 5 * o.s, 34 * o.s, 0, 0, TAU); c.fill(); }
      else if (o.k === 'house' || o.k === 'chalet' || o.k === 'cabin') house(sx, y, 38 * o.s, 20 * o.s, rgb(mix(region === 'north' ? [120, 80, 52] : [226, 206, 168], [22, 26, 38], night * 0.85)), rgb(mix(region === 'north' ? [236, 240, 248] : [160, 66, 48], [30, 22, 30], night * 0.85)), region === 'north');
      else if (o.k === 'shrub') { c.fillStyle = nc; c.beginPath(); c.arc(sx, y - 6, 12 * o.s, 0, TAU); c.arc(sx + 12 * o.s, y - 3, 9 * o.s, 0, TAU); c.fill(); }
      else { c.strokeStyle = rgb(mix([150, 120, 80], [20, 24, 36], night * 0.85)); c.lineWidth = 2; c.beginPath(); c.moveTo(sx, y); c.lineTo(sx, y - 14); c.moveTo(sx + 24, y); c.lineTo(sx + 24, y - 14); c.moveTo(sx - 4, y - 10); c.lineTo(sx + 28, y - 10); c.moveTo(sx - 4, y - 5); c.lineTo(sx + 28, y - 5); c.stroke(); }
    });
    // ground under the track
    const gg = c.createLinearGradient(0, H * 0.74, 0, H); gg.addColorStop(0, rgb(mix(gC, nearC, 0.4))); gg.addColorStop(1, rgb(mix(gC, [0, 0, 0], 0.5))); c.fillStyle = gg; c.fillRect(0, H * 0.78, W, H * 0.22);
    // station, if the train is in one
    if (s.station) drawStation(c, W, H, s.station, light, night, t);
    // foreground: embankment, poles and wires
    const offP = off * 1.0, S = 640, ph = ((offP % S) + S) % S;
    c.fillStyle = rgb(mix([70, 60, 50], [4, 6, 10], night * 0.85)); c.fillRect(0, H * 0.9, W, H * 0.1);
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.5; for (let x = -((offP * 1.0) % 36); x < W; x += 36) { c.beginPath(); c.moveTo(x, H * 0.9); c.lineTo(x - 6, H); c.stroke(); }
    if (!s.station || s.station.cx < -W * 0.3 || s.station.cx > W * 1.3) {
      c.strokeStyle = rgb(mix([40, 30, 24], [3, 4, 8], night * 0.8)); for (let k = -1; k < W / S + 2; k++) { const x = k * S - ph + S * 0.5, x2 = x + S; c.lineWidth = 1; for (let w = 0; w < 3; w++) { c.beginPath(); c.moveTo(x, H * (0.5 + w * 0.03)); c.quadraticCurveTo((x + x2) / 2, H * (0.58 + w * 0.03), x2, H * (0.5 + w * 0.03)); c.stroke(); } c.lineWidth = 4; c.beginPath(); c.moveTo(x, H * 0.9); c.lineTo(x, H * 0.46); c.stroke(); c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - 12, H * 0.5); c.lineTo(x + 12, H * 0.5); c.stroke(); }
    }
    // snow (north) or drifting petals/dust elsewhere
    if (region === 'north') { const r = rng(21); c.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { const z = 0.3 + r() * 0.9, x = (((r() * W * 1.4 - off * 0.35 * z - t * 22 * z) % (W * 1.4)) + W * 1.4) % (W * 1.4) - W * 0.2, y = (r() * H + t * (30 + 40 * z)) % H; c.globalAlpha = 0.35 + 0.5 * z * (0.4 + 0.6 * light); c.fillRect(x + Math.sin(t + i) * 3, y, 1.2 + z * 1.6, 1.2 + z * 1.6); } c.globalAlpha = 1; }
    // glass: reflection of the cabin lamp, a diagonal sheen and a soft vignette
    if (night > 0.1) { const rg = c.createRadialGradient(W * 0.14, H * 0.95, 0, W * 0.14, H * 0.95, H * 0.9); rg.addColorStop(0, 'rgba(255,200,120,' + (0.3 * night) + ')'); rg.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = rg; c.fillRect(0, 0, W, H); const rg2 = c.createRadialGradient(W * 0.88, H * 1.0, 0, W * 0.88, H * 1.0, H * 0.7); rg2.addColorStop(0, 'rgba(255,200,120,' + (0.16 * night) + ')'); rg2.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = rg2; c.fillRect(0, 0, W, H); }
    const sh = c.createLinearGradient(0, 0, W, H); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.32, 'rgba(255,255,255,.055)'); sh.addColorStop(0.42, 'rgba(255,255,255,0)'); sh.addColorStop(0.62, 'rgba(255,255,255,.04)'); sh.addColorStop(0.7, 'rgba(255,255,255,0)'); c.fillStyle = sh; c.fillRect(0, 0, W, H);
    const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.4)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
  }

  function drawStation(c, W, H, st, light, night, t) {
    const cx = st.cx, pw = W * 0.9, x0 = cx - pw / 2, yTop = H * 0.12, yPl = H * 0.8;
    if (x0 > W + 40 || x0 + pw < -40) return;
    const brick = mix([150, 80, 62], [38, 22, 26], night * 0.75), stone = mix([196, 188, 170], [58, 56, 66], night * 0.75), lit = night > 0.25, glow = clamp(night * 1.3, 0, 1);
    c.fillStyle = rgb(brick); c.fillRect(x0, H * 0.3, pw, yPl - H * 0.3);
    c.fillStyle = rgb(mix(brick, [0, 0, 0], 0.3)); for (let y = H * 0.3; y < yPl; y += 14) c.fillRect(x0, y, pw, 1);
    const n = Math.max(3, Math.round(pw / 150)); for (let i = 0; i < n; i++) { const wx = x0 + pw * (i + 0.5) / n, ww = Math.min(54, pw / n * 0.4), wy = H * 0.4, wh = H * 0.22; c.fillStyle = lit ? 'rgba(255,205,110,' + (0.4 + 0.6 * glow) + ')' : 'rgba(60,80,110,.8)'; c.beginPath(); c.moveTo(wx - ww / 2, wy + wh); c.lineTo(wx - ww / 2, wy + ww / 2); c.arc(wx, wy + ww / 2, ww / 2, Math.PI, 0); c.lineTo(wx + ww / 2, wy + wh); c.fill(); c.fillStyle = rgb(mix(stone, [0, 0, 0], 0.4)); c.fillRect(wx - 1, wy, 2, wh); }
    c.fillStyle = rgb(mix([54, 44, 40], [10, 10, 16], night * 0.7)); c.fillRect(x0 - 20, yTop, pw + 40, H * 0.13); c.fillStyle = rgb(mix([88, 66, 50], [18, 16, 24], night * 0.7)); c.fillRect(x0 - 20, yTop + H * 0.13, pw + 40, 5);
    // name board
    const bw = Math.min(pw * 0.7, 360), bx = cx - bw / 2, by = yTop + H * 0.05; c.fillStyle = rgb(mix([246, 238, 214], [150, 144, 128], night * 0.5)); const bh = Math.max(H * 0.15, 26); c.fillRect(bx, by, bw, bh); c.strokeStyle = '#2a1a10'; c.lineWidth = 3; c.strokeRect(bx + 2, by + 2, bw - 4, bh - 4);
    c.fillStyle = '#2a1a10'; c.textAlign = 'center'; c.textBaseline = 'middle'; const fs = Math.min(Math.max(H * 0.085, 15), bw / (Math.max(6, st.name.length) * 0.62)); c.font = '700 ' + fs + 'px Georgia, serif'; c.fillText(st.name.toUpperCase(), cx, by + bh / 2); c.textAlign = 'start'; c.textBaseline = 'alphabetic';
    c.strokeStyle = '#2a1a10'; c.lineWidth = 2; c.beginPath(); c.moveTo(bx + 20, yTop + H * 0.05); c.lineTo(bx + 20, yTop + H * 0.02); c.moveTo(bx + bw - 20, yTop + H * 0.05); c.lineTo(bx + bw - 20, yTop + H * 0.02); c.stroke();
    // platform
    c.fillStyle = rgb(stone); c.fillRect(x0 - 40, yPl, pw + 80, H * 0.1); c.fillStyle = '#e6c75a'; c.fillRect(x0 - 40, yPl + H * 0.08, pw + 80, 3);
    // lamps
    const lampN = Math.max(2, Math.round(pw / 220)); for (let i = 0; i < lampN; i++) { const lx = x0 + pw * (i + 0.5) / lampN; c.fillStyle = '#1c1410'; c.fillRect(lx - 1.5, H * 0.46, 3, yPl - H * 0.46); if (lit || light < 0.6) { const lg = c.createRadialGradient(lx, H * 0.46, 0, lx, H * 0.46, 70); lg.addColorStop(0, 'rgba(255,214,140,' + (0.65 * Math.max(glow, 0.25)) + ')'); lg.addColorStop(1, 'rgba(255,214,140,0)'); c.fillStyle = lg; c.fillRect(lx - 70, H * 0.46 - 70, 140, 140); } c.fillStyle = '#ffe9b0'; c.beginPath(); c.arc(lx, H * 0.46, 4, 0, TAU); c.fill(); }
    // clock
    c.fillStyle = '#f4ecd2'; c.beginPath(); c.arc(cx + pw * 0.3, yTop + H * 0.2, 11, 0, TAU); c.fill(); c.strokeStyle = '#2a1a10'; c.lineWidth = 1.5; c.stroke(); const hh = new Date(); c.beginPath(); c.moveTo(cx + pw * 0.3, yTop + H * 0.2); c.lineTo(cx + pw * 0.3 + Math.sin(hh.getMinutes() / 60 * TAU) * 8, yTop + H * 0.2 - Math.cos(hh.getMinutes() / 60 * TAU) * 8); c.moveTo(cx + pw * 0.3, yTop + H * 0.2); c.lineTo(cx + pw * 0.3 + Math.sin((hh.getHours() % 12 + hh.getMinutes() / 60) / 12 * TAU) * 5, yTop + H * 0.2 - Math.cos((hh.getHours() % 12 + hh.getMinutes() / 60) / 12 * TAU) * 5); c.stroke();
    // people and luggage on the platform
    const r = rng(hashS(st.name)); for (let i = 0; i < 5; i++) { const px = x0 + pw * (0.1 + 0.8 * r()), sc = 0.8 + r() * 0.4, body = mix([60, 60, 80], [14, 14, 22], night * 0.7); c.fillStyle = rgb(body); c.beginPath(); c.ellipse(px, yPl - 14 * sc, 6 * sc, 12 * sc, 0, 0, TAU); c.fill(); c.fillStyle = rgb(mix([226, 190, 160], [60, 50, 50], night * 0.6)); c.beginPath(); c.arc(px, yPl - 30 * sc, 4.5 * sc, 0, TAU); c.fill(); if (r() < 0.5) { c.fillStyle = rgb(mix([120, 80, 50], [24, 18, 14], night * 0.7)); c.fillRect(px + 8 * sc, yPl - 8 * sc, 12 * sc, 8 * sc); } }
    // steam
    c.fillStyle = 'rgba(235,235,240,.4)'; for (let k = 0; k < 7; k++) { const ph = (t * 0.25 + k / 7) % 1; c.globalAlpha = 0.4 * (1 - ph); c.beginPath(); c.arc(x0 + pw * 0.15 + Math.sin(k) * 14 + ph * 40, H * 0.95 - ph * H * 0.45, 12 + ph * 30, 0, TAU); c.fill(); } c.globalAlpha = 1;
  }

  /* ---------- the window: a controller that animates the scenery ---------- */
  function windowCtl(canvas, o) {
    o = o || {}; const c = canvas.getContext('2d'), CRUISE = 340; let W = 0, H = 0, dpr = 1, last = 0, t = 0, off = 1000 + Math.random() * 600, v = CRUISE, mode = 'cruise', raf = 0, dead = false, hour = null, hourAt = 0, info = o.info || { light: 1, rise: 6.5, set: 18.5 };
    let region = o.region || 'plains', prev = null, blend = 1, station = null, mp = null;   // station = { sw, name } in near-layer units
    const reduced = (() => { try { return root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
    const size = () => { const w = canvas.clientWidth | 0, h = canvas.clientHeight | 0; if (!w || !h) return false; const d = Math.min(root.devicePixelRatio || 1, 1.5); if (w !== W || h !== H || d !== dpr) { W = w; H = h; dpr = d; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); } return true; };
    const clockHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; };
    const state = (rg, a) => ({ region: rg, light: info.light, hour: hour == null ? clockHour() : hour, rise: info.rise, set: info.set, t, off: off, station: station ? { cx: station.sw - off, name: station.name } : null });
    function draw() {
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      if (prev && blend < 1) { paint(c, W, H, state(prev)); c.globalAlpha = sm(blend); paint(c, W, H, state(region)); c.globalAlpha = 1; } else paint(c, W, H, state(region));
    }
    function tick(ts) {
      if (dead) return; if (!canvas.isConnected) { dead = true; return; } raf = root.requestAnimationFrame(tick);
      if (root.document && root.document.hidden) { last = ts; return; }
      const dt = Math.min(0.06, last ? (ts - last) / 1000 : 0.016); last = ts; if (dt <= 0 || !size()) return;
      t += dt; const cr = reduced ? CRUISE * 0.15 : CRUISE;
      if (mode === 'cruise') v += (cr - v) * Math.min(1, dt * 1.2);
      else if (mode === 'arriving') { mp.t += dt; const p = clamp(mp.t / mp.T, 0, 1); v = mp.v0 * (1 - p); if (p >= 1) { v = 0; mode = 'stopped'; off = station.sw - W / 2; if (o.onStopped) o.onStopped(); } }
      else if (mode === 'departing') { mp.t += dt; const p = clamp(mp.t / mp.T, 0, 1); v = cr * 1.35 * sm(p); if (p >= 1) { mode = 'cruise'; if (o.onDeparted) o.onDeparted(); } }
      else v = 0;
      off += v * dt; if (station && mode !== 'arriving' && mode !== 'stopped' && station.sw - off < -W) station = null;
      if (blend < 1) blend = Math.min(1, blend + dt / 1.6);
      draw();
    }
    const api = {
      start() { if (!raf) raf = root.requestAnimationFrame(tick); return api; },
      setInfo(i) { info = i; }, setHour(h) { hour = h; },
      setRegion(r) { if (r === region) return; prev = region; region = r; blend = 0; },
      arrive(name) { size(); const dist = Math.max(W + 40, 900), v0 = Math.max(v, 160); station = { sw: off + dist + W / 2, name }; mp = { t: 0, T: 2 * dist / v0, v0 }; mode = 'arriving'; },
      stopAt(name) { size(); station = { sw: off + W / 2, name }; mode = 'stopped'; v = 0; },
      depart() { if (mode === 'cruise' && !station) return; mp = { t: 0, T: 3.2 }; mode = 'departing'; },
      mode() { return mode; }, speed() { return v; }, region() { return region },
      destroy() { dead = true; if (raf && root.cancelAnimationFrame) root.cancelAnimationFrame(raf); raf = 0; }
    };
    return api;
  }

  /* ---------- passengers: SVG busts with faces (neutral, happy, thinking, surprised, sly, worried) and poses (idle, point, wave, hold) ---------- */
  const LOOK = {
    conductor: { skin: '#e8b894', hair: '#4a3a2a', hs: 'short', hat: 'conductor', suit: '#1c2c52', trim: '#d8b050', tie: '#a82a2a', mus: 'thin', prop: 'punch' },
    porter: { skin: '#8a5a3c', hair: '#1a1410', hs: 'short', hat: 'cap', suit: '#7a2a2a', trim: '#d8b050', tie: '#e8d8a8', prop: 'bag' },
    journalist: { skin: '#f1c9a5', hair: '#6a3a22', hs: 'bob', hat: 'press', suit: '#3d5a6a', trim: '#cbb88a', tie: '#e8e0c8', prop: 'notebook' },
    traveller: { skin: '#d9b79b', hair: '#555566', hs: 'short', hat: 'fedora', suit: '#3c3c46', trim: '#8c8c96', scarf: '#6a4a5a', shadow: 1, prop: 'envelope' },
    holt: { skin: '#efc9a8', hair: '#e8e8e8', hs: 'sides', glasses: 'round', mus: 'walrus', suit: '#7a6a44', trim: '#5a4a2a', tie: '#2a4a2a', prop: 'ticket' },
    lena: { skin: '#7a4e34', hair: '#1a1210', hs: 'buns', suit: '#b03a3a', trim: '#e8d8a8', tie: null, prop: 'ticket' },
    tessel: { skin: '#f0cfb0', hair: '#cfcfcf', hs: 'bald', hat: 'tophat', glasses: 'monocle', mus: 'curl', suit: '#2a2a3a', trim: '#aaaab8', tie: '#a02a2a', prop: 'ticket' },
    ned: { skin: '#e3b08c', hair: '#2a1a10', hs: 'short', hat: 'flatcap', stubble: 1, suit: '#5a3a5a', trim: '#c8a860', tie: '#e8d8a8', prop: 'ticket' },
    mira: { skin: '#e0a98a', hair: '#8a3a1a', hs: 'curly', glasses: 'rect', suit: '#2f6a5a', trim: '#e8d8a8', tie: null, prop: 'ticket' }
  };
  const SKINS = ['#f1c9a5', '#e8b894', '#d9a47c', '#b57c58', '#8a5a3c', '#6a4430'], HAIRS = ['#1a1210', '#3a2418', '#6a3a22', '#8a5a2a', '#b08a4a', '#8a8a92', '#d8d8d8'], SUITS = ['#2c3e66', '#5a2f3a', '#3a5a4a', '#6a4a2a', '#44445e', '#6a3a5a'], HSTY = ['short', 'bob', 'curly', 'buns', 'short', 'sides'];
  const lookFor = id => { if (LOOK[id]) return LOOK[id]; const r = rng(hashS(String(id))), p = a => a[Math.floor(r() * a.length)]; return { skin: p(SKINS), hair: p(HAIRS), hs: p(HSTY), hat: r() < 0.3 ? p(['cap', 'fedora', 'flatcap']) : null, glasses: r() < 0.3 ? p(['round', 'rect']) : null, mus: r() < 0.2 ? 'thin' : null, suit: p(SUITS), trim: '#d8b050', tie: r() < 0.6 ? '#a83a3a' : null, prop: 'ticket' }; };
  const darker = (h, k) => { const c = HX(h); return rgb([c[0] * k, c[1] * k, c[2] * k]); };
  function person(id, mood, pose, opts) {
    const L = lookFor(id), m = mood || 'neutral', ps = pose || 'idle', o = opts || {}, sk = L.skin, sd = darker(sk, 0.82), k = [];
    const ink = '#2a1a12';
    // back hair
    if (L.hs === 'bob') k.push('<path d="M31 56C29 80 34 96 44 98L44 62ZM89 56C91 80 86 96 76 98L76 62Z" fill="' + L.hair + '"/>');
    if (L.hs === 'buns') k.push('<circle cx="35" cy="36" r="11" fill="' + L.hair + '"/><circle cx="85" cy="36" r="11" fill="' + L.hair + '"/>');
    if (L.hs === 'curly') for (let i = 0; i < 9; i++) { const a = Math.PI * (0.95 + i * 0.13); k.push('<circle cx="' + (60 + Math.cos(a) * 31).toFixed(1) + '" cy="' + (58 + Math.sin(a) * 32).toFixed(1) + '" r="9" fill="' + L.hair + '"/>'); }
    // body
    k.push('<path d="M8 150C8 120 28 107 60 107C92 107 112 120 112 150Z" fill="' + L.suit + '"/>');
    k.push('<path d="M60 107L44 150M60 107L76 150" stroke="' + darker(L.suit, 0.65) + '" stroke-width="2.5" fill="none"/>');
    k.push('<path d="M40 109L60 134L80 109L72 106L60 118L48 106Z" fill="' + darker(L.suit, 0.75) + '"/>');
    if (L.tie) k.push('<path d="M56 116L64 116L66 142L60 148L54 142Z" fill="' + L.tie + '"/>'); else k.push('<path d="M50 108Q60 120 70 108Z" fill="' + sd + '"/>');
    if (L.trim) { k.push('<circle cx="46" cy="132" r="2.4" fill="' + L.trim + '"/><circle cx="74" cy="132" r="2.4" fill="' + L.trim + '"/>'); }
    if (L.scarf) k.push('<path d="M40 100Q60 118 80 100L84 112Q60 130 36 112Z" fill="' + L.scarf + '"/>');
    k.push('<rect x="51" y="88" width="18" height="22" rx="6" fill="' + sd + '"/>');
    k.push('<circle cx="33" cy="66" r="5" fill="' + sk + '"/><circle cx="87" cy="66" r="5" fill="' + sk + '"/>');
    k.push('<ellipse cx="60" cy="64" rx="27" ry="31" fill="' + sk + '"/>');
    // front hair
    const hh = L.hair;
    if (L.hs === 'short' || L.hs === 'bob' || L.hs === 'buns') k.push('<path d="M33 60C30 36 44 30 60 30C76 30 90 36 87 60C82 48 74 43 60 43C46 43 38 48 33 60Z" fill="' + hh + '"/>');
    if (L.hs === 'curly') k.push('<path d="M34 54C36 38 46 32 60 32C74 32 84 38 86 54C78 44 70 42 60 42C50 42 42 44 34 54Z" fill="' + hh + '"/>');
    if (L.hs === 'sides') k.push('<path d="M33 56C31 62 33 70 35 74L38 60ZM87 56C89 62 87 70 85 74L82 60Z" fill="' + hh + '"/><path d="M36 44Q60 34 84 44Q60 38 36 44Z" fill="' + hh + '"/>');
    // face
    const eyeY = 64, ex = [48, 72], pupil = m === 'thinking' ? [2.5, -2] : m === 'sly' ? [1.5, 0.5] : [0, 0.3];
    let eyes = '', brows = '', mouth = '', extra = '';
    const eye = (x, side) => {
      if (m === 'happy') return '<path d="M' + (x - 6) + ' ' + (eyeY + 1) + 'Q' + x + ' ' + (eyeY - 7) + ' ' + (x + 6) + ' ' + (eyeY + 1) + '" fill="none" stroke="' + ink + '" stroke-width="2.4" stroke-linecap="round"/>';
      const rx = m === 'surprised' ? 6.6 : 5.6, ry = m === 'surprised' ? 8 : m === 'sly' ? 3.6 : 6.4;
      let e = '<ellipse cx="' + x + '" cy="' + eyeY + '" rx="' + rx + '" ry="' + ry + '" fill="#fbf8f0" stroke="' + ink + '" stroke-width="1"/><circle cx="' + (x + pupil[0]) + '" cy="' + (eyeY + pupil[1]) + '" r="' + (m === 'surprised' ? 2.6 : 3.4) + '" fill="#2a1c14"/><circle cx="' + (x + pupil[0] + 1.1) + '" cy="' + (eyeY + pupil[1] - 1.2) + '" r="1" fill="#fff"/>';
      if (m === 'sly') e += '<path d="M' + (x - 6.5) + ' ' + (eyeY - 0.5) + 'Q' + x + ' ' + (eyeY - 5) + ' ' + (x + 6.5) + ' ' + (eyeY - 0.5) + 'L' + (x + 6.5) + ' ' + (eyeY - 5) + 'L' + (x - 6.5) + ' ' + (eyeY - 5) + 'Z" fill="' + sk + '"/>';
      return e;
    };
    eyes = eye(ex[0], -1) + eye(ex[1], 1);
    const bw = (x, dy, rot) => '<path d="M' + (x - 7) + ' ' + (dy) + 'L' + (x + 7) + ' ' + (dy + rot) + '" stroke="' + (L.hs === 'bald' || L.hs === 'sides' ? '#9a9a9a' : darker(hh, 0.9)) + '" stroke-width="3" stroke-linecap="round"/>';
    if (m === 'neutral') brows = bw(48, 54, 0) + bw(72, 54, 0);
    else if (m === 'happy') brows = bw(48, 52, -1) + bw(72, 52, 1);
    else if (m === 'thinking') brows = bw(48, 55, 1) + bw(72, 50, -3);
    else if (m === 'surprised') brows = bw(48, 47, -1) + bw(72, 47, 1);
    else if (m === 'sly') brows = bw(48, 55, 3) + bw(72, 50, -1);
    else brows = bw(48, 55, -4) + bw(72, 55, 4);
    if (m === 'neutral') mouth = '<path d="M51 80Q60 84 69 80" fill="none" stroke="' + ink + '" stroke-width="2.2" stroke-linecap="round"/>';
    else if (m === 'happy') mouth = '<path d="M47 77Q60 94 73 77Z" fill="#7a2a2a" stroke="' + ink + '" stroke-width="1.6" stroke-linejoin="round"/><path d="M52 82Q60 88 68 82" fill="#e87a7a"/>';
    else if (m === 'thinking') mouth = '<path d="M52 82Q60 79 69 83" fill="none" stroke="' + ink + '" stroke-width="2.2" stroke-linecap="round"/>';
    else if (m === 'surprised') mouth = '<ellipse cx="60" cy="82" rx="4.6" ry="6" fill="#6a2020" stroke="' + ink + '" stroke-width="1.4"/>';
    else if (m === 'sly') mouth = '<path d="M50 80Q62 86 72 76" fill="none" stroke="' + ink + '" stroke-width="2.2" stroke-linecap="round"/>';
    else mouth = '<path d="M50 84Q60 76 70 84" fill="none" stroke="' + ink + '" stroke-width="2.2" stroke-linecap="round"/>';
    if (m === 'happy') extra += '<ellipse cx="40" cy="74" rx="5" ry="3" fill="#e8806a" opacity=".45"/><ellipse cx="80" cy="74" rx="5" ry="3" fill="#e8806a" opacity=".45"/>';
    if (m === 'worried') extra += '<path d="M85 46q4 6 0 10q-4-4 0-10z" fill="#8fd0ff" stroke="#4a8ab8" stroke-width=".8"/>';
    if (m === 'thinking') extra += '<g fill="#fff" stroke="#6a5a4a" stroke-width="1" opacity=".95"><circle cx="100" cy="30" r="2.5"/><circle cx="106" cy="20" r="4"/></g>';
    k.push('<path d="M60 66Q56 74 60 76" fill="none" stroke="' + darker(sk, 0.7) + '" stroke-width="1.6" stroke-linecap="round"/>');
    k.push(brows + eyes + mouth + extra);
    if (L.stubble) k.push('<path d="M40 76Q60 100 80 76Q80 90 60 96Q40 90 40 76Z" fill="#000" opacity=".12"/>');
    if (L.mus === 'thin') k.push('<path d="M49 76Q60 72 71 76Q60 74 49 76Z" stroke="' + darker(hh, 0.8) + '" stroke-width="2.2" fill="none"/>');
    if (L.mus === 'walrus') k.push('<path d="M44 76Q52 70 60 74Q68 70 76 76Q74 84 66 80Q60 77 54 80Q46 84 44 76Z" fill="' + hh + '"/>');
    if (L.mus === 'curl') k.push('<path d="M46 77Q54 72 60 75Q66 72 74 77M46 77q-4 1-3 5M74 77q4 1 3 5" stroke="' + darker(hh, 0.8) + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>');
    if (L.glasses === 'round') k.push('<circle cx="48" cy="64" r="9" fill="none" stroke="#6a5a3a" stroke-width="1.8"/><circle cx="72" cy="64" r="9" fill="none" stroke="#6a5a3a" stroke-width="1.8"/><path d="M57 64h6" stroke="#6a5a3a" stroke-width="1.8"/>');
    if (L.glasses === 'rect') k.push('<rect x="39" y="57" width="18" height="14" rx="3" fill="none" stroke="#2a2a3a" stroke-width="2"/><rect x="63" y="57" width="18" height="14" rx="3" fill="none" stroke="#2a2a3a" stroke-width="2"/><path d="M57 63h6" stroke="#2a2a3a" stroke-width="2"/>');
    if (L.glasses === 'monocle') k.push('<circle cx="72" cy="64" r="9.5" fill="none" stroke="#c8a850" stroke-width="2"/><path d="M80 70Q86 90 80 104" fill="none" stroke="#c8a850" stroke-width="1"/>');
    // hats
    const H2 = L.hat;
    if (H2 === 'conductor') k.push('<path d="M31 46C31 22 89 22 89 46Z" fill="#1c2c52"/><rect x="28" y="43" width="64" height="7" rx="3" fill="#10193a"/><rect x="31" y="38" width="58" height="5" fill="#d8b050"/><circle cx="60" cy="33" r="5" fill="#e8c860" stroke="#8a6a22"/>');
    if (H2 === 'cap') k.push('<path d="M32 46C32 24 88 24 88 46Z" fill="#5a1f1f"/><path d="M28 46Q60 56 92 46L92 42L28 42Z" fill="#3a1212"/><circle cx="60" cy="35" r="4" fill="#d8b050"/>');
    if (H2 === 'flatcap') k.push('<path d="M30 46C34 26 86 26 90 46Z" fill="#4a3a30"/><path d="M26 47Q60 50 94 47L90 42L30 42Z" fill="#33281f"/>');
    if (H2 === 'press') k.push('<path d="M30 46C34 28 86 28 90 46Z" fill="#7a6a4a"/><rect x="24" y="43" width="72" height="5" rx="2.5" fill="#5a4a30"/><rect x="74" y="34" width="12" height="9" fill="#f4ecd2" stroke="#6a5a3a" stroke-width=".8"/><path d="M76 37h8M76 40h6" stroke="#6a5a3a" stroke-width=".8"/>');
    if (H2 === 'fedora') k.push('<path d="M36 44C36 22 84 22 84 44Z" fill="#33333c"/><rect x="36" y="38" width="48" height="6" fill="#18181e"/><ellipse cx="60" cy="45" rx="38" ry="7" fill="#2a2a32"/>');
    if (H2 === 'tophat') k.push('<rect x="38" y="6" width="44" height="38" rx="2" fill="#1c1c24"/><rect x="38" y="30" width="44" height="6" fill="#a02a2a"/><ellipse cx="60" cy="44" rx="34" ry="6" fill="#16161c"/>');
    if (L.shadow) k.push('<path d="M33 52C33 52 60 40 87 52L87 70Q60 62 33 70Z" fill="#000" opacity=".5"/>');
    // arms and props
    if (ps === 'point') k.push('<path d="M92 114C104 108 110 96 110 84" stroke="' + L.suit + '" stroke-width="13" stroke-linecap="round" fill="none"/><circle cx="110" cy="80" r="6" fill="' + sk + '"/><path d="M110 76L110 62" stroke="' + sk + '" stroke-width="4.5" stroke-linecap="round"/>');
    if (ps === 'wave') k.push('<path d="M26 114C14 108 10 94 12 82" stroke="' + L.suit + '" stroke-width="13" stroke-linecap="round" fill="none"/><circle cx="12" cy="76" r="7" fill="' + sk + '"/><path d="M6 70L5 63M10 68L9 60M14 68L15 60M18 71L21 64" stroke="' + sk + '" stroke-width="3" stroke-linecap="round"/>');
    if (ps === 'hold') {
      const pr = L.prop;
      k.push('<path d="M20 150Q24 128 44 128M100 150Q96 128 76 128" stroke="' + L.suit + '" stroke-width="14" stroke-linecap="round" fill="none"/>');
      if (pr === 'punch') k.push('<g transform="translate(60 128) rotate(-12)"><rect x="-17" y="-9" width="22" height="16" rx="3" fill="#f1e6c8" stroke="#8a6a22"/><circle cx="-10" cy="-1" r="2.4" fill="#2a1a12"/><path d="M6 -4L20 -14M6 4L22 4" stroke="#b0b0b8" stroke-width="3.5" stroke-linecap="round"/><circle cx="24" cy="4" r="2" fill="#d8b050"/></g>');
      else if (pr === 'notebook') k.push('<g transform="translate(60 128) rotate(-6)"><rect x="-17" y="-12" width="34" height="24" rx="2" fill="#7a2f2f"/><rect x="-14" y="-10" width="28" height="20" fill="#f4ecd2"/><path d="M-10 -4h20M-10 1h20M-10 6h12" stroke="#8a7a5a" stroke-width="1"/></g>');
      else if (pr === 'envelope') k.push('<g transform="translate(60 128) rotate(5)"><rect x="-17" y="-10" width="34" height="22" rx="1.5" fill="#efe3c0" stroke="#8a7a5a"/><path d="M-17 -10L0 3L17 -10" stroke="#8a7a5a" fill="none"/><circle cx="0" cy="3" r="3" fill="#a02a2a"/></g>');
      else if (pr === 'bag') k.push('<g transform="translate(60 132)"><rect x="-18" y="-8" width="36" height="22" rx="3" fill="#7a5230"/><path d="M-9 -8Q0 -20 9 -8" stroke="#4a3018" stroke-width="3" fill="none"/><rect x="-3" y="0" width="6" height="5" fill="#d8b050"/></g>');
      else k.push('<g transform="translate(60 128) rotate(-4)"><rect x="-17" y="-10" width="34" height="20" rx="2" fill="#f1e6c8" stroke="#8a6a22"/><circle cx="-8" cy="0" r="3" fill="#2a1c14" opacity=".5"/><path d="M0 -6h12M0 0h12M0 5h8" stroke="#8a6a22" stroke-width="1.2"/></g>');
      k.push('<circle cx="44" cy="130" r="6" fill="' + sk + '"/><circle cx="76" cy="130" r="6" fill="' + sk + '"/>');
    }
    const label = o.label || id;
    return '<svg class="ex-person" viewBox="0 0 120 150" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc(label) + ', ' + esc(m) + '">' + k.join('') + '</svg>';
  }

  /* ---------- stamps (ticket punches), postcards, train cars, carriage decorations ---------- */
  let uid = 0;
  const INK = { coast: '#1e4a8a', alps: '#5a2a7a', plains: '#8a1f2a', north: '#1f5a4a' };
  function stamp(info, o) {
    o = o || {}; const id = 'st' + (++uid), ink = o.ink || INK[info.region] || '#8a1f2a', rot = o.rot != null ? o.rot : ((hashS(info.name) % 17) - 8), name = String(info.name || '').toUpperCase(), sym = SYMS[info.sym] || SYMS.arch, date = o.date || '';
    const fs = name.length > 11 ? 8 : name.length > 8 ? 9.5 : 11;
    return '<svg class="ex-stamp" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Stamp: ' + esc(info.name) + '"><defs><filter id="' + id + 'f" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="' + (hashS(info.name) % 90) + '" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -7 4.3" result="a"/><feComposite in="SourceGraphic" in2="a" operator="in" result="e"/><feDisplacementMap in="e" in2="n" scale="1.6"/></filter>' +
      '<path id="' + id + 't" d="M20 62A40 40 0 0 1 100 62"/><path id="' + id + 'b" d="M12 62A48 48 0 0 0 108 62"/></defs>' +
      '<g filter="url(#' + id + 'f)" transform="rotate(' + rot + ' 60 60)" fill="' + ink + '" stroke="' + ink + '"><circle cx="60" cy="60" r="56" fill="none" stroke-width="3.2"/><circle cx="60" cy="60" r="50" fill="none" stroke-width="1.2"/>' +
      '<text font-family="Georgia,serif" font-weight="700" font-size="' + fs + '" letter-spacing="1.6" stroke="none" text-anchor="middle"><textPath href="#' + id + 't" startOffset="50%">' + esc(name) + '</textPath></text>' +
      '<text font-family="Georgia,serif" font-weight="700" font-size="7.5" letter-spacing="2" stroke="none" text-anchor="middle"><textPath href="#' + id + 'b" startOffset="50%">NIGHT EXPRESS</textPath></text>' +
      '<g transform="translate(43 36) scale(.85)" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="' + sym + '"/></g>' +
      '<path d="M26 66H94" stroke-width="1" fill="none"/><text x="60" y="80" font-family="Georgia,serif" font-size="7.5" font-weight="700" text-anchor="middle" stroke="none">' + esc(date || info.country || '') + '</text>' +
      '<path d="M44 86l3.5 3.5L60 82l12.5 7.5L76 86" stroke-width="1.2" fill="none"/></g></svg>';
  }

  function carIcon(kind, on) {
    const win = on ? '#ffd68a' : '#a28a56', body = { sleeper: '#7a2a34', dining: '#e6dcc0', library: '#5a3c24', puzzle: '#2e5b4a', obs: '#3a3f66', engine: '#1c1c22' }[kind] || '#555';
    const sym = { sleeper: '<path d="M44 33h32v6H44zM44 29v10M76 33v6" stroke="#f1e6c8" stroke-width="2" fill="none"/>', dining: '<path d="M52 27v12M49 27v5M55 27v5M70 27c-3 0-3 7 0 7v5" stroke="#6a4a2a" stroke-width="2" fill="none"/>', library: '<path d="M46 38V27h12v11zM60 38V27h12v11z" fill="none" stroke="#f1e6c8" stroke-width="2"/>', puzzle: '<path d="M52 39h16M54 39l-1-6 4-2-2-5 5 2 5 3-3 8" stroke="#f1e6c8" stroke-width="2" fill="none" stroke-linejoin="round"/>', obs: '', engine: '' }[kind] || '';
    const wins = kind === 'obs' ? '<path d="M14 40V24q0-8 8-8h74q8 0 8 8v16z" fill="' + win + '" stroke="#d8b050" stroke-width="2"/><path d="M42 40V16M70 40V16M98 40V16" stroke="#d8b050" stroke-width="1.5"/>' : '';
    if (kind === 'engine') return '<svg class="ex-car" viewBox="0 0 140 64" xmlns="http://www.w3.org/2000/svg"><rect x="8" y="22" width="76" height="26" rx="8" fill="#1c1c22"/><rect x="84" y="12" width="40" height="36" rx="3" fill="#2a2a32"/><rect x="90" y="18" width="14" height="14" rx="2" fill="' + win + '"/><rect x="108" y="18" width="10" height="14" rx="2" fill="' + win + '"/><rect x="18" y="8" width="12" height="16" fill="#1c1c22"/><rect x="14" y="5" width="20" height="5" rx="2" fill="#d8b050"/><circle cx="48" cy="22" r="6" fill="#d8b050"/><path d="M8 42H84" stroke="#d8b050" stroke-width="2"/><path d="M8 48L0 56H12Z" fill="#555"/><g fill="#33333c" stroke="#d8b050" stroke-width="1.5"><circle cx="30" cy="52" r="9"/><circle cx="52" cy="52" r="9"/><circle cx="74" cy="52" r="9"/><circle cx="110" cy="54" r="7"/></g>' + (on ? '<g fill="#fff" opacity=".7"><circle cx="24" cy="2" r="3"/></g>' : '') + '</svg>';
    return '<svg class="ex-car" viewBox="0 0 140 64" xmlns="http://www.w3.org/2000/svg"><path d="M6 24Q8 12 20 12H120Q132 12 134 24V48H6Z" fill="' + body + '"/><path d="M6 24H134M6 44H134" stroke="#d8b050" stroke-width="2"/>' + (wins || [20, 46, 72, 98].map(x => '<rect x="' + x + '" y="17" width="20" height="12" rx="3" fill="' + win + '" stroke="#d8b050" stroke-width="1.4"/>').join('')) + (kind === 'obs' ? '' : sym) + '<g fill="#22222a" stroke="#d8b050" stroke-width="1.3"><circle cx="28" cy="54" r="7"/><circle cx="46" cy="54" r="7"/><circle cx="94" cy="54" r="7"/><circle cx="112" cy="54" r="7"/></g><path d="M0 40H6M134 40H140" stroke="#999" stroke-width="3"/></svg>';
  }

  function deco(kind) {
    const r = rng(hashS('deco' + kind)), k = [];
    if (kind === 'library') { const cols = ['#7a2a34', '#2e5b4a', '#3a3f66', '#8a6a2a', '#5a3c24', '#6a3a5a', '#cbb88a']; for (let row = 0; row < 3; row++) { k.push('<rect x="0" y="' + (row * 40 + 36) + '" width="600" height="4" fill="#3a2314"/>'); let x = 4; while (x < 590) { const w = 6 + r() * 9, h = 20 + r() * 14, c = cols[Math.floor(r() * cols.length)]; k.push('<rect x="' + x.toFixed(1) + '" y="' + (row * 40 + 36 - h).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + c + '"/><rect x="' + (x + 1).toFixed(1) + '" y="' + (row * 40 + 36 - h + 4).toFixed(1) + '" width="' + Math.max(1, w - 2).toFixed(1) + '" height="2" fill="#d8b050" opacity=".7"/>'); x += w + 1; } } }
    else if (kind === 'dining') { for (let i = 0; i < 4; i++) { const x = 70 + i * 150; k.push('<path d="M' + x + ' 0V18" stroke="#8a6a22" stroke-width="2"/><path d="M' + (x - 18) + ' 34Q' + x + ' 8 ' + (x + 18) + ' 34Z" fill="#c9893a"/><ellipse cx="' + x + '" cy="36" rx="30" ry="12" fill="#ffd68a" opacity=".25"/><rect x="' + (x - 34) + '" y="82" width="68" height="6" rx="2" fill="#f4ecd2"/><path d="M' + (x - 34) + ' 88L' + (x - 38) + ' 118M' + (x + 34) + ' 88L' + (x + 38) + ' 118" stroke="#f4ecd2" stroke-width="3"/><ellipse cx="' + (x - 14) + '" cy="80" rx="9" ry="2.5" fill="#fff"/><ellipse cx="' + (x + 14) + '" cy="80" rx="9" ry="2.5" fill="#fff"/><rect x="' + (x - 2) + '" y="68" width="4" height="12" fill="#6a9a7a"/><circle cx="' + x + '" cy="66" r="5" fill="#d86a6a"/>'); } }
    else if (kind === 'puzzle') { for (let i = 0; i < 4; i++) { const x = 40 + i * 145; k.push('<rect x="' + x + '" y="14" width="64" height="64" fill="#3a2314" stroke="#d8b050" stroke-width="3"/>'); for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) if ((a + b) % 2) k.push('<rect x="' + (x + 4 + a * 7.5) + '" y="' + (18 + b * 7.5) + '" width="7.5" height="7.5" fill="#d8b050" opacity=".55"/>'); } k.push('<path d="M0 100H600" stroke="#d8b050" stroke-width="3"/>'); }
    else if (kind === 'obs') { for (let i = 0; i < 5; i++) { const x = 10 + i * 120; k.push('<path d="M' + x + ' 120V50Q' + x + ' 8 ' + (x + 50) + ' 8Q' + (x + 100) + ' 8 ' + (x + 100) + ' 50V120" fill="#0e1830" stroke="#d8b050" stroke-width="3"/><path d="M' + (x + 50) + ' 8V120" stroke="#d8b050" stroke-width="1.5"/>'); for (let s = 0; s < 8; s++) k.push('<circle cx="' + (x + 10 + r() * 80).toFixed(1) + '" cy="' + (16 + r() * 50).toFixed(1) + '" r="1" fill="#fff" opacity=".8"/>'); } }
    else if (kind === 'engine') { k.push('<path d="M0 30H600M0 70H600" stroke="#6a6a72" stroke-width="10"/><path d="M0 30H600M0 70H600" stroke="#9a9aa2" stroke-width="2"/>'); for (let i = 0; i < 4; i++) { const x = 60 + i * 150; k.push('<circle cx="' + x + '" cy="50" r="22" fill="#f4ecd2" stroke="#d8b050" stroke-width="4"/>'); for (let t = 0; t < 9; t++) { const a = Math.PI * (0.8 + t * 0.175); k.push('<path d="M' + (x + Math.cos(a) * 17).toFixed(1) + ' ' + (50 + Math.sin(a) * 17).toFixed(1) + 'L' + (x + Math.cos(a) * 20).toFixed(1) + ' ' + (50 + Math.sin(a) * 20).toFixed(1) + '" stroke="#2a1a12" stroke-width="1.5"/>'); } const a2 = Math.PI * (0.9 + r() * 1.1); k.push('<path d="M' + x + ' 50L' + (x + Math.cos(a2) * 15).toFixed(1) + ' ' + (50 + Math.sin(a2) * 15).toFixed(1) + '" stroke="#a02a2a" stroke-width="2.4" stroke-linecap="round"/>'); } k.push('<rect x="520" y="76" width="70" height="44" rx="6" fill="#2a1a12" stroke="#d8b050" stroke-width="3"/><rect x="530" y="86" width="50" height="26" rx="4" fill="#ff8a2a" opacity=".8"/>'); }
    else { k.push('<rect x="30" y="50" width="200" height="60" rx="6" fill="#5a2f3a"/><rect x="30" y="40" width="200" height="16" rx="8" fill="#f1e6c8"/><rect x="30" y="58" width="130" height="30" rx="6" fill="#7a2a34"/><path d="M260 20Q300 60 260 118M340 20Q300 60 340 118" fill="none" stroke="#7a2a34" stroke-width="14"/><rect x="380" y="76" width="50" height="34" rx="3" fill="#7a5230" stroke="#d8b050" stroke-width="2"/><rect x="440" y="70" width="60" height="6" fill="#3a2314"/><path d="M470 70V50M458 50h24l-4-14h-16z" fill="#ffd68a" stroke="#8a6a22"/><ellipse cx="470" cy="46" rx="36" ry="16" fill="#ffd68a" opacity=".18"/>'); }
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 120" width="600" height="120">' + k.join('') + '</svg>';
    return '<div class="ex-deco" aria-hidden="true" style="background-image:url(' + "'data:image/svg+xml," + encodeURIComponent(svg).replace(/'/g, '%27') + "'" + ')"></div>';
  }

  /* a postcard front, drawn on a canvas: the stop's scenery, the greeting, a postage stamp */
  function postcard(canvas, info) {
    const W = canvas.width = 360, H = canvas.height = 240, c = canvas.getContext('2d');
    c.fillStyle = '#f4ecd2'; c.fillRect(0, 0, W, H);
    c.save(); c.beginPath(); c.rect(12, 12, W - 24, H - 24); c.clip(); c.translate(12, 12); paint(c, W - 24, H - 24, { region: info.region, light: 0.9, hour: 15, rise: 6.5, set: 18.5, t: 2, off: 400 + (hashS(info.name) % 900), station: null }); c.restore();
    c.strokeStyle = '#8a6a22'; c.lineWidth = 1.5; c.strokeRect(12.5, 12.5, W - 25, H - 25);
    c.font = '700 italic ' + Math.min(34, 300 / Math.max(6, info.name.length) * 1.5) + 'px Georgia, serif'; c.textAlign = 'left'; c.lineJoin = 'round'; c.strokeStyle = '#2a1a10'; c.lineWidth = 5; c.fillStyle = '#fff6d8'; const msg = 'Greetings from', y1 = H - 62; c.font = '700 italic 17px Georgia, serif'; c.strokeText(msg, 26, y1); c.fillText(msg, 26, y1);
    c.font = '700 ' + Math.min(38, 310 / Math.max(5, info.name.length) * 1.6) + 'px Georgia, serif'; c.strokeText(info.name.toUpperCase(), 26, H - 28); c.fillText(info.name.toUpperCase(), 26, H - 28);
    c.save(); c.translate(W - 92, 22); c.fillStyle = '#f4ecd2'; c.fillRect(-4, -4, 70, 82); c.fillStyle = '#7a2a34'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(-4 + i * 8.5, -4, 2.4, 0, TAU); c.arc(-4 + i * 8.5, 78, 2.4, 0, TAU); c.fill(); } c.fillStyle = '#2e4a6a'; c.fillRect(2, 2, 58, 70); c.strokeStyle = '#f4ecd2'; c.lineWidth = 2.6; c.lineCap = 'round'; c.lineJoin = 'round'; c.save(); c.translate(11, 8); c.scale(1.2, 1.2); c.stroke(new Path2D(SYMS[info.sym] || SYMS.arch)); c.restore(); c.fillStyle = '#f4ecd2'; c.font = '700 7px Georgia, serif'; c.textAlign = 'center'; c.fillText('NIGHT EXPRESS', 31, 66); c.restore();
  }

  root.ExpressArt = { SYMS, PAL, paint, windowCtl, person, stamp, carIcon, deco, postcard, lookFor, rng, hashS, INK };
})(typeof window !== 'undefined' ? window : globalThis);
