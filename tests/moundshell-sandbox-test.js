/* Comprehensive test suite for MoundShell Sandbox Mode:
   - 3-way scope switcher (App only | Sandbox | Whole PC)
   - Drama PC Sandbox (24+ photos with hidden flags, 6 permanent photo assets, 8 encrypted vaults,
     40+ flags, multi-shell Bash/PS/CMD/Zsh switching, Scramble randomization, zero disk writes)
   - Murder Mystery Sandbox (7 suspects, 20 evidence photos, 4-way contradiction proof, accuse flow,
     +5 bonus Flag Points, Scramble randomization)
   - Hidden Wiki Flag Bazaar (/flag-store + flagbazaar.onion, buying & using forensics tools,
     shell themes, dark-web handles, and Practice Bank $500 cashout) */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const rd = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function makeNode(tag) {
  const n = {
    tagName: String(tag || 'DIV').toUpperCase(),
    id: '', className: '', style: {}, dataset: {}, attrs: {}, children: [],
    textContent: '', value: '', hidden: false,
    _innerHTML: '',
    get innerHTML() { return this._innerHTML; },
    set innerHTML(v) {
      this._innerHTML = String(v || '');
      this.children = [];
      const ids = [...this._innerHTML.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
      for (const id of ids) {
        const c = makeNode('div'); c.id = id; c.parentNode = this;
        const mText = new RegExp('id="' + id + '"[^>]*>([^<]*)<').exec(this._innerHTML);
        if (mText) c.textContent = mText[1];
        this.children.push(c);
      }
      const worlds = [...this._innerHTML.matchAll(/data-sbworld="([^"]+)"/g)].map(m => m[1]);
      for (const w of worlds) {
        const c = makeNode('button'); c.dataset.sbworld = w; c.parentNode = this;
        this.children.push(c);
      }
    },
    classList: {
      _set: new Set(),
      add(c) { this._set.add(c); },
      remove(c) { this._set.delete(c); },
      toggle(c, force) { if (force === undefined) { if (this._set.has(c)) this._set.delete(c); else this._set.add(c); } else if (force) this._set.add(c); else this._set.delete(c); },
      contains(c) { return this._set.has(c); }
    },
    appendChild(c) { c.parentNode = this; this.children.push(c); return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] || ''; },
    addEventListener() { }, removeEventListener() { },
    focus() { }, setSelectionRange() { }, closest() { return null; },
    querySelector(sel) {
      if (sel.startsWith('#')) return this._find(c => c.id === sel.slice(1));
      const d = /\[data-sbworld="([^"]+)"\]/.exec(sel);
      if (d) return this._find(c => c.dataset && c.dataset.sbworld === d[1]);
      const m = /\[data-aeshell="([^"]+)"\]/.exec(sel);
      if (m) return makeNode('button');
      return null;
    },
    querySelectorAll(sel) {
      if (sel === '[data-sbworld]') return this.children.filter(c => c.dataset && c.dataset.sbworld);
      return [];
    },
    _find(pred) {
      for (const c of this.children) {
        if (pred(c)) return c;
        const r = c._find(pred);
        if (r) return r;
      }
      return null;
    }
  };
  return n;
}

async function run(ok) {
  /* 1. Permanent photorealistic photo assets on disk */
  const permFiles = ['rooftop.jpg', 'cctv.jpg', 'yacht.jpg', 'desk.jpg', 'dinner.jpg', 'safe.jpg'];
  const permOk = permFiles.every(f => {
    const p = path.join(ROOT, 'web', 'img', 'sandbox', f);
    return fs.existsSync(p) && fs.statSync(p).size > 50000;
  });
  ok('permanent photo assets: all 6 photorealistic fallback JPGs installed in web/img/sandbox/',
    permOk, permFiles.join(', '));

  /* 2. Boot MoundShell + Sandbox Worlds + Hidden Wiki + Practice Bank in VM */
  const body = makeNode('body');
  const store = new Map();
  const shellWrites = [];
  const bankCredits = [];
  const document = {
    body, readyState: 'complete',
    createElement: tag => makeNode(tag),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() { }, removeEventListener() { }
  };
  const A = {
    toast() { },
    tor: { on: false, vpn: { on: false, cc: '' }, set(v) { this.on = !!v; } },
    cyberBank: { credit(amt, label, kind) { bankCredits.push({ amt, label, kind }); return amt; }, money: n => '$' + Number(n).toFixed(2) }
  };
  const mockFiles = { 'README.md': '# Moundshroud App', 'server.js': 'const PORT = 47231;' };
  const fetch = async (url, opts) => {
    const u = String(url);
    if (u.startsWith('/api/appedit/shell?meta=1')) {
      return { ok: true, status: 200, json: async () => ({ files: Object.entries(mockFiles).map(([rel, text]) => ({ rel, size: text.length, at: 1, text: true })), pcShells: { shells: [] } }) };
    }
    if (u.startsWith('/api/appedit/shellfiles')) return { ok: true, status: 200, json: async () => ({ files: mockFiles }) };
    if (u.startsWith('/api/appedit/shellwrite')) { shellWrites.push(JSON.parse((opts && opts.body) || '{}')); return { ok: true, status: 200, json: async () => ({ saved: [], refused: [] }) }; }
    return { ok: true, status: 200, json: async () => ({}) };
  };

  const ctx = {
    window: {}, globalThis: {}, self: {}, document, A, fetch,
    navigator: { platform: 'Win32', userAgent: 'Mozilla/5.0', hardwareConcurrency: 8, onLine: true, language: 'en-US' },
    screen: { width: 1920, height: 1080 }, innerWidth: 1400, innerHeight: 900,
    addEventListener() { }, removeEventListener() { },
    console, Math, Date, JSON, Array, Object, String, Number, Boolean, RegExp, Error, TypeError, RangeError,
    Map, Set, Promise, Uint8Array, Uint32Array, Int32Array, TextEncoder, URL, URLSearchParams, AbortController,
    parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    atob: s => Buffer.from(s, 'base64').toString('binary'),
    setTimeout: () => 1, clearTimeout() { }, setInterval: () => 1, clearInterval() { },
    MutationObserver: class { observe() { } disconnect() { } },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    sessionStorage: { getItem: () => null, setItem() { }, removeItem() { } }
  };
  ctx.self = ctx.window = ctx.globalThis = ctx;
  vm.createContext(ctx);

  const scripts = [
    'web/js/repo-store.js',
    'web/js/cyber-crack.js',
    'web/js/terminal-unix.js',
    'web/js/terminal-commands-shared.js',
    'web/js/terminal-windows-commands.js',
    'web/js/terminal-complete.js',
    'web/js/terminal-pc-profile.js',
    'web/js/terminal-ops-training.js',
    'web/js/terminal-playground-data.js',
    'web/js/terminal-playground-data2.js',
    'web/js/terminal-playground-data3.js',
    'web/js/terminal-labyrinth-data.js',
    'web/js/terminal-labyrinth-data2.js',
    'web/js/terminal-labyrinth.js',
    'web/js/terminal-puzzles.js',
    'web/js/terminal-pentest.js',
    'web/js/cyber-tor.js',
    'web/js/moundshell-sandbox-store.js',
    'web/js/moundshell-sandbox-media.js',
    'web/js/moundshell-sandbox-drama.js',
    'web/js/moundshell-sandbox-mystery.js',
    'web/js/cyber-hidden-wiki.js',
    'web/js/cyber-web-universe.js',
    'web/js/moundshell-view.js',
    'web/js/moundshell-sandbox-controls.js',
    'web/js/moundshell-notepad.js',
    'web/js/moundshell.js'
  ];
  for (const f of scripts) vm.runInContext(rd(f), ctx, { filename: f });

  ctx.MoundSandboxStore.resetForTest();
  await ctx.AppShell.open();
  const wrapEl = body.children[0];

  ok('MoundShell UI: renders 3-way scope buttons (App only, Sandbox, Whole PC) + Sandbox bar with Scramble & Hidden Wiki Store (and NO top Photos shortcut)',
    !!wrapEl.querySelector('#aeshellscope') &&
    !!wrapEl.querySelector('#aeshellscope-sandbox') &&
    !!wrapEl.querySelector('#aeshellscope-pc') &&
    !!wrapEl.querySelector('#aeshellsandboxbar') &&
    !!wrapEl.querySelector('#aeshellscramble') &&
    !!wrapEl.querySelector('#aeshellstore') &&
    !wrapEl.querySelector('#aeshellphotos'));

  /* 3. Enter Drama PC Sandbox and verify expansiveness, 24 photos, vaults, flags, and zero disk writes */
  await ctx.AppShell.setScope('sandbox');
  const sb1 = ctx.AppShell.sandboxState();
  const d1 = sb1.data;
  const allPhotosHaveFlags = d1.media.length >= 24 && d1.media.every(m => /^FLAG\{[A-Z0-9_]+\}$/.test(m.flag));
  const vaultKeys = Object.keys(d1.vaults);
  ok('Drama PC Sandbox: expansive world loaded with 24+ photos (every photo has a unique FLAG), 8 locked vaults & 40+ total flags',
    sb1.world === 'drama' && Object.keys(d1.files).length >= 60 && allPhotosHaveFlags &&
    vaultKeys.length >= 8 && d1.flags.length >= 40,
    JSON.stringify({ files: Object.keys(d1.files).length, photos: d1.media.length, vaults: vaultKeys.length, flags: d1.flags.length }));

  /* Test commands across Bash, PowerShell, CMD & Zsh inside Sandbox without touching real app disk */
  const sbLs = await ctx.AppShell.exec('ls');
  const sbExif = await ctx.AppShell.exec('exif Pictures/CameraRoll/IMG_4801_rooftop_champagne.jpg');
  const sbOpen = await ctx.AppShell.exec('open Pictures/CameraRoll/IMG_4801_rooftop_champagne.jpg');
  await ctx.AppShell.exec('echo "sandbox-edit" > my_test_file.txt');
  ctx.AppShell.setShell('powershell');
  const sbPsRead = await ctx.AppShell.exec('Get-Content my_test_file.txt');
  ctx.AppShell.setShell('cmd');
  const sbCmdRead = await ctx.AppShell.exec('type my_test_file.txt');
  ctx.AppShell.setShell('zsh');
  const sbZshSw = await ctx.AppShell.exec('sw_vers');
  ctx.AppShell.setShell('bash');
  ok('Drama PC Sandbox multi-shell: Bash, PowerShell, CMD & Zsh all share the Sandbox PC, open/exif work, and ZERO writes touch real app disk',
    sbLs.includes('Pictures') && sbExif.includes('GPS Coords:') && sbOpen.includes('Caption:') &&
    sbPsRead.includes('sandbox-edit') && sbCmdRead.includes('sandbox-edit') && sbZshSw.includes('macOS') &&
    shellWrites.length === 0,
    JSON.stringify({ sbPsRead, sbCmdRead, writes: shellWrites.length }));

  /* Unlock a password-protected vault and redeem flags for Flag Points */
  const firstVault = d1.vaults[vaultKeys[0]];
  const wrongPw = await ctx.AppShell.exec('unlock ' + firstVault.path + ' wrongpass');
  const rightPw = await ctx.AppShell.exec('unlock ' + firstVault.path + ' ' + firstVault.password);
  const fRes1 = await ctx.AppShell.exec('flag ' + d1.media[0].flag);
  const fDup = await ctx.AppShell.exec('flag ' + d1.media[0].flag);
  for (let i = 1; i < 12; i++) await ctx.AppShell.exec('flag ' + d1.media[i].flag);
  ok('Drama PC Vaults & Flags: wrong password rejected, right password decrypts vault, unique flags award +1 pt each and duplicates do not double-pay',
    wrongPw.includes('Wrong password') && rightPw.includes('DECRYPTED:') &&
    fRes1.includes('FLAG ACCEPTED') && fDup.includes('Already redeemed') &&
    ctx.MoundSandboxStore.points() === 12,
    JSON.stringify({ pts: ctx.MoundSandboxStore.points(), fRes1: fRes1.slice(0, 60) }));

  /* Scramble Drama PC multiple times and confirm ZERO flags ever repeat across seeds + xdg-open / start / ii work */
  const xdgOut = await ctx.AppShell.exec('xdg-open Pictures/CameraRoll/IMG_4801_rooftop_champagne.jpg');
  const startOut = await ctx.AppShell.exec('start Pictures/CameraRoll/IMG_4801_rooftop_champagne.jpg');
  const iiOut = await ctx.AppShell.exec('Invoke-Item Pictures/CameraRoll/IMG_4801_rooftop_champagne.jpg');
  const allSeenFlags = new Set(d1.flags.map(f => f.code));
  const beforeSeed = d1.seed;
  let dupFlagCount = 0;
  for (let k = 0; k < 4; k++) {
    ctx.AppShell.scrambleSandbox({ silent: true });
    const dk = ctx.AppShell.sandboxState().data;
    for (const f of dk.flags) {
      if (allSeenFlags.has(f.code)) dupFlagCount++;
      allSeenFlags.add(f.code);
    }
  }
  const d2 = ctx.AppShell.sandboxState().data;
  ok('Drama PC Scramble & Open Commands: xdg-open/start/Invoke-Item open forensics viewer, and 5 seeds produce 200+ flags with ZERO duplicates',
    xdgOut.includes('Photo Forensics Viewer') && startOut.includes('Photo Forensics Viewer') && iiOut.includes('Photo Forensics Viewer') &&
    d2.seed !== beforeSeed && dupFlagCount === 0 && allSeenFlags.size >= 200,
    JSON.stringify({ totalUniqueFlags: allSeenFlags.size, dupFlagCount, s1: beforeSeed, s2: d2.seed }));

  /* 4. Murder Mystery Sandbox: 7 suspects, 20 evidence photos, accusation flow & Scramble */
  ctx.AppShell.setSandboxWorld('mystery', { silent: true });
  const m1 = ctx.AppShell.sandboxState().data;
  const innocent = m1.suspects.find(s => !s.isKiller);
  const killer = m1.killer;
  const caseOut = await ctx.AppShell.exec('case');
  const suspOut = await ctx.AppShell.exec('suspects');
  const wrongAcc = await ctx.AppShell.exec('accuse ' + innocent.last);
  const rightAcc = await ctx.AppShell.exec('accuse ' + killer.name);
  const ptsAfterWin = ctx.MoundSandboxStore.points();
  ctx.AppShell.scrambleSandbox({ silent: true });
  const m2 = ctx.AppShell.sandboxState().data;
  ok('Murder Mystery Sandbox: 7 suspects, 20 evidence photos, rejects innocent accusation with alibi proof, accepts killer for +5 pts & scrambles to a new case',
    m1.suspects.length === 7 && m1.media.length >= 20 &&
    caseOut.includes(m1.victim.name) && suspOut.includes(killer.name) &&
    wrongAcc.includes('NOT THE KILLER') && rightAcc.includes('CASE SOLVED') &&
    ptsAfterWin === 17 && m2.seed !== m1.seed && m2.caseNo !== m1.caseNo,
    JSON.stringify({ suspects: m1.suspects.length, media: m1.media.length, ptsAfterWin, case1: m1.caseNo, case2: m2.caseNo }));

  /* 5. Hidden Wiki Flag Bazaar: spend Flag Points on real tools, themes & Practice Bank cashout */
  const wikiPage = ctx.A.hiddenWiki.site.render('/', '');
  const storePage = ctx.A.hiddenWiki.site.render('/flag-store', '');
  const buyCrack = ctx.A.hiddenWiki.site.render('/flag-store/buy/crack_kit', '');     /* -3 pts (14 left) */
  const buyCase = ctx.A.hiddenWiki.site.render('/flag-store/buy/case_radar', '');     /* -4 pts (10 left) */
  const buyTheme = ctx.A.hiddenWiki.site.render('/flag-store/buy/theme_matrix', '');  /* -3 pts (7 left) */
  const buyBank = ctx.A.hiddenWiki.site.render('/flag-store/buy/bank_500', '');       /* -5 pts (2 left) */

  const mVault = Object.values(m2.vaults)[0];
  const cracked = await ctx.AppShell.exec('crack ' + mVault.path);
  const timelineOut = await ctx.AppShell.exec('timeline');
  const themeOut = await ctx.AppShell.exec('theme matrix');

  ok('Hidden Wiki Flag Bazaar: listed on Hidden Wiki, renders /flag-store, unlocks crack_kit/case_radar/theme_matrix & wires $500 to Practice Bank',
    wikiPage.body.includes('/flag-store') && storePage.body.includes('Flag Bazaar') &&
    buyCrack.body.includes('Transaction Confirmed') && buyCase.body.includes('Transaction Confirmed') &&
    buyTheme.body.includes('Transaction Confirmed') && buyBank.body.includes('Transaction Confirmed') &&
    ctx.MoundSandboxStore.points() === 2 &&
    bankCredits.some(c => c.amt === 500) &&
    cracked.includes('KEY RECOVERED') && cracked.includes('DECRYPTED:') &&
    timelineOut.includes('RECONSTRUCTED CRIME TIMELINE') &&
    themeOut.includes('Phosphor Green Matrix'),
    JSON.stringify({ ptsLeft: ctx.MoundSandboxStore.points(), bankCredits, cracked: cracked.slice(0, 60) }));

  /* 6. Sandbox Difficulty Levels (4 difficulties + Random) for BOTH Drama PC and Murder Mystery */
  const hasDiffSelect = !!wrapEl.querySelector('#aeshelldiff');
  ctx.AppShell.setSandboxWorld('drama', { silent: true });
  const dEasy = ctx.AppShell.setSandboxDifficulty('easy', { silent: true });
  const dHard = ctx.AppShell.setSandboxDifficulty('hard', { silent: true });
  const dExpert = ctx.AppShell.setSandboxDifficulty('expert', { silent: true });
  const dRand = ctx.AppShell.setSandboxDifficulty('random', { silent: true });
  const dCli = await ctx.AppShell.exec('difficulty hard');
  const dramaDiffOk = hasDiffSelect &&
    dEasy.difficulty.id === 'easy' && !!dEasy.files['EASY_INVESTIGATION_GUIDE.txt'] && dEasy.files['System/auth.log'].split('\n').length === 45 &&
    dHard.difficulty.id === 'hard' && Object.values(dHard.vaults)[0].hint.includes('[Hard Mode]') && !!dHard.files['Downloads/corrupted_export_01.tmp'] &&
    dExpert.difficulty.id === 'expert' && Object.values(dExpert.vaults)[0].hint.includes('[REDACTED') && !!dExpert.files['.ssh/.audit_token'] && !dExpert.files['.ssh/.vault_recovery_hint'] && dExpert.files['System/auth.log'].split('\n').length === 420 &&
    dRand.difficulty.isRandom && ['easy', 'normal', 'hard', 'expert'].includes(dRand.difficulty.id) &&
    dCli.includes('Hard');
  ok('Drama PC Difficulties: Easy, Normal, Hard, Expert & Random all scale gameplay, hints, logs & CLI `difficulty` command',
    dramaDiffOk,
    JSON.stringify({ hasDiffSelect, easy: dEasy.difficulty.id, hard: dHard.difficulty.id, expert: dExpert.difficulty.id, rand: dRand.difficulty.id }));

  ctx.AppShell.setSandboxWorld('mystery', { silent: true });
  const mEasy = ctx.AppShell.setSandboxDifficulty('easy', { silent: true });
  const mHard = ctx.AppShell.setSandboxDifficulty('hard', { silent: true });
  const mExpert = ctx.AppShell.setSandboxDifficulty('expert', { silent: true });
  const mRand = ctx.AppShell.setSandboxDifficulty('random', { silent: true });
  const mysteryDiffOk =
    mEasy.difficulty.id === 'easy' && mEasy.files['CASE_BRIEFING.txt'].includes('ROOKIE DETECTIVE CHECKLIST') && mEasy.solveBonus === 5 &&
    mHard.difficulty.id === 'hard' && mHard.files['Security/Keycard_Access.csv'].includes('UNMAPPED') && mHard.files['Security/WiFi_Router_DHCP.csv'].includes('UNKNOWN_CLIENT') && mHard.solveBonus === 7 &&
    mExpert.difficulty.id === 'expert' && Object.values(mExpert.vaults)[0].hint.includes('[REDACTED') && mExpert.files['Security/CCTV_Motion_Index.log'].includes('badge unreadable') && mExpert.solveBonus === 10 &&
    mRand.difficulty.isRandom && ['easy', 'normal', 'hard', 'expert'].includes(mRand.difficulty.id);
  ok('Murder Mystery Difficulties: Easy, Normal, Hard, Expert & Random all scale forensics, anonymized logs, hints & solve bonus',
    mysteryDiffOk,
    JSON.stringify({ easy: mEasy.solveBonus, hard: mHard.solveBonus, expert: mExpert.solveBonus, rand: mRand.difficulty.id }));

  /* 7. Breaching Sandbox world & App/PC change-watch toggles */
  const hasBreachBtn = !!wrapEl.querySelector('[data-sbworld="breach"]');
  const hasWatchBtn = !!wrapEl.querySelector('#aeshellwatch');
  await ctx.AppShell.setScope('app', { silent: true });
  const appBreachBlocked = await ctx.AppShell.exec('breach web');
  const appUpdOff = await ctx.AppShell.exec('updates off');
  const appWatchStateOff = ctx.AppShell.state().watchUpdates.app === false;
  const appUpdOn = await ctx.AppShell.exec('updates on');
  const appWatchStateOn = ctx.AppShell.state().watchUpdates.app === true;
  await ctx.AppShell.setScope('pc', { silent: true });
  const pcBreachBlocked = await ctx.AppShell.exec('targets');
  const pcUpdOff = await ctx.AppShell.exec('updates off');
  const pcWatchStateOff = ctx.AppShell.state().watchUpdates.pc === false;
  ctx.AppShell.setWatchUpdates('pc', true, { silent: true });
  await ctx.AppShell.exec('sandbox breach');
  const sbBreachState = ctx.AppShell.sandboxState();
  const breachReadme = await ctx.AppShell.exec('cat BREACH_README.txt');
  ok('Breaching Sandbox & App/PC Change Toggles: breaching commands blocked in App/PC modes, active in Breaching Sandbox, and App/PC change notices toggle cleanly',
    hasBreachBtn && hasWatchBtn &&
    appBreachBlocked.includes('Breaching Sandbox') && pcBreachBlocked.includes('Breaching Sandbox') &&
    appUpdOff.includes('OFF') && appWatchStateOff && appUpdOn.includes('ON') && appWatchStateOn &&
    pcUpdOff.includes('OFF') && pcWatchStateOff && ctx.AppShell.state().watchUpdates.pc === true &&
    sbBreachState.world === 'breach' && breachReadme.includes('BREACHING SANDBOX'),
    JSON.stringify({ hasBreachBtn, hasWatchBtn, world: sbBreachState.world, appOff: appWatchStateOff, pcOff: pcWatchStateOff }));

  /* Also verify switching back to App only restores the app files cleanly */
  await ctx.AppShell.setScope('app', { silent: true });
  const appLs = await ctx.AppShell.exec('ls');
  ok('MoundShell scope restore: switching back from Sandbox to App only restores app files intact',
    ctx.AppShell.state().scope === 'app' && appLs.includes('server.js') && !appLs.includes('Evidence_Photos'),
    appLs.slice(0, 100));
}

module.exports = run;

if (require.main === module) {
  let pass = 0, fail = 0;
  const ok = (name, cond, detail) => {
    if (cond) { pass++; console.log('  ok   ' + name); }
    else { fail++; console.log('  FAIL ' + name + (detail ? '  ->  ' + detail : '')); }
  };
  run(ok).then(() => {
    console.log('\n' + pass + ' passed, ' + fail + ' failed');
    process.exit(fail ? 1 : 0);
  });
}
