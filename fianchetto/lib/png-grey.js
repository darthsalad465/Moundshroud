/* Save space with no loss: a book picture that is grey but was saved as full colour (what the converter's canvas writes) is saved again as a grey PNG.
   Every pixel stays the same: the new file is read back and compared before it is used, and anything unusual (colour, see-through, a colour profile, 16 bit, interlaced, damaged) is left alone.
   shrink(buf) -> a smaller Buffer, or null.   shrinkBook(dir, opt) -> { files, changed, before, after }: every .png under dir, one at a time (opt.dry: measure only; opt.step(state) after each). */
const zlib = require('zlib'), fs = require('fs'), path = require('path'), os = require('os');
const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), CH = { 0: 1, 2: 3, 6: 4 };
const paeth = (a, b, c) => { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; };

function decode(buf) {   // -> { w, h, ct, ch, raw (rows, filters undone), keep: chunks to carry over } or null: only 8 bit, not interlaced, grey / RGB / RGBA, no chunk that changes how pixels show
  if (buf.length < 57 || !buf.subarray(0, 8).equals(SIG)) return null;
  let o = 8, ih = null, end = false; const idat = [], keep = [];
  while (o + 12 <= buf.length && !end) {
    const len = buf.readUInt32BE(o), t = buf.toString('latin1', o + 4, o + 8); if (o + 12 + len > buf.length) return null; const d = buf.subarray(o + 8, o + 8 + len);
    if (zlib.crc32(buf.subarray(o + 4, o + 8 + len)) !== buf.readUInt32BE(o + 8 + len)) return null;   // a damaged file is left alone
    if (t === 'IHDR') ih = d; else if (t === 'IDAT') idat.push(d); else if (t === 'IEND') end = true;
    else if (t === 'sRGB' || t === 'pHYs') keep.push(buf.subarray(o, o + 12 + len));   // mean the same for a grey picture
    else if (/^(gAMA|cHRM|iCCP|sBIT|tRNS|bKGD|PLTE|cICP|acTL|eXIf)$/.test(t)) return null;   // these change what a pixel shows (or it is an animation, or a turned picture)
    o += 12 + len;
  }
  if (!ih || ih.length !== 13 || !end || !idat.length) return null;
  const w = ih.readUInt32BE(0), h = ih.readUInt32BE(4), ct = ih[9], ch = CH[ct]; if (ih[8] !== 8 || !ch || ih[10] || ih[11] || ih[12] || !w || !h || w * h > 2e7) return null;   // over 20 million pixels: left alone (memory)
  const row = w * ch, inf = zlib.inflateSync(Buffer.concat(idat)); if (inf.length !== (row + 1) * h) return null;
  const raw = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) { const f = inf[y * (row + 1)], s = y * (row + 1) + 1, d = y * row; if (f > 4) return null;
    for (let x = 0; x < row; x++) { const a = x >= ch ? raw[d + x - ch] : 0, b = y ? raw[d + x - row] : 0, c = x >= ch && y ? raw[d + x - row - ch] : 0;
      raw[d + x] = (inf[s + x] + (f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? paeth(a, b, c) : 0)) & 255; } }
  return { w, h, ct, ch, raw, keep };
}

const chunk = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
function greyPng(g, w, h, keep) {   // one byte a pixel; each row takes the filter (none / left / up / paeth) with the smallest sum
  const out = Buffer.alloc((w + 1) * h), cand = [0, 1, 2, 4].map(() => Buffer.alloc(w));
  for (let y = 0; y < h; y++) { const d = y * w; let best = 0, bs = Infinity;
    [0, 1, 2, 4].forEach((f, fi) => { let s = 0; const cb = cand[fi];
      for (let x = 0; x < w; x++) { const a = x ? g[d + x - 1] : 0, b = y ? g[d + x - w] : 0, c = x && y ? g[d + x - w - 1] : 0, v = (g[d + x] - (f === 1 ? a : f === 2 ? b : f === 4 ? paeth(a, b, c) : 0)) & 255; cb[x] = v; s += v < 128 ? v : 256 - v; }
      if (s < bs) { bs = s; best = fi; } });
    out[y * (w + 1)] = [0, 1, 2, 4][best]; cand[best].copy(out, y * (w + 1) + 1); }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8;   // colour type 0 (grey), no interlace
  return Buffer.concat([SIG, chunk('IHDR', ih)].concat(keep, [chunk('IDAT', zlib.deflateSync(out, { level: 9, memLevel: 9 })), chunk('IEND', Buffer.alloc(0))]));
}

function shrink(buf) {
  try {
    if (buf.length > 25 && buf[25] === 0) return null;   // already a grey PNG: no need to unpack it (a second run over a book is quick)
    const p = decode(buf); if (!p || p.ct === 0) return null;
    const n = p.w * p.h, g = Buffer.alloc(n), r = p.raw, ch = p.ch;
    for (let i = 0, q = 0; i < n; i++, q += ch) { const v = r[q]; if (r[q + 1] !== v || r[q + 2] !== v || (ch === 4 && r[q + 3] !== 255)) return null; g[i] = v; }   // any colour or see-through pixel: left alone
    const out = greyPng(g, p.w, p.h, p.keep); if (out.length >= buf.length) return null;
    const back = decode(out); if (!back || back.ct !== 0 || back.w !== p.w || back.h !== p.h || !back.raw.equals(g)) return null;   // read back: the same pixels, or the old file stays
    return out;
  } catch (e) { return null; }
}

function one(f, dry) {   // one picture file from start to end -> { before, after, changed, fail }; never throws
  const r = { before: 0, after: 0, changed: 0, fail: 0 }; let buf = null, m0 = 0;
  try { m0 = fs.statSync(f).mtimeMs; buf = fs.readFileSync(f); } catch (e) { r.fail = 1; return r; }
  const out = shrink(buf); r.before = buf.length; r.after = out ? out.length : buf.length;
  if (out) { r.changed = 1;
    if (!dry) { const tmp = f + '.shrink-tmp'; try { const fd = fs.openSync(tmp, 'w'); try { fs.writeSync(fd, out); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }   // on the disk for real before the swap (a power cut must not leave an empty picture)
        if (fs.statSync(f).mtimeMs !== m0) throw new Error('changed meanwhile'); fs.renameSync(tmp, f); } catch (e) { try { fs.unlinkSync(tmp); } catch (x) { } r.changed = 0; r.fail = 1; r.after = buf.length; } } }   // written beside it, then swapped in: a stop half way leaves the old picture whole
  return r;
}

/* The pictures are worked on another thread (Nov 18): on the caller's own thread each picture stopped everything for about 50 ms, so while the server made a new book smaller
   every page and book it served crawled (a book opened beside a run took minutes). If the other thread cannot start or dies, this thread does the work, as before. */
const WT = (() => { try { return require('worker_threads'); } catch (e) { return null; } })();
function helper() {   // -> { run(f, dry) -> Promise of one()'s answer (off: 1 when the other thread did it), end() }
  let w = null, seq = 0; const wait = new Map();
  const lost = () => { w = null; const ps = [...wait.values()]; wait.clear(); ps.forEach(p => p(null)); };
  const start = () => { w = new WT.Worker(__filename, { workerData: { pngGrey: 1 } }); w.on('message', m => { const p = wait.get(m.id); if (p) { wait.delete(m.id); p(m.r); } }); w.on('error', lost); w.on('exit', lost); };
  return {
    run: (f, dry) => new Promise(ok => { try { if (!WT || !WT.isMainThread) return ok(one(f, dry)); if (!w) start(); const id = ++seq; wait.set(id, r => ok(r || one(f, dry))); w.postMessage({ id, f, dry: !!dry }); } catch (e) { ok(one(f, dry)); } }),
    end: () => { const x = w; w = null; if (x) { x.removeAllListeners('error'); x.removeAllListeners('exit'); try { x.terminate(); } catch (e) { } } }
  };
}
if (WT && !WT.isMainThread && WT.workerData && WT.workerData.pngGrey) WT.parentPort.on('message', m => { let r; try { r = one(m.f, m.dry); } catch (e) { r = { before: 0, after: 0, changed: 0, fail: 1 }; } r.off = 1; WT.parentPort.postMessage({ id: m.id, r }); });

async function shrinkBook(dir, opt) {   // opt.sync: on this thread (a test, or a tool that does nothing else meanwhile)
  opt = opt || {}; const list = [], st = { files: 0, done: 0, changed: 0, before: 0, after: 0, fail: 0, off: 0 };
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (e.isFile() && /\.png$/i.test(e.name)) list.push(f);
    else if (e.isFile() && /\.png\.shrink-tmp$/i.test(e.name) && !opt.dry) try { fs.unlinkSync(f); } catch (x) { } } };   // a half-written copy left by a run that was killed: the picture itself is whole
  walk(dir); st.files = list.length; const H = opt.sync ? null : helper();
  try {
    for (const f of list) {
      if (opt.stop && opt.stop()) break;
      for (let w = 0; os.freemem() < 5e8 && w < 60 && !(opt.stop && opt.stop()); w++) await new Promise(r => setTimeout(r, 2000));   // memory is tight: wait (up to 2 minutes a picture), then carry on
      const r = H ? await H.run(f, opt.dry) : one(f, opt.dry);
      st.done++; st.before += r.before; st.after += r.after; st.changed += r.changed; st.fail += r.fail; st.off += r.off || 0;
      if (opt.step) opt.step(st); await new Promise(r => setImmediate(r));   // one picture at a time, the program stays awake in between
    }
  } finally { if (H) H.end(); }
  return st;
}

module.exports = { shrink, shrinkBook, decode };
