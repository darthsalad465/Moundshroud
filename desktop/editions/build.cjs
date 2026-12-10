'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { editions } = require('./catalog.cjs');

const root = path.resolve(__dirname, '../..');
const buildRoot = path.join(root, 'desktop', 'dist', 'editions');
const excluded = [
  /^(?:web\/js\/)?(?:cyber|terminal-|artex|deep-?eye|moundshell|shell-langs|access-exercise)/i,
  /^web\/(?:cyber|terminal-|moundhub|security-review\/|js\/cb-ops\.js$)/i,
  /^web\/(?:code-missions\.css|js\/code-missions\.js|js\/code-mission-player\.js|js\/code-first-steps\.js|js\/code-unit-steps\.js)$/i,
  /^web\/js\/code-unit-paths-[a-z]+\.js$/i,
  /^lib\/(?:artex|deep-?eye|pcshell|realnet|juiceshop|cybertools|sample-lab|terminal)/i,
  /(?:^|\/)(?:\.env|node_modules|profile|runtime)(?:$|[/.])/i,
  /\.(?:exe|dll|zip|pem|key|log|db|gguf|safetensors)$/i
];
const allowedAsset = file => file === 'server.js' || file === 'LICENSE' || file === 'VERSION' ||
  file === 'ocr.ps1' || file === 'pc-volume.ps1' ||
  /^(lib|web|py)\//.test(file) || /^data\/cmudict(?:\.dict|-LICENSE\.txt)$/.test(file);

function git(...args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 ** 2 }).trim();
}

function replace(file, before, after) {
  const source = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  if (!source.includes(before)) throw new Error(`Missing build anchor in ${path.basename(file)}: ${before}`);
  fs.writeFileSync(file, source.replace(before, after));
}

function copy(source, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(source, dest);
}

function extractBaseline(stage, sourceRef) {
  const archive = path.join(stage, 'source.tar');
  const baseline = path.join(stage, 'source');
  fs.mkdirSync(baseline);
  git('archive', '--format=tar', '-o', archive, sourceRef, 'web', 'desktop', 'server.js', 'lib',
    'VERSION', 'LICENSE', 'ocr.ps1', 'pc-volume.ps1', 'py', 'data/cmudict.dict', 'data/cmudict-LICENSE.txt');
  execFileSync('tar', ['-xf', archive, '-C', baseline], { stdio: 'inherit', windowsHide: true });
  fs.unlinkSync(archive);
  return baseline;
}

function stagedCore(baseline, destination) {
  const visit = (directory, prefix = '') => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const rel = prefix + entry.name;
      if (entry.isDirectory() && /^(lib|web|py|data)(?:\/|$)/.test(rel)) {
        visit(path.join(directory, entry.name), rel + '/');
      } else if (entry.isFile() && allowedAsset(rel) && !excluded.some(pattern => pattern.test(rel))) {
        copy(path.join(directory, entry.name), path.join(destination, rel));
      }
    }
  };
  visit(baseline);
  // The shared server has eager imports for these tools. Keep the public editions inert.
  const lib = path.join(destination, 'lib');
  fs.writeFileSync(path.join(lib, 'artex.js'), "module.exports = { PORT: 8787, PROXY_PORT: 8788, installed: () => false, stopAll() {} };\n");
  fs.writeFileSync(path.join(lib, 'cybertools.js'), 'module.exports = {};\n');
  fs.writeFileSync(path.join(lib, 'juiceshop.js'), 'module.exports = { FRAME: 8789, stop() {}, stopAll() {} };\n');
  fs.writeFileSync(path.join(lib, 'deepeye.js'), 'module.exports = { stop() {}, stopAll() {} };\n');
  fs.writeFileSync(path.join(lib, 'pcshell.js'), 'module.exports = { stop() {}, stopAll() {} };\n');
}

function stageCodingMissions(baseline, web) {
  const source = path.join(baseline, 'web', 'js');
  const C = require(path.join(source, 'code-lessons-data.js'));
  const M = require(path.join(source, 'code-missions.js'));
  const unitPath = path.join(source, 'code-unit-steps.js');
  const U = fs.existsSync(unitPath) ? require(unitPath) : null;
  const courses = C.LANGS.map(({ id, n, ic }) => {
    const cards = M.deck(C, id).map(({ id, lang, t, teach, ex }) => ({ id, lang, t, teach, ex }));
    if (cards.length !== 12) throw new Error('Incomplete coding mission deck for ' + n);
    const units = U ? C.unitsOf(id).map(unit => {
      const examples = U.examples(C, unit);
      if (!examples.length) throw new Error('Missing First steps for ' + unit.id);
      return { id: unit.id, n: unit.n, title: unit.t, examples };
    }) : [];
    return { id, n, ic, cards, units };
  });
  for (const file of ['code-missions.js', 'code-mission-player.js', 'code-first-steps.js']) {
    copy(path.join(source, file), path.join(web, 'js', file));
  }
  copy(path.join(baseline, 'web', 'code-missions.css'), path.join(web, 'code-missions.css'));
  copy(path.join(__dirname, 'coding.html'), path.join(web, 'coding.html'));
  copy(path.join(__dirname, 'coding.css'), path.join(web, 'edition-coding.css'));
  copy(path.join(__dirname, 'coding.js'), path.join(web, 'js', 'edition-coding.js'));
  fs.writeFileSync(path.join(web, 'js', 'edition-coding-catalog.js'), 'const EditionCodingCatalog = ' + JSON.stringify(courses) + ';\n');
}

function stageApp(stage, baseline, id, version) {
  const profile = editions[id];
  const project = path.join(stage, id);
  const core = path.join(project, 'app-core');
  const web = path.join(core, 'web');
  fs.mkdirSync(web, { recursive: true });
  copy(path.join(baseline, 'LICENSE'), path.join(project, 'LICENSE'));
  copy(path.join(baseline, 'web', 'moundshroud.ico'), path.join(web, 'moundshroud.ico'));
  copy(path.join(baseline, 'web', 'logo-64.png'), path.join(web, 'logo-64.png'));
  copy(path.join(__dirname, 'catalog.cjs'), path.join(project, 'catalog.cjs'));
  const codingMissions = id === 'cyber' && fs.existsSync(path.join(baseline, 'web', 'js', 'code-missions.js'));
  fs.writeFileSync(path.join(project, 'edition.json'), JSON.stringify({ id, ...profile, codingMissions }));

  if (id === 'cyber') {
    for (const file of ['index.html', 'review.css', 'review.js']) {
      copy(path.join(baseline, 'web', 'security-review', file), path.join(web, 'security-review', file));
    }
    if (codingMissions) stageCodingMissions(baseline, web);
    copy(path.join(__dirname, 'static.cjs'), path.join(project, 'main.js'));
  } else {
    stagedCore(baseline, core);
    let editionSource = `const EDITION = ${JSON.stringify({ id, ...profile })};\n` +
      fs.readFileSync(path.join(__dirname, 'renderer.js'), 'utf8');
    if (id === 'library') {
      editionSource += '\n' + fs.readFileSync(path.join(__dirname, 'library-renderer.js'), 'utf8');
    }
    fs.writeFileSync(path.join(web, 'edition.js'), editionSource);
    copy(path.join(__dirname, 'renderer.css'), path.join(web, 'edition.css'));
    const html = path.join(web, 'index.html');
    let page = fs.readFileSync(html, 'utf8');
    const standaloneOmit = new Set(['os-shell.js', 'onboarding.js', 'updates.js', 'whatsnew.js', 'appedit.js', 'repo-store.js']);
    page = page.replace(/<script\b[^>]*\bsrc="\/web\/([^"]+)"[^>]*><\/script>/g, (full, rel) =>
      fs.existsSync(path.join(web, rel)) && !standaloneOmit.has(path.basename(rel)) ? full : '');
    page = page.replace(/<link\b[^>]*\bhref="\/web\/([^"]+)"[^>]*>/g, (full, rel) =>
      fs.existsSync(path.join(web, rel)) ? full : '');
    page = page.replace('<script defer src="/web/js/core.js"></script>',
      '<script defer src="/web/js/core.js"></script>\n<script defer src="/web/edition.js"></script>');
    page = page.replace('</head>', '<link rel="stylesheet" href="/web/edition.css">\n</head>');
    if (!page.includes('src="/web/edition.js"')) throw new Error('Missing desktop renderer setup');
    fs.writeFileSync(html, page);
    replace(path.join(web, 'js', 'main.js'), 'incoming(); A.guide.firstRun();', '');
    for (const name of ['main.js', 'backend-worker.js', 'worker-requests.js', 'inprocess-bridge.js', 'preload.js', 'splash.html', 'first-run.js']) {
      copy(path.join(baseline, 'desktop', name), path.join(project, name));
    }
    const main = path.join(project, 'main.js');
    replace(main, "const APP_ORIGIN = 'app://moundshroud';",
      "const edition = require('./edition.json');\nconst { permits } = require('./catalog.cjs');\n" +
      "app.setName(edition.name);\napp.setAppUserModelId('org.moundshroud.' + edition.id);\nconst APP_ORIGIN = 'app://moundshroud';");
    replace(main, "if (!app.isPackaged) {\n  app.setPath('userData', path.join(CORE_DIR, 'desktop-profile'));\n}",
      "if (process.env.MOUNDSHROUD_EDITION_PROFILE) app.setPath('userData', process.env.MOUNDSHROUD_EDITION_PROFILE);");
    replace(main, "  : path.resolve(__dirname, '..');", "  : path.join(__dirname, 'app-core');");
    replace(main, "  : path.join(CORE_DIR, 'data');", "  : path.join(app.getPath('userData'), 'data');");
    replace(main, "return forwardToWorker('app', request);",
      "return permits(edition.id, u.pathname) ? forwardToWorker('app', request) : new Response(null, { status: 404 });");
    replace(main, "if (u.host === 'moundshroud-lib') {", "if (edition.id === 'library' && u.host === 'moundshroud-lib') {");
    replace(main, "  if (!START_HIDDEN) createSplash();\n  buildTray();", '');
    replace(main, "    await migrateEdgeDataIfNeeded();", '');
    replace(main, "  registerHotkeys();", '');
    replace(main, "  mainWin.on('close', ev => {\n    if (!quitting) {\n      ev.preventDefault();\n      mainWin.hide();\n    }\n  });", '');
    replace(main, "  createMainWindow(START_HIDDEN);", `  createMainWindow(START_HIDDEN || process.argv.includes('--edition-smoke'));
  if (process.argv.includes('--edition-smoke')) require('./smoke.cjs')(mainWin, edition);`);
    replace(main, "  provisionFirstRun();", '');
    replace(main, "  if (quitting) app.quit();", "  app.quit();");
    if (id === 'library') {
      copy(path.join(__dirname, 'library-setup.cjs'), path.join(project, 'library-setup.cjs'));
      replace(main, 'app.whenReady().then(async () => {', `let libraryEnvironment;
app.whenReady().then(async () => {`);
      replace(main, '    await startBackendWorker();', `    const librarySetup = require('./library-setup.cjs')(CORE_DIR, () => mainWin);
    libraryEnvironment = await librarySetup();
    await startBackendWorker();`);
      replace(main, 'env: Object.assign({}, process.env, {', 'env: Object.assign({}, process.env, libraryEnvironment, {');
      fs.appendFileSync(path.join(project, 'preload.js'), `
contextBridge.exposeInMainWorld('moundshroudLibrarySetup', action =>
  require('electron').ipcRenderer.invoke('edition:library-setup', action));
`);
      replace(path.join(core, 'lib', 'kiwix.js'),
        "proc.on('exit', () => { proc = null; });",
        "proc.on('exit', () => { proc = null; }); proc.on('error', () => { proc = null; });");
    }
    const worker = path.join(project, 'backend-worker.js');
    replace(worker, "try { embedded.startBackground(); } catch (e) { console.error('startBackground error:', e); }", '');
  }

  copy(path.join(__dirname, 'smoke.cjs'), path.join(project, 'smoke.cjs'));
  const stem = 'Moundshroud-' + id.charAt(0).toUpperCase() + id.slice(1);
  fs.writeFileSync(path.join(project, 'package.json'), JSON.stringify({
    name: 'moundshroud-' + id, productName: profile.name, version: version.split('.').slice(0, 3).join('.'),
    description: profile.description, license: 'MIT', author: 'darthsalad465', main: 'main.js'
  }, null, 2) + '\n');
  return { project, stem, profile };
}

async function main() {
  const args = process.argv.slice(2);
  const baselineRef = git('rev-parse', args.find(arg => arg.startsWith('--source='))?.slice(9) || 'HEAD');
  const version = args.find(arg => arg.startsWith('--version='))?.slice(10) || git('show', baselineRef + ':VERSION');
  if (!/^\d+\.\d+\.\d+(?:\.\d+)?$/.test(version)) throw new Error('Use a numeric major.minor.patch[.build] version');
  const channel = args.find(arg => arg.startsWith('--output='))?.slice(9);
  if (channel && !/^[a-z0-9][a-z0-9-]*$/i.test(channel)) throw new Error('Invalid output directory name');
  const output = channel ? path.join(buildRoot, channel) : buildRoot;
  const select = args.filter(arg => !arg.startsWith('--'));
  const ids = select.length ? [...new Set(select)] : Object.keys(editions);
  for (const id of ids) if (!Object.hasOwn(editions, id)) throw new Error('Unknown edition: ' + id);
  const stageOnly = args.includes('--stage');
  const testOnly = args.includes('--test');
  fs.mkdirSync(output, { recursive: true });
  const stage = fs.mkdtempSync(path.join(output, 'build-'));
  console.log('Staging from ' + baselineRef + ' in ' + stage);
  const baseline = extractBaseline(stage, baselineRef);
  const electronDist = path.join(root, 'desktop', 'node_modules', 'electron', 'dist');
  const electronExe = path.join(electronDist, 'electron.exe');
  for (const id of ids) {
    const { project, stem, profile } = stageApp(stage, baseline, id, version);
    if (stageOnly) continue;
    if (testOnly) {
      const result = spawnSync(electronExe, [project, '--edition-smoke'], {
        env: { ...process.env, MOUNDSHROUD_EDITION_PROFILE: path.join(stage, id + '-test-profile') },
        timeout: 90_000, windowsHide: true, stdio: 'inherit'
      });
      if (result.error || result.status !== 0) throw result.error || new Error(profile.name + ' smoke test failed');
      continue;
    }
    const { build, Platform, Arch } = require('electron-builder');
    await build({
      projectDir: project,
      targets: Platform.WINDOWS.createTarget(['nsis'], Arch.x64),
      publish: 'never',
      config: {
        appId: 'org.moundshroud.' + id,
        productName: profile.name,
        buildVersion: version,
        buildNumber: version.split('.')[3] || '0',
        npmRebuild: false,
        electronVersion: require('electron/package.json').version,
        ...(fs.existsSync(electronDist) ? { electronDist } : {}),
        directories: { output: path.join(output, id) },
        files: ['**/*.js', '**/*.cjs', 'package.json', 'edition.json', 'splash.html', 'LICENSE', '!app-core/**'],
        extraResources: [{ from: 'app-core', to: 'app-core' }],
        win: { executableName: stem, icon: path.join(project, 'app-core/web/moundshroud.ico'), signExecutable: false },
        nsis: {
          artifactName: stem + '-Setup-' + version + '.exe',
          oneClick: false, perMachine: false, allowToChangeInstallationDirectory: true, deleteAppDataOnUninstall: false
        }
      }
    });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
