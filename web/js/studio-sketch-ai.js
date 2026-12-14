// Studio > Sketchpad > 🤖 AI draws: a language model on this PC draws a picture while you watch.
// The model writes SVG elements (rect, circle, ellipse, line, polyline, polygon, path, text). Each element is drawn
// the moment it arrives in the stream, through window.Sketchpad.api: outlines are real brush strokes traced point by
// point, fills go on as one undo step each. Groups (<g>) pass on fill, stroke and transform; gradients use their first
// stop colour. "Add details" sends the picture's SVG back and asks the same model for more elements on top.
(() => {
  if (typeof A === 'undefined') return;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lsg = (k, d) => { try { return ls.get(k, d); } catch (e) { return d; } };
  const lss = (k, v) => { try { ls.set(k, v); } catch (e) { } };
  const SP = () => window.Sketchpad && window.Sketchpad.api;

  /* ---------------- colours: any CSS colour name or value -> {hex, a} ---------------- */
  const cc = document.createElement('canvas').getContext('2d');
  function colour(v) {
    if (v == null) return undefined; v = String(v).trim();
    if (!v || v === 'none' || v === 'transparent') return null;
    if (v === 'currentColor') return { hex: '#000000', a: 1 };
    cc.fillStyle = '#010203'; cc.fillStyle = v; const s = cc.fillStyle;
    if (s === '#010203' && !/^#?010203$/i.test(v)) return { hex: '#000000', a: 1 };
    if (s[0] === '#') return { hex: s, a: 1 };
    const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return { hex: '#000000', a: 1 };
    const p = m[1].split(',').map(Number); return { hex: '#' + p.slice(0, 3).map(n => Math.round(n).toString(16).padStart(2, '0')).join(''), a: p[3] == null ? 1 : p[3] };
  }

  /* ---------------- SVG transforms -> DOMMatrix ---------------- */
  function transform(t) {
    let m = new DOMMatrix(); if (!t) return m;
    const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g; let k;
    while ((k = re.exec(t))) {
      const n = k[2].split(/[\s,]+/).filter(Boolean).map(Number);
      if (k[1] === 'matrix' && n.length === 6) m = m.multiply(new DOMMatrix(n));
      else if (k[1] === 'translate') m = m.translate(n[0] || 0, n[1] || 0);
      else if (k[1] === 'scale') m = m.scale(n[0] == null ? 1 : n[0], n[1] == null ? (n[0] == null ? 1 : n[0]) : n[1]);
      else if (k[1] === 'rotate') m = n.length >= 3 ? m.translate(n[1], n[2]).rotate(n[0] || 0).translate(-n[1], -n[2]) : m.rotate(n[0] || 0);
      else if (k[1] === 'skewX') m = m.skewX(n[0] || 0); else if (k[1] === 'skewY') m = m.skewY(n[0] || 0);
    }
    return m;
  }
  const num = (v, d) => { const n = parseFloat(v); return isFinite(n) ? n : d; };
  function attrs(s) {
    const o = {}; const re = /([\w:-]+)\s*=\s*("([^"]*)"|'([^']*)')/g; let m;
    while ((m = re.exec(s))) o[m[1]] = m[3] != null ? m[3] : m[4];
    if (o.style) o.style.split(';').forEach(p => { const i = p.indexOf(':'); if (i > 0) { const k = p.slice(0, i).trim(); if (o[k] == null) o[k] = p.slice(i + 1).trim(); } });
    return o;
  }

  /* each shape as SVG path text in its own coordinates */
  function shapePath(tag, a) {
    if (tag === 'path') return a.d || '';
    if (tag === 'rect') {
      const x = num(a.x, 0), y = num(a.y, 0), w = num(a.width, 0), h = num(a.height, 0); if (w <= 0 || h <= 0) return '';
      let rx = num(a.rx, num(a.ry, 0)), ry = num(a.ry, rx); rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
      if (!rx || !ry) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
      return `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`;
    }
    if (tag === 'circle' || tag === 'ellipse') {
      const cx = num(a.cx, 0), cy = num(a.cy, 0), rx = tag === 'circle' ? num(a.r, 0) : num(a.rx, num(a.ry, 0)), ry = tag === 'circle' ? rx : num(a.ry, rx);
      if (rx <= 0 || ry <= 0) return '';
      return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
    }
    if (tag === 'line') return `M${num(a.x1, 0)} ${num(a.y1, 0)}L${num(a.x2, 0)} ${num(a.y2, 0)}`;
    if (tag === 'polyline' || tag === 'polygon') {
      const n = String(a.points || '').split(/[\s,]+/).filter(Boolean).map(Number).filter(isFinite); if (n.length < 4) return '';
      let d = `M${n[0]} ${n[1]}`; for (let i = 2; i + 1 < n.length; i += 2) d += `L${n[i]} ${n[i + 1]}`; return d + (tag === 'polygon' ? 'Z' : '');
    }
    return '';
  }

  /* points along a path (own coordinates), split where the path jumps to a new subpath */
  const NS = 'http://www.w3.org/2000/svg'; let svgEl = null;
  const svgHost = () => { if (!svgEl) { svgEl = document.createElementNS(NS, 'svg'); svgEl.style.cssText = 'position:absolute;width:0;height:0;left:-9px'; document.body.appendChild(svgEl); } return svgEl; };
  function samplePath(d, m, step) {
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svgHost().appendChild(p);
    let len = 0; try { len = p.getTotalLength(); } catch (e) { }
    const out = []; if (!(len > 0)) { p.remove(); return out; }
    const n = Math.min(1500, Math.max(2, Math.ceil(len / step))), seg = len / n; let cur = [], last = null;
    for (let i = 0; i <= n; i++) {
      const q = p.getPointAtLength(len * i / n), t = m.transformPoint(new DOMPoint(q.x, q.y));
      if (last && Math.hypot(q.x - last.x, q.y - last.y) > seg * 3 + 1) { if (cur.length > 1) out.push(cur); cur = []; }
      cur.push([t.x, t.y]); last = q;
    }
    if (cur.length > 1) out.push(cur); p.remove(); return out;
  }

  /* the canvas area a path covers after its transform */
  function boxOf(d, m) {
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svgHost().appendChild(p);
    let b = null; try { b = p.getBBox(); } catch (e) { } p.remove(); if (!b) return null;
    const c = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].map(q => m.transformPoint(new DOMPoint(q[0], q[1])));
    const xs = c.map(q => q.x), ys = c.map(q => q.y), x = Math.min(...xs), y = Math.min(...ys);
    return [x, y].every(isFinite) ? { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y } : null;
  }

  /* ---------------- streaming parser: text in, drawing operations out ---------------- */
  const INHERIT = ['fill', 'stroke', 'stroke-width', 'opacity', 'fill-opacity', 'stroke-opacity', 'font-size', 'font-family', 'font-weight', 'text-anchor', 'fill-rule'];
  function parser(st) {
    let buf = '';
    const top = () => st.stack[st.stack.length - 1];
    function element(tag, a) {
      const g = top(), own = {}; INHERIT.forEach(k => { own[k] = a[k] != null ? a[k] : g.a[k]; });
      const op = (num(g.a.opacity, 1)) * num(a.opacity, 1);
      const m = st.base.multiply(g.m).multiply(transform(a.transform));
      const fillRaw = own.fill == null ? (tag === 'line' || tag === 'polyline' ? 'none' : '#000') : own.fill;
      const gm = /url\(#([^)]+)\)/.exec(fillRaw || ''), fill = gm ? (st.grads[gm[1]] || { hex: '#888888', a: 1 }) : colour(fillRaw);
      const sgm = /url\(#([^)]+)\)/.exec(own.stroke || ''), stroke = sgm ? (st.grads[sgm[1]] || null) : colour(own.stroke);
      const scale = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1;
      return { tag, a, m, fill, stroke, op, fop: op * num(own['fill-opacity'], 1), sop: op * num(own['stroke-opacity'], 1), sw: num(own['stroke-width'], 1) * scale, scale, own };
    }
    function feed(text) {
      buf += text; const ops = [];
      for (; ;) {
        const i = buf.indexOf('<'); if (i < 0) { buf = ''; break; }
        if (i > 0) buf = buf.slice(i);
        const j = buf.indexOf('>'); if (j < 0) break;
        const raw = buf.slice(0, j + 1), m = /^<\s*(\/?)\s*([\w:-]+)([\s\S]*?)(\/?)\s*>$/.exec(raw);
        if (!m) { buf = buf.slice(1); continue; }
        const close = !!m[1], tag = m[2].toLowerCase(), self = !!m[4], a = attrs(m[3]);
        if (tag === 'text' && !close && !self) {
          const e = buf.indexOf('</text', j); if (e < 0) break;
          const words = buf.slice(j + 1, e).replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();
          const e2 = buf.indexOf('>', e); if (e2 < 0) break; buf = buf.slice(e2 + 1);
          if (words) { const el = element('text', a); el.words = words; ops.push(el); }
          continue;
        }
        buf = buf.slice(j + 1);
        if (close) { if (tag === 'g' && st.stack.length > 1) st.stack.pop(); if (/gradient$/i.test(tag)) st.grad = null; continue; }
        if (tag === 'svg') { st.view(a); continue; }
        if (tag === 'g') { const g = top(); const na = Object.assign({}, g.a); INHERIT.forEach(k => { if (a[k] != null) na[k] = k === 'opacity' ? String(num(g.a.opacity, 1) * num(a.opacity, 1)) : a[k]; }); if (!self) st.stack.push({ a: na, m: g.m.multiply(transform(a.transform)) }); continue; }
        if (tag === 'lineargradient' || tag === 'radialgradient') { st.grad = a.id || null; continue; }
        if (tag === 'stop') { if (st.grad && !st.grads[st.grad]) { const c = colour(a['stop-color'] || '#888'); if (c) st.grads[st.grad] = c; } continue; }
        if (['rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'path'].includes(tag)) ops.push(element(tag, a));
      }
      return ops;
    }
    return { feed };
  }
  function newState(W, H) {
    const st = { stack: [{ a: {}, m: new DOMMatrix() }], grads: {}, grad: null, base: new DOMMatrix(), W, H };
    st.view = a => {
      const vb = String(a.viewBox || a.viewbox || '').split(/[\s,]+/).map(Number);
      const vw = vb.length === 4 && vb[2] > 0 ? vb[2] : num(a.width, 800), vh = vb.length === 4 && vb[3] > 0 ? vb[3] : num(a.height, 600);
      const k = Math.min(W / vw, H / vh); st.base = new DOMMatrix().translate((W - vw * k) / 2, (H - vh * k) / 2).scale(k).translate(-(vb.length === 4 ? vb[0] || 0 : 0), -(vb.length === 4 ? vb[1] || 0 : 0));
    };
    st.view({ viewBox: '0 0 800 600' });
    return st;
  }

  /* ---------------- drawing one operation, slowly enough to watch ---------------- */
  const STYLES = {
    cartoon: { label: 'Cartoon (ink outlines, flat colours)', brush: 'ink', ask: 'a clean cartoon with flat colours and dark outlines' },
    sketch: { label: 'Pencil sketch', brush: 'pencil', ask: 'a pencil sketch: mostly grey and dark strokes with fill="none", few light grey fills, hatching lines for shading' },
    marker: { label: 'Marker drawing', brush: 'marker', ask: 'a bold marker drawing with bright colours and thick strokes' },
    flat: { label: 'Flat poster (no outlines)', brush: 'ink', ask: 'a flat poster illustration: filled shapes only, no outlines, layered colours with light and shadow shapes' }
  };
  async function drawOp(api, op, run) {
    const sp = run.speed;
    if (op.tag === 'text') {
      if (!op.fill) return; const size = Math.max(6, num(op.own['font-size'], 24) * op.scale), font = String(op.own['font-family'] || 'Segoe UI').split(',')[0].replace(/['"]/g, '').trim() || 'Segoe UI';
      const p = op.m.transformPoint(new DOMPoint(num(op.a.x, 0), num(op.a.y, 0))); const bold = /bold|[6-9]00/.test(op.own['font-weight'] || '');
      cc.font = (bold ? 'bold ' : '') + size + 'px "' + font + '"'; const w = cc.measureText(op.words).width, anc = op.own['text-anchor'];
      api.color(op.fill.hex); api.text(p.x - (anc === 'middle' ? w / 2 : anc === 'end' ? w : 0), p.y - size * .8, op.words, size, font, bold);
      run.n++; await sleep(sp.gap); return;
    }
    const d = shapePath(op.tag, op.a); if (!d) return;
    if (op.fill && op.tag !== 'line') {
      const p = new Path2D(); try { p.addPath(new Path2D(d), op.m); } catch (e) { return; }
      api.color(op.fill.hex); api.fillPath(p, { alpha: Math.max(0, Math.min(1, op.fill.a * op.fop)), rule: op.own['fill-rule'] === 'evenodd' ? 'evenodd' : 'nonzero', box: boxOf(d, op.m) || undefined });
      run.n++; await sleep(sp.gap);
    }
    if (op.stroke && op.sw > 0) {
      const subs = samplePath(d, op.m, 2.5 / Math.max(.25, op.scale));
      api.brush(run.brush, { size: Math.max(1, Math.min(200, op.sw)), op: Math.max(.05, Math.min(1, op.stroke.a * op.sop)) }); api.color(op.stroke.hex);
      for (const pts of subs) {
        if (run.stop) return; const n = pts.length;
        await api.stroke(pts.map((q, i) => [q[0], q[1], Math.min(1, .3 + Math.min(i, n - 1 - i) / Math.max(1, n - 1) * 6)]), { noTaper: true, pps: sp.pps });
      }
      run.n++; await sleep(sp.gap);
    }
  }

  /* ---------------- the panel ---------------- */
  const CSS = `.skai{position:absolute;top:10px;right:10px;width:330px;max-height:calc(100% - 20px);display:flex;flex-direction:column;gap:7px;padding:11px;border-radius:12px;background:rgba(24,22,30,.94);color:#eee;border:1px solid rgba(255,255,255,.12);box-shadow:0 8px 28px rgba(0,0,0,.45);z-index:5;font-size:13px;overflow:auto}
.skai .h{display:flex;align-items:center;gap:6px;font-weight:600}.skai .h span{flex:1}.skai label{display:block;font-size:12px;opacity:.8;margin-bottom:2px}
.skai input[type=text],.skai select,.skai textarea{width:100%;box-sizing:border-box}.skai textarea{resize:vertical;min-height:44px;font:inherit}
.skai .row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.skai .st{font-size:12px;opacity:.85;min-height:16px}
.skai pre{margin:0;max-height:140px;overflow:auto;font-size:10.5px;line-height:1.35;background:rgba(0,0,0,.35);padding:6px;border-radius:6px;white-space:pre-wrap;word-break:break-all;color:#9fe3b0}
.skai .ib{padding:4px 10px}.skai .go{background:var(--acc,#7c5cff);color:var(--onacc,#fff)}.skai .ib[disabled]{opacity:.45;pointer-events:none}`;
  /* pps = brush points per second along an outline (points are about 2.5 canvas pixels apart); gap = pause after each element */
  const SPEEDS = { 1: { pps: 120, gap: 260 }, 2: { pps: 260, gap: 140 }, 3: { pps: 550, gap: 70 }, 4: { pps: 1400, gap: 30 }, 5: { pps: 0, gap: 0 } };
  let panel = null, run = null, last = null;
  const MAX_EL = 160, MAX_CH = 24000, LOOP = 8;

  async function models() {
    const r = await (await fetch('/api/models')).json();
    return A.ai.textPickerModels(r.models).filter(m => !/nomic|bible/i.test(m.name));
  }
  async function fillModels(sel) {
    let list = []; try { list = await models(); } catch (e) { }
    if (!list.length) { sel.innerHTML = '<option value="">No AI models available</option>'; return; }
    let want = lsg('skai_model', ''); if (!list.some(m => m.name === want)) { try { want = await A.ai.localModel(); } catch (e) { } }
    if (!list.some(m => m.name === want)) want = (list.find(m => /qwen9b:|gemma12b:|qwen4b:/i.test(m.name)) || list.find(m => !m.cloud))?.name || '';
    sel.innerHTML = '<option value="">Choose a model</option>' + list.map(m => '<option value="' + esc(m.name) + '"' + (m.name === want ? ' selected' : '') + '>' + esc(A.modelOrder.label(m, { showWhere: true })) + '</option>').join('');
  }

  function open(view) {
    if (!document.getElementById('skai-css')) { const s = document.createElement('style'); s.id = 'skai-css'; s.textContent = CSS; document.head.appendChild(s); }
    if (panel && panel.isConnected) { panel.style.display = ''; return; }
    panel = document.createElement('div'); panel.className = 'skai';
    panel.innerHTML = '<div class="h"><span>🤖 AI draws</span><button class="ib" data-k="x" title="Hide (drawing keeps going)">✕</button></div>' +
      '<div><label>AI model</label><select data-k="model"></select></div>' +
      '<div><label>What should it draw?</label><textarea data-k="what" placeholder="a lighthouse on a cliff at sunset"></textarea></div>' +
      '<div class="row"><div style="flex:1"><label>Style</label><select data-k="style">' + Object.keys(STYLES).map(k => '<option value="' + k + '">' + STYLES[k].label + '</option>').join('') + '</select></div>' +
      '<div style="width:96px"><label>Speed</label><input type="range" data-k="speed" min="1" max="5" step="1" style="width:100%"></div></div>' +
      '<label style="display:flex;gap:6px;align-items:center;opacity:1"><input type="checkbox" data-k="fresh"> Start on a new canvas</label>' +
      '<div class="row"><button class="ib go" data-k="draw">✏️ Draw it</button><button class="ib" data-k="more" title="The same model adds detail, shading and highlights on top">➕ Add details</button><button class="ib" data-k="stop" disabled>■ Stop</button></div>' +
      '<div class="st" data-k="st">Pick a model, say what to draw, press Draw it.</div>' +
      '<details><summary style="cursor:pointer;font-size:12px;opacity:.8">What the model is writing</summary><pre data-k="log"></pre></details>';
    view.appendChild(panel);
    const $ = k => panel.querySelector('[data-k="' + k + '"]');
    ['wheel', 'pointerdown'].forEach(ev => panel.addEventListener(ev, e => e.stopPropagation()));
    $('what').value = lsg('skai_what', ''); $('style').value = lsg('skai_style', 'cartoon'); $('speed').value = lsg('skai_speed', '3'); $('fresh').checked = lsg('skai_fresh', '1') === '1';
    $('what').oninput = () => lss('skai_what', $('what').value); $('style').onchange = () => lss('skai_style', $('style').value);
    $('speed').oninput = () => { lss('skai_speed', $('speed').value); if (run) run.speed = SPEEDS[$('speed').value]; };
    $('fresh').onchange = () => lss('skai_fresh', $('fresh').checked ? '1' : '0'); $('model').onchange = () => lss('skai_model', $('model').value);
    $('what').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('draw').click(); } };
    $('x').onclick = () => { panel.style.display = 'none'; };
    $('draw').onclick = () => start(false); $('more').onclick = () => start(true); $('stop').onclick = stop;
    fillModels($('model'));
    panel.ui = { $ };
    sync();
  }
  function sync() {
    if (!panel) return; const $ = panel.ui.$, busy = !!run;
    $('draw').disabled = busy; $('more').disabled = busy || !last; $('stop').disabled = !busy;
  }
  const status = t => { if (panel) panel.ui.$('st').textContent = t; };
  function stop() { if (!run) return; run.stop = true; try { run.ctl.abort(); } catch (e) { } status('Stopping…'); }

  const SYSTEM = 'You draw pictures by writing SVG code. The canvas is 800 wide and 600 high.\n' +
    'Rules:\n- Start with <svg viewBox="0 0 800 600" xmlns="http://www.w3.org/2000/svg"> and end with </svg>.\n' +
    '- Write ONLY SVG elements, one per line. No explanations, no markdown, no comments.\n' +
    '- Paint in order: the background and sky first (a full-size rect), then big shapes, then smaller details, then highlights.\n' +
    '- Use rect, circle, ellipse, polygon, polyline, line and path. Give every shape a hex fill colour like #4a90d9, or fill="none" with a stroke.\n' +
    '- Use stroke="#222" and stroke-width for outlines and lines. Keep everything inside the 800 by 600 canvas.\n' +
    '- Make it recognisable: correct proportions, the subject large and centred, 30 to 80 elements.';
  const MORE = 'Now add 15 to 40 more SVG elements on top of the same picture: details, texture, shading (darker shapes with fill-opacity="0.3") and highlights (light shapes). Same 800 by 600 canvas. Write only the new elements, one per line, no <svg> tag, no explanations.';

  async function start(more) {
    const api = SP(); if (!api) return A.toast('Open the Sketchpad first');
    const $ = panel.ui.$, model = $('model').value, what = $('what').value.trim(), style = STYLES[$('style').value] || STYLES.cartoon;
    if (!model) return status('No AI model on this PC to draw with.');
    if (!more && !what) { $('what').focus(); return status('Say what to draw first.'); }
    if (more && !last) return;
    const view = panel.parentElement, cv = view && view.querySelector('canvas');
    const keep = {}; ['ink', 'pencil', 'marker'].forEach(k => { const b = window.Sketchpad.B[k]; keep[k] = { size: b.size, op: b.op }; });
    const st0 = api.state();
    run = { stop: false, ctl: new AbortController(), n: 0, speed: SPEEDS[$('speed').value] || SPEEDS[3], brush: style.brush }; sync();
    if (cv) cv.style.pointerEvents = 'none';
    let text = '', err = null;
    try {
      let msgs;
      if (more) {
        msgs = last.msgs.concat([{ role: 'assistant', content: last.svg }, { role: 'user', content: MORE }]);
      } else {
        if ($('fresh').checked) api.newDoc(1600, 1200, '#ffffff', 'AI: ' + what.slice(0, 50));
        api.deselect(); api.layer.add('🤖 ' + what.slice(0, 40)); api.fit();
        msgs = [{ role: 'system', content: SYSTEM }, { role: 'user', content: 'Draw ' + what + ' as ' + style.ask + '.' }];
        last = { msgs, svg: '', model, st: null };
      }
      const s = api.state(); const st = more && last.st ? last.st : newState(s.W, s.H); st.stack.length = 1; last.st = st;
      const p = parser(st), q = []; let streaming = true, seen = 0;
      status('Waiting for ' + model.replace(/:latest$/, '') + ' to start… (the first answer can take a minute while it loads)');
      const worker = (async () => {
        for (; ;) {
          if (run.stop) return; if (q.length) { const o = q.shift(), t = performance.now(); await drawOp(api, o, run); if (A.sketchAI.trace) A.sketchAI.trace.push({ ms: Math.round(performance.now() - t), tag: o.tag, a: o.a, sw: o.sw, queued: q.length }); status('Drawing… ' + run.n + ' strokes and shapes' + (streaming ? ' · the model is still writing' : ' · finishing')); continue; }
          if (!streaming) return; await sleep(40);
        }
      })();
      const log = panel.ui.$('log'), det = log.parentElement; let logText = '', logT = 0;
      const showLog = () => { logT = 0; if (!det.open) return; log.textContent = logText.slice(-4000); log.scrollTop = 1e9; };
      det.ontoggle = showLog;
      try {
        /* the reply ends at </svg>, or after MAX_EL elements or MAX_CH characters: some models repeat lines forever */
        /* a loop shows up as the same element again and again, each time with at most one number changed or with
           every number moved by the same step as last time (a scattered row of stars changes x and y by different
           amounts, so it is not mistaken for a loop) */
        let els = 0, prev = null, same = 0;
        text = await A.ai.stream(msgs, all => {
          if (run.capped) return; const add = all.slice(seen); seen = all.length; text = all;
          p.feed(add).forEach(o => {
            if (run.capped) return;
            const s = o.tag + JSON.stringify(o.a) + (o.words || ''), k = s.replace(/-?[\d.]+/g, '#'), ns = s.match(/-?[\d.]+/g) || [];
            const sk = prev && prev.k === k, dv = sk ? ns.map((v, i) => +v - +prev.ns[i]).join() : '';
            const near = sk && (ns.filter((v, i) => v !== prev.ns[i]).length <= 1 || (dv === prev.dv && /[1-9]/.test(dv)));
            same = near ? same + 1 : 0; prev = { k, ns, dv }; if (same >= LOOP) { run.capped = run.looped = true; return; }
            if (els++ < MAX_EL) q.push(o);
          });
          /* the log is redrawn at most 4 times a second and only while it is open: reading its height forces a
             layout of the whole app, and doing that on every token stalled the drawing for seconds */
          logText = all; if (!logT) logT = setTimeout(showLog, 250);
          if (run.capped || /<\/svg\s*>/i.test(all.slice(-(add.length + 8))) || els >= MAX_EL || all.length > MAX_CH) { run.capped = true; run.ctl.abort(); }
        }, run.ctl.signal, { model, temp: .6 });
      } catch (e) { if (!run.stop && !run.capped) err = e; }
      streaming = false; clearTimeout(logT); showLog(); await worker;
      /* the conversation so far, so the next "Add details" sees every element already on the canvas */
      if (more) last.msgs = msgs;
      last.svg = text;
    } catch (e) { err = e; }
    finally {
      if (cv) cv.style.pointerEvents = '';
      Object.keys(keep).forEach(k => Object.assign(window.Sketchpad.B[k], keep[k]));
      try { api.color(st0.fg); if (st0.tool === 'brush') api.brush(st0.brush); else api.tool(st0.tool); } catch (e) { }
      const n = run.n, stopped = run.stop, looped = run.looped; run = null; sync();
      if (err) status('The model stopped with an error: ' + (err.message || err));
      else if (stopped) status('Stopped after ' + n + ' strokes and shapes. Undo (Ctrl+Z) removes them one by one.');
      else if (!n) status('The model wrote no shapes the Sketchpad could draw. Try another model or ask again.');
      else { status((looped ? 'The model began repeating itself, so it was cut off. ' : '') + 'Done: ' + n + ' strokes and shapes. ➕ Add details for more, or Ctrl+Z to undo.'); try { await api.save(); } catch (e) { } }
    }
  }

  A.sketchAI = {
    toggle(view) { if (panel && panel.isConnected && panel.style.display !== 'none' && panel.parentElement === view) panel.style.display = 'none'; else { if (panel && panel.parentElement !== view) { panel.remove(); panel = null; } open(view); } },
    open, stop, _test: { parser, newState, colour, transform, shapePath, drawOp, boxOf }
  };
})();
