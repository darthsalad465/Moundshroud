// Checks for 3D Globe directions: address autocomplete, alternative routes and journey stats (lib/directions.js),
// the offline road network and router (lib/offline-roads.js), and the wiring in server.js, index.html and globe.js.
// No network: every upstream call goes through a fake fetchJSON.
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..');
const D = require(path.join(ROOT, 'lib', 'directions.js'));
const R = require(path.join(ROOT, 'lib', 'offline-roads.js'));

/* A 5 x 5 street grid around (0.01..0.05, 51.01..51.05) as Overpass would send it.
   Row y=3 is one-way eastbound, column x=5 is a toll motorway, and a place node sits in the middle. */
function gridOverpass() {
  const els = [];
  const id = (x, y) => y * 10 + x;
  for (let y = 1; y <= 5; y++) for (let x = 1; x <= 5; x++) els.push({ type: 'node', id: id(x, y), lon: x / 100, lat: 51 + y / 100 });
  let wid = 1000;
  for (let y = 1; y <= 5; y++) {
    const tags = { highway: 'residential', name: 'Row ' + y };
    if (y === 3) tags.oneway = 'yes';
    els.push({ type: 'way', id: wid++, nodes: [1, 2, 3, 4, 5].map(x => id(x, y)), tags });
  }
  for (let x = 1; x <= 5; x++) {
    const tags = x === 5 ? { highway: 'motorway', name: 'Grid Motorway', ref: 'M5', toll: 'yes' } : { highway: 'residential', name: 'Column ' + x };
    if (x === 5) tags.oneway = 'no';
    els.push({ type: 'way', id: wid++, nodes: [1, 2, 3, 4, 5].map(y => id(x, y)), tags });
  }
  els.push({ type: 'way', id: wid++, nodes: [id(1, 1), id(2, 2)], tags: { highway: 'footway' } });
  els.push({ type: 'node', id: 999, lon: 0.03, lat: 51.03, tags: { place: 'village', name: 'Gridham' } });
  return { elements: els };
}
const GRID_BBOX = { south: 51.005, north: 51.055, west: 0.005, east: 0.055 };

function saveRegion(dataDir, id, overpass, bbox, extra) {
  const reg = R._t.compactOverpass(overpass, bbox, R._t.levelFor(bbox));
  const dir = path.join(dataDir, 'globe-roads', id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'roads.json.gz'), zlib.gzipSync(JSON.stringify(reg)));
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(Object.assign({ id, name: 'Grid Town', bbox, state: 'ready', createdAt: 1 }, extra || {})));
  return reg;
}

/* An OSRM-shaped route: depart, 2 km on "A1" at 50 km/h (a British main road), 10 km on the M40 at 100 km/h,
   1 km on a turnpike, arrive. */
function fakeOsrmRoute(dist) {
  const step = (name, ref, d, kmh, type, mod) => ({ name, ref, distance: d, duration: kmh ? d / (kmh / 3.6) : 0, mode: 'driving', maneuver: { type, modifier: mod, location: [0, 51], bearing_after: 90 }, intersections: [] });
  const steps = [step('High Street', '', 500, 30, 'depart', ''), step('', 'A1', 2000, 50, 'turn', 'left'), step('', 'M40', 10000, 100, 'on ramp', 'right'),
    step('New Jersey Turnpike', '', 1000, 90, 'fork', 'slight left'), step('', '', 0, 0, 'arrive', '')];
  const d = dist || steps.reduce((s, x) => s + x.distance, 0);
  return { distance: d, duration: steps.reduce((s, x) => s + x.duration, 0), geometry: { type: 'LineString', coordinates: [[0, 51], [0.1, 51], [0.2, 51.05]] }, legs: [{ steps, distance: d, duration: 0, summary: 'M40' }] };
}

/* A minimal .osm.pbf writer for the fixtures: an OSMHeader block with the area's box, one block of dense nodes and
   one block of ways, zlib-compressed like a real Geofabrik file. */
function pbfVarint(n) { const out = []; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; out.push(b); } while (n); return Buffer.from(out); }
const pbfZig = n => n >= 0 ? n * 2 : -n * 2 - 1;
const pbfKey = (f, wt) => pbfVarint(f * 8 + wt);
const pbfLen = (f, buf) => Buffer.concat([pbfKey(f, 2), pbfVarint(buf.length), buf]);
const pbfInt = (f, n) => Buffer.concat([pbfKey(f, 0), pbfVarint(n)]);
const pbfPacked = (f, nums, signed) => pbfLen(f, Buffer.concat(nums.map(n => pbfVarint(signed ? pbfZig(n) : n))));
function pbfBlob(type, data) {
  const blob = Buffer.concat([pbfInt(2, data.length), pbfLen(3, zlib.deflateSync(data))]);
  const head = Buffer.concat([pbfLen(1, Buffer.from(type)), pbfInt(3, blob.length)]);
  const n = Buffer.alloc(4); n.writeUInt32BE(head.length);
  return Buffer.concat([n, head, blob]);
}
function gridPbf(box) {
  const els = gridOverpass().elements;
  const strings = [''], sid = s => { let i = strings.indexOf(s); if (i < 0) { i = strings.length; strings.push(s); } return i; };
  const nodes = els.filter(e => e.type === 'node').sort((a, b) => a.id - b.id), ways = els.filter(e => e.type === 'way');
  const delta = arr => arr.map((v, i) => i ? v - arr[i - 1] : v);
  const kv = [];
  for (const n of nodes) { for (const [k, v] of Object.entries(n.tags || {})) kv.push(sid(k), sid(v)); kv.push(0); }
  const dense = Buffer.concat([pbfPacked(1, delta(nodes.map(n => n.id)), true), pbfPacked(8, delta(nodes.map(n => Math.round(n.lat * 1e7))), true),
    pbfPacked(9, delta(nodes.map(n => Math.round(n.lon * 1e7))), true), pbfPacked(10, kv, false)]);
  const wayMsgs = ways.map(w => { const t = Object.entries(w.tags); return pbfLen(3, Buffer.concat([pbfInt(1, w.id), pbfPacked(2, t.map(x => sid(x[0])), false), pbfPacked(3, t.map(x => sid(x[1])), false), pbfPacked(8, delta(w.nodes), true)])); });
  const block = (group) => Buffer.concat([pbfLen(1, Buffer.concat(strings.map(x => pbfLen(1, Buffer.from(x))))), pbfLen(2, group), pbfInt(17, 100)]);
  const nodeBlock = block(pbfLen(2, dense)), wayBlock = block(Buffer.concat(wayMsgs));
  const hb = pbfLen(1, Buffer.concat([1, 2, 3, 4].map((f, i) => pbfInt(f, pbfZig(Math.round([box.west, box.east, box.north, box.south][i] * 1e9))))));
  return Buffer.concat([pbfBlob('OSMHeader', hb), pbfBlob('OSMData', nodeBlock), pbfBlob('OSMData', wayBlock)]);
}

async function run(ok) {
  console.log('3D Globe directions: autocomplete, alternatives, journey stats, offline roads');
  const t = D._t, rt = R._t;

  /* parsing and formatting */
  ok('directions: "lat, lon" text is read as coordinates', JSON.stringify(t.parseCoords('51.5034, -0.1276')) === JSON.stringify({ lat: 51.5034, lon: -0.1276 }));
  ok('directions: out-of-range or wordy text is not coordinates', t.parseCoords('91, 10') === null && t.parseCoords('10 Downing St') === null);
  const ph = t.photonItem({ properties: { name: 'White House', housenumber: '1600', street: 'Pennsylvania Avenue Northwest', city: 'Washington', state: 'DC', country: 'United States', postcode: '20500', osm_value: 'government' }, geometry: { coordinates: [-77.03, 38.89] } });
  ok('directions: Photon results get a name plus street, city, postcode and country', ph.label === 'White House' && /1600 Pennsylvania/.test(ph.sub) && /Washington/.test(ph.sub) && /20500/.test(ph.sub) && /United States/.test(ph.sub) && ph.lat === 38.89, JSON.stringify(ph));
  const addr = t.photonItem({ properties: { housenumber: '10', street: 'Downing Street', city: 'London', country: 'United Kingdom' }, geometry: { coordinates: [-0.12, 51.5] } });
  ok('directions: a bare address uses "number street" as its label', addr.label === '10 Downing Street', addr.label);

  const line = [[0, 51], [1, 51], [2, 51]];
  const sm = t.sampleLine(line, 5);
  ok('directions: route sampling keeps both ends and evenly spaced points', sm.pts.length === 3 && sm.pts[0][0] === 0 && Math.abs(sm.pts[2][0] - 2) < 1e-9 && sm.at[0] === 0, JSON.stringify(sm.pts));
  const long = t.sampleLine(Array.from({ length: 500 }, (_, i) => [i / 100, 51]), 100);
  ok('directions: elevation sampling stops at 100 points (Open-Meteo limit)', long.pts.length === 100);
  const es = t.elevationStats([10, 11, 10, 11, 10, 50, 40, 45]);
  ok('directions: climb and descent ignore 1 m noise on flat ground', es.gain === 45 && es.loss === 10 && es.min === 10 && es.max === 50, JSON.stringify(es));

  ok('directions: two points ask OSRM for alternatives', /alternatives=3/.test(t.osrmUrl('drive', [{ lat: 1, lon: 2 }, { lat: 3, lon: 4 }], true)));
  const multi = t.osrmUrl('walk', [{ lat: 1, lon: 2 }, { lat: 2, lon: 2 }, { lat: 3, lon: 4 }], true);
  ok('directions: routes with stops skip alternatives and use the foot profile', !/alternatives/.test(multi) && /routed-foot/.test(multi) && /2\.000000,1\.000000;2\.000000,2\.000000;4\.000000,3\.000000/.test(multi), multi);
  ok('directions: cycling uses the bike profile', /routed-bike/.test(t.osrmUrl('cycle', [{ lat: 1, lon: 2 }, { lat: 3, lon: 4 }])));

  /* journey stats */
  const sum = t.summarizeRoute(fakeOsrmRoute(), 'drive', [{ lat: 51, lon: 0 }, { lat: 51.05, lon: 0.1 }]);
  ok('directions: highway distance counts the M40 and the turnpike, not the 50 km/h A1', sum.stats.highwayM === 11000, 'highwayM ' + sum.stats.highwayM);
  ok('directions: toll distance comes from toll road names', sum.stats.tollM === 1000, 'tollM ' + sum.stats.tollM);
  ok('directions: drive stats include fuel and CO2 estimates', sum.stats.fuelL > 0 && sum.stats.co2Kg > 0 && sum.stats.kcal === undefined);
  ok('directions: average speed and detour against the straight line are worked out', sum.stats.avgKmh > 50 && sum.stats.avgKmh < 100 && sum.stats.detour > 1, JSON.stringify(sum.stats));
  ok('directions: turn-by-turn text reads like directions', sum.steps[0].text === 'Head east on High Street' && sum.steps[1].text === 'Turn left onto A1' && /Take the ramp on the right onto M40/.test(sum.steps[2].text) && /Arrive/.test(sum.steps[4].text), sum.steps.map(s => s.text).join(' / '));
  const walkSum = t.summarizeRoute(fakeOsrmRoute(), 'walk', []);
  ok('directions: walking stats give energy and no fuel', walkSum.stats.kcal > 0 && walkSum.stats.fuelL === undefined);
  const twoLeg = fakeOsrmRoute(); twoLeg.legs = [twoLeg.legs[0], JSON.parse(JSON.stringify(twoLeg.legs[0]))];
  const tl = t.summarizeRoute(twoLeg, 'drive', []);
  ok('directions: a route with a stop marks "Arrive at stop 1" between legs', tl.steps.some(s => s.type === 'waypoint' && /stop 1/.test(s.text)) && tl.legs.length === 2);

  /* service with fake upstreams */
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'oa-dir-test-'));
  try {
    const calls = [];
    const online = D.create({
      dataDir: tmp, retryBaseMs: 1,
      fetchJSON: async (url) => {
        calls.push(url);
        if (/photon/.test(url)) return { features: [{ properties: { name: 'Gridham Hall', city: 'Gridham', country: 'Testland' }, geometry: { coordinates: [0.03, 51.03] } }] };
        if (/routed-car/.test(url)) return { code: 'Ok', routes: [fakeOsrmRoute(), fakeOsrmRoute(14000), fakeOsrmRoute(15000)] };
        if (/open-meteo/.test(url)) { const n = (url.match(/latitude=([^&]+)/)[1].split(',')).length; return { elevation: Array.from({ length: n }, (_, i) => 100 + i) }; }
        throw new Error('unexpected ' + url);
      }
    });
    const sg = await online.suggest('Gridham', { lat: 51, lon: 0 });
    ok('directions: suggestions come from Photon with a location bias', sg.ok && sg.results[0].label === 'Gridham Hall' && /lat=51\.000&lon=0\.000/.test(calls[0]), calls[0]);
    ok('directions: one-letter queries are not sent upstream', (await online.suggest('G')).results.length === 0 && calls.length === 1);
    const coordHit = await online.suggest('51.5, -0.12');
    ok('directions: typed coordinates are offered as a suggestion without a network call', coordHit.results[0].kind === 'coords' && calls.length === 1);
    const rr = await online.route({ mode: 'drive', points: [{ lat: 51, lon: 0, label: 'A' }, { lat: 51.05, lon: 0.2, label: 'B' }] });
    ok('directions: online routing returns 3 alternatives with stats', rr.ok && rr.routes.length === 3 && rr.routes.every(r => r.stats && r.steps.length));
    ok('directions: every route gets an elevation profile and climb', rr.routes.every(r => r.elev && r.elev.gain > 0 && r.elev.profile.length >= 2));
    ok('directions: a start alone is refused', !(await online.route({ mode: 'drive', points: [{ lat: 1, lon: 1 }] })).ok);
    ok('directions: more than 5 stops are refused', !(await online.route({ mode: 'drive', points: Array.from({ length: 8 }, (_, i) => ({ lat: i, lon: i })) })).ok);
    ok('directions: an unknown travel mode falls back to driving', (await online.route({ mode: 'rocket', points: [{ lat: 51, lon: 0 }, { lat: 51.05, lon: 0.2 }] })).mode === 'drive');

    /* offline: no internet, nothing saved */
    const down = D.create({ dataDir: tmp, retryBaseMs: 1, fetchJSON: async () => { throw new Error('getaddrinfo ENOTFOUND'); } });
    const noRoads = await down.route({ mode: 'drive', points: [{ lat: 51.011, lon: 0.011 }, { lat: 51.049, lon: 0.049 }] });
    ok('directions: with no internet and no saved roads the answer says so and asks for a straight line', !noRoads.ok && noRoads.offline && /straight-line/.test(noRoads.error), noRoads.error);
    const offSug = await down.suggest('Lond');
    ok('directions: with no internet, suggestions fall back to the bundled place index', offSug.ok && offSug.offline && offSug.results.some(r => /London/.test(r.label)), JSON.stringify(offSug.results.slice(0, 2)));

    /* offline: saved roads */
    saveRegion(tmp, 'roads-grid', gridOverpass(), GRID_BBOX);
    const regs = down.roadsList().regions;
    ok('directions: saved road regions are listed', regs.length === 1 && regs[0].state === 'ready');
    const off = await down.route({ mode: 'drive', points: [{ lat: 51.011, lon: 0.011, label: 'SW' }, { lat: 51.049, lon: 0.049, label: 'NE' }] });
    ok('directions: with no internet, routing uses the saved roads', off.ok && off.offline && off.routes.length >= 1 && /saved roads/.test(off.note), off.error);
    ok('directions: offline routes carry the same stats and turn list', off.ok && off.routes[0].stats.distanceM > 5000 && off.routes[0].steps.length >= 3 && off.routes[0].elev === null);
    ok('directions: offline routing finds alternatives on a street grid', off.ok && off.routes.length >= 2, off.ok && off.routes.length);
    const offStop = await down.route({ mode: 'walk', points: [{ lat: 51.01, lon: 0.01 }, { lat: 51.03, lon: 0.03 }, { lat: 51.05, lon: 0.05 }] });
    ok('directions: offline routing handles a stop', offStop.ok && offStop.routes.length === 1 && offStop.routes[0].legs.length === 2);
    const offSug2 = await down.suggest('Row 3');
    ok('directions: saved roads add street names to offline suggestions', offSug2.results.some(r => r.label === 'Row 3' && r.offline));
    const offSug3 = await down.suggest('Gridham');
    ok('directions: saved roads add place names to offline suggestions', offSug3.results.some(r => r.label === 'Gridham' && r.kind === 'village'));
    const forced = await online.route({ mode: 'walk', offlineOnly: true, points: [{ lat: 51.01, lon: 0.01 }, { lat: 51.05, lon: 0.05 }] });
    ok('directions: "Offline roads only" skips the online router', forced.ok && forced.offline && !calls.some(u => /routed-foot/.test(u)));
    const outside = await down.route({ mode: 'drive', points: [{ lat: 51.01, lon: 0.01 }, { lat: 40, lon: -74 }] });
    ok('directions: a point outside saved roads gives a clear offline message', !outside.ok && /saved roads around every point/.test(outside.error), outside.error);

    /* router rules on the grid */
    const g = rt.buildGraph([JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(tmp, 'globe-roads', 'roads-grid', 'roads.json.gz'))))]);
    ok('router: the grid has 25 junctions merged across crossing streets', g.n === 25, 'n ' + g.n);
    const west = rt.routeOnGraph(g, 'drive', [{ lat: 51.03, lon: 0.04 }, { lat: 51.03, lon: 0.02 }], false);
    const westSteps = west.ok !== false && west.routes[0].legs[0].steps;
    ok('router: driving never goes the wrong way down the one-way Row 3', west.code === 'Ok' && !westSteps.some(s => s.name === 'Row 3'), westSteps && westSteps.map(s => s.name).join(','));
    const westWalk = rt.routeOnGraph(g, 'walk', [{ lat: 51.03, lon: 0.04 }, { lat: 51.03, lon: 0.02 }], false);
    ok('router: walking may use the one-way Row 3 both ways', westWalk.code === 'Ok' && westWalk.routes[0].legs[0].steps.some(s => s.name === 'Row 3'));
    const bike = rt.routeOnGraph(g, 'cycle', [{ lat: 51.01, lon: 0.05 }, { lat: 51.05, lon: 0.05 }], false);
    ok('router: cycling keeps off the motorway', bike.code === 'Ok' && !bike.routes[0].legs[0].steps.some(s => s.name === 'Grid Motorway'));
    const car = rt.routeOnGraph(g, 'drive', [{ lat: 51.01, lon: 0.05 }, { lat: 51.05, lon: 0.05 }], false);
    const carSteps = car.code === 'Ok' && car.routes[0].legs[0].steps;
    ok('router: driving takes the faster motorway and marks it as toll and highway', carSteps && carSteps.some(s => s.name === 'Grid Motorway' && s.intersections[0].classes.includes('toll') && s.intersections[0].classes.includes('motorway')));
    ok('router: a point far from any road is refused', rt.routeOnGraph(g, 'drive', [{ lat: 52, lon: 1 }, { lat: 51.03, lon: 0.03 }], false).code === 'NoSnap');
    ok('router: turns are named left and right by bearing', rt.turnModifier(90) === 'right' && rt.turnModifier(-90) === 'left' && rt.turnModifier(5) === 'straight' && rt.turnModifier(30) === 'slight right' && rt.turnModifier(178) === 'uturn');

    /* way tags */
    const F = R.F;
    ok('router: oneway, reverse oneway and roundabouts are read from tags', (rt.wayFlags({ oneway: 'yes' }) & F.ONEWAY) && (rt.wayFlags({ oneway: '-1' }) & F.REVERSE) && (rt.wayFlags({ junction: 'roundabout' }) & F.ROUNDABOUT) && (rt.wayFlags({ highway: 'motorway' }) & F.ONEWAY));
    ok('router: private roads are closed to cars, bike and foot bans are read', (rt.wayFlags({ access: 'private' }) & F.NOCAR) && (rt.wayFlags({ bicycle: 'no' }) & F.NOBIKE) && (rt.wayFlags({ foot: 'no' }) & F.NOFOOT) && !(rt.wayFlags({ access: 'private', foot: 'yes' }) & F.NOFOOT));
    ok('router: maxspeed in mph is converted to km/h', rt.parseMaxspeed('30 mph') === 48 && rt.parseMaxspeed('50') === 50 && rt.parseMaxspeed('signals') === 0);

    /* area levels */
    ok('roads: a city-sized area keeps every street and path', rt.levelFor({ south: 53.33, north: 53.36, west: -6.29, east: -6.23 }).name === 'every street and path');
    ok('roads: Ireland-sized areas keep main and local through roads', rt.levelFor({ south: 51.44, north: 55.38, west: -10.4, east: -5.4 }).index === 2);
    ok('roads: a whole-world box is refused as too big', rt.levelFor({ south: -14.7, north: 71.5, west: -180, east: 180 }) === null);
    ok('roads: the Overpass query asks for the level\'s road classes and place names', /way\["highway"~"\^\(motorway\|/.test(rt.overpassQuery(GRID_BBOX, rt.levelFor(GRID_BBOX))) && /node\["place"/.test(rt.overpassQuery(GRID_BBOX, rt.levelFor(GRID_BBOX))));

    /* downloading roads: busy server, then success */
    let tries = 0;
    const dl = D.create({ dataDir: tmp, retryBaseMs: 1, fetchJSON: async (url) => { if (/interpreter/.test(url)) { tries++; if (tries === 1) throw new Error('HTTP 504: at capacity'); return gridOverpass(); } throw new Error('offline'); } });
    const startDl = dl.roadsDownload({ name: 'Grid Two', bbox: GRID_BBOX });
    ok('roads: a download starts and reports its detail level', startDl.ok && startDl.level === 'every street and path', JSON.stringify(startDl));
    ok('roads: a second download waits for the first', !dl.roadsDownload({ name: 'Again', bbox: GRID_BBOX }).ok);
    for (let i = 0; i < 100 && dl.roadsList().regions.some(r => r.state === 'running'); i++) await new Promise(r => setTimeout(r, 20));
    const saved = dl.roadsList().regions.find(r => r.id === startDl.id);
    ok('roads: a busy Overpass server is retried and the roads are saved', saved && saved.state === 'ready' && tries === 2 && saved.ways === 11 && saved.places === 1, JSON.stringify(saved));
    ok('roads: too-big areas are refused before any download', !dl.roadsDownload({ name: 'World', bbox: { south: -60, north: 70, west: -180, east: 180 } }).ok);
    ok('roads: bad region ids are refused on delete', !dl.roadsRemove('../etc').ok);
    ok('roads: deleting a region removes its folder', dl.roadsRemove(startDl.id).ok && !fs.existsSync(path.join(tmp, 'globe-roads', startDl.id)));

    /* .osm.pbf extracts (the Geofabrik fallback) */
    const P = require(path.join(ROOT, 'lib', 'osm-pbf.js'));
    const pbfBox = { south: 50.9, north: 51.2, west: -0.1, east: 0.2 };
    const pbfFile = path.join(tmp, 'grid.osm.pbf');
    fs.writeFileSync(pbfFile, gridPbf(pbfBox));
    const hb = P.headerBbox(pbfFile);
    ok('pbf: the header box of an extract is read', hb && Math.abs(hb.west + 0.1) < 1e-6 && Math.abs(hb.north - 51.2) < 1e-6, JSON.stringify(hb));
    const allCls = R.LEVELS[0].classes;
    const bx = P.extractRoads(pbfFile, GRID_BBOX, allCls, { plan: 'bbox' });
    ok('pbf: the bbox plan reads all 11 grid roads, their names and the place name', bx.ways.length === 11 && bx.ways.some(w => w.tags.name === 'Grid Motorway' && w.tags.toll === 'yes') && bx.places.length === 1 && bx.places[0].name === 'Gridham', JSON.stringify({ w: bx.ways.length, p: bx.places }));
    ok('pbf: coordinates come back in 1e-7 degrees', bx.ways.some(w => w.coords[0] === 0.01 * 1e7 && w.coords[1] === 51.01 * 1e7));
    const half = { south: 51.005, north: 51.055, west: 0.005, east: 0.025 };
    const hx = P.extractRoads(pbfFile, half, allCls, { plan: 'bbox' });
    const row1 = hx.ways.find(w => w.tags.name === 'Row 1');
    ok('pbf: a road crossing the area edge keeps its nodes outside the area', row1 && row1.coords.length === 10 && !hx.ways.some(w => w.tags.name === 'Column 4'), JSON.stringify(row1 && row1.coords.length));
    const cx = P.extractRoads(pbfFile, GRID_BBOX, ['motorway'], { plan: 'class' });
    ok('pbf: the class plan keeps only the wanted road classes', cx.ways.length === 1 && cx.ways[0].tags.ref === 'M5' && cx.places.length === 1);
    const ax = await P.extractRoadsAsync(pbfFile, GRID_BBOX, allCls, { plan: 'bbox' });
    ok('pbf: reading on a worker thread gives the same roads', ax.ways.length === 11);
    const preg = rt.compactPbf(bx, GRID_BBOX, rt.levelFor(GRID_BBOX));
    const pg = rt.buildGraph([preg]);
    ok('pbf: roads from an extract route like roads from Overpass', preg.v === 2 && preg.ways.length === 11 && pg.n > 20);

    /* choosing a Geofabrik extract */
    const sq = (w, s2, e, n) => ({ type: 'Polygon', coordinates: [[[w, s2], [e, s2], [e, n], [w, n], [w, s2]]] });
    const lShape = { type: 'Polygon', coordinates: [[[0, 0], [10, 0], [10, 2], [2, 2], [2, 10], [0, 10], [0, 0]]] };
    ok('pbf: point-in-polygon tells inside from outside an L-shaped outline', rt.pointInGeom(lShape, [1, 5]) && !rt.pointInGeom(lShape, [5, 5]));
    const gIndex = { features: [
      { properties: { id: 'europe', name: 'Europe', urls: { pbf: 'https://download.example/europe.osm.pbf' } }, geometry: sq(-30, 30, 50, 75) },
      { properties: { id: 'europe/grid-land', name: 'Grid Land', urls: { pbf: 'https://download.example/grid-land.osm.pbf' } }, geometry: sq(-0.1, 50.9, 0.2, 51.2) },
      { properties: { id: 'europe/l-land', name: 'L Land', urls: { pbf: 'https://download.example/l.osm.pbf' } }, geometry: { type: 'Polygon', coordinates: [[[-1, 50], [1, 50], [1, 51.02], [-0.5, 51.02], [-0.5, 52], [-1, 52], [-1, 50]]] } },
      { properties: { id: 'no-file', name: 'No file' }, geometry: sq(0, 51, 0.06, 51.06) }] };
    const pick = rt.pickExtract(gIndex, GRID_BBOX);
    ok('pbf: the smallest extract whose outline holds the area is picked', pick && pick.id === 'europe/grid-land', JSON.stringify(pick));
    ok('pbf: no extract is picked for an area outside them all', rt.pickExtract(gIndex, { south: -10, north: -9, west: 100, east: 101 }) === null);

    /* Overpass down: roads come from a downloaded Geofabrik extract, then the saved extract is reused */
    const dlCalls = [];
    const gf = D.create({ dataDir: tmp, retryBaseMs: 1,
      fetchJSON: async (url) => { if (/interpreter/.test(url)) throw new Error('HTTP 504: at capacity'); if (/index-v1\.json/.test(url)) return gIndex; throw new Error('offline'); },
      downloadFile: async (url, dest, onProgress) => { dlCalls.push(url); onProgress(1, 2); fs.writeFileSync(dest, gridPbf(pbfBox)); } });
    const waitJobs = async () => { for (let i = 0; i < 250 && gf.roadsList().regions.some(r => r.state === 'running'); i++) await new Promise(r => setTimeout(r, 20)); };
    const g1 = gf.roadsDownload({ name: 'Grid by extract', bbox: GRID_BBOX });
    await waitJobs();
    const g1r = gf.roadsList().regions.find(r => r.id === g1.id);
    ok('pbf: with Overpass down, roads are saved from the Geofabrik extract', g1r && g1r.state === 'ready' && g1r.ways === 11 && dlCalls.length === 1 && /grid-land/.test(dlCalls[0]), JSON.stringify(g1r));
    const lst = gf.roadsList();
    ok('pbf: the downloaded extract is listed with its size', lst.extracts.length === 1 && lst.extracts[0].file === 'europe-grid-land.osm.pbf' && lst.extracts[0].bytes > 100, JSON.stringify(lst.extracts));
    const g2 = gf.roadsDownload({ name: 'Grid again', bbox: half });
    await waitJobs();
    const g2r = gf.roadsList().regions.find(r => r.id === g2.id);
    ok('pbf: a second area inside the same extract needs no new download', g2r && g2r.state === 'ready' && dlCalls.length === 1, JSON.stringify(g2r));
    const gr = await gf.route({ mode: 'drive', offlineOnly: true, points: [{ lat: 51.01, lon: 0.01 }, { lat: 51.05, lon: 0.05 }] });
    ok('pbf: offline directions run on roads saved from an extract', gr.ok && gr.offline && gr.routes.length >= 1, JSON.stringify(gr).slice(0, 200));

    /* saved roads drawn on the map */
    const near = gf.roadsLines({ s: 51.0, n: 51.06, w: 0.0, e: 0.06, z: 15 });
    ok('lines: zoomed in, every saved road in view comes back as a GeoJSON line', near.type === 'FeatureCollection' && near.features.length >= 11 && near.features.every(f => f.geometry.type === 'LineString' && f.geometry.coordinates.length >= 2), String(near.features.length));
    const far = gf.roadsLines({ s: 51.0, n: 51.06, w: 0.0, e: 0.06, z: 8 });
    ok('lines: zoomed out, only motorways show, ranked 0', far.features.length >= 1 && far.features.every(f => f.properties.r === 0 && f.properties.n === 'Grid Motorway'), JSON.stringify(far.features.map(f => f.properties)));
    ok('lines: a view away from saved roads is empty', gf.roadsLines({ s: 10, n: 11, w: 10, e: 11, z: 15 }).features.length === 0);
    ok('lines: a bad view is refused with an empty collection', gf.roadsLines({ s: 'x', n: 1, w: 1, e: 1, z: 15 }).features.length === 0);
    ok('pbf: bad extract names are refused on delete', !gf.extractRemove('../../server.js').ok && !gf.extractRemove('x.txt').ok);
    ok('pbf: deleting an extract removes the file and keeps the saved roads', gf.extractRemove('europe-grid-land.osm.pbf').ok && gf.roadsList().extracts.length === 0 && gf.roadsList().regions.some(r => r.id === g1.id));
    const miss = await gf.route({ mode: 'drive', offlineOnly: true, points: [{ lat: 10, lon: 10 }, { lat: 10.1, lon: 10.1 }] });
    ok('directions: an offline failure outside saved roads asks for roads to be saved', !miss.ok && miss.needRoads === true, JSON.stringify(miss));
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { }
  }

  /* wiring */
  const rd = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const srv = rd('server.js'), html = rd('web/index.html'), glb = rd('web/js/globe.js'), ui = rd('web/js/globe-directions.js');
  ok('directions: server.js serves suggest, route and the POST-only road routes',
    srv.includes("'/api/globe/suggest'") && srv.includes("url === '/api/globe/route' && req.method === 'POST'") &&
    srv.includes("url === '/api/globe/roads' && req.method === 'GET'") && srv.includes("url === '/api/globe/roads/download' && req.method === 'POST'") &&
    srv.includes("url === '/api/globe/roads/delete' && req.method === 'POST'"));
  ok('directions: a finished offline map region also saves its roads', srv.includes('globeLib.setOnPackDone(') && rd('lib/globe.js').includes('onPackDone(meta)'));
  ok('directions: index.html loads globe-directions.js after globe.js', html.indexOf('/web/js/globe-directions.js') > html.indexOf('/web/js/globe.js'));
  ok('directions: globe.js has the Directions button, attaches the panel, redraws after style changes and yields clicks',
    glb.includes('id="glb-dir-btn"') && glb.includes('A.globeDirections.attach(map') && glb.includes('A.globeDirections.sync()') && glb.includes('A.globeDirections.claimsClick(e)'));
  ok('directions: the panel debounces typing and cancels stale lookups', /setTimeout\(\(\) => fetchSug/.test(ui) && ui.includes('AbortController'));
  ok('directions: the panel escapes every place name it shows', !/innerHTML[^;]*\+ it\.label/.test(ui) && ui.includes('esc(it.label)'));
  ok('directions: server.js serves the road-lines and extract-delete routes', srv.includes("url === '/api/globe/roads/lines'") && srv.includes("url === '/api/globe/roads/extract/delete' && req.method === 'POST'"));
  ok('directions: the panel draws saved roads below the routes and offers to save roads for a trip',
    ui.includes("addSource('gdir-roads'") && ui.includes("map.getLayer('gdir-alt') ? 'gdir-alt'") && ui.includes('/api/globe/roads/lines?') && ui.includes('data-act="savetrip"') && ui.includes('data-extdel'));
  ok('directions: no window.open or external links in the panel', !/window\.open|target="_blank"/.test(ui));
  ok('directions: the user guide mentions Directions', /Directions/.test(rd('web/js/guide.js')) && /offline roads/i.test(rd('web/js/guide.js')));
}

module.exports = run;
