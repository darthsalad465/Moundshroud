// Verifies that App Map navigation does not wait on storage and that refreshes read current files.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setImmediate: tick } = require('node:timers/promises');
const vm = require('node:vm');
const test = require('node:test');
const { create } = require('../lib/appmap');

async function check(ok) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mound-map-'));
  const dataRoot = path.join(root, 'user-data');
  const nested = path.join(dataRoot, 'notes');
  const codeFile = path.join(root, 'web', 'js', 'fixture.js');
  const note = path.join(nested, 'example.txt');
  const server = path.join(root, 'server.js');
  const version = path.join(root, 'VERSION');
  fs.mkdirSync(nested, { recursive: true });
  fs.mkdirSync(path.dirname(codeFile), { recursive: true });
  fs.writeFileSync(codeFile, "// Example feature.\nA.registerTab('fixture', 'Fixture', () => {});\nconst SUBS = [['a', 'First'], ['b', 'Second']];");
  fs.writeFileSync(note, 'hello', 'utf8');
  fs.writeFileSync(server, "// Example routes.\nif (url === '/api/example' && req.method === 'POST') reply();\n");
  fs.writeFileSync(version, 'fixture-version');

  const map = create({ root, dataRoot });
  const readDir = fs.promises.readdir;
  let release, started = 0, settled = false;
  const gate = new Promise(resolve => { release = resolve; });
  fs.promises.readdir = async (...args) => {
    if (args[0] === dataRoot && ++started === 1) await gate;
    return readDir(...args);
  };
  const storage = map.build(47231, { part: 'data' });
  const sharedStorage = map.build(47231, { part: 'data', fresh: true });
  storage.then(() => { settled = true; }, () => { settled = true; });
  try {
    const [summary, code, api] = await Promise.all(['summary', 'code', 'api'].map(part => map.build(47231, { part })));
    ok('App Map: overview and route index arrive while the storage scan is still waiting', started === 1 && !settled &&
      summary.version === 'fixture-version' && summary.fileCount === 2 && summary.endpointCount === 1 && !('data' in summary) &&
      summary.sections[0]?.lists[0]?.items[1]?.label === 'Second' && api.endpoints[0]?.method === 'POST');
    ok('App Map: the index keeps file descriptions and byte sizes', code.files.find(entry => entry.path === 'web/js/fixture.js')?.desc === 'Example feature.' &&
      code.files.find(entry => entry.path === 'web/js/fixture.js')?.bytes === fs.statSync(codeFile).size);
    const preview = await map.build(47231, { part: 'data-preview' });
    ok('App Map: folder names arrive with sizes pending while the full scan runs', preview.data[0]?.name === 'notes' &&
      preview.data[0]?.bytes === null && !settled);

    release();
    const measured = await storage;
    const alsoMeasured = await sharedStorage;
    ok('App Map: concurrent storage loads join one scan and use the configured directory', measured.dataRoot === dataRoot &&
      measured.data[0]?.bytes === 5 && alsoMeasured.data === measured.data && started === 2);
    fs.appendFileSync(note, ' world');
    const cached = await map.build(47231, { part: 'data' });
    const refreshed = await map.build(47231, { part: 'data', fresh: true });
    ok('App Map: storage refresh bypasses a recent measurement', cached.data[0]?.bytes === 5 && refreshed.data[0]?.bytes === 11);
    fs.writeFileSync(version, 'changed-version');
    const freshSummary = await map.build(47231, { part: 'summary', fresh: true });
    ok('App Map: source refresh bypasses the recent index', freshSummary.version === 'changed-version');
  } finally {
    release();
    await Promise.allSettled([storage, sharedStorage]);
    fs.promises.readdir = readDir;
    for (const file of [note, codeFile, server, version]) fs.unlinkSync(file);
    for (const dir of [nested, dataRoot, path.dirname(codeFile), path.join(root, 'web'), root]) fs.rmdirSync(dir);
  }

  const browserScript = fs.readFileSync(path.join(__dirname, '../web/js/appmap.js'), 'utf8');
  let update, finishStatus, finishStorage;
  const requests = [];
  const main = { innerHTML: '', appendChild(box) { this.innerHTML = box.innerHTML; this.box = box; } };
  const panel = { querySelector: name => name === '#ammain' ? main : name === '.am' ? {} : null };
  const app = { registerTab(_id, _title, render) { update = render; }, showTab() { update(); } };
  const status = new Promise(resolve => { finishStatus = resolve; });
  const storageResult = new Promise(resolve => { finishStorage = resolve; });
  vm.runInNewContext(browserScript, {
    A: app, ls: { get: () => 'running', set() {} }, localStorage: { length: 0 },
    document: {
      getElementById: id => id === 'p-map' ? panel : {},
      createElement() {
        const nodes = new Map();
        return { innerHTML: '', querySelector(selector) {
          if (!nodes.has(selector)) nodes.set(selector, {});
          return nodes.get(selector);
        } };
      },
    },
    esc: value => String(value), fetch: url => {
      requests.push(url);
      if (url.endsWith('running')) return status;
      if (url.endsWith('part=data')) return storageResult;
      return Promise.resolve(Response.json({ dataRoot: '/fixture-data', data: [{ name: 'notes', dir: true, bytes: null }], docs: [] }));
    },
  });
  update();
  app.appMap.open('data');
  await tick();
  const showedPending = main.innerHTML.includes('Measuring folders') && main.innerHTML.includes('notes');
  finishStatus(Response.json({ services: [] }));
  finishStorage(Response.json({ data: [{ name: 'notes', dir: true, bytes: 5 }] }));
  await tick();
  ok('App Map: a slow previous section cannot overwrite the current view',
    requests.join() === '/api/appmap?part=running,/api/appmap?part=data-preview,/api/appmap?part=data' &&
    main.innerHTML.includes('/fixture-data') && !main.innerHTML.includes('Running parts'));
  ok('App Map: the storage view fills in folder sizes without a redraw', showedPending &&
    main.box.querySelector('#am-storage-rows').innerHTML.includes('5 B') && main.box.querySelector('#am-storage-status').hidden);
}

module.exports = check;
if (require.main === module) {
  test('App Map endpoints and navigation', () => check((name, value) => assert.ok(value, name)));
}
