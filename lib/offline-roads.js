// Offline road network for 3D Globe directions.
// Saved regions hold OpenStreetMap roads fetched once from Overpass (data/globe-roads/<id>/roads.json.gz). With no internet
// the router merges every saved region into one graph (shared OSM nodes have identical coordinates, so regions join up),
// runs A* per travel mode, finds alternatives by penalising the roads of earlier answers, and returns OSRM-shaped routes
// so lib/directions.js builds the same stats and turn list for online and offline answers.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const https = require('https');
const osmPbf = require('./osm-pbf');

// Highway classes, in the order stored in the files (index = class id).
const CLASSES = ['motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link',
  'tertiary', 'tertiary_link', 'unclassified', 'residential', 'living_street', 'service', 'road', 'track', 'cycleway',
  'pedestrian', 'footway', 'path', 'steps', 'bridleway'];
const CLS = Object.fromEntries(CLASSES.map((c, i) => [c, i]));
// km/h by mode. 0 = not allowed for that mode.
const SPEED = {
  drive: { motorway: 105, motorway_link: 55, trunk: 85, trunk_link: 50, primary: 65, primary_link: 45, secondary: 55, secondary_link: 40,
    tertiary: 45, tertiary_link: 35, unclassified: 35, residential: 28, living_street: 10, service: 15, road: 30, track: 12 },
  cycle: { trunk: 18, trunk_link: 16, primary: 18, primary_link: 16, secondary: 18, secondary_link: 16, tertiary: 18, tertiary_link: 16,
    unclassified: 17, residential: 16, living_street: 12, service: 14, road: 15, track: 11, cycleway: 18, pedestrian: 8, footway: 8, path: 10, bridleway: 8 },
  walk: { trunk: 5, trunk_link: 5, primary: 5, primary_link: 5, secondary: 5, secondary_link: 5, tertiary: 5, tertiary_link: 5, unclassified: 5,
    residential: 5, living_street: 5, service: 5, road: 5, track: 4.5, cycleway: 5, pedestrian: 5, footway: 5, path: 4.5, steps: 2.5, bridleway: 4.5 }
};
const MAX_KMH = { drive: 110, cycle: 18, walk: 5 };
const OVERPASS_HOSTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const OVERPASS_TRIES = 2;              // then fall back to a Geofabrik extract
const GEOFABRIK_INDEX = 'https://download.geofabrik.de/index-v1.json';
const MAX_EXTRACT_BYTES = 1.6 * 1024 ** 3;
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Flags per way.
const F = { ONEWAY: 1, REVERSE: 2, TOLL: 4, NOCAR: 8, NOBIKE: 16, NOFOOT: 32, ROUNDABOUT: 64, BIKE_CONTRA: 128 };

// How much of the road network a region can hold, by bbox area. Bigger areas keep only bigger roads so Overpass answers
// and the file stays small enough to load.
const LEVELS = [
  { maxKm2: 2500, name: 'every street and path', classes: CLASSES },
  { maxKm2: 25000, name: 'all streets', classes: CLASSES.slice(0, CLS.living_street + 1).concat(['road', 'cycleway', 'pedestrian']) },
  { maxKm2: 250000, name: 'main and local through roads', classes: CLASSES.slice(0, CLS.unclassified + 1) },
  { maxKm2: 1500000, name: 'main roads', classes: CLASSES.slice(0, CLS.primary_link + 1) },
  { maxKm2: 6000000, name: 'motorways and trunk roads', classes: CLASSES.slice(0, CLS.trunk_link + 1) }
];

function bboxKm2(b) {
  const h = Math.abs(b.north - b.south) * 111.2;
  const w = Math.abs(b.east - b.west) * 111.2 * Math.cos(((b.north + b.south) / 2) * Math.PI / 180);
  return Math.round(Math.abs(w * h));
}
function levelFor(bbox) {
  const km2 = bboxKm2(bbox);
  const i = LEVELS.findIndex(l => km2 <= l.maxKm2);
  return i < 0 ? null : Object.assign({ index: i, km2 }, LEVELS[i]);
}
function overpassQuery(bbox, level) {
  const bb = [bbox.south, bbox.west, bbox.north, bbox.east].map(v => (+v).toFixed(5)).join(',');
  return '[out:json][timeout:300][maxsize:1073741824];' +
    'way["highway"~"^(' + level.classes.join('|') + ')$"](' + bb + ');out body qt;>;out skel qt;' +
    'node["place"~"^(city|town|village|suburb|hamlet|neighbourhood|quarter|locality)$"]["name"](' + bb + ');out body qt;';
}

function parseMaxspeed(v) {
  const m = String(v || '').match(/^(\d+(?:\.\d+)?)\s*(mph)?/i);
  if (!m) return 0;
  return Math.round(+m[1] * (m[2] ? 1.609 : 1));
}
function wayFlags(t) {
  let f = 0;
  const ow = String(t.oneway || '');
  if (ow === 'yes' || ow === 'true' || ow === '1') f |= F.ONEWAY;
  else if (ow === '-1' || ow === 'reverse') f |= F.ONEWAY | F.REVERSE;
  else if (ow !== 'no' && (t.junction === 'roundabout' || t.junction === 'circular' || t.highway === 'motorway')) f |= F.ONEWAY;
  if (t.junction === 'roundabout' || t.junction === 'circular') f |= F.ROUNDABOUT;
  if (t.toll === 'yes') f |= F.TOLL;
  const no = v => v === 'no' || v === 'private';
  if (no(t.access) && !['yes', 'designated', 'permissive', 'destination'].includes(t.motor_vehicle || t.motorcar)) f |= F.NOCAR;
  if (no(t.motor_vehicle) || no(t.motorcar)) f |= F.NOCAR;
  if (no(t.bicycle) || (no(t.access) && !['yes', 'designated', 'permissive'].includes(t.bicycle))) f |= F.NOBIKE;
  if (no(t.foot) || (no(t.access) && !['yes', 'designated', 'permissive'].includes(t.foot)) || t.sidewalk === 'separate' && no(t.foot)) f |= F.NOFOOT;
  if (t['oneway:bicycle'] === 'no' || /opposite/.test(String(t.cycleway || ''))) f |= F.BIKE_CONTRA;
  return f;
}

/* Overpass JSON -> compact region file contents. Coordinates are stored as integers of 1e-7 degrees (OSM's own precision), so distinct nodes never merge. */
function compactOverpass(j, bbox, level) {
  const nodes = new Map();
  const places = [];
  const ways = [];
  for (const el of (j && j.elements) || []) {
    if (el.type === 'node') {
      nodes.set(el.id, [Math.round(el.lon * 1e7), Math.round(el.lat * 1e7)]);
      if (el.tags && el.tags.place && el.tags.name) places.push([String(el.tags.name), el.tags.place, +el.lon.toFixed(6), +el.lat.toFixed(6)]);
    }
  }
  let metres = 0;
  for (const el of (j && j.elements) || []) {
    if (el.type !== 'way' || !el.tags || !(el.tags.highway in CLS) || !Array.isArray(el.nodes)) continue;
    const flat = [];
    let prev = null;
    for (const id of el.nodes) {
      const c = nodes.get(id);
      if (!c) continue;
      flat.push(c[0], c[1]);
      if (prev) metres += haversineM([prev[0] / 1e7, prev[1] / 1e7], [c[0] / 1e7, c[1] / 1e7]);
      prev = c;
    }
    if (flat.length < 4) continue;
    const t = el.tags;
    ways.push([CLS[t.highway], wayFlags(t), String(t.name || ''), String(t.ref || ''), parseMaxspeed(t.maxspeed), flat]);
  }
  return { v: 2, bbox, level: level && level.name, ways, places, km: Math.round(metres / 1000) };
}

/* osm-pbf.extractRoads() result -> compact region file contents (same shape as compactOverpass). */
function compactPbf(res, bbox, level) {
  let metres = 0;
  const ways = [];
  for (const w of res.ways) {
    const t = w.tags, c = w.coords;
    if (!(t.highway in CLS)) continue;
    for (let i = 2; i < c.length; i += 2) metres += haversineM([c[i - 2] / 1e7, c[i - 1] / 1e7], [c[i] / 1e7, c[i + 1] / 1e7]);
    ways.push([CLS[t.highway], wayFlags(t), String(t.name || ''), String(t.ref || ''), parseMaxspeed(t.maxspeed), c]);
  }
  const places = res.places.map(p => [String(p.name), p.place, +p.lon.toFixed(6), +p.lat.toFixed(6)]);
  return { v: 2, bbox, level: level && level.name, ways, places, km: Math.round(metres / 1000) };
}

/* Bounding box of a GeoJSON (Multi)Polygon geometry. */
function geomBbox(g) {
  const b = { south: 90, north: -90, west: 180, east: -180 };
  const walk = a => { if (typeof a[0] === 'number') { b.west = Math.min(b.west, a[0]); b.east = Math.max(b.east, a[0]); b.south = Math.min(b.south, a[1]); b.north = Math.max(b.north, a[1]); } else a.forEach(walk); };
  if (g && g.coordinates) walk(g.coordinates);
  return b.south <= b.north ? b : null;
}
const contains = (outer, inner) => !!outer && inner.south >= outer.south - 1e-6 && inner.north <= outer.north + 1e-6 && inner.west >= outer.west - 1e-6 && inner.east <= outer.east + 1e-6;
const boxArea = b => (b.north - b.south) * (b.east - b.west);

/* Is [lon, lat] inside a GeoJSON Polygon or MultiPolygon (even-odd rule over every ring)? */
function pointInGeom(g, pt) {
  if (!g || !g.coordinates) return false;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  let inside = false;
  for (const poly of polys) for (const ring of poly) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

/* Smallest Geofabrik extract whose outline holds the area: its box holds the whole area and its shape holds the
   area's middle (boxes alone overlap, e.g. Tokyo sits inside the box of Japan's Chubu region). */
function pickExtract(index, bbox) {
  let best = null;
  const mid = [(bbox.west + bbox.east) / 2, (bbox.south + bbox.north) / 2];
  for (const f of (index && index.features) || []) {
    const p = f.properties || {};
    if (!p.urls || !p.urls.pbf) continue;
    const gb = geomBbox(f.geometry);
    if (!contains(gb, bbox) || !pointInGeom(f.geometry, mid)) continue;
    if (!best || boxArea(gb) < boxArea(best.bbox)) best = { id: p.id, name: p.name, url: p.urls.pbf, bbox: gb };
  }
  return best;
}

/* Stream a file to disk with progress. Geofabrik redirects to plain http; the same path is fetched over https instead. */
function downloadFile(url, dest, onProgress, redirects = 0) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    if (u.protocol === 'http:' && /(^|\.)geofabrik\.de$/.test(u.hostname)) u.protocol = 'https:';
    if (u.protocol !== 'https:') return reject(new Error('Blocked non-https download'));
    const req = https.get(u, { headers: { 'User-Agent': 'MoundshroudOfflineAssistant/1.2 (+https://localhost; offline-roads)' }, timeout: 60000 }, res => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && redirects < 5) {
        res.resume();
        return resolve(downloadFile(new URL(res.headers.location, u).toString(), dest, onProgress, redirects + 1));
      }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error('HTTP ' + res.statusCode)); }
      const total = +res.headers['content-length'] || 0;
      if (total > MAX_EXTRACT_BYTES) { res.resume(); return reject(new Error('The extract is ' + Math.round(total / 1048576) + ' MB, over the ' + Math.round(MAX_EXTRACT_BYTES / 1048576) + ' MB limit. Save roads for a smaller area.')); }
      const tmp = dest + '.part';
      const out = fs.createWriteStream(tmp);
      let got = 0;
      res.on('data', c => { got += c.length; onProgress(got, total); });
      res.pipe(out);
      out.on('finish', () => out.close(() => { try { fs.renameSync(tmp, dest); resolve(dest); } catch (e) { reject(e); } }));
      res.on('error', e => { out.destroy(); reject(e); });
      out.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new Error('Download timed out')));
    req.on('error', reject);
  });
}

function haversineM(a, b) {
  const R = 6371008.8, toR = Math.PI / 180;
  const dLat = (b[1] - a[1]) * toR, dLon = (b[0] - a[0]) * toR;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * toR) * Math.cos(b[1] * toR) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
function bearing(a, b) {
  const toR = Math.PI / 180;
  const y = Math.sin((b[0] - a[0]) * toR) * Math.cos(b[1] * toR);
  const x = Math.cos(a[1] * toR) * Math.sin(b[1] * toR) - Math.sin(a[1] * toR) * Math.cos(b[1] * toR) * Math.cos((b[0] - a[0]) * toR);
  return (Math.atan2(y, x) / toR + 360) % 360;
}

/* Merge region files into one directed graph. */
function buildGraph(regions) {
  const key = new Map();             // "lon,lat" micro-degree key -> node index
  const lon = [], lat = [];
  const segA = [], segB = [], segWay = [];
  const ways = [];
  const nodeOf = (x, y) => {
    const k = x + ',' + y;
    let i = key.get(k);
    if (i === undefined) { i = lon.length; key.set(k, i); lon.push(x / scale); lat.push(y / scale); }
    return i;
  };
  let scale = 1e7;
  for (const reg of regions) {
    scale = reg.v === 1 ? 1e6 : 1e7;
    for (const w of reg.ways || []) {
      const wi = ways.length;
      ways.push({ cls: CLASSES[w[0]], flags: w[1], name: w[2], ref: w[3], maxKmh: w[4] });
      const flat = w[5];
      let prev = nodeOf(flat[0], flat[1]);
      for (let i = 2; i < flat.length; i += 2) {
        const cur = nodeOf(flat[i], flat[i + 1]);
        if (cur !== prev) { segA.push(prev); segB.push(cur); segWay.push(wi); }
        prev = cur;
      }
    }
  }
  const n = lon.length, m = segA.length;
  // Directed edges: 2 per segment. Edge e = 2*s (A->B) or 2*s+1 (B->A).
  const len = new Float32Array(m);
  const cost = { drive: new Float32Array(2 * m), cycle: new Float32Array(2 * m), walk: new Float32Array(2 * m) };
  const deg = new Uint32Array(n + 1);
  for (let s = 0; s < m; s++) {
    const a = segA[s], b = segB[s], w = ways[segWay[s]];
    const L = haversineM([lon[a], lat[a]], [lon[b], lat[b]]);
    len[s] = L;
    for (const mode of ['drive', 'cycle', 'walk']) {
      let kmh = SPEED[mode][w.cls] || 0;
      if (mode === 'drive' && kmh && w.maxKmh) kmh = Math.min(kmh, w.maxKmh * 0.92);
      const blocked = (mode === 'drive' && (w.flags & F.NOCAR)) || (mode === 'cycle' && (w.flags & F.NOBIKE)) || (mode === 'walk' && (w.flags & F.NOFOOT));
      const t = kmh && !blocked ? L / (kmh / 3.6) : Infinity;
      let fwd = t, back = t;
      const oneway = (w.flags & F.ONEWAY) && mode !== 'walk' && !(mode === 'cycle' && (w.flags & F.BIKE_CONTRA));
      if (oneway) { if (w.flags & F.REVERSE) fwd = Infinity; else back = Infinity; }
      cost[mode][2 * s] = fwd; cost[mode][2 * s + 1] = back;
    }
    deg[a + 1]++; deg[b + 1]++;
  }
  for (let i = 0; i < n; i++) deg[i + 1] += deg[i];
  const adj = new Uint32Array(2 * m), fill = deg.slice(0, n);
  for (let s = 0; s < m; s++) { adj[fill[segA[s]]++] = 2 * s; adj[fill[segB[s]]++] = 2 * s + 1; }
  // Grid index (0.02 degree cells) for snapping a typed address to the nearest road.
  const grid = new Map();
  for (let i = 0; i < n; i++) {
    const k = Math.floor(lon[i] / 0.02) + ':' + Math.floor(lat[i] / 0.02);
    let arr = grid.get(k); if (!arr) grid.set(k, arr = []); arr.push(i);
  }
  return { n, m, lon, lat, segA, segB, segWay, ways, len, cost, off: deg, adj, grid };
}

const edgeFrom = (g, e) => (e & 1) ? g.segB[e >> 1] : g.segA[e >> 1];
const edgeTo = (g, e) => (e & 1) ? g.segA[e >> 1] : g.segB[e >> 1];

/* Nearest road nodes to p (closest first). dir 'out' needs a usable edge leaving the node, 'in' one arriving. */
function snap(g, mode, p, maxM = 3000, dir = 'any', k = 6) {
  const c = g.cost[mode];
  const cx = Math.floor(p.lon / 0.02), cy = Math.floor(p.lat / 0.02);
  const found = [];
  for (let r = 0; r <= 3; r++) {
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      for (const i of g.grid.get((cx + dx) + ':' + (cy + dy)) || []) {
        let usable = false;
        for (let q = g.off[i]; q < g.off[i + 1]; q++) {
          const e = g.adj[q];
          if ((dir !== 'in' && c[e] < Infinity) || (dir !== 'out' && c[e ^ 1] < Infinity)) { usable = true; break; }
        }
        if (!usable) continue;
        const d = haversineM([p.lon, p.lat], [g.lon[i], g.lat[i]]);
        if (d <= maxM) found.push({ node: i, dist: d });
      }
    }
    // Cells are about 0.02 degrees wide, so once a ring is searched anything nearer than r cells is final.
    if (found.length >= k && found.some(f => f.dist < r * 0.02 * 111000 * Math.cos(p.lat * Math.PI / 180))) break;
  }
  found.sort((a, b) => a.dist - b.dist);
  return found.slice(0, k);
}

/* A* on time. penalty: Map edgeSegment -> multiplier. Returns list of directed edges or null. */
function astar(g, mode, s, t, penalty) {
  const c = g.cost[mode], vmax = MAX_KMH[mode] / 3.6;
  const gs = new Float64Array(g.n).fill(Infinity), via = new Int32Array(g.n).fill(-1);
  const closed = new Uint8Array(g.n);
  const heapN = [], heapF = [];
  const push = (node, f) => {
    let i = heapN.length; heapN.push(node); heapF.push(f);
    while (i > 0) { const p = (i - 1) >> 1; if (heapF[p] <= f) break; heapN[i] = heapN[p]; heapF[i] = heapF[p]; i = p; }
    heapN[i] = node; heapF[i] = f;
  };
  const pop = () => {
    const top = heapN[0], ln = heapN.pop(), lf = heapF.pop();
    if (heapN.length) {
      let i = 0; const L = heapN.length;
      for (;;) { let k = 2 * i + 1; if (k >= L) break; if (k + 1 < L && heapF[k + 1] < heapF[k]) k++; if (heapF[k] >= lf) break; heapN[i] = heapN[k]; heapF[i] = heapF[k]; i = k; }
      heapN[i] = ln; heapF[i] = lf;
    }
    return top;
  };
  const tx = [g.lon[t], g.lat[t]];
  gs[s] = 0; push(s, 0);
  let visited = 0;
  while (heapN.length) {
    const u = pop();
    if (closed[u]) continue;
    closed[u] = 1;
    if (u === t) break;
    if (++visited > 3e6) return null;
    for (let k = g.off[u]; k < g.off[u + 1]; k++) {
      const e = g.adj[k];
      let w = c[e];
      if (w === Infinity) continue;
      if (penalty) { const pm = penalty.get(e >> 1); if (pm) w *= pm; }
      const v = edgeTo(g, e), nd = gs[u] + w;
      if (nd < gs[v]) { gs[v] = nd; via[v] = e; push(v, nd + haversineM([g.lon[v], g.lat[v]], tx) / vmax); }
    }
  }
  if (s !== t && via[t] < 0) return null;
  const edges = [];
  for (let v = t; v !== s; v = edgeFrom(g, via[v])) edges.push(via[v]);
  return edges.reverse();
}

function turnModifier(d) {
  const a = Math.abs(d);
  if (a < 20) return 'straight';
  const side = d > 0 ? 'right' : 'left';
  if (a < 45) return 'slight ' + side;
  if (a < 135) return side;
  if (a < 170) return 'sharp ' + side;
  return 'uturn';
}

/* Directed edges of one leg -> OSRM-shaped leg (steps with maneuvers) plus its coordinates. */
function legFromEdges(g, mode, edges, startNode) {
  const coords = [[g.lon[startNode], g.lat[startNode]]];
  const groups = [];
  for (const e of edges) {
    const s = e >> 1, w = g.ways[g.segWay[s]];
    const label = w.name || w.ref || '';
    const a = edgeFrom(g, e), b = edgeTo(g, e);
    const dist = g.len[s], dur = g.cost[mode][e];
    const last = groups[groups.length - 1];
    const ring = !!(w.flags & F.ROUNDABOUT);
    if (last && last.ring === ring && (ring || (last.label === label && last.cls === w.cls) || (last.label === label && label))) {
      last.edges.push(e); last.dist += dist; last.dur += dur; last.b = b;
    } else groups.push({ label, name: w.name, ref: w.ref, cls: w.cls, flags: w.flags, ring, edges: [e], dist, dur, a, b });
    coords.push([g.lon[b], g.lat[b]]);
  }
  // Fold pieces shorter than 12 m (kerb links, crossings) into the road before them so the turn list stays readable.
  for (let gi = groups.length - 1; gi > 0; gi--) {
    const gr = groups[gi], prev = groups[gi - 1];
    if (gr.dist < 12 && !gr.ring && !prev.ring && gi < groups.length - 1) {
      prev.edges.push(...gr.edges); prev.dist += gr.dist; prev.dur += gr.dur; prev.b = gr.b;
      groups.splice(gi, 1);
    }
  }
  for (let gi = groups.length - 1; gi > 0; gi--) {
    const gr = groups[gi], prev = groups[gi - 1];
    if (!gr.ring && !prev.ring && gr.label === prev.label && gr.label) {
      prev.edges.push(...gr.edges); prev.dist += gr.dist; prev.dur += gr.dur; prev.b = gr.b;
      groups.splice(gi, 1);
    }
  }
  const steps = [];
  for (let gi = 0; gi < groups.length; gi++) {
    const gr = groups[gi];
    const first = gr.edges[0];
    const fa = edgeFrom(g, first), fb = edgeTo(g, first);
    const bOut = bearing([g.lon[fa], g.lat[fa]], [g.lon[fb], g.lat[fb]]);
    let type = 'depart', modifier = '';
    let exit;
    if (gi > 0) {
      const prev = groups[gi - 1];
      const pe = prev.edges[prev.edges.length - 1];
      const pa = edgeFrom(g, pe), pb = edgeTo(g, pe);
      const bIn = bearing([g.lon[pa], g.lat[pa]], [g.lon[pb], g.lat[pb]]);
      const d = ((bOut - bIn + 540) % 360) - 180;
      modifier = turnModifier(d);
      if (gr.ring) {
        type = 'roundabout';
        exit = 0;
        for (const e of gr.edges.slice(0, -1)) { const v = edgeTo(g, e); if (g.off[v + 1] - g.off[v] > 2) exit++; }
        exit = Math.max(1, exit + 1);
      } else if (prev.ring) type = 'exit roundabout';
      else if (/_link$/.test(gr.cls) && !/_link$/.test(prev.cls)) type = /^motorway|^trunk/.test(gr.cls) ? 'on ramp' : 'turn';
      else if (/_link$/.test(prev.cls) && !/_link$/.test(gr.cls)) type = 'merge';
      else type = modifier === 'straight' ? 'new name' : 'turn';
    }
    const classes = [];
    if (/^motorway|^trunk/.test(gr.cls)) classes.push('motorway');
    if (gr.flags & F.TOLL) classes.push('toll');
    steps.push({
      name: gr.name, ref: gr.ref, distance: gr.dist, duration: gr.dur, mode: mode === 'drive' ? 'driving' : mode === 'cycle' ? 'cycling' : 'walking',
      maneuver: { type, modifier, exit, location: [g.lon[fa], g.lat[fa]], bearing_after: Math.round(bOut) },
      intersections: [{ classes }]
    });
  }
  const end = edges.length ? edgeTo(g, edges[edges.length - 1]) : startNode;
  steps.push({ name: '', ref: '', distance: 0, duration: 0, maneuver: { type: 'arrive', modifier: '', location: [g.lon[end], g.lat[end]] }, intersections: [] });
  const distance = groups.reduce((s, x) => s + x.dist, 0), duration = groups.reduce((s, x) => s + x.dur, 0);
  const summary = groups.slice().sort((a, b) => b.dist - a.dist).filter(x => x.label).slice(0, 2).map(x => x.label).join(', ');
  return { leg: { steps, distance, duration, summary }, coords };
}

/* Route through points on graph g. Returns OSRM-shaped { code, routes } or { code:'NoSnap'|'NoRoute', message }. */
function routeOnGraph(g, mode, points, alternatives) {
  // A start or end can sit on a one-way stub or a closed courtyard; try the next nearest nodes before giving up.
  const cands = points.map((p, i) => snap(g, mode, p, 3000, i === 0 ? 'out' : i === points.length - 1 ? 'in' : 'any'));
  const miss = cands.findIndex(x => !x.length);
  if (miss >= 0) return { code: 'NoSnap', message: (points[miss].label || 'Point ' + (miss + 1)) + ' is not within 3 km of a usable road in your saved offline roads.' };
  const snaps = cands.map(x => x[0]);
  const build = (legEdges) => {
    const legs = [], coords = [];
    legEdges.forEach((edges, i) => {
      const r = legFromEdges(g, mode, edges, snaps[i].node);
      legs.push(r.leg);
      coords.push(...(i ? r.coords.slice(1) : r.coords));
    });
    return { legs, geometry: { type: 'LineString', coordinates: coords }, distance: legs.reduce((s, l) => s + l.distance, 0), duration: legs.reduce((s, l) => s + l.duration, 0) };
  };
  const first = [];
  for (let i = 0; i < snaps.length - 1; i++) {
    let e = null;
    outer: for (const a of (i === 0 ? cands[0] : [snaps[i]])) {
      for (const b of cands[i + 1]) {
        e = astar(g, mode, a.node, b.node, null);
        if (e) { snaps[i] = a; snaps[i + 1] = b; break outer; }
      }
    }
    if (!e) return { code: 'NoRoute', message: 'Your saved offline roads do not connect ' + (points[i].label || 'stop ' + (i + 1)) + ' to ' + (points[i + 1].label || 'the next stop') + ' for this travel mode.' };
    first.push(e);
  }
  const routes = [build(first)];
  if (alternatives && points.length === 2) {
    const penalty = new Map();
    const used = [new Set(first[0].map(e => e >> 1))];
    for (let round = 0; round < 5 && routes.length < 3; round++) {
      for (const set of used) for (const s of set) penalty.set(s, (penalty.get(s) || 1) * 1.6);
      const e = astar(g, mode, snaps[0].node, snaps[1].node, penalty);
      if (!e) break;
      const r = build([e]);
      if (r.duration > routes[0].duration * 1.6) break;
      const segs = new Set(e.map(x => x >> 1));
      const overlapOk = used.every(set => { let sh = 0, tot = 0; for (const x of e) { const L = g.len[x >> 1]; tot += L; if (set.has(x >> 1)) sh += L; } return tot && sh / tot < 0.75; });
      if (overlapOk) { routes.push(r); used.push(segs); }
    }
  }
  return { code: 'Ok', routes };
}

function create(opts = {}) {
  const root = opts.root;
  const fetchJSON = opts.fetchJSON;
  const retryBaseMs = opts.retryBaseMs == null ? 8000 : opts.retryBaseMs;
  const download_ = opts.downloadFile || downloadFile;
  const extractsDir = path.join(root, '_extracts');      // kept so other areas in the same country need no new download
  const ID_RE = /^[a-z0-9_-]{1,64}$/;
  let graphCache = null;               // { sig, graph }
  let placeCache = null;               // { sig, items }
  const jobs = new Map();              // id -> { state, error }

  function readMeta(id) { try { return JSON.parse(fs.readFileSync(path.join(root, id, 'meta.json'), 'utf8')); } catch (e) { return null; } }
  function list() {
    let ids = [];
    try { ids = fs.readdirSync(root).filter(x => ID_RE.test(x)); } catch (e) { }
    const out = ids.map(id => readMeta(id)).filter(Boolean);
    for (const [id, j] of jobs) if (!out.some(r => r.id === id)) out.push(Object.assign({ id }, j.meta, { state: j.state, error: j.error, note: j.note || '' }));
    return out.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }
  function signature() {
    return list().filter(r => r.state === 'ready').map(r => r.id + ':' + r.createdAt).join('|');
  }
  function loadRegion(id) {
    return JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root, id, 'roads.json.gz'))).toString('utf8'));
  }
  let regionCache = null;              // { sig, regions } with a bounding box per way, for drawing roads on the map
  function regions() {
    const sig = signature();
    if (!sig) return [];
    if (regionCache && regionCache.sig === sig) return regionCache.regions;
    const regs = list().filter(r => r.state === 'ready').map(r => { try { return loadRegion(r.id); } catch (e) { return null; } }).filter(Boolean);
    for (const reg of regs) {
      const sc = reg.v === 1 ? 1e6 : 1e7;
      reg.wb = reg.ways.map(w => { const f = w[5]; let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; for (let i = 0; i < f.length; i += 2) { if (f[i] < a) a = f[i]; if (f[i] > b) b = f[i]; if (f[i + 1] < c) c = f[i + 1]; if (f[i + 1] > d) d = f[i + 1]; } return [a / sc, b / sc, c / sc, d / sc]; });
    }
    regionCache = { sig, regions: regs };
    return regs;
  }
  function graph() {
    const sig = signature();
    if (!sig) return null;
    if (graphCache && graphCache.sig === sig) return graphCache.graph;
    graphCache = { sig, graph: buildGraph(regions()) };
    return graphCache.graph;
  }
  /* Saved roads inside a map view as GeoJSON lines, so offline routes have streets under them. Small roads only show
     when zoomed in; at most `cap` lines. */
  function lines(view, zoom, cap = 12000) {
    const maxCls = zoom >= 15 ? CLASSES.length : zoom >= 13 ? CLS.service : zoom >= 11 ? CLS.unclassified : zoom >= 9 ? CLS.secondary_link + 1 : CLS.primary_link + 1;
    const feats = [];
    let truncated = false;
    for (const reg of regions()) {
      const sc = reg.v === 1 ? 1e6 : 1e7;
      for (let i = 0; i < reg.ways.length; i++) {
        const w = reg.ways[i], bb = reg.wb[i];
        if (w[0] >= maxCls || bb[1] < view.west || bb[0] > view.east || bb[3] < view.south || bb[2] > view.north) continue;
        if (feats.length >= cap) { truncated = true; break; }
        const f = w[5], coords = [];
        for (let k = 0; k < f.length; k += 2) coords.push([f[k] / sc, f[k + 1] / sc]);
        const rank = w[0] <= CLS.trunk_link ? 0 : w[0] <= CLS.secondary_link ? 1 : w[0] <= CLS.living_street ? 2 : 3;
        feats.push({ type: 'Feature', properties: { r: rank, n: w[2] || w[3] || '' }, geometry: { type: 'LineString', coordinates: coords } });
      }
    }
    return { type: 'FeatureCollection', features: feats, truncated };
  }
  function places() {
    const sig = signature();
    if (!sig) return [];
    if (placeCache && placeCache.sig === sig) return placeCache.items;
    const items = [];
    const seen = new Set();
    for (const r of list().filter(x => x.state === 'ready')) {
      let reg; try { reg = loadRegion(r.id); } catch (e) { continue; }
      for (const p of reg.places || []) { const k = p[0] + '|' + p[1]; if (seen.has(k)) continue; seen.add(k); items.push({ label: p[0], sub: p[1] + ' · ' + (r.name || 'offline region'), lon: p[2], lat: p[3], kind: p[1], rank: 0 }); }
      for (const w of reg.ways || []) {
        if (!w[2]) continue;
        const k = w[2] + '|' + r.id; if (seen.has(k)) continue; seen.add(k);
        const flat = w[5], mid = Math.floor(flat.length / 4) * 2;
        const sc = reg.v === 1 ? 1e6 : 1e7;
        items.push({ label: w[2], sub: 'Street · ' + (r.name || 'offline region'), lon: flat[mid] / sc, lat: flat[mid + 1] / sc, kind: 'street', rank: 1 });
      }
    }
    placeCache = { sig, items };
    return items;
  }
  function suggest(q, limit = 8) {
    const low = String(q || '').toLowerCase().trim();
    if (low.length < 2) return [];
    const hits = [];
    for (const it of places()) {
      const i = it.label.toLowerCase().indexOf(low);
      if (i < 0) continue;
      hits.push([(i === 0 ? 0 : 2) + it.rank, it]);
      if (hits.length > 4000) break;
    }
    hits.sort((a, b) => a[0] - b[0] || a[1].label.length - b[1].label.length);
    return hits.slice(0, limit).map(([, it]) => ({ label: it.label, sub: it.sub, lat: it.lat, lon: it.lon, kind: it.kind, offline: true }));
  }
  function coverage(points) {
    const regs = list().filter(r => r.state === 'ready');
    return points.every(p => regs.some(r => p.lat >= r.bbox.south - 0.05 && p.lat <= r.bbox.north + 0.05 && p.lon >= r.bbox.west - 0.05 && p.lon <= r.bbox.east + 0.05));
  }
  function route(mode, points, alternatives) {
    if (!coverage(points)) return { code: 'NoCoverage', message: 'Offline directions need saved roads around every point. Save roads for this area from the Directions panel first.' };
    const g = graph();
    if (!g || !g.n) return { code: 'NoCoverage', message: 'No offline roads are saved yet.' };
    return routeOnGraph(g, mode, points, alternatives);
  }

  /* Download roads for a bbox into data/globe-roads/<id>. Runs in the background; list() shows progress. */
  function download({ id, name, bbox, packId }) {
    const b = bbox && { south: +bbox.south, north: +bbox.north, west: +bbox.west, east: +bbox.east };
    if (!b || ![b.south, b.north, b.west, b.east].every(Number.isFinite) || b.south >= b.north || b.west >= b.east) return { ok: false, error: 'A valid area is needed.' };
    const level = levelFor(b);
    if (!level) return { ok: false, error: 'This area is ' + bboxKm2(b).toLocaleString() + ' km², too big for one road download. Zoom in to a country, state or city and save roads for the view.' };
    for (const j of jobs.values()) if (j.state === 'running') return { ok: false, error: 'A road download is already running. Wait for it to finish.' };
    const rid = String(id || ('roads-' + String(name || 'area').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) + '-' + Date.now().toString(36)));
    if (!ID_RE.test(rid)) return { ok: false, error: 'Invalid id.' };
    const meta = { id: rid, name: String(name || 'Saved area').slice(0, 80), bbox: b, packId: packId || '', level: level.name, km2: level.km2 };
    const job = { state: 'running', error: '', meta };
    jobs.set(rid, job);
    (async () => {
      try {
        const q = overpassQuery(b, level);
        // Public Overpass servers turn requests away when busy (HTTP 429/502/504), so rotate mirrors and back off.
        let j = null, lastErr = null;
        for (let attempt = 0; attempt < OVERPASS_TRIES && !j; attempt++) {
          if (job.cancelled) throw new Error('Cancelled.');
          const host = OVERPASS_HOSTS[attempt % OVERPASS_HOSTS.length];
          job.note = 'Asking ' + new URL(host).hostname + (attempt ? ' (try ' + (attempt + 1) + ' of ' + OVERPASS_TRIES + ')' : '');
          try {
            j = await fetchJSON(host + '?data=' + encodeURIComponent(q), 330000, 400 * 1048576);
            if (!j || !Array.isArray(j.elements)) { lastErr = new Error('Overpass sent no road data'); j = null; }
          } catch (e) { lastErr = e; }
          if (!j && attempt < OVERPASS_TRIES - 1) {
            const waitMs = Math.min(60000, retryBaseMs * 2 ** attempt);
            job.note = 'Overpass is busy (' + String((lastErr && lastErr.message) || lastErr).slice(0, 80) + '). Retrying in ' + Math.round(waitMs / 1000) + ' s';
            await sleep(waitMs);
          }
        }
        if (j && j.remark && /runtime error|timed out|out of memory/i.test(j.remark)) { lastErr = new Error('Overpass: ' + j.remark.slice(0, 160)); j = null; }
        let reg;
        if (j) reg = compactOverpass(j, b, level);
        else {
          try { reg = await fromExtract(b, level, job); }
          catch (e) { throw new Error('Overpass is busy (' + String((lastErr && lastErr.message) || lastErr).slice(0, 80) + ') and the Geofabrik extract failed too: ' + String((e && e.message) || e)); }
        }
        if (!reg.ways.length) throw new Error('No roads found in this area.');
        const dir = path.join(root, rid);
        fs.mkdirSync(dir, { recursive: true });
        const gz = zlib.gzipSync(Buffer.from(JSON.stringify(reg)));
        fs.writeFileSync(path.join(dir, 'roads.json.gz'), gz);
        const done = Object.assign({}, meta, { state: 'ready', ways: reg.ways.length, places: reg.places.length, km: reg.km, bytes: gz.length, createdAt: Date.now() });
        fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(done, null, 1));
        jobs.delete(rid);
      } catch (e) {
        job.state = 'error'; job.error = String((e && e.message) || e);
      }
    })();
    return { ok: true, id: rid, level: level.name, km2: level.km2 };
  }
  /* Roads from an .osm.pbf extract: one already in data/globe-roads/_extracts that covers the area, else the smallest
     Geofabrik extract that does, downloaded once. Any .osm.pbf copied into _extracts is used too. */
  async function fromExtract(b, level, job) {
    fs.mkdirSync(extractsDir, { recursive: true });
    let file = null;
    for (const f of fs.readdirSync(extractsDir).filter(x => /\.osm\.pbf$/i.test(x))) {
      const full = path.join(extractsDir, f), hb = osmPbf.headerBbox(full);
      if (hb && contains(hb, b)) { file = full; job.note = 'Using the saved extract ' + f; break; }
    }
    if (!file) {
      job.note = 'Overpass is busy. Finding a Geofabrik extract for this area';
      const index = await fetchJSON(GEOFABRIK_INDEX, 60000, 32 * 1048576);
      const ex = pickExtract(index, b);
      if (!ex) throw new Error('No Geofabrik extract covers this whole area. Save roads for a smaller area.');
      file = path.join(extractsDir, String(ex.id).replace(/[^A-Za-z0-9_-]+/g, '-') + '.osm.pbf');
      if (!fs.existsSync(file)) {
        await download_(ex.url, file, (got, total) => {
          job.note = 'Downloading ' + ex.name + ' from Geofabrik: ' + Math.round(got / 1048576) + (total ? ' of ' + Math.round(total / 1048576) : '') + ' MB';
        });
      }
    }
    if (job.cancelled) throw new Error('Cancelled.');
    // Small areas read only nodes inside the box; large areas read only the road classes they keep.
    const plan = level.index <= 1 ? 'bbox' : 'class';
    const res = await osmPbf.extractRoadsAsync(file, b, level.classes, { plan, onProgress: (f, label) => { job.note = label + ' from ' + path.basename(file) + ': ' + Math.round(f * 100) + '%'; } });
    return compactPbf(res, b, level);
  }
  function extracts() {
    try {
      return fs.readdirSync(extractsDir).filter(x => /\.osm\.pbf$/i.test(x)).map(f => ({ file: f, bytes: fs.statSync(path.join(extractsDir, f)).size }));
    } catch (e) { return []; }
  }
  function removeExtract(file) {
    const f = String(file || '');
    if (!/^[A-Za-z0-9_.-]+\.osm\.pbf$/.test(f)) return { ok: false, error: 'Invalid file name.' };
    try { fs.rmSync(path.join(extractsDir, f), { force: true }); return { ok: true }; } catch (e) { return { ok: false, error: String(e.message || e) }; }
  }

  function remove(id) {
    const clean = String(id || '');
    if (!ID_RE.test(clean)) return { ok: false, error: 'Invalid id.' };
    const j = jobs.get(clean); if (j) j.cancelled = true;
    jobs.delete(clean);
    try { fs.rmSync(path.join(root, clean), { recursive: true, force: true }); } catch (e) { return { ok: false, error: String(e.message || e) }; }
    graphCache = null; placeCache = null; regionCache = null;
    return { ok: true };
  }

  return { list, download, remove, route, suggest, coverage, extracts, removeExtract, lines, _graph: graph };
}

module.exports = { create, CLASSES, LEVELS, F, _t: { levelFor, bboxKm2, overpassQuery, compactOverpass, compactPbf, pickExtract, geomBbox, pointInGeom, wayFlags, buildGraph, routeOnGraph, snap, turnModifier, parseMaxspeed } };
