// Reads roads and place names for one area out of an OpenStreetMap .osm.pbf extract (for example a Geofabrik country file),
// for offline directions when the Overpass servers are busy. Plain Node: a small protobuf reader plus zlib, no packages.
// The file is read block by block, so memory follows the area kept, not the size of the file.
// Two plans, picked by the caller:
//   'bbox'  (small areas): pass 1 keeps the nodes inside the area, pass 2 the roads touching them, pass 3 fetches the
//           roads' nodes that lie just outside it.
//   'class' (big areas, few road classes): pass 1 keeps the roads of the wanted classes, pass 2 fetches their nodes.
const fs = require('fs');
const zlib = require('zlib');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');

const WANT_TAGS = new Set(['highway', 'name', 'ref', 'oneway', 'junction', 'toll', 'access', 'motor_vehicle', 'motorcar', 'bicycle', 'foot', 'maxspeed', 'oneway:bicycle', 'cycleway', 'sidewalk']);
const PLACE_RE = /^(city|town|village|suburb|hamlet|neighbourhood|quarter|locality)$/;

/* ---- protobuf ---- */
class PB {
  constructor(buf, start = 0, end = buf.length) { this.b = buf; this.p = start; this.e = end; }
  more() { return this.p < this.e; }
  varint() {
    const b = this.b; let r = 0, s = 1, x;
    do { x = b[this.p++]; r += (x & 127) * s; s *= 128; } while (x & 128);
    return r;
  }
  svarint() { const r = this.varint(); return r % 2 === 1 ? -(r + 1) / 2 : r / 2; }
  key() { const k = this.varint(); return [Math.floor(k / 8), k & 7]; }
  len() { const n = this.varint(); const s = this.p; this.p += n; return [s, this.p]; }
  skip(wt) {
    if (wt === 0) this.varint();
    else if (wt === 1) this.p += 8;
    else if (wt === 2) this.len();
    else if (wt === 5) this.p += 4;
    else throw new Error('bad wire type ' + wt);
  }
}
function* packed(buf, [s, e], signed) {
  const r = new PB(buf, s, e);
  while (r.more()) yield signed ? r.svarint() : r.varint();
}

/* Blocks of an .osm.pbf file: [{ off, len, type }] where off/len cover the Blob message. */
function indexBlobs(fd, size) {
  const out = [];
  const head = Buffer.alloc(4);
  let off = 0;
  while (off < size) {
    fs.readSync(fd, head, 0, 4, off);
    const hl = head.readUInt32BE(0);
    const hb = Buffer.alloc(hl);
    fs.readSync(fd, hb, 0, hl, off + 4);
    const r = new PB(hb);
    let type = '', datasize = 0;
    while (r.more()) {
      const [f, wt] = r.key();
      if (f === 1 && wt === 2) { const [s, e] = r.len(); type = hb.toString('utf8', s, e); }
      else if (f === 3 && wt === 0) datasize = r.varint();
      else r.skip(wt);
    }
    out.push({ off: off + 4 + hl, len: datasize, type });
    off += 4 + hl + datasize;
  }
  return out;
}
function readBlock(fd, blob) {
  const raw = Buffer.alloc(blob.len);
  fs.readSync(fd, raw, 0, blob.len, blob.off);
  const r = new PB(raw);
  let data = null;
  while (r.more()) {
    const [f, wt] = r.key();
    if (f === 1 && wt === 2) { const [s, e] = r.len(); data = raw.subarray(s, e); }
    else if (f === 3 && wt === 2) { const [s, e] = r.len(); data = zlib.inflateSync(raw.subarray(s, e)); }
    else if ((f === 4 || f === 7) && wt === 2) throw new Error('This .osm.pbf uses LZMA/ZSTD compression, which is not supported');
    else r.skip(wt);
  }
  return data;
}
function parseBlock(buf) {
  const r = new PB(buf);
  const blk = { strings: [], groups: [], gran: 100, latOff: 0, lonOff: 0 };
  while (r.more()) {
    const [f, wt] = r.key();
    if (f === 1 && wt === 2) {
      const [s, e] = r.len(); const st = new PB(buf, s, e);
      while (st.more()) { const [f2, wt2] = st.key(); if (f2 === 1 && wt2 === 2) { const [a, b] = st.len(); blk.strings.push(buf.toString('utf8', a, b)); } else st.skip(wt2); }
    } else if (f === 2 && wt === 2) blk.groups.push(r.len());
    else if (f === 17 && wt === 0) blk.gran = r.varint();
    else if (f === 19 && wt === 0) blk.latOff = r.varint();
    else if (f === 20 && wt === 0) blk.lonOff = r.varint();
    else r.skip(wt);
  }
  return blk;
}

/* Calls onNode(id, lonE7, latE7, tags|null) for every node of a block; tags only when wantTags(blk, kv) says so. */
function eachNode(buf, blk, onNode, wantPlaces) {
  const scale = blk.gran / 100;          // to 1e-7 degrees
  const latO = blk.latOff / 100, lonO = blk.lonOff / 100;
  for (const [gs, ge] of blk.groups) {
    const g = new PB(buf, gs, ge);
    while (g.more()) {
      const [f, wt] = g.key();
      if (f === 2 && wt === 2) {
        const [ds, de] = g.len(); const d = new PB(buf, ds, de);
        let ids = null, lats = null, lons = null, kv = null;
        while (d.more()) {
          const [f2, wt2] = d.key();
          if (f2 === 1) ids = d.len(); else if (f2 === 8) lats = d.len(); else if (f2 === 9) lons = d.len(); else if (f2 === 10) kv = d.len(); else d.skip(wt2);
        }
        if (!ids) continue;
        const I = packed(buf, ids, true), LA = packed(buf, lats, true), LO = packed(buf, lons, true);
        const K = kv && wantPlaces ? new PB(buf, kv[0], kv[1]) : null;
        let id = 0, la = 0, lo = 0;
        for (const di of I) {
          id += di; la += LA.next().value; lo += LO.next().value;
          let tags = null;
          if (K) {
            for (;;) {
              if (!K.more()) break;
              const k = K.varint(); if (k === 0) break;
              const v = K.varint();
              const ks = blk.strings[k];
              if (ks === 'place' || ks === 'name') (tags || (tags = {}))[ks] = blk.strings[v];
            }
          }
          onNode(id, Math.round(lo * scale + lonO), Math.round(la * scale + latO), tags);
        }
      } else if (f === 1 && wt === 2) {
        // plain (non-dense) nodes are rare in extracts; read id and position only
        const [ns, ne] = g.len(); const n = new PB(buf, ns, ne);
        let id = 0, la = 0, lo = 0;
        while (n.more()) { const [f2, wt2] = n.key(); if (f2 === 1) id = n.svarint(); else if (f2 === 8) la = n.svarint(); else if (f2 === 9) lo = n.svarint(); else n.skip(wt2); }
        onNode(id, Math.round(lo * scale + lonO), Math.round(la * scale + latO), null);
      } else g.skip(wt);
    }
  }
}
function eachWay(buf, blk, onWay) {
  const hw = blk.strings.indexOf('highway');
  if (hw < 0) return false;
  let any = false;
  for (const [gs, ge] of blk.groups) {
    const g = new PB(buf, gs, ge);
    while (g.more()) {
      const [f, wt] = g.key();
      if (f !== 3 || wt !== 2) { g.skip(wt); continue; }
      any = true;
      const [ws, we] = g.len(); const w = new PB(buf, ws, we);
      let keys = null, vals = null, refs = null;
      while (w.more()) { const [f2, wt2] = w.key(); if (f2 === 2) keys = w.len(); else if (f2 === 3) vals = w.len(); else if (f2 === 8) refs = w.len(); else w.skip(wt2); }
      if (!keys || !refs) continue;
      const ks = [...packed(buf, keys)];
      const hi = ks.indexOf(hw);
      if (hi < 0) continue;
      const vs = [...packed(buf, vals)];
      const tags = {};
      for (let i = 0; i < ks.length; i++) { const k = blk.strings[ks[i]]; if (WANT_TAGS.has(k)) tags[k] = blk.strings[vs[i]]; }
      onWay(tags, refs);
    }
  }
  return any;
}
function readRefs(buf, refs) {
  const out = []; let id = 0;
  for (const d of packed(buf, refs, true)) { id += d; out.push(id); }
  return out;
}

/* Growable sorted id -> coordinate store. Ids come sorted in extracts ("Sort.Type_then_ID"); sort() fixes it if not. */
class NodeStore {
  constructor() { this.ids = new Float64Array(1 << 16); this.lon = new Int32Array(1 << 16); this.lat = new Int32Array(1 << 16); this.n = 0; this.sorted = true; }
  add(id, lo, la) {
    if (this.n === this.ids.length) {
      const grow = (A) => { const B = new A.constructor(A.length * 2); B.set(A); return B; };
      this.ids = grow(this.ids); this.lon = grow(this.lon); this.lat = grow(this.lat);
    }
    if (this.n && id < this.ids[this.n - 1]) this.sorted = false;
    this.ids[this.n] = id; this.lon[this.n] = lo; this.lat[this.n] = la; this.n++;
  }
  sort() {
    if (this.sorted) return;
    const idx = Array.from({ length: this.n }, (_, i) => i).sort((a, b) => this.ids[a] - this.ids[b]);
    const ids = new Float64Array(this.n), lon = new Int32Array(this.n), lat = new Int32Array(this.n);
    idx.forEach((j, i) => { ids[i] = this.ids[j]; lon[i] = this.lon[j]; lat[i] = this.lat[j]; });
    Object.assign(this, { ids, lon, lat, sorted: true });
  }
  find(id) {
    let lo = 0, hi = this.n - 1;
    while (lo <= hi) { const m = (lo + hi) >> 1, v = this.ids[m]; if (v === id) return m; if (v < id) lo = m + 1; else hi = m - 1; }
    return -1;
  }
}
function sortedUnique(arr) {
  const a = Float64Array.from(arr).sort();
  let k = 0;
  for (let i = 0; i < a.length; i++) if (i === 0 || a[i] !== a[i - 1]) a[k++] = a[i];
  return a.subarray(0, k);
}
function hasId(sorted, id) {
  let lo = 0, hi = sorted.length - 1;
  while (lo <= hi) { const m = (lo + hi) >> 1, v = sorted[m]; if (v === id) return true; if (v < id) lo = m + 1; else hi = m - 1; }
  return false;
}

/**
 * Roads of the given highway classes inside bbox (degrees), from an .osm.pbf file.
 * Returns { ways: [{ tags, coords: [lonE7, latE7, ...] }], places: [{ name, place, lon, lat }] }.
 * onProgress(fraction, label) is called as blocks are read.
 */
function extractRoads(file, bbox, classes, opts = {}) {
  const plan = opts.plan || 'bbox';
  const onProgress = opts.onProgress || (() => { });
  const wanted = new Set(classes);
  const E7 = v => Math.round(v * 1e7);
  const S = E7(bbox.south), N = E7(bbox.north), W = E7(bbox.west), Ea = E7(bbox.east);
  const inBox = (lo, la) => la >= S && la <= N && lo >= W && lo <= Ea;
  const fd = fs.openSync(file, 'r');
  try {
    const size = fs.fstatSync(fd).size;
    const blobs = indexBlobs(fd, size).filter(b => b.type === 'OSMData');
    if (!blobs.length) throw new Error('No map data found in the .osm.pbf file');
    const kinds = new Map();                 // blob -> 'nodes' | 'ways' | 'other'
    const places = [];
    const passes = plan === 'bbox' ? 3 : 2;
    const tick = (pass, i, label) => { if (i % 25 === 0) onProgress(((pass - 1) + i / blobs.length) / passes, label); };

    const keepPlace = (id, lo, la, tags) => { if (tags && tags.name && tags.place && PLACE_RE.test(tags.place) && inBox(lo, la)) places.push({ name: tags.name, place: tags.place, lon: lo / 1e7, lat: la / 1e7 }); };
    const ways = [];
    let store = new NodeStore();

    if (plan === 'bbox') {
      // pass 1: nodes inside the area, and which blocks hold nodes or ways
      blobs.forEach((b, i) => {
        tick(1, i, 'Reading nodes');
        const buf = readBlock(fd, b), blk = parseBlock(buf);
        let sawNode = false;
        eachNode(buf, blk, (id, lo, la, tags) => { sawNode = true; if (inBox(lo, la)) store.add(id, lo, la); keepPlace(id, lo, la, tags); }, true);
        kinds.set(b, sawNode ? 'nodes' : 'other');
      });
      store.sort();
      // pass 2: roads that touch the area
      const outside = [];
      blobs.forEach((b, i) => {
        tick(2, i, 'Reading roads');
        if (kinds.get(b) === 'nodes') return;
        const buf = readBlock(fd, b), blk = parseBlock(buf);
        const isWays = eachWay(buf, blk, (tags, refsSpan) => {
          if (!wanted.has(tags.highway)) return;
          const refs = readRefs(buf, refsSpan);
          if (!refs.some(id => store.find(id) >= 0)) return;
          for (const id of refs) if (store.find(id) < 0) outside.push(id);
          ways.push({ tags, refs });
        });
        if (isWays) kinds.set(b, 'ways');
      });
      // pass 3: the few nodes of those roads that lie outside the area
      const need = sortedUnique(outside);
      if (need.length) {
        const extra = new NodeStore();
        blobs.forEach((b, i) => {
          tick(3, i, 'Finishing roads at the edges');
          if (kinds.get(b) !== 'nodes') return;
          const buf = readBlock(fd, b), blk = parseBlock(buf);
          eachNode(buf, blk, (id, lo, la) => { if (hasId(need, id)) extra.add(id, lo, la); }, false);
        });
        extra.sort();
        const merged = new NodeStore();
        let a = 0, c = 0;
        while (a < store.n || c < extra.n) {
          if (c >= extra.n || (a < store.n && store.ids[a] < extra.ids[c])) { merged.add(store.ids[a], store.lon[a], store.lat[a]); a++; }
          else { merged.add(extra.ids[c], extra.lon[c], extra.lat[c]); c++; }
        }
        store = merged;
      }
    } else {
      // pass 1: roads of the wanted classes anywhere in the file
      const refsAll = [];
      blobs.forEach((b, i) => {
        tick(1, i, 'Reading roads');
        const buf = readBlock(fd, b), blk = parseBlock(buf);
        const isWays = eachWay(buf, blk, (tags, refsSpan) => {
          if (!wanted.has(tags.highway)) return;
          const refs = readRefs(buf, refsSpan);
          for (const id of refs) refsAll.push(id);
          ways.push({ tags, refs });
        });
        kinds.set(b, isWays ? 'ways' : 'maybe-nodes');
      });
      const need = sortedUnique(refsAll);
      refsAll.length = 0;
      // pass 2: their nodes, plus place names
      blobs.forEach((b, i) => {
        tick(2, i, 'Reading road positions');
        if (kinds.get(b) === 'ways') return;
        const buf = readBlock(fd, b), blk = parseBlock(buf);
        eachNode(buf, blk, (id, lo, la, tags) => { if (hasId(need, id)) store.add(id, lo, la); keepPlace(id, lo, la, tags); }, true);
      });
      store.sort();
    }
    onProgress(1, 'Saving roads');
    const out = [];
    for (const w of ways) {
      const coords = [];
      let inside = false;
      for (const id of w.refs) {
        const k = store.find(id);
        if (k < 0) continue;
        coords.push(store.lon[k], store.lat[k]);
        if (!inside && inBox(store.lon[k], store.lat[k])) inside = true;
      }
      if (coords.length >= 4 && inside) out.push({ tags: w.tags, coords });
    }
    return { ways: out, places };
  } finally { fs.closeSync(fd); }
}

/* The area an extract covers, from its OSMHeader block: { south, north, west, east } or null. */
function headerBbox(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const size = fs.fstatSync(fd).size;
    const head = Buffer.alloc(4);
    fs.readSync(fd, head, 0, 4, 0);
    const hl = head.readUInt32BE(0);
    if (hl > 65536 || hl + 4 > size) return null;
    const first = indexBlobs(fd, 4 + hl + 1)[0];   // stop after the first block: the header
    if (!first || first.type !== 'OSMHeader') return null;
    const buf = readBlock(fd, first);
    const r = new PB(buf);
    while (r.more()) {
      const [f, wt] = r.key();
      if (f === 1 && wt === 2) {
        const [s, e] = r.len(); const b = new PB(buf, s, e); const v = {};
        while (b.more()) { const [f2, wt2] = b.key(); if (wt2 === 0) v[f2] = b.svarint() / 1e9; else b.skip(wt2); }
        return { west: v[1], east: v[2], north: v[3], south: v[4] };
      }
      r.skip(wt);
    }
    return null;
  } catch (e) { return null; } finally { fs.closeSync(fd); }
}

/* extractRoads() on a worker thread, so reading a big extract (20 to 30 s for a country) never freezes the server. */
function extractRoadsAsync(file, bbox, classes, opts = {}) {
  return new Promise((resolve, reject) => {
    const w = new Worker(__filename, { workerData: { osmPbfJob: { file, bbox, classes, plan: opts.plan } }, resourceLimits: { maxOldGenerationSizeMb: 3072 } });
    let done = false;
    w.on('message', m => {
      if (m.progress) { if (opts.onProgress) opts.onProgress(m.progress[0], m.progress[1]); }
      else if (m.error) { done = true; reject(new Error(m.error)); }
      else if (m.result) { done = true; resolve(m.result); }
    });
    w.on('error', e => { if (!done) { done = true; reject(e); } });
    w.on('exit', code => { if (!done) reject(new Error('The extract reader stopped (code ' + code + ')')); });
  });
}

if (!isMainThread && workerData && workerData.osmPbfJob) {
  const j = workerData.osmPbfJob;
  let last = 0;
  try {
    const result = extractRoads(j.file, j.bbox, j.classes, { plan: j.plan, onProgress: (f, label) => { const now = Date.now(); if (now - last > 400) { last = now; parentPort.postMessage({ progress: [f, label] }); } } });
    parentPort.postMessage({ result });
  } catch (e) { parentPort.postMessage({ error: String((e && e.message) || e) }); }
}

module.exports = { extractRoads, extractRoadsAsync, headerBbox, _t: { PB, indexBlobs, parseBlock } };
