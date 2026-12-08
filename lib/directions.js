// Directions for the 3D World Globe: worldwide address autocomplete, several alternative routes, and journey stats.
// Sources (free, no key): Photon (komoot) for type-ahead addresses, the FOSSGIS OSRM servers at routing.openstreetmap.de
// for car / bike / foot routes with alternatives, and Open-Meteo for elevation along the route.
// Nominatim's usage policy forbids autocomplete, so suggestions fall back to saved offline roads and places plus the bundled
// place index when Photon is unreachable. With no internet, routing runs on the roads saved by lib/offline-roads.js; outside
// saved roads it returns ok:false and the page draws a straight-line estimate instead.
const fs = require('fs');
const path = require('path');
const https = require('https');
const { isSafePublicHttpsUrl } = require('./globe');
const offlineRoads = require('./offline-roads');

const UA = 'MoundshroudOfflineAssistant/1.2 (+https://localhost; desktop-directions)';
const MODES = { drive: 'routed-car', cycle: 'routed-bike', walk: 'routed-foot' };
const MAX_POINTS = 7;            // from + up to 5 stops + to
const ELEV_SAMPLES = 100;        // Open-Meteo takes up to 100 coordinates per request
// Rough per-km figures for the estimate rows (labelled as estimates in the page).
const FUEL_L_PER_100KM = 7.5;
const CO2_KG_PER_KM = 0.17;
const KCAL_PER_KM = { cycle: 28, walk: 55 };

function fetchJSONDefault(urlStr, timeoutMs = 12000, maxBytes = 8 * 1048576) {
  return new Promise((resolve, reject) => {
    if (!isSafePublicHttpsUrl(urlStr)) return reject(new Error('Blocked unsafe upstream URL'));
    const req = https.get(urlStr, { headers: { 'User-Agent': UA, 'Accept': 'application/json' }, timeout: timeoutMs }, res => {
      const chunks = []; let total = 0;
      res.on('data', c => { total += c.length; if (total > maxBytes) { req.destroy(); reject(new Error('Payload too large')); } else chunks.push(c); });
      res.on('end', () => {
        const txt = Buffer.concat(chunks).toString('utf8');
        let j = null; try { j = JSON.parse(txt); } catch (e) { }
        // OSRM answers 400 with a JSON body such as {"code":"NoRoute"}; pass that body on so the page can explain it.
        if (j && (res.statusCode === 200 || (res.statusCode === 400 && j.code))) return resolve(j);
        // Overpass reports errors as an HTML page; keep its "Error: ..." line so the page can show why.
        const m = txt.replace(/<[^>]*>/g, ' ').match(/(Error:[^\n]{0,160}|at capacity[^\n]{0,40})/);
        reject(new Error('HTTP ' + res.statusCode + (m ? ': ' + m[1].trim() : res.statusCode === 200 ? ': not JSON' : '')));
      });
    });
    req.on('timeout', () => { req.destroy(); reject(new Error('Upstream timeout')); });
    req.on('error', reject);
  });
}

/* "38.89, -77.03" or "38.89 -77.03" -> { lat, lon } */
function parseCoords(s) {
  const m = String(s || '').trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = +m[1], lon = +m[2];
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}

/* One Photon feature -> { label, sub, lat, lon, kind } */
function photonItem(f) {
  const p = (f && f.properties) || {};
  const c = (f && f.geometry && f.geometry.coordinates) || [];
  const street = [p.housenumber, p.street].filter(Boolean).join(' ');
  const label = p.name || street || p.city || p.state || p.country || '';
  const subParts = [];
  if (street && street !== label) subParts.push(street);
  for (const k of ['city', 'state', 'country']) if (p[k] && p[k] !== label && !subParts.includes(p[k])) subParts.push(p[k]);
  if (p.postcode) subParts.splice(Math.max(subParts.length - 1, 0), 0, p.postcode);
  return { label: String(label), sub: subParts.join(', '), lat: +c[1], lon: +c[0], kind: String(p.osm_value || p.type || 'place') };
}

function haversineM(a, b) {
  const R = 6371008.8, toR = Math.PI / 180;
  const dLat = (b[1] - a[1]) * toR, dLon = (b[0] - a[0]) * toR;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * toR) * Math.cos(b[1] * toR) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/* Evenly spaced points (by distance) along a [lon,lat] line, at most n. Returns { pts, at } with at = metres from start. */
function sampleLine(coords, n) {
  if (!Array.isArray(coords) || coords.length === 0) return { pts: [], at: [] };
  if (coords.length === 1) return { pts: [coords[0]], at: [0] };
  const cum = [0];
  for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + haversineM(coords[i - 1], coords[i]));
  const total = cum[cum.length - 1];
  const k = Math.max(2, Math.min(n, coords.length));
  const pts = [], at = [];
  let j = 0;
  for (let s = 0; s < k; s++) {
    const d = total * s / (k - 1);
    while (j < cum.length - 2 && cum[j + 1] < d) j++;
    const seg = cum[j + 1] - cum[j] || 1;
    const t = Math.min(1, Math.max(0, (d - cum[j]) / seg));
    pts.push([coords[j][0] + (coords[j + 1][0] - coords[j][0]) * t, coords[j][1] + (coords[j + 1][1] - coords[j][1]) * t]);
    at.push(d);
  }
  return { pts, at };
}

/* Gain/loss with a 2 m dead band so DEM noise on flat ground does not add up to fake climbing. */
function elevationStats(elev) {
  const e = (elev || []).filter(Number.isFinite);
  if (e.length < 2) return null;
  let gain = 0, loss = 0, ref = e[0];
  for (let i = 1; i < e.length; i++) {
    const d = e[i] - ref;
    if (Math.abs(d) >= 2) { if (d > 0) gain += d; else loss -= d; ref = e[i]; }
  }
  return { gain: Math.round(gain), loss: Math.round(loss), min: Math.round(Math.min(...e)), max: Math.round(Math.max(...e)), start: Math.round(e[0]), end: Math.round(e[e.length - 1]) };
}

const HIGHWAY_NAME_RE = /\b(motorway|freeway|expressway|interstate|autobahn|autoroute|autopista|autostrada|turnpike|tollway|parkway|thruway)\b/i;
// Refs like A1 mean a motorway in France or Germany and an ordinary main road in Britain, so a ref only counts as a
// highway when the step was also driven at motorway speed (80 km/h or more).
const HIGHWAY_REF_RE = /^(I[- ]?\d|A ?\d|M ?\d|E ?\d|US[- ]?\d|BAB|AP-?\d|AE-?\d|N ?\d)/i;
const TOLL_NAME_RE = /\b(toll|turnpike|tollway|thruway|péage|peaje|maut|pedágio|pedaggio)\b/i;

function maneuverText(st) {
  const m = st.maneuver || {}, type = m.type || '', mod = m.modifier || '';
  const road = st.name || st.ref || '';
  const onto = road ? ' onto ' + road : '';
  switch (type) {
    case 'depart': return 'Head ' + (bearingWord(m.bearing_after)) + (road ? ' on ' + road : '');
    case 'arrive': return mod && mod !== 'straight' ? 'Arrive at your destination on the ' + mod : 'Arrive at your destination';
    case 'roundabout': case 'rotary': return 'At the roundabout take exit ' + (m.exit || 1) + onto;
    case 'exit roundabout': case 'exit rotary': return 'Exit the roundabout' + onto;
    case 'merge': return 'Merge' + (mod ? ' ' + mod : '') + onto;
    case 'on ramp': return 'Take the ramp' + (mod ? ' on the ' + mod : '') + onto;
    case 'off ramp': return 'Take the exit' + (mod ? ' on the ' + mod : '') + onto;
    case 'fork': return 'Keep ' + (mod || 'straight') + ' at the fork' + onto;
    case 'end of road': return 'At the end of the road turn ' + (mod || 'ahead') + onto;
    case 'continue': case 'new name': return 'Continue' + (mod && mod !== 'straight' ? ' ' + mod : '') + onto;
    case 'notification': return 'Continue' + onto;
    default: return (mod === 'straight' ? 'Go straight' : mod ? 'Turn ' + mod : 'Continue') + onto;
  }
}
function bearingWord(b) {
  if (!Number.isFinite(b)) return 'out';
  return ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round(b / 45) % 8];
}

/* One OSRM route -> the stats and turn list the page shows. */
function summarizeRoute(r, mode, points) {
  const steps = [];
  let highwayM = 0, tollM = 0, ferryM = 0, turns = 0, roundabouts = 0;
  const roadM = new Map();
  const legs = (r.legs || []).map((lg, li) => {
    for (const st of lg.steps || []) {
      const type = (st.maneuver && st.maneuver.type) || '';
      const road = st.name || st.ref || '';
      if (road) roadM.set(road, (roadM.get(road) || 0) + (st.distance || 0));
      if (st.mode === 'ferry') ferryM += st.distance || 0;
      const classes = new Set();
      for (const it of st.intersections || []) for (const c of it.classes || []) classes.add(c);
      const stepKmh = st.duration > 0 ? (st.distance / st.duration) * 3.6 : 0;
      if (classes.has('motorway') || HIGHWAY_NAME_RE.test(st.name || '') || (HIGHWAY_REF_RE.test(st.ref || '') && stepKmh >= 80)) highwayM += st.distance || 0;
      if (classes.has('toll') || TOLL_NAME_RE.test(st.name || '')) tollM += st.distance || 0;
      if (classes.has('ferry') && st.mode !== 'ferry') ferryM += st.distance || 0;
      if (/turn|end of road|fork|on ramp|off ramp|merge/.test(type) && st.maneuver.modifier !== 'straight') turns++;
      if (/roundabout|rotary/.test(type) && !/^exit/.test(type)) roundabouts++;
      if (type === 'arrive' && li < r.legs.length - 1) { steps.push({ text: 'Arrive at stop ' + (li + 1), dist: 0, dur: 0, loc: st.maneuver.location, type: 'waypoint', leg: li }); continue; }
      steps.push({ text: maneuverText(st), dist: Math.round(st.distance || 0), dur: Math.round(st.duration || 0), loc: (st.maneuver && st.maneuver.location) || null, type, mod: (st.maneuver && st.maneuver.modifier) || '', leg: li, mode: st.mode || '' });
    }
    return { distance: Math.round(lg.distance || 0), duration: Math.round(lg.duration || 0), summary: lg.summary || '' };
  });
  const coords = (r.geometry && r.geometry.coordinates) || [];
  let straight = 0;
  for (let i = 1; i < (points || []).length; i++) straight += haversineM([points[i - 1].lon, points[i - 1].lat], [points[i].lon, points[i].lat]);
  const dist = r.distance || 0, dur = r.duration || 0;
  const km = dist / 1000;
  const mainRoads = [...roadM.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name, m]) => ({ name, km: Math.round(m / 100) / 10 }));
  const stats = {
    distanceM: Math.round(dist), durationS: Math.round(dur),
    avgKmh: dur > 0 ? Math.round(km / (dur / 3600) * 10) / 10 : 0,
    straightM: Math.round(straight), detour: straight > 0 ? Math.round(dist / straight * 100) / 100 : null,
    highwayM: Math.round(highwayM), tollM: Math.round(tollM), ferryM: Math.round(ferryM),
    turns, roundabouts, steps: steps.length,
    via: legs.map(l => l.summary).filter(Boolean).join(' · '),
    mainRoads
  };
  if (mode === 'drive') { stats.fuelL = Math.round(km * FUEL_L_PER_100KM / 100 * 10) / 10; stats.co2Kg = Math.round(km * CO2_KG_PER_KM * 10) / 10; }
  else stats.kcal = Math.round(km * (KCAL_PER_KM[mode] || 0));
  return { geometry: coords, legs, steps, stats };
}

function osrmUrl(mode, points, alternatives) {
  const prof = MODES[mode] || MODES.drive;
  const pts = points.map(p => p.lon.toFixed(6) + ',' + p.lat.toFixed(6)).join(';');
  // OSRM only computes alternatives between exactly two points.
  const alt = alternatives && points.length === 2 ? 'alternatives=3&' : '';
  return 'https://routing.openstreetmap.de/' + prof + '/route/v1/driving/' + pts + '?' + alt + 'steps=true&geometries=geojson&overview=full';
}

function create(opts = {}) {
  const fetchJSON = opts.fetchJSON || fetchJSONDefault;
  const isOffline = opts.isOffline || (() => false);
  const indexFile = opts.indexFile || path.join(__dirname, '..', 'web', 'vendor', 'globe', 'data', 'search-index.json');
  const sugCache = new Map();
  let localIdx = null;
  const roads = offlineRoads.create({ root: path.join(opts.dataDir || path.join(__dirname, '..', 'data'), 'globe-roads'), fetchJSON, retryBaseMs: opts.retryBaseMs, downloadFile: opts.downloadFile });
  const mergeOffline = (q) => {
    const out = [], seen = new Set();
    for (const it of roads.suggest(q, 6).concat(localSuggest(q, 8))) { const k = it.label + '|' + it.lat.toFixed(3); if (!seen.has(k)) { seen.add(k); out.push(it); } }
    return out.slice(0, 8);
  };

  function localIndex() {
    if (localIdx) return localIdx;
    try { localIdx = JSON.parse(fs.readFileSync(indexFile, 'utf8')).filter(p => p && p.n && Number.isFinite(p.lat) && Number.isFinite(p.lon)); }
    catch (e) { localIdx = []; }
    return localIdx;
  }
  function localSuggest(q, limit) {
    const low = q.toLowerCase();
    const scored = [];
    for (const p of localIndex()) {
      const n = String(p.n).toLowerCase();
      const i = n.indexOf(low);
      if (i < 0) continue;
      scored.push([(i === 0 ? 0 : 1) + (p.k === 'c' ? 0 : 0.5) - Math.log10((p.pop || 0) + 10) / 20, p]);
    }
    scored.sort((a, b) => a[0] - b[0]);
    return scored.slice(0, limit).map(([, p]) => ({ label: p.n, sub: p.sub || '', lat: p.lat, lon: p.lon, kind: p.k === 'c' ? 'country' : 'city', offline: true }));
  }

  async function suggest(query, near) {
    const q = String(query || '').trim().slice(0, 200);
    if (q.length < 2) return { ok: true, results: [] };
    const c = parseCoords(q);
    if (c) return { ok: true, results: [{ label: c.lat.toFixed(5) + ', ' + c.lon.toFixed(5), sub: 'Coordinates', lat: c.lat, lon: c.lon, kind: 'coords' }] };
    const bias = near && Number.isFinite(near.lat) && Number.isFinite(near.lon) ? '&lat=' + near.lat.toFixed(3) + '&lon=' + near.lon.toFixed(3) : '';
    const key = q.toLowerCase() + bias;
    if (sugCache.has(key)) return { ok: true, results: sugCache.get(key), cached: true };
    if (isOffline()) return { ok: true, results: mergeOffline(q), offline: true };
    try {
      const j = await fetchJSON('https://photon.komoot.io/api/?limit=8&q=' + encodeURIComponent(q) + bias, 8000);
      const seen = new Set();
      const results = ((j && j.features) || []).map(photonItem)
        .filter(it => Number.isFinite(it.lat) && Number.isFinite(it.lon) && it.label)
        .filter(it => { const k = it.label + '|' + it.sub; if (seen.has(k)) return false; seen.add(k); return true; });
      // Streets and places from saved offline roads come last, so a trip planned online also works offline later.
      for (const it of roads.suggest(q, 2)) if (!results.some(r => r.label === it.label && Math.abs(r.lat - it.lat) < 0.01)) results.push(it);
      if (sugCache.size > 400) sugCache.clear();
      sugCache.set(key, results);
      return { ok: true, results };
    } catch (e) {
      return { ok: true, results: mergeOffline(q), offline: true, error: String(e.message || e) };
    }
  }

  async function elevationFor(coords) {
    const { pts, at } = sampleLine(coords, ELEV_SAMPLES);
    if (pts.length < 2) return null;
    const url = 'https://api.open-meteo.com/v1/elevation?latitude=' + pts.map(p => p[1].toFixed(5)).join(',') + '&longitude=' + pts.map(p => p[0].toFixed(5)).join(',');
    const j = await fetchJSON(url, 10000);
    const elev = (j && j.elevation) || [];
    if (elev.length !== pts.length) return null;
    const st = elevationStats(elev);
    if (!st) return null;
    st.profile = elev.map((e, i) => [Math.round(at[i]), Math.round(e)]);
    return st;
  }

  async function route(body) {
    const mode = MODES[body && body.mode] ? body.mode : 'drive';
    const raw = Array.isArray(body && body.points) ? body.points : [];
    const points = raw.map(p => ({ lat: +(p && p.lat), lon: +(p && p.lon), label: String((p && p.label) || '').slice(0, 200) }))
      .filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180);
    if (points.length < 2) return { ok: false, error: 'Pick a start and a destination from the suggestions.' };
    if (points.length > MAX_POINTS) return { ok: false, error: 'At most ' + (MAX_POINTS - 2) + ' stops are supported.' };
    const offlineAnswer = (why) => {
      const o = roads.route(mode, points, true);
      if (o.code !== 'Ok') return { ok: false, offline: true, needRoads: o.code !== 'NoRoute', error: (why ? why + ' ' : '') + o.message + ' Showing straight-line distance instead.' };
      const routes = o.routes.map(r => Object.assign(summarizeRoute(r, mode, points), { elev: null }));
      const note = (points.length > 2 ? 'Routes with stops come back as one best route. ' : '') + 'Offline answer from your saved roads: times are estimates from road types, and elevation needs internet.';
      return { ok: true, offline: true, mode, points, routes, note, source: 'Offline · your saved OpenStreetMap roads' };
    };
    if (body.offlineOnly) return offlineAnswer('');
    if (isOffline()) return offlineAnswer('Moundshroud is in offline mode.');
    let j;
    try { j = await fetchJSON(osrmUrl(mode, points, true), 20000); }
    catch (e) { return offlineAnswer('The routing server could not be reached (' + String(e.message || e) + ').'); }
    if (!j || j.code !== 'Ok' || !Array.isArray(j.routes) || !j.routes.length) {
      const why = j && j.code === 'NoRoute' ? 'No ' + ({ drive: 'driving', cycle: 'cycling', walk: 'walking' })[mode] + ' route connects these places (an ocean or closed border may be in the way).'
        : (j && j.message) || 'The routing server returned no route.';
      return { ok: false, error: why };
    }
    const routes = j.routes.slice(0, 4).map(r => summarizeRoute(r, mode, points));
    // Elevation is a nice-to-have: a failure leaves elev null and the routes still show.
    await Promise.all(routes.map(async r => { try { r.elev = await elevationFor(r.geometry); } catch (e) { r.elev = null; } }));
    const note = points.length > 2 ? 'Routes with stops come back as one best route (the routing server only offers alternatives between two points).' : '';
    return { ok: true, mode, points, routes, note, source: 'OSRM (routing.openstreetmap.de) · elevation Open-Meteo · © OpenStreetMap contributors' };
  }

  return {
    suggest, route,
    roadsList: () => ({ ok: true, regions: roads.list(), extracts: roads.extracts() }),
    roadsLines: (q) => {
      const v = { south: +q.s, north: +q.n, west: +q.w, east: +q.e };
      if (![v.south, v.north, v.west, v.east].every(Number.isFinite)) return { type: 'FeatureCollection', features: [] };
      return roads.lines(v, +q.z || 12);
    },
    extractRemove: (file) => roads.removeExtract(file),
    roadsDownload: (b) => roads.download(b || {}),
    roadsRemove: (id) => roads.remove(id)
  };
}

module.exports = { create, MODES, _t: { parseCoords, photonItem, sampleLine, elevationStats, summarizeRoute, osrmUrl, maneuverText, haversineM } };
