// Studio > Sketchpad: a full painting app that runs on this PC.
// Layers (16 blend modes, opacity, clipping masks, lock transparency, merge, duplicate, flip, colour adjust),
// 12 brushes on one dab engine (ink, pencil with grain, marker, airbrush, soft paint, watercolour, calligraphy,
// spray, glow, rainbow, smudge, eraser) with pen pressure, speed pressure for a mouse, taper and a stabilizer.
// Tools: fill bucket (tolerance, grow, sample all layers), linear and radial gradients, line/rectangle/ellipse,
// lasso and rectangle selection (clips every tool; delete, fill, invert), move (moves the selection), text,
// eyedropper (or Alt+click), hand (or Space / middle button); zoom, pan, mirrored view, symmetry (mirror, 4-way, radial).
// Projects keep their layers in this browser (IndexedDB "moundshroud_sketch", autosaved every 20 seconds);
// "Save PNG to PC" writes Pictures\Moundshroud Sketches (POST /api/sketch/save).
// window.Sketchpad.api drives the same engine from code, slowly enough to watch (Claude draws with it).
(() => {
  if (typeof A === 'undefined' || !A.studio) return;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const cx2 = c => c.getContext('2d', { willReadFrequently: false });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const hex2rgb = h => { h = String(h || '#000').replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const rgb2hex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  const hsv2rgb = (h, s, v) => { const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5) * 255, f(3) * 255, f(1) * 255]; };
  const rgb2hsv = (r, g, b) => { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; let h = 0; if (d) h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; return [h, M ? d / M : 0, M]; };
  const isHex = v => /^#?[0-9a-f]{6}$/i.test(String(v).trim());
  const lsJ = (k, d) => { try { return JSON.parse(ls.get(k, '')) || d; } catch (e) { return d; } };

  /* ---------------- brushes ---------------- */
  // size px, hard 0-1 (edge), spacing (x size), flow (each dab), op (whole stroke, no build-up), pSize/pFlow (how much
  // pressure changes size/flow), grain (pencil paper), jitter, round+angle (flat tip), taper (thin start)
  const PRESETS = {
    ink: { icon: '🖋️', label: 'Ink pen', size: 6, hard: .95, spacing: .05, flow: 1, op: 1, pSize: 1, pFlow: 0, taper: 1 },
    pencil: { icon: '✏️', label: 'Pencil', size: 4, hard: .7, spacing: .1, flow: .6, op: .95, pSize: .5, pFlow: .7, grain: .55, taper: 1 },
    marker: { icon: '🖍️', label: 'Marker', size: 20, hard: .85, spacing: .06, flow: 1, op: .5, pSize: .2, pFlow: 0, taper: 1 },
    air: { icon: '💨', label: 'Airbrush', size: 90, hard: 0, spacing: .07, flow: .06, op: 1, pSize: 0, pFlow: 1 },
    soft: { icon: '🖌️', label: 'Soft paint', size: 40, hard: .35, spacing: .08, flow: .35, op: 1, pSize: .5, pFlow: .5 },
    water: { icon: '💧', label: 'Watercolour', size: 40, hard: .1, spacing: .07, flow: .12, op: .7, pSize: .3, pFlow: .6, jitter: .12 },
    calli: { icon: '✒️', label: 'Calligraphy', size: 16, hard: .95, spacing: .03, flow: 1, op: 1, pSize: .8, pFlow: 0, round: .28, angle: 40, taper: 1 },
    spray: { icon: '🫧', label: 'Spray', size: 34, spray: 1, spacing: .25, flow: .6, op: 1, pSize: .3, pFlow: .5, hard: 1 },
    glow: { icon: '✨', label: 'Glow', size: 34, hard: 0, spacing: .08, flow: .22, op: 1, pSize: .3, pFlow: .5, comp: 'lighter' },
    rainbow: { icon: '🌈', label: 'Rainbow', size: 10, hard: .9, spacing: .05, flow: 1, op: 1, pSize: .6, pFlow: 0, rainbow: 1, taper: 1 },
    smudge: { icon: '👆', label: 'Smudge', size: 30, hard: .3, spacing: .1, flow: .65, op: 1, pSize: .3, pFlow: .5, smudge: 1 },
    eraser: { icon: '🧽', label: 'Eraser', size: 30, hard: .8, spacing: .06, flow: 1, op: 1, pSize: .3, pFlow: 0, erase: 1 }
  };
  const B = {}; const savedB = lsJ('skp_brushes', {});
  for (const k in PRESETS) B[k] = Object.assign({}, PRESETS[k], savedB[k] || {});
  const saveBrushes = () => { const o = {}; for (const k in B) o[k] = { size: B[k].size, op: B[k].op, flow: B[k].flow, hard: B[k].hard, spacing: B[k].spacing }; ls.set('skp_brushes', JSON.stringify(o)); };
  const BLENDS = [['source-over', 'Normal'], ['multiply', 'Multiply'], ['screen', 'Screen'], ['overlay', 'Overlay'], ['soft-light', 'Soft light'], ['hard-light', 'Hard light'], ['color-dodge', 'Colour dodge'], ['color-burn', 'Colour burn'], ['darken', 'Darken'], ['lighten', 'Lighten'], ['difference', 'Difference'], ['lighter', 'Add (glow)'], ['hue', 'Hue'], ['saturation', 'Saturation'], ['color', 'Colour'], ['luminosity', 'Luminosity']];
  const PALETTES = {
    'Skin tones': ['#ffe6d8', '#fdd5c0', '#f5c1a3', '#e8a988', '#d38c6a', '#b06c4e', '#8a4f36', '#5e3424', '#f2b8a6', '#e9967a'],
    'Anime': ['#ff8cc0', '#ffd3e8', '#7c4dc4', '#b48cf2', '#2a1244', '#ffe3d3', '#f2bfa9', '#3a1a2a', '#ff4f8b', '#7fc8ff', '#ffe28a', '#ffffff'],
    'Pastel': ['#ffd1dc', '#ffe5b4', '#fffacd', '#d4f0c0', '#c1e7f5', '#d7c9f2', '#f5c6e0', '#e8e8e8'],
    'Vivid': ['#e53b44', '#ff8a00', '#ffd400', '#3cb44b', '#00a8e8', '#3f51b5', '#9c27b0', '#ff4081', '#000000', '#ffffff'],
    'Earth': ['#3b2a1a', '#6b4423', '#8f6a3d', '#b89562', '#d9c49a', '#556b2f', '#7c8f5a', '#a3b18a', '#5b7083', '#c8c2b0'],
    'Greys': ['#000000', '#1f1f1f', '#3d3d3d', '#5c5c5c', '#7a7a7a', '#999999', '#b8b8b8', '#d6d6d6', '#f0f0f0', '#ffffff']
  };
  const SIZES = [['Landscape 1600 × 1000', 1600, 1000], ['Full HD 1920 × 1080', 1920, 1080], ['Portrait 1080 × 1350', 1080, 1350], ['Square 1500 × 1500', 1500, 1500], ['Phone wallpaper 1080 × 1920', 1080, 1920], ['Large square 2048 × 2048', 2048, 2048], ['Small 800 × 600', 800, 600]];

  /* ---------------- the document ---------------- */
  const S = {
    W: 1600, H: 1000, layers: [], cur: 0, paper: '#ffffff', id: '', name: 'Untitled sketch', changed: false, savedAt: 0,
    tool: 'brush', brush: ls.get('skp_brush', 'ink'), fg: ls.get('skp_fg', '#2b1d2e'), bg: ls.get('skp_bg', '#ffffff'),
    z: 1, px: 0, py: 0, flip: false, sym: 'off', symN: 8, stab: +ls.get('skp_stab', '3'), speedP: ls.get('skp_speedp', '0') === '1',
    sel: null, fillTol: 24, fillGrow: 1, fillAll: true, grad: 'linear', gradTo: 'transparent', shape: 'line', shapeFill: false,
    selMode: 'lasso', font: 'Segoe UI', textSize: 64, textBold: false
  };
  if (!B[S.brush] || S.brush === 'eraser' || S.brush === 'smudge') S.brush = 'ink';
  let buf, bx, bufV, bvx, lv, lvx, t1, t1x, t2, t2x, merged, mx;
  const alloc = () => { [buf, bufV, lv, t1, t2, merged] = [0, 0, 0, 0, 0, 0].map(() => mk(S.W, S.H)); bx = cx2(buf); bvx = cx2(bufV); lvx = cx2(lv); t1x = cx2(t1); t2x = cx2(t2); mx = merged.getContext('2d', { willReadFrequently: true }); };
  const mkLayer = (name, c, o) => { o = o || {}; c = c || mk(S.W, S.H); return { id: o.id || uid(), name: name || 'Layer', c, x: cx2(c), visible: o.visible !== false, opacity: o.opacity == null ? 1 : o.opacity, blend: o.blend || 'source-over', clip: !!o.clip, lock: !!o.lock }; };
  const cloneC = c => { const n = mk(c.width, c.height); cx2(n).drawImage(c, 0, 0); return n; };
  const L = () => S.layers[S.cur];
  let noise = null;
  const noisePattern = ctx => { if (!noise) { noise = mk(96, 96); const g = cx2(noise), d = g.createImageData(96, 96); for (let i = 0; i < d.data.length; i += 4) { d.data[i + 3] = Math.random() < .5 ? Math.random() * 255 : 0; } g.putImageData(d, 0, 0); } return ctx.createPattern(noise, 'repeat'); };

  /* ---------------- undo ---------------- */
  const U = { list: [], redo: [] };
  const touch = () => { S.changed = true; ui.status && ui.status(); };
  const pushUndo = e => { U.list.push(e); if (U.list.length > 60) U.list.shift(); U.redo = []; touch(); };
  const rectOf = bb => { if (!bb || bb.x1 < bb.x0) return null; const x = clamp(Math.floor(bb.x0) - 2, 0, S.W), y = clamp(Math.floor(bb.y0) - 2, 0, S.H), x2 = clamp(Math.ceil(bb.x1) + 2, 0, S.W), y2 = clamp(Math.ceil(bb.y1) + 2, 0, S.H); return x2 > x && y2 > y ? { x, y, w: x2 - x, h: y2 - y } : null; };
  const full = () => ({ x: 0, y: 0, w: S.W, h: S.H });
  const pxUndo = (layer, r, before) => pushUndo({ t: 'px', id: layer.id, r, before, after: layer.x.getImageData(r.x, r.y, r.w, r.h) });
  const meta = l => ({ id: l.id, name: l.name, visible: l.visible, opacity: l.opacity, blend: l.blend, clip: l.clip, lock: l.lock });
  const docSnap = () => ({ layers: S.layers.map(l => Object.assign(meta(l), { c: cloneC(l.c) })), cur: S.cur });
  const applySnap = s => { S.layers = s.layers.map(o => mkLayer(o.name, cloneC(o.c), o)); S.cur = clamp(s.cur, 0, S.layers.length - 1); };
  const docUndo = fn => { const before = docSnap(); fn(); pushUndo({ t: 'doc', before, after: docSnap() }); ui.layers && ui.layers(); req(); };
  function undo() { const e = U.list.pop(); if (!e) return A.toast('Nothing to undo'); flip(e, 'before'); U.redo.push(e); touch(); }
  function redo() { const e = U.redo.pop(); if (!e) return A.toast('Nothing to redo'); flip(e, 'after'); U.list.push(e); touch(); }
  function flip(e, k) { if (e.t === 'px') { const l = S.layers.find(x => x.id === e.id); if (l) l.x.putImageData(e[k], e.r.x, e.r.y); } else applySnap(e[k]); if (e.sel !== undefined) S.sel = e.sel; ui.layers && ui.layers(); req(); }

  /* ---------------- selection ---------------- */
  const selFrom = (p2d, inv) => { if (!inv) return { p2d, inv: false, src: p2d }; const q = new Path2D(); q.rect(-1, -1, S.W + 2, S.H + 2); q.addPath(p2d); return { p2d: q, inv: true, src: p2d }; };
  const clipSel = ctx => { if (S.sel) ctx.clip(S.sel.p2d, 'evenodd'); };
  const deselect = () => { S.sel = null; req(); };

  /* ---------------- compositing ---------------- */
  function bufFinal(b) {
    if (!b || !b.grain) return buf;
    bvx.globalCompositeOperation = 'copy'; bvx.globalAlpha = 1; bvx.drawImage(buf, 0, 0);
    bvx.globalCompositeOperation = 'destination-out'; bvx.globalAlpha = b.grain; bvx.fillStyle = noisePattern(bvx); bvx.fillRect(0, 0, S.W, S.H);
    bvx.globalCompositeOperation = 'source-over'; bvx.globalAlpha = 1; return bufV;
  }
  const strokeMode = (b, layer) => b.erase ? 'destination-out' : layer.lock ? 'source-atop' : (b.comp || 'source-over');
  function layerView(i) {
    const l = S.layers[i];
    if (!(ST && ST.buf && i === S.cur)) return l.c;
    lvx.globalCompositeOperation = 'copy'; lvx.globalAlpha = 1; lvx.drawImage(l.c, 0, 0); lvx.globalCompositeOperation = 'source-over';
    lvx.save(); clipSel(lvx); lvx.globalAlpha = ST.b.op; lvx.globalCompositeOperation = strokeMode(ST.b, l); lvx.drawImage(bufFinal(ST.b), 0, 0); lvx.restore();
    return lv;
  }
  // draws every visible layer (with clipping groups and blend modes) onto ctx, in document coordinates
  function compose(ctx) {
    const Ls = S.layers;
    for (let i = 0; i < Ls.length; i++) {
      const l = Ls[i]; if (l.clip && i > 0) continue; if (!l.visible) continue;
      let src = layerView(i); const clips = [];
      for (let j = i + 1; j < Ls.length && Ls[j].clip; j++) if (Ls[j].visible) clips.push(j);
      if (clips.length) {
        t1x.globalCompositeOperation = 'copy'; t1x.globalAlpha = 1; t1x.drawImage(src, 0, 0);
        for (const j of clips) {
          t2x.globalCompositeOperation = 'copy'; t2x.globalAlpha = 1; t2x.drawImage(layerView(j), 0, 0);
          t2x.globalCompositeOperation = 'destination-in'; t2x.drawImage(src, 0, 0); t2x.globalCompositeOperation = 'source-over';
          t1x.globalCompositeOperation = Ls[j].blend; t1x.globalAlpha = Ls[j].opacity; t1x.drawImage(t2, 0, 0);
        }
        t1x.globalCompositeOperation = 'source-over'; t1x.globalAlpha = 1; src = t1;
      }
      ctx.globalAlpha = l.opacity; ctx.globalCompositeOperation = l.blend; ctx.drawImage(src, 0, 0);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  function flatten(withPaper) { mx.clearRect(0, 0, S.W, S.H); if (withPaper && S.paper !== 'transparent') { mx.fillStyle = S.paper; mx.fillRect(0, 0, S.W, S.H); } compose(mx); return merged; }

  /* ---------------- the view ---------------- */
  let vc = null, vg = null, wrap = null, cursor = null, ants = 0, want = false, dpr = 1;
  const req = () => { if (want || !vc) return; want = true; const go = () => { if (!want) return; want = false; render(); }; requestAnimationFrame(go); setTimeout(go, 40); };
  const toDoc = (sx, sy) => { const x = (sx - S.px) / S.z, y = (sy - S.py) / S.z; return [S.flip ? S.W - x : x, y]; };
  const toScr = (x, y) => [S.px + (S.flip ? S.W - x : x) * S.z, S.py + y * S.z];
  let checker = null;
  function render() {
    if (!vc || !wrap.isConnected) return;
    const w = wrap.clientWidth, h = wrap.clientHeight; dpr = window.devicePixelRatio || 1;
    if (vc.width !== Math.round(w * dpr) || vc.height !== Math.round(h * dpr)) { vc.width = Math.round(w * dpr); vc.height = Math.round(h * dpr); }
    const g = vg; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#2b2833'; g.fillRect(0, 0, vc.width, vc.height);
    g.setTransform(dpr * S.z * (S.flip ? -1 : 1), 0, 0, dpr * S.z, dpr * (S.px + (S.flip ? S.W * S.z : 0)), dpr * S.py);
    g.imageSmoothingEnabled = S.z < 2; g.imageSmoothingQuality = 'high';
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 18 * dpr; g.fillStyle = '#fff'; g.fillRect(0, 0, S.W, S.H); g.shadowBlur = 0; g.shadowColor = 'transparent';
    if (S.paper === 'transparent') { if (!checker) { checker = mk(16, 16); const c = cx2(checker); c.fillStyle = '#fff'; c.fillRect(0, 0, 16, 16); c.fillStyle = '#d9d9e0'; c.fillRect(0, 0, 8, 8); c.fillRect(8, 8, 8, 8); } g.fillStyle = g.createPattern(checker, 'repeat'); }
    else g.fillStyle = S.paper;
    g.fillRect(0, 0, S.W, S.H);
    compose(g);
    // overlays in document space: selection outline, gradient and lasso guides
    const lw = 1 / S.z;
    if (S.sel) { g.save(); g.lineWidth = lw * 1.5; g.setLineDash([5 * lw, 5 * lw]); g.lineDashOffset = -ants * lw; g.strokeStyle = '#000'; g.stroke(S.sel.src); g.strokeStyle = '#fff'; g.lineDashOffset = -ants * lw + 5 * lw; g.stroke(S.sel.src); if (S.sel.inv) { g.strokeRect(0, 0, S.W, S.H); } g.restore(); }
    if (ST && ST.lasso && ST.lasso.length > 1) { g.save(); g.lineWidth = lw * 1.5; g.strokeStyle = '#7c5cff'; g.beginPath(); ST.lasso.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); g.restore(); }
    if (ST && ST.guide) { g.save(); g.lineWidth = lw * 2; g.strokeStyle = '#7c5cff'; g.beginPath(); g.moveTo(ST.guide[0], ST.guide[1]); g.lineTo(ST.guide[2], ST.guide[3]); g.stroke(); g.restore(); }
    if (S.sym !== 'off' && (S.tool === 'brush')) { g.save(); g.lineWidth = lw; g.setLineDash([8 * lw, 6 * lw]); g.strokeStyle = 'rgba(124,92,255,.55)'; g.beginPath(); if (S.sym === 'v' || S.sym === '4') { g.moveTo(S.W / 2, 0); g.lineTo(S.W / 2, S.H); } if (S.sym === 'h' || S.sym === '4') { g.moveTo(0, S.H / 2); g.lineTo(S.W, S.H / 2); } if (S.sym === 'radial') { for (let k = 0; k < S.symN; k++) { const a = k * Math.PI * 2 / S.symN; g.moveTo(S.W / 2, S.H / 2); g.lineTo(S.W / 2 + Math.cos(a) * S.W, S.H / 2 + Math.sin(a) * S.W); } } g.stroke(); g.restore(); }
    // the brush ring, in screen space
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (cursor && (S.tool === 'brush') && !panning) { const r = Math.max(1.5, B[S.brush].size / 2 * S.z); g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.arc(cursor[0], cursor[1], r, 0, 7); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(cursor[0], cursor[1], r + 1, 0, 7); g.stroke(); }
  }
  function fit() { if (!wrap) return; const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return; S.userView = false; S.z = Math.min(w / S.W, h / S.H) * .92; S.px = (w - S.W * S.z) / 2; S.py = (h - S.H * S.z) / 2; ui.status && ui.status(); req(); }
  function zoomAt(sx, sy, z) { S.userView = true; z = clamp(z, .05, 32); const [dx, dy] = toDoc(sx, sy); S.z = z; const x = S.flip ? S.W - dx : dx; S.px = sx - x * z; S.py = sy - dy * z; ui.status && ui.status(); req(); }

  /* ---------------- painting ---------------- */
  let ST = null; // the stroke or drag in progress
  const symPts = (x, y) => {
    const W = S.W, H = S.H;
    if (S.sym === 'v') return [[x, y], [W - x, y]];
    if (S.sym === 'h') return [[x, y], [x, H - y]];
    if (S.sym === '4') return [[x, y], [W - x, y], [x, H - y], [W - x, H - y]];
    if (S.sym === 'radial') { const out = [], cx = W / 2, cy = H / 2, dx = x - cx, dy = y - cy; for (let k = 0; k < S.symN; k++) { const a = k * Math.PI * 2 / S.symN, c = Math.cos(a), s = Math.sin(a); out.push([cx + dx * c - dy * s, cy + dx * s + dy * c]); } return out; }
    return [[x, y]];
  };
  function dabCanvas(b, color) {
    const R = clamp(Math.ceil(b.size / 2), 3, 220), d = mk(2 * R + 4, 2 * R + 4), g = cx2(d), [r, gg, bb] = hex2rgb(color);
    g.translate(R + 2, R + 2); if (b.round && b.round < 1) { g.rotate((b.angle || 0) * Math.PI / 180); g.scale(1, b.round); }
    const hs = clamp(Math.min(b.hard, 1 - 1.2 / R), 0, .999), gr = g.createRadialGradient(0, 0, 0, 0, 0, R);
    gr.addColorStop(0, `rgba(${r},${gg},${bb},1)`); gr.addColorStop(hs, `rgba(${r},${gg},${bb},1)`);
    if (b.hard < .5) gr.addColorStop(hs + (1 - hs) * .5, `rgba(${r},${gg},${bb},.35)`);
    gr.addColorStop(1, `rgba(${r},${gg},${bb},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); return { c: d, R };
  }
  let smMask = null;
  const softMask = (d, hard) => { if (smMask && smMask.width === d && smMask.h === hard) return smMask; smMask = mk(d, d); smMask.h = hard; const g = cx2(smMask), r = d / 2, gr = g.createRadialGradient(r, r, 0, r, r, r); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(clamp(hard, 0, .95), 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, d, d); return smMask; };
  const grow = (bb, x, y, r) => { bb.x0 = Math.min(bb.x0, x - r); bb.y0 = Math.min(bb.y0, y - r); bb.x1 = Math.max(bb.x1, x + r); bb.y1 = Math.max(bb.y1, y + r); };
  const newBB = () => ({ x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 });

  function dab(x, y, p) {
    const b = ST.b, taperK = b.taper && ST.taper ? clamp(.22 + ST.travel / (b.size * 4 + 8), .22, 1) : 1;
    const size = b.size * (1 - (b.pSize || 0) * (1 - p)) * taperK; if (size < .25) return;
    const alpha = clamp(b.flow * (1 - (b.pFlow || 0) * (1 - p)), 0, 1);
    for (let [qx, qy] of symPts(x, y)) {
      if (b.smudge) { smudgeDab(qx, qy, size, alpha); continue; }
      if (b.jitter) { qx += (Math.random() - .5) * size * b.jitter; qy += (Math.random() - .5) * size * b.jitter; }
      if (b.spray) { const n = Math.ceil(size * .5 * b.flow) + 2, dot = Math.max(1, size / 34); bx.fillStyle = ST.color; bx.globalAlpha = clamp(alpha + .3, 0, 1); for (let i = 0; i < n; i++) { const a = Math.random() * 6.2832, rr = Math.sqrt(Math.random()) * size / 2; bx.fillRect(qx + Math.cos(a) * rr, qy + Math.sin(a) * rr, dot, dot); } bx.globalAlpha = 1; grow(ST.bb, qx, qy, size / 2 + 2); continue; }
      if (b.rainbow) { ST.hue = (ST.hue + 2) % 360; bx.fillStyle = 'hsl(' + ST.hue + ',88%,58%)'; bx.globalAlpha = alpha; bx.beginPath(); bx.arc(qx, qy, size / 2, 0, 7); bx.fill(); bx.globalAlpha = 1; grow(ST.bb, qx, qy, size / 2 + 2); continue; }
      const k = (size / 2) / ST.dab.R, w = ST.dab.c.width * k;
      bx.globalAlpha = alpha; bx.drawImage(ST.dab.c, qx - w / 2, qy - w / 2, w, w); grow(ST.bb, qx, qy, w / 2);
    }
    bx.globalAlpha = 1;
  }
  function smudgeDab(x, y, size, alpha) {
    const l = L(), r = Math.max(2, size / 2), d = Math.ceil(r * 2), last = ST.smLast || [x, y];
    if (!ST.sm || ST.sm.width !== d) { ST.sm = mk(d, d); ST.smx = cx2(ST.sm); }
    const g = ST.smx; g.globalCompositeOperation = 'copy'; g.globalAlpha = 1; g.drawImage(l.c, last[0] - r, last[1] - r, d, d, 0, 0, d, d);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(softMask(d, ST.b.hard), 0, 0); g.globalCompositeOperation = 'source-over';
    l.x.save(); clipSel(l.x); l.x.globalAlpha = clamp(alpha, 0, 1); if (l.lock) l.x.globalCompositeOperation = 'source-atop'; l.x.drawImage(ST.sm, x - r, y - r); l.x.restore();
    ST.smLast = [x, y]; grow(ST.bb, x, y, r + 2);
  }
  function beginStroke(x, y, p, opts) {
    const b = Object.assign({}, B[S.brush], opts || {}), layer = L(); if (!layer) return;
    if (!layer.visible) A.toast('This layer is hidden; strokes on it will not show');
    ST = { kind: 'stroke', b, color: S.fg, dab: b.smudge || b.spray || b.rainbow ? null : dabCanvas(b, S.fg), buf: !b.smudge, bb: newBB(), last: [x, y, p], sp: [x, y, p], rem: 0, travel: 0, hue: Math.random() * 360, taper: !(opts && opts.noTaper) };
    if (b.smudge) ST.snap = cloneC(layer.c);
    bx.clearRect(0, 0, S.W, S.H); dab(x, y, p); req();
  }
  function moveStroke(x, y, p, raw) {
    if (!ST || ST.kind !== 'stroke') return;
    let tx = x, ty = y, tp = p;
    if (!raw && S.stab > 0) { const k = 1 / (1 + S.stab * .55); ST.sp[0] += (x - ST.sp[0]) * k; ST.sp[1] += (y - ST.sp[1]) * k; ST.sp[2] += (p - ST.sp[2]) * k; [tx, ty, tp] = ST.sp; }
    lineTo(tx, ty, tp); req();
  }
  function lineTo(x, y, p) {
    const [lx, ly, lp] = ST.last, d = Math.hypot(x - lx, y - ly), b = ST.b;
    if (d < .01) return;
    let t = ST.rem;
    while (t <= d) { const f = t / d, pp = lp + (p - lp) * f, sz = Math.max(.5, b.size * (1 - (b.pSize || 0) * (1 - pp))); dab(lx + (x - lx) * f, ly + (y - ly) * f, pp); t += Math.max(.4, sz * b.spacing); ST.travel += Math.max(.4, sz * b.spacing); }
    ST.rem = t - d; ST.last = [x, y, p];
  }
  function endStroke(fx, fy, fp) {
    if (!ST || ST.kind !== 'stroke') return;
    if (fx != null && S.stab > 0) { for (let i = 0; i < 12; i++) { ST.sp[0] += (fx - ST.sp[0]) * .4; ST.sp[1] += (fy - ST.sp[1]) * .4; lineTo(ST.sp[0], ST.sp[1], ST.sp[2]); } lineTo(fx, fy, ST.sp[2]); }
    const layer = L(), r = rectOf(ST.bb);
    if (ST.b.smudge) { if (r) { const before = cx2(ST.snap).getImageData(r.x, r.y, r.w, r.h); pxUndo(layer, r, before); } }
    else if (r) commitBuf(ST.b, r);
    ST = null; bx.clearRect(0, 0, S.W, S.H); thumbSoon(); req();
  }
  function commitBuf(b, r) {
    const layer = L(); if (!layer || !r) return; const before = layer.x.getImageData(r.x, r.y, r.w, r.h), src = bufFinal(b);
    layer.x.save(); clipSel(layer.x); layer.x.globalAlpha = b.op == null ? 1 : b.op; layer.x.globalCompositeOperation = strokeMode(b, layer); layer.x.drawImage(src, 0, 0); layer.x.restore();
    pxUndo(layer, r, before);
  }
  // a finished buffer drawing (shape, gradient, fill, text) goes onto the layer as one undo step
  function bufDraw(fn, b) { bx.clearRect(0, 0, S.W, S.H); const bb = fn(bx) || full(); ST = null; const r = bb.w ? bb : rectOf(bb); if (r) commitBuf(Object.assign({ op: 1 }, b || {}), r); bx.clearRect(0, 0, S.W, S.H); thumbSoon(); req(); }

  /* fill bucket: scanline flood fill on the active layer or on all layers, grown a pixel or two so it tucks under line art */
  function bucket(x, y) {
    x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= S.W || y >= S.H) return;
    const W = S.W, H = S.H, src = S.fillAll ? flatten(false) : L().c, data = (src === merged ? mx : src.getContext('2d', { willReadFrequently: true })).getImageData(0, 0, W, H).data;
    const i0 = (y * W + x) * 4, t0 = data[i0], t1 = data[i0 + 1], t2 = data[i0 + 2], t3 = data[i0 + 3], tol = S.fillTol * 2.55;
    const ok = p => { const i = p * 4; return Math.abs(data[i] - t0) <= tol && Math.abs(data[i + 1] - t1) <= tol && Math.abs(data[i + 2] - t2) <= tol && Math.abs(data[i + 3] - t3) <= tol; };
    const mask = new Uint8Array(W * H), stack = [x, y]; let x0 = x, x1 = x, y0 = y, y1 = y;
    while (stack.length) {
      const sy = stack.pop(), sx = stack.pop(); let lx = sx; const row = sy * W;
      if (mask[row + sx] || !ok(row + sx)) continue;
      while (lx > 0 && !mask[row + lx - 1] && ok(row + lx - 1)) lx--;
      let rx = sx; while (rx < W - 1 && !mask[row + rx + 1] && ok(row + rx + 1)) rx++;
      for (let i = lx; i <= rx; i++) { mask[row + i] = 1; if (sy > 0 && !mask[row - W + i] && ok(row - W + i)) stack.push(i, sy - 1); if (sy < H - 1 && !mask[row + W + i] && ok(row + W + i)) stack.push(i, sy + 1); }
      x0 = Math.min(x0, lx); x1 = Math.max(x1, rx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
    for (let g = 0; g < S.fillGrow; g++) { const m2 = mask.slice(); for (let yy = Math.max(0, y0 - 1); yy <= Math.min(H - 1, y1 + 1); yy++) for (let xx = Math.max(0, x0 - 1); xx <= Math.min(W - 1, x1 + 1); xx++) { const p = yy * W + xx; if (!mask[p] && ((xx > 0 && mask[p - 1]) || (xx < W - 1 && mask[p + 1]) || (yy > 0 && mask[p - W]) || (yy < H - 1 && mask[p + W]))) m2[p] = 1; } mask.set(m2); x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(W - 1, x1 + 1); y1 = Math.min(H - 1, y1 + 1); }
    const [r, g, bl] = hex2rgb(S.fg), w = x1 - x0 + 1, h = y1 - y0 + 1, img = bx.createImageData(w, h);
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) { if (mask[(yy + y0) * W + xx + x0]) { const i = (yy * w + xx) * 4; img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = bl; img.data[i + 3] = 255; } }
    bufDraw(c => { c.putImageData(img, x0, y0); return { x: x0, y: y0, w, h }; });
  }
  function gradient(a, b2, preview) {
    const fn = c => {
      const [r, g, bl] = hex2rgb(S.fg), to = S.gradTo === 'bg' ? S.bg : 'transparent', [r2, g2, b3] = hex2rgb(S.bg);
      const gr = S.grad === 'radial' ? c.createRadialGradient(a[0], a[1], 0, a[0], a[1], Math.max(1, Math.hypot(b2[0] - a[0], b2[1] - a[1]))) : c.createLinearGradient(a[0], a[1], b2[0], b2[1]);
      gr.addColorStop(0, `rgba(${r},${g},${bl},1)`); gr.addColorStop(1, to === 'transparent' ? `rgba(${r},${g},${bl},0)` : `rgba(${r2},${g2},${b3},1)`);
      c.fillStyle = gr; c.fillRect(0, 0, S.W, S.H); return full();
    };
    if (preview) { bx.clearRect(0, 0, S.W, S.H); fn(bx); ST.b = { op: 1 }; ST.buf = true; ST.guide = [a[0], a[1], b2[0], b2[1]]; req(); } else bufDraw(fn);
  }
  function shapeOn(c, a, b2, kind, fillIt, shift) {
    let [x0, y0] = a, [x1, y1] = b2;
    if (shift) { if (kind === 'line') { const ang = Math.round(Math.atan2(y1 - y0, x1 - x0) / (Math.PI / 4)) * Math.PI / 4, d = Math.hypot(x1 - x0, y1 - y0); x1 = x0 + Math.cos(ang) * d; y1 = y0 + Math.sin(ang) * d; } else { const s = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); x1 = x0 + Math.sign(x1 - x0 || 1) * s; y1 = y0 + Math.sign(y1 - y0 || 1) * s; } }
    const lw = Math.max(1, B[S.brush === 'eraser' || S.brush === 'smudge' ? 'ink' : S.brush].size);
    c.save(); c.strokeStyle = c.fillStyle = S.fg; c.lineWidth = lw; c.lineCap = c.lineJoin = 'round'; c.beginPath();
    if (kind === 'line') { c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
    else if (kind === 'rect') { c.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); fillIt ? c.fill() : c.stroke(); }
    else { c.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2 || .5, Math.abs(y1 - y0) / 2 || .5, 0, 0, 7); fillIt ? c.fill() : c.stroke(); }
    c.restore(); const m = lw; return { x0: Math.min(x0, x1) - m, y0: Math.min(y0, y1) - m, x1: Math.max(x0, x1) + m, y1: Math.max(y0, y1) + m };
  }
  function textAt(x, y, text, size, font, bold) {
    if (!text) return; bufDraw(c => { c.fillStyle = S.fg; c.font = (bold ? 'bold ' : '') + size + 'px "' + font + '"'; c.textBaseline = 'top'; let w = 0; const lines = String(text).split('\n'); lines.forEach((t, i) => { c.fillText(t, x, y + i * size * 1.2); w = Math.max(w, c.measureText(t).width); }); return { x0: x - 4, y0: y - 4, x1: x + w + 4, y1: y + lines.length * size * 1.25 + 4 }; });
  }
  function pick(x, y) { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= S.W || y >= S.H) return; flatten(true); const d = mx.getImageData(x, y, 1, 1).data; setFg(rgb2hex(d[0], d[1], d[2])); }

  /* ---------------- layer actions ---------------- */
  const layerAct = {
    add(name, props) { docUndo(() => { const l = mkLayer(name || 'Layer ' + (S.layers.length + 1), null, props); S.layers.splice(S.cur + 1, 0, l); S.cur++; }); },
    dup() { docUndo(() => { const o = L(), l = mkLayer(o.name + ' copy', cloneC(o.c), Object.assign(meta(o), { id: uid() })); S.layers.splice(S.cur + 1, 0, l); S.cur++; }); },
    del() { if (S.layers.length < 2) return layerAct.clear(); docUndo(() => { S.layers.splice(S.cur, 1); S.cur = clamp(S.cur - 1, 0, S.layers.length - 1); if (S.layers[0]) S.layers[0].clip = false; }); },
    up() { if (S.cur >= S.layers.length - 1) return; docUndo(() => { const l = S.layers.splice(S.cur, 1)[0]; S.layers.splice(++S.cur, 0, l); }); },
    down() { if (S.cur <= 0) return; docUndo(() => { const l = S.layers.splice(S.cur, 1)[0]; S.layers.splice(--S.cur, 0, l); S.layers[0].clip = false; }); },
    merge() { if (S.cur <= 0) return A.toast('There is no layer below to merge into'); docUndo(() => { const top = S.layers[S.cur], low = S.layers[S.cur - 1]; if (top.visible) { if (top.clip) { t2x.globalCompositeOperation = 'copy'; t2x.drawImage(top.c, 0, 0); t2x.globalCompositeOperation = 'destination-in'; t2x.drawImage(low.c, 0, 0); t2x.globalCompositeOperation = 'source-over'; } low.x.globalAlpha = top.opacity; low.x.globalCompositeOperation = top.blend; low.x.drawImage(top.clip ? t2 : top.c, 0, 0); low.x.globalAlpha = 1; low.x.globalCompositeOperation = 'source-over'; } S.layers.splice(S.cur, 1); S.cur--; }); },
    clear() { const l = L(), before = l.x.getImageData(0, 0, S.W, S.H); l.x.save(); clipSel(l.x); l.x.clearRect(0, 0, S.W, S.H); l.x.restore(); pxUndo(l, full(), before); thumbSoon(); req(); },
    fillSel() { if (!S.sel) return A.toast('Make a selection first (lasso tool)'); bufDraw(c => { c.fillStyle = S.fg; c.fill(S.sel.p2d, 'evenodd'); return full(); }); },
    flipH() { docUndo(() => { const l = L(), c = cloneC(l.c); l.x.clearRect(0, 0, S.W, S.H); l.x.save(); l.x.translate(S.W, 0); l.x.scale(-1, 1); l.x.drawImage(c, 0, 0); l.x.restore(); }); },
    flipV() { docUndo(() => { const l = L(), c = cloneC(l.c); l.x.clearRect(0, 0, S.W, S.H); l.x.save(); l.x.translate(0, S.H); l.x.scale(1, -1); l.x.drawImage(c, 0, 0); l.x.restore(); }); },
    adjust(f) { docUndo(() => { const l = L(), c = cloneC(l.c); l.x.clearRect(0, 0, S.W, S.H); l.x.filter = f; l.x.drawImage(c, 0, 0); l.x.filter = 'none'; }); },
    flatten() { docUndo(() => { const c = mk(S.W, S.H), g = cx2(c); compose(g); S.layers = [mkLayer('Flattened', c)]; S.cur = 0; }); }
  };
  function addImageLayer(img, name) {
    docUndo(() => { const l = mkLayer(name || 'Picture'), k = Math.min(1, S.W / img.width, S.H / img.height), w = img.width * k, h = img.height * k; l.x.drawImage(img, (S.W - w) / 2, (S.H - h) / 2, w, h); S.layers.splice(S.cur + 1, 0, l); S.cur++; });
    thumbSoon();
  }
  const loadImage = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

  /* ---------------- projects (IndexedDB) ---------------- */
  const DB = () => new Promise((ok, no) => { try { const r = indexedDB.open('moundshroud_sketch', 1); r.onupgradeneeded = () => r.result.createObjectStore('docs', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); } catch (e) { no(e); } });
  const tx = (mode, fn) => DB().then(db => new Promise((ok, no) => { const t = db.transaction('docs', mode), r = fn(t.objectStore('docs')); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); }));
  const toBlob = (c, type, q) => new Promise(ok => c.toBlob(ok, type || 'image/png', q));
  async function saveProject(silent) {
    if (!S.id) S.id = uid();
    const layers = []; for (const l of S.layers) layers.push(Object.assign(meta(l), { blob: await toBlob(l.c) }));
    const th = mk(240, Math.round(240 * S.H / S.W)); cx2(th).drawImage(flatten(true), 0, 0, th.width, th.height);
    await tx('readwrite', o => o.put({ id: S.id, name: S.name, at: Date.now(), w: S.W, h: S.H, paper: S.paper, layers, thumb: th.toDataURL('image/jpeg', .75) }));
    S.changed = false; S.savedAt = Date.now(); ls.set('skp_last', S.id); ui.status && ui.status(); if (!silent) A.toast('Saved "' + S.name + '" in this browser');
  }
  async function openProject(id) {
    const d = await tx('readonly', o => o.get(id)); if (!d) return A.toast('That drawing is gone');
    S.W = d.w; S.H = d.h; S.paper = d.paper || '#ffffff'; S.id = d.id; S.name = d.name; alloc();
    const layers = []; for (const o of d.layers) { const img = await loadImage(URL.createObjectURL(o.blob)), c = mk(S.W, S.H); cx2(c).drawImage(img, 0, 0); URL.revokeObjectURL(img.src); layers.push(mkLayer(o.name, c, o)); }
    S.layers = layers; S.cur = S.layers.length - 1; U.list = []; U.redo = []; S.sel = null; S.changed = false; ls.set('skp_last', S.id); ui.all && ui.all(); fit();
  }
  function newDoc(w, h, paper, name) {
    S.W = clamp(Math.round(w) || 1600, 64, 4096); S.H = clamp(Math.round(h) || 1000, 64, 4096); S.paper = paper || '#ffffff'; S.id = uid(); S.name = name || 'Untitled sketch';
    alloc(); S.layers = [mkLayer('Sketch')]; S.cur = 0; U.list = []; U.redo = []; S.sel = null; S.changed = false; ls.set('skp_last', S.id); ui.all && ui.all(); fit();
  }
  async function savePNG() {
    const name = await A.prompt('Name for the picture file', S.name); if (name === null) return null;
    A.toast('Saving…'); const data = flatten(true).toDataURL('image/png');
    const r = await A.api('/api/sketch/save', { name: name || S.name, data }).catch(e => ({ ok: false, error: e.message }));
    if (r && r.ok) A.toast('Saved ' + r.name + ' in Pictures › Moundshroud Sketches'); else A.toast((r && r.error) || 'The picture could not be saved');
    return r;
  }
  const download = () => { flatten(true).toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = (S.name || 'sketch').replace(/[^\w\- ]+/g, '') + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }); };
  setInterval(() => { if (S.changed && S.layers.length && U.list.length && Date.now() - S.savedAt > 20000 && !ST) saveProject(true).catch(() => { }); }, 5000);

  /* ---------------- colour ---------------- */
  const recent = lsJ('skp_recent', []);
  function setFg(hex, keep) { if (!isHex(hex)) return; hex = (hex[0] === '#' ? hex : '#' + hex).toLowerCase(); S.fg = hex; ls.set('skp_fg', hex); if (!keep) { const i = recent.indexOf(hex); if (i >= 0) recent.splice(i, 1); recent.unshift(hex); recent.length = Math.min(recent.length, 16); ls.set('skp_recent', JSON.stringify(recent)); } ui.color && ui.color(); }

  /* ---------------- UI ---------------- */
  const ui = {}; let panning = null, spaceDown = false, root = null;
  const CSS = `.skp{display:flex;flex-direction:column;flex:1;min-height:0;user-select:none;-webkit-user-select:none}
.skp-top{display:flex;gap:5px;align-items:center;flex-wrap:wrap;padding:6px 10px;border-bottom:1px solid var(--line)}
.skp-top .ttl{font-weight:600;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}
.skp-opts{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:5px 10px;border-bottom:1px solid var(--line);font-size:13px;min-height:36px}
.skp-opts label{display:flex;align-items:center;gap:5px}
.skp-opts input[type=range]{width:90px}
.skp-main{flex:1;display:flex;min-height:0}
.skp-tools{width:48px;flex:none;display:flex;flex-direction:column;gap:3px;padding:6px 5px;border-right:1px solid var(--line);overflow-y:auto}
.skp-tools button{width:38px;height:36px;padding:0;font-size:17px;border-radius:9px;border:1px solid transparent;background:transparent;color:inherit;cursor:pointer}
.skp-tools button:hover{background:color-mix(in srgb,var(--acc,#7c5cff) 18%,transparent)}
.skp-tools button.on{background:var(--acc,#7c5cff);color:#fff}
.skp-tools .sep{height:1px;background:var(--line);margin:3px 2px}
.skp-view{flex:1;position:relative;min-width:0;overflow:hidden;touch-action:none;background:#2b2833}
.skp-view canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.skp-side{width:270px;flex:none;border-left:1px solid var(--line);overflow-y:auto;padding:8px 10px;display:flex;flex-direction:column;gap:12px}
.skp-side.hide{display:none}
.skp-h{font-size:11px;text-transform:uppercase;letter-spacing:.08em;opacity:.7;margin:0 0 6px;display:flex;align-items:center;gap:6px}
.skp-h span{flex:1}
.skp-br{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}
.skp-br button{padding:5px 2px;font-size:11px;line-height:1.2;border-radius:8px;border:1px solid var(--line);background:transparent;color:inherit;cursor:pointer}
.skp-br button b{display:block;font-size:17px;font-weight:400}
.skp-br button.on{border-color:var(--acc,#7c5cff);background:color-mix(in srgb,var(--acc,#7c5cff) 22%,transparent)}
.skp-sl{display:grid;grid-template-columns:64px 1fr 38px;align-items:center;gap:6px;font-size:12px;margin:3px 0}
.skp-sl input{width:100%}
.skp-sl output{text-align:right;opacity:.8}
.skp-sv{position:relative;width:100%;height:120px;border-radius:8px;cursor:crosshair;touch-action:none}
.skp-hue{position:relative;width:100%;height:14px;border-radius:7px;margin-top:6px;cursor:pointer;touch-action:none;background:linear-gradient(90deg,red,#ff0,lime,cyan,blue,#f0f,red)}
.skp-hue i{position:absolute;top:-3px;width:8px;height:20px;margin-left:-4px;border:2px solid #fff;border-radius:4px;box-shadow:0 0 0 1px #0008;pointer-events:none}
.skp-fgbg{position:relative;width:46px;height:40px;flex:none}
.skp-fgbg i{position:absolute;width:28px;height:28px;border-radius:6px;border:2px solid #fff;box-shadow:0 0 0 1px #0006;cursor:pointer}
.skp-sws{display:flex;flex-wrap:wrap;gap:3px;margin-top:6px}
.skp-sw{width:19px;height:19px;border-radius:5px;border:1px solid #0004;cursor:pointer;flex:none}
.skp-lays{display:flex;flex-direction:column-reverse;gap:3px}
.skp-lay{display:flex;align-items:center;gap:6px;padding:4px;border-radius:8px;border:1px solid transparent;cursor:pointer;font-size:12px}
.skp-lay.on{border-color:var(--acc,#7c5cff);background:color-mix(in srgb,var(--acc,#7c5cff) 14%,transparent)}
.skp-lay canvas{width:52px;height:34px;border-radius:4px;flex:none;background:repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/10px 10px}
.skp-lay .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.skp-lay .ey{border:0;background:transparent;color:inherit;cursor:pointer;font-size:14px;padding:2px;opacity:.85}
.skp-lay.clip{margin-left:14px}
.skp-lb{display:flex;flex-wrap:wrap;gap:3px;margin-top:6px}
.skp-lb button{font-size:12px;padding:4px 7px}
.skp-st{display:flex;gap:14px;padding:4px 10px;font-size:12px;opacity:.75;border-top:1px solid var(--line)}
.skp-gal{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.skp-gal div{border:1px solid var(--line);border-radius:10px;padding:6px;cursor:pointer;text-align:center;font-size:12px}
.skp-gal img{width:100%;height:96px;object-fit:contain;background:#fff;border-radius:6px}`;
  const TOOLS = [['brush', '🖌️', 'Brush (B)'], ['eraser', '🧽', 'Eraser (E)'], ['smudge', '👆', 'Smudge / blend (S)'], ['sep'], ['fill', '🪣', 'Fill bucket (G)'], ['gradient', '🌅', 'Gradient (Shift+G)'], ['shape', '⬭', 'Line, rectangle, ellipse (U)'], ['text', '🔤', 'Text (T)'], ['sep'], ['select', '➰', 'Select: lasso or rectangle (L)'], ['move', '✥', 'Move layer or selection (V)'], ['picker', '💉', 'Eyedropper (I, or Alt+click)'], ['hand', '✋', 'Hand: pan (H, or hold Space)']];
  const toolOf = () => S.tool === 'brush' && S.brush === 'eraser' ? 'eraser' : S.tool === 'brush' && S.brush === 'smudge' ? 'smudge' : S.tool;
  function setTool(t) {
    if (t === 'eraser' || t === 'smudge') { if (S.tool === 'brush' && S.brush !== 'eraser' && S.brush !== 'smudge') S.lastBrush = S.brush; S.tool = 'brush'; S.brush = t; }
    else if (t === 'brush') { S.tool = 'brush'; if (S.brush === 'eraser' || S.brush === 'smudge') S.brush = S.lastBrush || 'ink'; }
    else S.tool = t;
    if (S.tool === 'brush' && S.brush !== 'eraser' && S.brush !== 'smudge') ls.set('skp_brush', S.brush);
    ui.tools && ui.tools(); ui.opts && ui.opts(); ui.brush && ui.brush(); req();
  }
  const q = s => root.querySelector(s);
  const slider = (id, label, min, max, step, val, fmt) => '<div class="skp-sl"><span>' + label + '</span><input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"><output id="' + id + 'o">' + (fmt ? fmt(val) : val) + '</output></div>';
  const pct = v => Math.round(v * 100) + '%';

  function mount(body) {
    if (!document.getElementById('skp-css')) { const st = document.createElement('style'); st.id = 'skp-css'; st.textContent = CSS; document.head.appendChild(st); }
    root = document.createElement('div'); root.className = 'skp'; body.appendChild(root);
    root.innerHTML = '<div class="skp-top"><span class="ttl" id="skName" title="Rename">🖌️ Sketchpad</span><span class="sp" style="flex:1"></span>' +
      '<button class="ib" id="skNew" title="New canvas">＋ New</button><button class="ib" id="skOpen" title="Your drawings">📂 Open</button><button class="ib" id="skSave" title="Save the drawing with its layers (Ctrl+S)">💾 Save</button>' +
      '<button class="ib" id="skPng" title="Save a PNG file in Pictures › Moundshroud Sketches">🖼️ Save PNG to PC</button><button class="ib" id="skDl" title="Download a PNG">⬇</button><button class="ib" id="skAlb" title="Add to an art album">📁</button><button class="ib" id="skImp" title="Import a picture as a new layer (or drop / paste one)">📥</button>' +
      '<button class="ib" id="skU" title="Undo (Ctrl+Z)">↶</button><button class="ib" id="skR" title="Redo (Ctrl+Y)">↷</button><button class="ib" id="skAI" title="Let an AI model on this PC draw while you watch">🤖 AI draws</button><button class="ib" id="skHelp" title="Shortcuts">?</button><button class="ib" id="skSide" title="Show or hide the side panel">⇥</button>' +
      '<input type="file" id="skFile" accept="image/*" style="display:none"></div>' +
      '<div class="skp-opts" id="skOpts"></div>' +
      '<div class="skp-main"><div class="skp-tools" id="skTools"></div><div class="skp-view" id="skView"><canvas id="skCv"></canvas></div>' +
      '<div class="skp-side" id="skSidePanel">' +
      '<div><div class="skp-h"><span>Brush</span></div><div class="skp-br" id="skBr"></div><div id="skBrS" style="margin-top:8px"></div></div>' +
      '<div><div class="skp-h"><span>Colour</span></div><div style="display:flex;gap:10px;align-items:flex-start"><div class="skp-fgbg"><i id="skBgC" style="right:0;bottom:0" title="Second colour (X swaps)"></i><i id="skFgC" style="left:0;top:0" title="Main colour"></i></div>' +
      '<div style="flex:1"><input id="skHex" style="width:100%;font-family:monospace" maxlength="7"><div class="small" style="margin-top:4px;display:flex;gap:6px"><button class="ib" id="skSwap" style="padding:2px 6px;font-size:12px">⇄ Swap</button><input type="color" id="skNative" style="width:34px;height:26px;padding:0;border:0;background:none"></div></div></div>' +
      '<canvas class="skp-sv" id="skSV" width="250" height="120" style="margin-top:8px"></canvas><div class="skp-hue" id="skHue"><i id="skHueM"></i></div>' +
      '<div class="skp-sws" id="skRecent"></div><select id="skPal" style="width:100%;margin-top:6px"></select><div class="skp-sws" id="skPalS"></div></div>' +
      '<div><div class="skp-h"><span>Layers</span><button class="ib" id="skLAdd" style="padding:2px 8px" title="New layer (Ctrl+Shift+N)">＋</button></div><div class="skp-lays" id="skLays"></div>' +
      '<div id="skLP" style="margin-top:6px"></div><div class="skp-lb"><button class="ib" data-la="dup" title="Duplicate">⧉ Copy</button><button class="ib" data-la="up" title="Move up">▲</button><button class="ib" data-la="down" title="Move down">▼</button><button class="ib" data-la="merge" title="Merge down (Ctrl+E)">⤓ Merge</button><button class="ib" data-la="clear" title="Clear the layer or the selection (Delete)">⌫ Clear</button><button class="ib" data-la="del" title="Delete layer">🗑</button>' +
      '<button class="ib" data-la="flipH" title="Flip layer left-right">⇋</button><button class="ib" data-la="flipV" title="Flip layer upside down">⥯</button><button class="ib" data-la="adj" title="Hue, saturation, brightness">🎚 Adjust</button><button class="ib" data-la="flatten" title="Flatten all layers into one">▤ Flatten</button></div></div>' +
      '</div></div><div class="skp-st" id="skSt"></div>';
    wrap = q('#skView'); vc = q('#skCv'); vg = vc.getContext('2d');
    if (lsJ('skp_side_hide', false)) q('#skSidePanel').classList.add('hide');
    build(); wire();
    if (!S.layers.length) { const last = ls.get('skp_last', ''); (last ? openProject(last).catch(() => newDoc(1600, 1000)) : Promise.resolve(newDoc(1600, 1000))).then(() => { if (!S.layers.length) newDoc(1600, 1000); }); }
    else { ui.all(); }
    new ResizeObserver(() => { if (wrap.clientWidth && !S.userView) fit(); else req(); }).observe(wrap);
    setTimeout(fit, 60);
    body._cleanup = () => { };
  }

  function build() {
    ui.tools = () => { const t = toolOf(); q('#skTools').innerHTML = TOOLS.map(x => x[0] === 'sep' ? '<div class="sep"></div>' : '<button data-t="' + x[0] + '" title="' + x[2] + '" class="' + (t === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join(''); };
    ui.brush = () => {
      const names = Object.keys(PRESETS).filter(k => k !== 'eraser' && k !== 'smudge');
      q('#skBr').innerHTML = names.map(k => '<button data-b="' + k + '" class="' + (S.brush === k && S.tool === 'brush' ? 'on' : '') + '" title="' + B[k].label + '"><b>' + B[k].icon + '</b>' + B[k].label + '</button>').join('');
      const b = B[S.tool === 'brush' ? S.brush : 'ink'];
      q('#skBrS').innerHTML = '<div class="small" style="margin-bottom:4px">' + b.icon + ' <b>' + esc(b.label) + '</b></div>' + slider('bsSize', 'Size', 1, 400, 1, b.size, v => v + 'px') + slider('bsOp', 'Opacity', .02, 1, .01, b.op, pct) +
        slider('bsFlow', b.smudge ? 'Strength' : 'Flow', .01, 1, .01, b.flow, pct) + slider('bsHard', 'Hardness', 0, 1, .01, b.hard, pct) + slider('bsSp', 'Spacing', .02, 1, .01, b.spacing, pct) +
        '<div class="small" style="display:flex;gap:6px;margin-top:4px"><button class="ib" id="bsReset" style="font-size:12px;padding:3px 8px">Reset brush</button></div>';
      const map = { bsSize: 'size', bsOp: 'op', bsFlow: 'flow', bsHard: 'hard', bsSp: 'spacing' };
      for (const id in map) { const el = q('#' + id); el.oninput = () => { b[map[id]] = +el.value; q('#' + id + 'o').textContent = id === 'bsSize' ? el.value + 'px' : pct(+el.value); saveBrushes(); req(); }; }
      q('#bsReset').onclick = () => { const k = S.tool === 'brush' ? S.brush : 'ink'; B[k] = Object.assign({}, PRESETS[k]); saveBrushes(); ui.brush(); };
    };
    ui.opts = () => {
      const t = toolOf(), o = q('#skOpts'); let h = '';
      if (t === 'brush' || t === 'eraser' || t === 'smudge') h = '<label title="Smooths shaky lines">Stabilizer <input type="range" id="oStab" min="0" max="10" step="1" value="' + S.stab + '"><b id="oStabV">' + S.stab + '</b></label>' +
        '<label>Symmetry <select id="oSym"><option value="off">Off</option><option value="v">Mirror ⟷</option><option value="h">Mirror ↕</option><option value="4">4-way</option><option value="radial">Radial</option></select></label>' + (S.sym === 'radial' ? '<label>Copies <input type="number" id="oSymN" min="2" max="24" value="' + S.symN + '" style="width:52px"></label>' : '') +
        '<label title="With a mouse, slow lines are thick and fast lines thin"><input type="checkbox" id="oSpeed"' + (S.speedP ? ' checked' : '') + '> Mouse pressure from speed</label>';
      else if (t === 'fill') h = '<label>Tolerance <input type="range" id="oTol" min="0" max="100" value="' + S.fillTol + '"><b id="oTolV">' + S.fillTol + '</b></label><label title="Grows the fill under line art">Grow <input type="number" id="oGrow" min="0" max="6" value="' + S.fillGrow + '" style="width:48px">px</label><label><input type="checkbox" id="oAll"' + (S.fillAll ? ' checked' : '') + '> Use all layers for edges</label>';
      else if (t === 'gradient') h = '<label>Type <select id="oGrad"><option value="linear">Linear</option><option value="radial">Radial</option></select></label><label>To <select id="oGradTo"><option value="transparent">Transparent</option><option value="bg">Second colour</option></select></label><span class="small mute">Drag across the canvas</span>';
      else if (t === 'shape') h = '<label>Shape <select id="oShape"><option value="line">Line</option><option value="rect">Rectangle</option><option value="ellipse">Ellipse</option></select></label><label><input type="checkbox" id="oSFill"' + (S.shapeFill ? ' checked' : '') + '> Filled</label><span class="small mute">Line width = brush size · Shift keeps it straight or square</span>';
      else if (t === 'text') h = '<label>Font <select id="oFont">' + ['Segoe UI', 'Georgia', 'Comic Sans MS', 'Segoe Script', 'Impact', 'Consolas', 'Times New Roman'].map(f => '<option' + (f === S.font ? ' selected' : '') + '>' + f + '</option>').join('') + '</select></label><label>Size <input type="number" id="oTS" min="6" max="600" value="' + S.textSize + '" style="width:64px"></label><label><input type="checkbox" id="oTB"' + (S.textBold ? ' checked' : '') + '> Bold</label><span class="small mute">Click where the text starts</span>';
      else if (t === 'select') h = '<label>Mode <select id="oSel"><option value="lasso">Lasso</option><option value="rect">Rectangle</option></select></label><button class="ib" id="oDesel">Deselect (Ctrl+D)</button><button class="ib" id="oInv">Invert</button><button class="ib" id="oFillSel">Fill with colour</button><span class="small mute">Painting stays inside the selection</span>';
      else if (t === 'move') h = '<span class="small mute">Drag to move the layer' + (S.sel ? ' (only the selected part)' : '') + '. Arrow keys nudge 1px, Shift+arrow 10px.</span>';
      else if (t === 'picker') h = '<span class="small mute">Click to take a colour from the picture. With a brush, Alt+click does the same.</span>';
      else if (t === 'hand') h = '<span class="small mute">Drag to move around. Mouse wheel zooms.</span>';
      h += '<span style="flex:1"></span><label>Paper <select id="oPaper"><option value="#ffffff">White</option><option value="#fffdf6">Cream</option><option value="#f4f1ea">Sketchbook</option><option value="#1e1e24">Dark</option><option value="transparent">Transparent</option></select></label>' +
        '<button class="ib" id="oZm" title="Zoom out">−</button><span id="oZ" style="min-width:44px;text-align:center">' + Math.round(S.z * 100) + '%</span><button class="ib" id="oZp" title="Zoom in">＋</button><button class="ib" id="oFit" title="Fit (Ctrl+0)">⤢</button><button class="ib" id="oFlip" title="Mirror the view to check proportions (M)"' + (S.flip ? ' style="background:var(--acc,#7c5cff);color:#fff"' : '') + '>⇋</button>';
      o.innerHTML = h; const g = id => o.querySelector('#' + id);
      if (g('oStab')) g('oStab').oninput = e => { S.stab = +e.target.value; g('oStabV').textContent = S.stab; ls.set('skp_stab', String(S.stab)); };
      if (g('oSym')) { g('oSym').value = S.sym; g('oSym').onchange = e => { S.sym = e.target.value; ui.opts(); req(); }; }
      if (g('oSymN')) g('oSymN').onchange = e => { S.symN = clamp(+e.target.value || 8, 2, 24); req(); };
      if (g('oSpeed')) g('oSpeed').onchange = e => { S.speedP = e.target.checked; ls.set('skp_speedp', S.speedP ? '1' : '0'); };
      if (g('oTol')) g('oTol').oninput = e => { S.fillTol = +e.target.value; g('oTolV').textContent = S.fillTol; };
      if (g('oGrow')) g('oGrow').onchange = e => { S.fillGrow = clamp(+e.target.value || 0, 0, 6); };
      if (g('oAll')) g('oAll').onchange = e => { S.fillAll = e.target.checked; };
      if (g('oGrad')) { g('oGrad').value = S.grad; g('oGrad').onchange = e => { S.grad = e.target.value; }; g('oGradTo').value = S.gradTo; g('oGradTo').onchange = e => { S.gradTo = e.target.value; }; }
      if (g('oShape')) { g('oShape').value = S.shape; g('oShape').onchange = e => { S.shape = e.target.value; }; g('oSFill').onchange = e => { S.shapeFill = e.target.checked; }; }
      if (g('oFont')) { g('oFont').onchange = e => { S.font = e.target.value; }; g('oTS').onchange = e => { S.textSize = clamp(+e.target.value || 64, 6, 600); }; g('oTB').onchange = e => { S.textBold = e.target.checked; }; }
      if (g('oSel')) { g('oSel').value = S.selMode; g('oSel').onchange = e => { S.selMode = e.target.value; }; g('oDesel').onclick = deselect; g('oInv').onclick = () => { if (S.sel) { S.sel = selFrom(S.sel.src, !S.sel.inv); req(); } }; g('oFillSel').onclick = layerAct.fillSel; }
      g('oPaper').value = S.paper; g('oPaper').onchange = e => { S.paper = e.target.value; touch(); req(); };
      g('oZm').onclick = () => zoomAt(wrap.clientWidth / 2, wrap.clientHeight / 2, S.z / 1.25); g('oZp').onclick = () => zoomAt(wrap.clientWidth / 2, wrap.clientHeight / 2, S.z * 1.25);
      g('oFit').onclick = fit; g('oFlip').onclick = () => { S.flip = !S.flip; ui.opts(); req(); };
    };
    ui.status = () => { const st = q('#skSt'); if (!st) return; st.innerHTML = '<span>' + S.W + ' × ' + S.H + '</span><span>' + Math.round(S.z * 100) + '%</span><span>' + S.layers.length + ' layer' + (S.layers.length === 1 ? '' : 's') + '</span><span id="skPos"></span><span style="flex:1"></span><span>' + (S.changed ? 'Unsaved changes' : S.savedAt ? 'Saved' : '') + '</span>'; const z = q('#oZ'); if (z) z.textContent = Math.round(S.z * 100) + '%'; q('#skName').textContent = '🖌️ ' + S.name; };
    let svDrag = null;
    ui.color = () => {
      q('#skFgC').style.background = S.fg; q('#skBgC').style.background = S.bg; q('#skHex').value = S.fg; q('#skNative').value = S.fg;
      const [h, s, v] = rgb2hsv(...hex2rgb(S.fg)); if (!svDrag) ui.hue = h;
      const c = q('#skSV'), g = c.getContext('2d'), W = c.width, H = c.height, base = hsv2rgb(ui.hue, 1, 1);
      g.fillStyle = 'rgb(' + base.map(Math.round).join(',') + ')'; g.fillRect(0, 0, W, H);
      let gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.strokeStyle = v > .5 ? '#000' : '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(s * W, (1 - v) * H, 6, 0, 7); g.stroke();
      q('#skHueM').style.left = (ui.hue / 360 * 100) + '%';
      q('#skRecent').innerHTML = recent.map(c => '<span class="skp-sw" data-c="' + c + '" title="' + c + '" style="background:' + c + '"></span>').join('');
      const pal = q('#skPal'); if (!pal.options.length) { pal.innerHTML = Object.keys(PALETTES).map(k => '<option>' + k + '</option>').join(''); pal.value = ls.get('skp_pal', 'Anime'); }
      q('#skPalS').innerHTML = (PALETTES[pal.value] || []).map(c => '<span class="skp-sw" data-c="' + c + '" title="' + c + '" style="background:' + c + '"></span>').join('');
    };
    const svPick = e => { const c = q('#skSV'), r = c.getBoundingClientRect(), s = clamp((e.clientX - r.left) / r.width, 0, 1), v = clamp(1 - (e.clientY - r.top) / r.height, 0, 1); setFg(rgb2hex(...hsv2rgb(ui.hue, s, v)), true); };
    const huePick = e => { const r = q('#skHue').getBoundingClientRect(); ui.hue = clamp((e.clientX - r.left) / r.width, 0, .999) * 360; const [, s, v] = rgb2hsv(...hex2rgb(S.fg)); svDrag = true; setFg(rgb2hex(...hsv2rgb(ui.hue, s || 1, v || 1)), true); svDrag = null; };
    ui.wireColor = () => {
      const sv = q('#skSV'), hu = q('#skHue');
      sv.onpointerdown = e => { try { sv.setPointerCapture(e.pointerId); } catch (er) { } svDrag = true; svPick(e); sv.onpointermove = svPick; };
      sv.onpointerup = sv.onpointercancel = () => { sv.onpointermove = null; svDrag = null; setFg(S.fg); };
      hu.onpointerdown = e => { try { hu.setPointerCapture(e.pointerId); } catch (er) { } huePick(e); hu.onpointermove = huePick; };
      hu.onpointerup = hu.onpointercancel = () => { hu.onpointermove = null; setFg(S.fg); };
      q('#skHex').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') setFg(e.target.value); };
      q('#skHex').onchange = e => setFg(e.target.value);
      q('#skNative').oninput = e => setFg(e.target.value, true); q('#skNative').onchange = e => setFg(e.target.value);
      q('#skSwap').onclick = swap; q('#skBgC').onclick = swap;
      q('#skPal').onchange = e => { ls.set('skp_pal', e.target.value); ui.color(); };
      root.querySelector('#skSidePanel').addEventListener('click', e => { const sw = e.target.closest('[data-c]'); if (sw) setFg(sw.dataset.c); });
    };
    const swap = () => { const f = S.fg; S.fg = S.bg; S.bg = f; ls.set('skp_fg', S.fg); ls.set('skp_bg', S.bg); ui.color(); };
    ui.swap = swap;
    const thumbs = {};
    ui.layers = () => {
      S.cur = clamp(S.cur, 0, S.layers.length - 1);
      q('#skLays').innerHTML = S.layers.map((l, i) => '<div class="skp-lay' + (i === S.cur ? ' on' : '') + (l.clip && i > 0 ? ' clip' : '') + '" data-l="' + i + '"><button class="ey" data-v="' + i + '" title="Show or hide">' + (l.visible ? '👁' : '◌') + '</button><canvas width="104" height="68" data-th="' + l.id + '"></canvas><span class="nm" title="Double-click to rename">' + (l.clip && i > 0 ? '↳ ' : '') + esc(l.name) + (l.lock ? ' 🔒' : '') + '</span><span class="small mute">' + Math.round(l.opacity * 100) + '%</span></div>').join('');
      drawThumbs();
      const l = L(); if (!l) return;
      q('#skLP').innerHTML = slider('lpOp', 'Opacity', 0, 1, .01, l.opacity, pct) + '<div class="skp-sl" style="grid-template-columns:64px 1fr"><span>Blend</span><select id="lpBl">' + BLENDS.map(b => '<option value="' + b[0] + '">' + b[1] + '</option>').join('') + '</select></div>' +
        '<div class="small" style="display:flex;gap:12px;flex-wrap:wrap;margin-top:3px"><label class="chk" title="Only paint where this layer already has paint"><input type="checkbox" id="lpLock"' + (l.lock ? ' checked' : '') + '> Lock transparency</label><label class="chk" title="Show this layer only inside the layer below (shading)"><input type="checkbox" id="lpClip"' + (l.clip ? ' checked' : '') + (S.cur === 0 ? ' disabled' : '') + '> Clip to layer below</label></div>';
      const op = q('#lpOp'); op.oninput = () => { l.opacity = +op.value; q('#lpOpo').textContent = pct(l.opacity); req(); }; op.onchange = () => { touch(); ui.layers(); };
      q('#lpBl').value = l.blend; q('#lpBl').onchange = e => { l.blend = e.target.value; touch(); req(); };
      q('#lpLock').onchange = e => { l.lock = e.target.checked; touch(); ui.layers(); };
      q('#lpClip').onchange = e => { l.clip = e.target.checked; touch(); ui.layers(); req(); };
      ui.status();
    };
    function drawThumbs() { root.querySelectorAll('[data-th]').forEach(c => { const l = S.layers.find(x => x.id === c.dataset.th); if (!l) return; const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); const k = Math.min(c.width / S.W, c.height / S.H), w = S.W * k, h = S.H * k; g.drawImage(l.c, (c.width - w) / 2, (c.height - h) / 2, w, h); }); }
    ui.thumbs = drawThumbs;
    ui.all = () => { ui.tools(); ui.opts(); ui.brush(); ui.color(); ui.layers(); ui.status(); req(); };
  }
  let thumbT = 0; const thumbSoon = () => { clearTimeout(thumbT); thumbT = setTimeout(() => { ui.thumbs && ui.thumbs(); }, 250); };

  /* ---------------- input ---------------- */
  let speed = { t: 0, x: 0, y: 0, p: 1 };
  const pressureOf = e => {
    if (e.pointerType === 'pen') return clamp(e.pressure || .5, .05, 1);
    if (!S.speedP) return 1;
    const t = e.timeStamp || performance.now(), d = Math.hypot(e.clientX - speed.x, e.clientY - speed.y), dt = Math.max(1, t - speed.t), v = d / dt;
    speed.x = e.clientX; speed.y = e.clientY; speed.t = t; speed.p += (clamp(1.15 - v * .45, .3, 1) - speed.p) * .35; return speed.p;
  };
  const evDoc = e => { const r = vc.getBoundingClientRect(); return toDoc(e.clientX - r.left, e.clientY - r.top); };
  function wire() {
    ui.wireColor();
    q('#skTools').onclick = e => { const b = e.target.closest('[data-t]'); if (b) setTool(b.dataset.t); };
    q('#skBr').onclick = e => { const b = e.target.closest('[data-b]'); if (!b) return; S.tool = 'brush'; S.brush = b.dataset.b; ls.set('skp_brush', S.brush); ui.tools(); ui.brush(); ui.opts(); req(); };
    q('#skLays').onclick = e => { const v = e.target.closest('[data-v]'); if (v) { const l = S.layers[+v.dataset.v]; l.visible = !l.visible; touch(); ui.layers(); req(); return; } const r = e.target.closest('[data-l]'); if (r) { S.cur = +r.dataset.l; ui.layers(); } };
    q('#skLays').ondblclick = async e => { const r = e.target.closest('[data-l]'); if (!r) return; const l = S.layers[+r.dataset.l], n = await A.prompt('Layer name', l.name); if (n) { l.name = n.slice(0, 40); touch(); ui.layers(); } };
    q('#skLAdd').onclick = () => layerAct.add();
    root.querySelector('.skp-lb').onclick = e => { const b = e.target.closest('[data-la]'); if (!b) return; const a = b.dataset.la; if (a === 'adj') return adjustDlg(); if (a === 'clear') return layerAct.clear(); layerAct[a](); };
    q('#skNew').onclick = newDlg; q('#skOpen').onclick = openDlg; q('#skSave').onclick = () => saveProject(false);
    q('#skPng').onclick = savePNG; q('#skDl').onclick = download;
    q('#skAlb').onclick = () => flatten(true).toBlob(b => window.ArtAlbums ? ArtAlbums.add(b, { name: S.name, source: 'Sketchpad' }) : A.toast('Albums are not available'));
    q('#skImp').onclick = () => q('#skFile').click();
    q('#skFile').onchange = async e => { const f = e.target.files[0]; if (!f) return; const img = await loadImage(URL.createObjectURL(f)); addImageLayer(img, f.name.replace(/\.\w+$/, '').slice(0, 30)); e.target.value = ''; };
    q('#skU').onclick = undo; q('#skR').onclick = redo; q('#skHelp').onclick = helpDlg; q('#skAI').onclick = () => A.sketchAI ? A.sketchAI.toggle(q('#skView')) : A.toast('AI drawing did not load');
    q('#skSide').onclick = () => { const p = q('#skSidePanel'); p.classList.toggle('hide'); ls.set('skp_side_hide', JSON.stringify(p.classList.contains('hide'))); req(); };
    q('#skName').onclick = async () => { const n = await A.prompt('Name this drawing', S.name); if (n) { S.name = n.slice(0, 60); touch(); } };
    wrap.ondragover = e => e.preventDefault();
    wrap.ondrop = async e => { e.preventDefault(); const f = [...(e.dataTransfer.files || [])].find(f => /^image\//.test(f.type)); if (f) addImageLayer(await loadImage(URL.createObjectURL(f)), f.name.replace(/\.\w+$/, '').slice(0, 30)); };

    vc.onpointerdown = e => {
      e.preventDefault(); try { vc.setPointerCapture(e.pointerId); } catch (er) { }
      const r = vc.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top, [x, y] = toDoc(sx, sy), t = S.tool;
      if (e.button === 1 || spaceDown || t === 'hand') { panning = { sx, sy, px: S.px, py: S.py }; vc.style.cursor = 'grabbing'; return; }
      if (e.button === 2) return;
      if (e.altKey && t === 'brush') return pick(x, y);
      if (!L()) return;
      if (t === 'brush') { speed = { t: e.timeStamp, x: e.clientX, y: e.clientY, p: 1 }; return beginStroke(x, y, pressureOf(e)); }
      if (t === 'picker') return pick(x, y);
      if (t === 'fill') return bucket(x, y);
      if (t === 'text') return (async () => { const s = await A.prompt('Text to place', ''); if (s) textAt(x, y, s, S.textSize, S.font, S.textBold); })();
      if (t === 'gradient' || t === 'shape') { ST = { kind: t, a: [x, y], b: { op: 1 }, buf: false }; return; }
      if (t === 'select') { ST = { kind: 'select', lasso: [[x, y]], a: [x, y] }; return; }
      if (t === 'move') { const l = L(), before = l.x.getImageData(0, 0, S.W, S.H); let lift, base; if (S.sel) { lift = mk(S.W, S.H); const lx = cx2(lift); lx.save(); clipSel(lx); lx.drawImage(l.c, 0, 0); lx.restore(); base = cloneC(l.c); const bx2 = cx2(base); bx2.save(); clipSel(bx2); bx2.clearRect(0, 0, S.W, S.H); bx2.restore(); } else { lift = cloneC(l.c); base = null; } ST = { kind: 'move', a: [x, y], before, lift, base, d: [0, 0] }; }
    };
    vc.onpointermove = e => {
      const r = vc.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top; cursor = [sx, sy];
      const pos = q('#skPos'); if (pos) { const [x, y] = toDoc(sx, sy); pos.textContent = Math.round(x) + ', ' + Math.round(y); }
      if (panning) { S.userView = true; S.px = panning.px + sx - panning.sx; S.py = panning.py + sy - panning.sy; req(); return; }
      if (!ST) { req(); return; }
      if (ST.kind === 'stroke') { const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; for (const ce of (evs.length ? evs : [e])) { const [x, y] = evDoc(ce); moveStroke(x, y, pressureOf(ce)); } return; }
      const [x, y] = toDoc(sx, sy);
      if (ST.kind === 'gradient') { gradient(ST.a, [x, y], true); return; }
      if (ST.kind === 'shape') { bx.clearRect(0, 0, S.W, S.H); ST.bb = shapeOn(bx, ST.a, [x, y], S.shape, S.shapeFill, e.shiftKey); ST.buf = true; req(); return; }
      if (ST.kind === 'select') { if (S.selMode === 'rect') { const [x0, y0] = ST.a; ST.lasso = [[x0, y0], [x, y0], [x, y], [x0, y], [x0, y0]]; } else ST.lasso.push([x, y]); req(); return; }
      if (ST.kind === 'move') { const l = L(), dx = Math.round(x - ST.a[0]), dy = Math.round(y - ST.a[1]); ST.d = [dx, dy]; l.x.clearRect(0, 0, S.W, S.H); if (ST.base) l.x.drawImage(ST.base, 0, 0); l.x.drawImage(ST.lift, dx, dy); req(); }
    };
    const up = e => {
      if (panning) { panning = null; vc.style.cursor = ''; return; }
      if (!ST) return; const [x, y] = evDoc(e);
      if (ST.kind === 'stroke') return endStroke(x, y);
      if (ST.kind === 'gradient') { ST.guide = null; const a = ST.a; ST = null; bx.clearRect(0, 0, S.W, S.H); if (Math.hypot(x - a[0], y - a[1]) > 2) gradient(a, [x, y]); req(); return; }
      if (ST.kind === 'shape') { const a = ST.a, sh = e.shiftKey; ST = null; bufDraw(c => rectOf(shapeOn(c, a, [x, y], S.shape, S.shapeFill, sh))); return; }
      if (ST.kind === 'select') { const pts = ST.lasso; ST = null; if (pts.length < 3 || Math.abs(pts[0][0] - x) + Math.abs(pts[0][1] - y) < 3 && pts.length < 5) { deselect(); return; } const p = new Path2D(); pts.forEach((pt, i) => i ? p.lineTo(pt[0], pt[1]) : p.moveTo(pt[0], pt[1])); p.closePath(); S.sel = selFrom(p, false); ui.opts(); req(); return; }
      if (ST.kind === 'move') { const l = L(), d = ST.d; pxUndo(l, full(), ST.before); if (S.sel && (d[0] || d[1])) { const m = new DOMMatrix().translate(d[0], d[1]), p = new Path2D(); p.addPath(S.sel.src, m); S.sel = selFrom(p, S.sel.inv); } ST = null; thumbSoon(); req(); }
    };
    vc.onpointerup = up; vc.onpointercancel = up;
    vc.onpointerleave = () => { cursor = null; req(); };
    vc.oncontextmenu = e => e.preventDefault();
    wrap.addEventListener('wheel', e => { e.preventDefault(); const r = vc.getBoundingClientRect(); if (e.ctrlKey || !e.shiftKey) zoomAt(e.clientX - r.left, e.clientY - r.top, S.z * Math.pow(1.0015, -e.deltaY)); else { S.px -= e.deltaY; req(); } }, { passive: false });
  }
  const shown = () => root && root.isConnected && root.offsetParent !== null;
  document.addEventListener('keydown', e => {
    if (!shown()) return; const tg = e.target; if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable)) return;
    if (document.getElementById('ov') && document.getElementById('ov').classList.contains('on')) return;
    const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey; let done = true;
    if (c && k === 'z' && !e.shiftKey) undo(); else if (c && (k === 'y' || (k === 'z' && e.shiftKey))) redo();
    else if (c && k === 's') saveProject(false); else if (c && k === 'd') deselect(); else if (c && k === 'e') layerAct.merge();
    else if (c && e.shiftKey && k === 'n') layerAct.add(); else if (c && k === '0') fit(); else if (c && (k === '=' || k === '+')) zoomAt(wrap.clientWidth / 2, wrap.clientHeight / 2, S.z * 1.25); else if (c && k === '-') zoomAt(wrap.clientWidth / 2, wrap.clientHeight / 2, S.z / 1.25);
    else if (c) done = false;
    else if (k === ' ') { spaceDown = true; vc.style.cursor = 'grab'; }
    else if (k === 'b') setTool('brush'); else if (k === 'e') setTool('eraser'); else if (k === 's') setTool('smudge'); else if (k === 'g') setTool(e.shiftKey ? 'gradient' : 'fill'); else if (k === 'u') setTool('shape'); else if (k === 't') setTool('text');
    else if (k === 'l') setTool('select'); else if (k === 'v') setTool('move'); else if (k === 'i') setTool('picker'); else if (k === 'h') setTool('hand'); else if (k === 'x') ui.swap(); else if (k === 'm') { S.flip = !S.flip; ui.opts(); req(); }
    else if (k === '[' || k === ']') { const b = B[S.tool === 'brush' ? S.brush : 'ink']; b.size = clamp(Math.round(b.size * (k === ']' ? 1.15 : 1 / 1.15) + (k === ']' ? 1 : -1)), 1, 400); saveBrushes(); ui.brush(); req(); }
    else if (/^[0-9]$/.test(k) && S.tool === 'brush') { const b = B[S.brush]; b.op = k === '0' ? 1 : +k / 10; saveBrushes(); ui.brush(); }
    else if (k === 'delete') layerAct.clear();
    else if (S.tool === 'move' && k.startsWith('arrow')) { const n = e.shiftKey ? 10 : 1, d = { arrowleft: [-n, 0], arrowright: [n, 0], arrowup: [0, -n], arrowdown: [0, n] }[k], l = L(), before = l.x.getImageData(0, 0, S.W, S.H), c2 = cloneC(l.c); l.x.clearRect(0, 0, S.W, S.H); l.x.drawImage(c2, d[0], d[1]); pxUndo(l, full(), before); req(); }
    else done = false;
    if (done) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  document.addEventListener('keyup', e => { if (e.key === ' ' && spaceDown) { spaceDown = false; if (vc) vc.style.cursor = ''; } });
  document.addEventListener('paste', async e => { if (!shown()) return; const it = [...(e.clipboardData && e.clipboardData.items || [])].find(i => /^image\//.test(i.type)); if (!it) return; e.preventDefault(); addImageLayer(await loadImage(URL.createObjectURL(it.getAsFile())), 'Pasted'); });
  setInterval(() => { if (S.sel && shown()) { ants = (ants + 1) % 10; req(); } }, 120);

  /* ---------------- dialogs ---------------- */
  function newDlg() {
    A.dlg('<div class="hd"><b>New canvas</b></div><div class="bd"><div style="display:grid;gap:6px">' + SIZES.map((s, i) => '<button class="ib" data-sz="' + i + '" style="text-align:left">' + s[0] + '</button>').join('') +
      '</div><div class="row" style="gap:6px;margin-top:10px;align-items:center"><span class="small">Custom</span><input id="nW" type="number" value="' + S.W + '" style="width:80px"> × <input id="nH" type="number" value="' + S.H + '" style="width:80px"><button class="pri" id="nGo">Create</button></div>' +
      '<div class="small mute" style="margin-top:8px">The drawing you have now stays in 📂 Open (it is saved first).</div></div><div class="ft"><button class="ib" id="nX">Cancel</button></div>');
    const go = async (w, h) => { if (S.changed && U.list.length) await saveProject(true).catch(() => { }); A.closeDlg(); newDoc(w, h, S.paper === 'transparent' ? '#ffffff' : S.paper); };
    document.querySelectorAll('[data-sz]').forEach(b => { b.onclick = () => { const s = SIZES[+b.dataset.sz]; go(s[1], s[2]); }; });
    document.getElementById('nGo').onclick = () => go(+document.getElementById('nW').value, +document.getElementById('nH').value);
    document.getElementById('nX').onclick = A.closeDlg;
  }
  async function openDlg() {
    if (S.changed && U.list.length) await saveProject(true).catch(() => { });
    const docs = (await tx('readonly', o => o.getAll()).catch(() => [])) || []; docs.sort((a, b) => b.at - a.at);
    const old = lsJ('sketches', []);
    A.dlg('<div class="hd"><b>Your drawings</b></div><div class="bd" style="max-height:64vh;overflow:auto">' + (docs.length ? '<div class="skp-gal">' + docs.map(d => '<div data-o="' + d.id + '"><img src="' + d.thumb + '"><div style="margin-top:4px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis"><b>' + esc(d.name) + '</b></div><div class="mute">' + d.w + '×' + d.h + ' · ' + d.layers.length + ' layers</div><button class="ib" data-del="' + d.id + '" style="font-size:11px;padding:2px 6px;margin-top:4px">Delete</button></div>').join('') + '</div>' : '<div class="mute">No drawings saved yet.</div>') +
      (old.length ? '<div class="small mute" style="margin:14px 0 6px">Sketches from the old Sketchpad (open one as a new drawing)</div><div class="skp-gal">' + old.map((p, i) => '<div data-old="' + i + '"><img src="' + p.p + '"><div>' + esc(p.n) + '</div></div>').join('') + '</div>' : '') +
      '</div><div class="ft"><button class="ib" id="oX">Close</button></div>', true);
    document.getElementById('oX').onclick = A.closeDlg;
    document.querySelectorAll('[data-o]').forEach(el => { el.onclick = async e => { if (e.target.closest('[data-del]')) return; A.closeDlg(); await openProject(el.dataset.o); }; });
    document.querySelectorAll('[data-del]').forEach(b => { b.onclick = async () => { if (!(await A.confirm('Delete this drawing for good?'))) return openDlg(); await tx('readwrite', o => o.delete(b.dataset.del)); if (b.dataset.del === S.id) S.id = ''; openDlg(); }; });
    document.querySelectorAll('[data-old]').forEach(el => { el.onclick = async () => { const p = old[+el.dataset.old], img = await loadImage(p.p); A.closeDlg(); newDoc(img.width, img.height, '#fffdf6', p.n); S.layers[0].x.drawImage(img, 0, 0); thumbSoon(); req(); }; });
  }
  function adjustDlg() {
    A.dlg('<div class="hd"><b>Adjust layer colours</b></div><div class="bd">' + slider('adH', 'Hue', -180, 180, 1, 0, v => v + '°') + slider('adS', 'Saturation', 0, 3, .05, 1, pct) + slider('adB', 'Brightness', 0, 2, .05, 1, pct) + slider('adC', 'Contrast', 0, 2, .05, 1, pct) + slider('adBl', 'Blur', 0, 20, .5, 0, v => v + 'px') + '</div><div class="ft"><button class="ib" id="adX">Cancel</button><button class="pri" id="adOk">Apply</button></div>');
    const g = id => document.getElementById(id), f = () => 'hue-rotate(' + g('adH').value + 'deg) saturate(' + g('adS').value + ') brightness(' + g('adB').value + ') contrast(' + g('adC').value + ')' + (+g('adBl').value ? ' blur(' + g('adBl').value + 'px)' : '');
    ['adH', 'adS', 'adB', 'adC', 'adBl'].forEach(id => { g(id).oninput = () => { g(id + 'o').textContent = id === 'adH' ? g(id).value + '°' : id === 'adBl' ? g(id).value + 'px' : pct(+g(id).value); }; });
    g('adX').onclick = A.closeDlg; g('adOk').onclick = () => { const filt = f(); A.closeDlg(); layerAct.adjust(filt); thumbSoon(); };
  }
  function helpDlg() {
    const rows = [['B / E / S', 'Brush, eraser, smudge'], ['G / Shift+G', 'Fill bucket, gradient'], ['U / T', 'Shapes, text'], ['L / V', 'Select (lasso or rectangle), move'], ['I or Alt+click', 'Eyedropper'], ['H or hold Space', 'Hand (pan); middle mouse button pans too'], ['[ and ]', 'Smaller, bigger brush'], ['1 … 9, 0', 'Brush opacity 10% … 90%, 100%'], ['X', 'Swap main and second colour'], ['M', 'Mirror the view (check proportions)'], ['Ctrl+Z / Ctrl+Y', 'Undo, redo (60 steps)'], ['Ctrl+Shift+N / Ctrl+E', 'New layer, merge down'], ['Ctrl+D', 'Deselect'], ['Delete', 'Clear the selection or the layer'], ['Ctrl+S', 'Save the drawing'], ['Ctrl+0, wheel', 'Fit, zoom'], ['Arrow keys (Move tool)', 'Nudge 1px, Shift for 10px']];
    A.dlg('<div class="hd"><b>Sketchpad shortcuts</b></div><div class="bd"><table style="width:100%;font-size:13px">' + rows.map(r => '<tr><td style="padding:3px 10px 3px 0;white-space:nowrap"><kbd>' + r[0] + '</kbd></td><td>' + r[1] + '</td></tr>').join('') + '</table><p class="small mute">Tips: put line art on its own layer and colour on a layer below it; tick <b>Clip to layer below</b> on a shading layer set to <b>Multiply</b> so shadows stay inside the colour. A pen tablet gives real pressure; with a mouse, try <b>Mouse pressure from speed</b>.</p></div><div class="ft"><button class="pri" id="hX">Got it</button></div>', true);
    document.getElementById('hX').onclick = A.closeDlg;
  }

  A.studio.reg('paint', '🖌️ Sketchpad', body => mount(body), 1);

  /* ---------------- the drawing API: same engine, from code ---------------- */
  const NS = 'http://www.w3.org/2000/svg'; let svgEl = null;
  const sample = (d, step) => { if (!svgEl) { svgEl = document.createElementNS(NS, 'svg'); svgEl.style.cssText = 'position:absolute;width:0;height:0;left:-9px'; document.body.appendChild(svgEl); } const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svgEl.appendChild(p); const len = p.getTotalLength(), n = Math.max(2, Math.ceil(len / (step || 3))), out = []; for (let i = 0; i <= n; i++) { const pt = p.getPointAtLength(len * i / n); out.push([pt.x, pt.y, i / n]); } p.remove(); return out; };
  const api = {
    state: () => ({ W: S.W, H: S.H, layers: S.layers.map((l, i) => Object.assign(meta(l), { i })), cur: S.cur, tool: S.tool, brush: S.brush, fg: S.fg, name: S.name }),
    newDoc(w, h, paper, name) { newDoc(w, h, paper, name); },
    name(n) { S.name = String(n).slice(0, 60); touch(); },
    tool(t) { setTool(t); },
    brush(name, o) { if (!B[name]) throw new Error('No brush ' + name); S.tool = 'brush'; S.brush = name; Object.assign(B[name], o || {}); ui.all && ui.all(); },
    color(hex) { setFg(hex); },
    color2(hex) { if (isHex(hex)) { S.bg = hex; ui.color && ui.color(); } },
    // pts: [[x, y, pressure?], ...] in canvas pixels; o.wait = ms per point (to watch it), o.noTaper
    async stroke(pts, o) {
      o = o || {}; if (!pts || !pts.length) return; const stab = S.stab; S.stab = 0;
      beginStroke(pts[0][0], pts[0][1], pts[0][2] == null ? 1 : pts[0][2], o.noTaper ? { noTaper: 1 } : null);
      // o.pps = points per second, paced by the clock: a slowed-down timer draws more points per wake-up instead of crawling.
      // At most 24 points run between yields, so a busy PC (an AI model using the CPU and GPU) draws slower but never freezes the page.
      const t0 = performance.now(); let chunk = 0;
      for (let i = 1; i < pts.length; i++) {
        lineTo(pts[i][0], pts[i][1], pts[i][2] == null ? 1 : pts[i][2]);
        if (o.pps) { chunk++; const ahead = i - (performance.now() - t0) * o.pps / 1000; if (ahead >= 4 || chunk >= 24) { chunk = 0; req(); await sleep(ahead >= 4 ? ahead * 1000 / o.pps : 0); } }
        else if (o.wait && i % (o.every || 1) === 0) { req(); await sleep(o.wait); }
      }
      endStroke(); S.stab = stab;
    },
    // an SVG path drawn as one stroke; o.p(t) gives pressure along it (0..1), default tapers both ends
    async path(d, o) { o = o || {}; const pts = sample(d, o.step || 2.5), pf = o.p || (t => Math.min(1, .25 + Math.min(t, 1 - t) * 6)); return api.stroke(pts.map(p => [p[0], p[1], pf(p[2])]), Object.assign({ noTaper: true, wait: 6, every: 3 }, o)); },
    select(d, inv) { S.sel = selFrom(new Path2D(d), !!inv); req(); },
    deselect() { deselect(); },
    fillSel() { layerAct.fillSel(); },
    // d: SVG path text or a Path2D; o.alpha (0..1), o.rule ('evenodd' default, or 'nonzero');
    // o.box {x, y, w, h} = the area the fill covers, so undo stores only that area instead of the whole canvas
    fillPath(d, o) {
      o = o || {}; const bx0 = o.box, box = bx0 && (() => { const x = clamp(Math.floor(bx0.x) - 2, 0, S.W), y = clamp(Math.floor(bx0.y) - 2, 0, S.H); const w = clamp(Math.ceil(bx0.x + bx0.w) + 2, 0, S.W) - x, h = clamp(Math.ceil(bx0.y + bx0.h) + 2, 0, S.H) - y; return w > 0 && h > 0 ? { x, y, w, h } : null; })();
      if (bx0 && !box) return;
      bufDraw(c => { c.fillStyle = S.fg; c.fill(typeof d === 'string' ? new Path2D(d) : d, o.rule || 'evenodd'); return box || full(); }, { op: o.alpha == null ? 1 : o.alpha });
    },
    bucket(x, y, o) { if (o) Object.assign(S, { fillTol: o.tol != null ? o.tol : S.fillTol, fillGrow: o.grow != null ? o.grow : S.fillGrow, fillAll: o.all != null ? o.all : S.fillAll }); bucket(x, y); },
    gradient(a, b, o) { o = o || {}; const g0 = S.grad, t0 = S.gradTo; S.grad = o.type || 'linear'; S.gradTo = o.to || 'transparent'; gradient(a, b); S.grad = g0; S.gradTo = t0; },
    shape(kind, a, b, fillIt) { bufDraw(c => rectOf(shapeOn(c, a, b, kind, !!fillIt, false))); },
    text(x, y, s, size, font, bold) { textAt(x, y, s, size || S.textSize, font || S.font, bold); },
    layer: {
      add(name, props) { layerAct.add(name, props); return S.cur; },
      select(k) { const i = typeof k === 'number' ? k : S.layers.findIndex(l => l.name === k); if (i >= 0) { S.cur = i; ui.layers && ui.layers(); } return i; },
      set(props) { Object.assign(L(), props || {}); touch(); ui.layers && ui.layers(); req(); },
      act(name) { if (layerAct[name]) layerAct[name](); }
    },
    paper(c) { S.paper = c; touch(); ui.opts && ui.opts(); req(); },
    undo, redo, fit,
    png: () => flatten(true).toDataURL('image/png'),
    async savePNG(name) { const r = await A.api('/api/sketch/save', { name: name || S.name, data: flatten(true).toDataURL('image/png') }); return r; },
    save: () => saveProject(true),
    sleep
  };
  window.Sketchpad = { api, S, B };
})();
