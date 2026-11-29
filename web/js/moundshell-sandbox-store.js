/* MoundShell Sandbox Flag Points & Hidden Wiki Dark-Web Flag Bazaar.
   - Tracks Flag Points earned from Drama PC flags (1 pt each; 2 pts with Zero-Day Master Key)
     and Murder Mystery case solves (+5 bonus pts).
   - Powers the Hidden Wiki Flag Bazaar (/flag-store on The Hidden Wiki & flagbazaar.onion)
     where users spend Flag Points on real MoundShell forensics tools, themes, custom prompt
     badges, Cyber Desktop Practice Bank payouts, and the Zero-Day Master Key. */
(function () {
  const STORE_KEY = 'ms_sandbox_store_v1';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const THEMES = {
    default: { id: 'default', name: 'Moundshroud Classic', cls: '', desc: 'The default midnight terminal palette.' },
    theme_amber: { id: 'theme_amber', name: 'CRT Amber Phosphor', cls: 'ms-theme-amber', desc: 'Warm 1980s monochrome amber phosphor glow.' },
    theme_crimson: { id: 'theme_crimson', name: 'Red Team Crimson', cls: 'ms-theme-crimson', desc: 'Blood-red breach console with obsidian panes.' },
    theme_matrix: { id: 'theme_matrix', name: 'Phosphor Green Matrix', cls: 'ms-theme-matrix', desc: 'High-contrast emerald terminal with phosphor accent.' },
    theme_cyberpunk: { id: 'theme_cyberpunk', name: 'Neon Synthwave', cls: 'ms-theme-cyberpunk', desc: 'Electric magenta & cyan night-city console.' },
    theme_void: { id: 'theme_void', name: 'Void Black', cls: 'ms-theme-void', desc: 'Pure black glass with a cold violet edge — the quiet operator look.' },
    theme_solar: { id: 'theme_solar', name: 'Solar Flare', cls: 'ms-theme-solar', desc: 'Molten orange and gold terminal with a burnt-sun glow.' },
    theme_ice: { id: 'theme_ice', name: 'Arctic Ice', cls: 'ms-theme-ice', desc: 'Pale glacier blue with a frosted cyan prompt.' }
  };

  const BADGES = [
    { id: 'default', label: 'moundshroud@sandbox', desc: 'Standard sandbox identity' },
    { id: 'ghost', label: 'ghost@darknet', desc: 'Hidden Wiki phantom handle' },
    { id: 'detective', label: 'detective@noir', desc: 'Homicide investigator handle' },
    { id: 'shadow', label: 'shadow@0day', desc: 'Zero-day operator handle' },
    { id: 'viper', label: 'viper@root', desc: 'Red-team breach handle' },
    { id: 'oracle', label: 'oracle@hidden', desc: 'Hidden Wiki oracle handle', req: 'handle_elite' },
    { id: 'warden', label: 'warden@darkpool', desc: 'Dark-pool warden handle', req: 'handle_elite' },
    { id: 'phantom', label: 'phantom@null', desc: 'Null-space phantom handle', req: 'handle_elite' }
  ];

  const CATALOG = [
    {
      id: 'uv_lens', kind: 'tool', glyph: '🟣', name: 'UV Blacklight Phosphor Scanner', price: 2,
      cat: 'Forensics Tools',
      blurb: 'Unlocks the 🟣 UV Blacklight mode inside the MoundShell Photo Viewer — bathes any photo in ultraviolet light so camouflaged flags glow neon phosphor right where they hide.',
      how: 'Open any photo with `xdg-open` / `open` and click 🟣 UV Blacklight.'
    },
    {
      id: 'crack_kit', kind: 'tool', glyph: '🗝️', name: 'Vault Password Cracker', price: 3,
      cat: 'Forensics Tools',
      blurb: 'Unlocks `crack <file>` in MoundShell Sandbox — runs a dictionary attack against locked `.enc`, `.vault`, and `.zip.locked` files to recover their password.',
      how: 'Run `crack Documents/secret.vault` in Sandbox mode.'
    },
    {
      id: 'case_radar', kind: 'tool', glyph: '🕵️', name: 'Detective Wiretap & Timeline', price: 4,
      cat: 'Forensics Tools',
      blurb: 'Unlocks `timeline` and `contradictions` in the Murder Mystery Sandbox — automatically cross-references keycards, CCTV timestamps, phone logs, and stated alibis.',
      how: 'Run `timeline` or `contradictions` inside Murder Mystery Sandbox.'
    },
    {
      id: 'gallery_pro', kind: 'tool', glyph: '📸', name: 'Photo Contact Sheet Wall', price: 4,
      cat: 'Forensics Tools',
      blurb: 'Unlocks `gallery` in MoundShell Sandbox — opens a full visual contact sheet of all 20+ photos on the PC with EXIF tags and one-click forensics zoom.',
      how: 'Run `gallery` anywhere in Sandbox mode.'
    },
    {
      id: 'flag_radar', kind: 'tool', glyph: '📡', name: 'Folder Flag Radar', price: 5,
      cat: 'Forensics Tools',
      blurb: 'Unlocks `radar` in MoundShell Sandbox — scans every folder on the Sandbox PC and shows how many unfound flags remain in each directory (without spoiling the codes).',
      how: 'Run `radar` to see hot/warm/clear directories.'
    },
    {
      id: 'autodecode', kind: 'tool', glyph: '⚡', name: 'Auto-Decoder Forensics Pipe', price: 6,
      cat: 'Forensics Tools',
      blurb: 'Unlocks `autodecode <file>` — automatically detects and peels Base64, Hex, ROT13, reversed strings, and multi-layer obfuscated secrets.',
      how: 'Run `autodecode <path>` on any encoded clue.'
    },
    {
      id: 'forensics_pro', kind: 'tool', glyph: '🧰', name: 'Executive Triage Suite', price: 8,
      cat: 'Forensics Tools',
      blurb: 'Unlocks `triage` — runs a full forensic sweep of the Sandbox PC listing every encrypted vault, hidden dotfile, EXIF GPS pin, and suspicious keyword hit.',
      how: 'Run `triage` for an instant forensic map of the PC.'
    },
    {
      id: 'hash_lens', kind: 'tool', glyph: '🧮', name: 'Hash Lens Fingerprinter', price: 7,
      cat: 'Forensics Tools',
      blurb: 'Unlocks `hash <file>` — fingerprints any Sandbox file with SHA-1 and SHA-256 so two copies can be matched, tampering spotted, and a leaked hash identified.',
      how: 'Run `hash Documents/ledger.csv` in Sandbox mode.'
    },
    {
      id: 'vault_sonar', kind: 'tool', glyph: '🔊', name: 'Vault Sonar Sweep', price: 10,
      cat: 'Forensics Tools',
      blurb: 'Unlocks `vaults` — one sweep that lists every locked vault on the Sandbox PC, whether it is already open, and the hint that gets you in.',
      how: 'Run `vaults` anywhere in Sandbox mode.'
    },
    {
      id: 'exif_pro', kind: 'tool', glyph: '📍', name: 'Photo Metadata Atlas', price: 6,
      cat: 'Forensics Tools',
      blurb: 'Unlocks `exifall` — a single table of every photo on the Sandbox PC: camera, capture time, GPS pin and whether its hidden flag has been found yet.',
      how: 'Run `exifall` to map every photo at once.'
    },
    {
      id: 'theme_amber', kind: 'theme', glyph: '🟠', name: 'CRT Amber Phosphor Theme', price: 3,
      cat: 'MoundShell Cosmetics',
      blurb: 'Retro monochrome amber phosphor styling for MoundShell across every mode and shell.',
      how: 'Equip here or run `theme amber` in MoundShell.'
    },
    {
      id: 'theme_crimson', kind: 'theme', glyph: '🔴', name: 'Red Team Crimson Theme', price: 3,
      cat: 'MoundShell Cosmetics',
      blurb: 'Obsidian & crimson red-team operator console theme for MoundShell.',
      how: 'Equip here or run `theme crimson` in MoundShell.'
    },
    {
      id: 'theme_matrix', kind: 'theme', glyph: '🟢', name: 'Phosphor Green Matrix Theme', price: 3,
      cat: 'MoundShell Cosmetics',
      blurb: 'Classic deep-black & bright phosphor-green hacker terminal styling.',
      how: 'Equip here or run `theme matrix` in MoundShell.'
    },
    {
      id: 'theme_cyberpunk', kind: 'theme', glyph: '🟣', name: 'Neon Synthwave Theme', price: 3,
      cat: 'MoundShell Cosmetics',
      blurb: 'Electric magenta, cyan, and ultraviolet glow across MoundShell.',
      how: 'Equip here or run `theme cyberpunk` in MoundShell.'
    },
    {
      id: 'theme_void', kind: 'theme', glyph: '⚫', name: 'Void Black Theme', price: 3,
      cat: 'MoundShell Cosmetics',
      blurb: 'Pure black glass with a cold violet edge — quiet, low-glare, all business.',
      how: 'Equip here or run `theme void` in MoundShell.'
    },
    {
      id: 'theme_solar', kind: 'theme', glyph: '🌞', name: 'Solar Flare Theme', price: 3,
      cat: 'MoundShell Cosmetics',
      blurb: 'Molten orange and gold console with a burnt-sun glow around the window.',
      how: 'Equip here or run `theme solar` in MoundShell.'
    },
    {
      id: 'theme_ice', kind: 'theme', glyph: '❄️', name: 'Arctic Ice Theme', price: 3,
      cat: 'MoundShell Cosmetics',
      blurb: 'Pale glacier blue panes with a frosted cyan prompt and a cold rim light.',
      how: 'Equip here or run `theme ice` in MoundShell.'
    },
    {
      id: 'handle_vip', kind: 'badge', glyph: '🏷️', name: 'Custom Dark-Web Shell Handles', price: 10,
      cat: 'MoundShell Cosmetics',
      blurb: 'Unlocks four elite MoundShell prompt identities: `ghost@darknet`, `detective@noir`, `shadow@0day`, and `viper@root`.',
      how: 'Switch anytime with `badge ghost|detective|shadow|viper|default` or here.'
    },
    {
      id: 'handle_elite', kind: 'badge', glyph: '🕶️', name: 'Elite Dark-Pool Handles', price: 14,
      cat: 'MoundShell Cosmetics',
      blurb: 'Three more prompt identities for the serious operator: `oracle@hidden`, `warden@darkpool` and `phantom@null`.',
      how: 'Switch anytime with `badge oracle|warden|phantom` or here.'
    },
    {
      id: 'bank_1000', kind: 'payout', glyph: '🏦', name: 'Wire $1,000 to Practice Bank', price: 8, repeatable: true, amount: 1000,
      cat: 'Dark-Web Cashout',
      blurb: 'Converts 8 Flag Points into $1,000 in your Cyber Desktop Practice Bank — the best small cash out on the Bazaar.',
      how: 'Credits your Practice Bank immediately — repeatable anytime.'
    },
    {
      id: 'bank_500', kind: 'payout', glyph: '💳', name: 'Wire $500 to Practice Bank', price: 5, repeatable: true, amount: 500,
      cat: 'Dark-Web Cashout',
      blurb: 'Converts 5 Flag Points into $500 deposited straight into your Cyber Desktop Practice Bank (spendable at the Surplus Vault on apps, wallpapers & Shield Pro).',
      how: 'Credits your Practice Bank immediately — repeatable anytime.'
    },
    {
      id: 'bank_2500', kind: 'payout', glyph: '💰', name: 'Wire $2,500 to Practice Bank', price: 20, repeatable: true, amount: 2500,
      cat: 'Dark-Web Cashout',
      blurb: 'High-roller dark-web wire transfer of $2,500 straight into your Cyber Desktop Practice Bank — fast-track Shield Pro and every Surplus Vault unlock.',
      how: 'Credits your Practice Bank immediately — repeatable anytime.'
    },
    {
      id: 'bank_10000', kind: 'payout', glyph: '💰', name: 'Wire $10,000 to Practice Bank', price: 60, repeatable: true, amount: 10000,
      cat: 'Dark-Web Cashout',
      blurb: 'A serious dark-web transfer: $10,000 straight into your Cyber Desktop Practice Bank for 60 Flag Points.',
      how: 'Credits your Practice Bank immediately — repeatable anytime.'
    },
    {
      id: 'bank_25000', kind: 'payout', glyph: '🏛️', name: 'Wire $25,000 to Practice Bank', price: 120, repeatable: true, amount: 25000,
      cat: 'Dark-Web Cashout',
      blurb: '$25,000 for 120 Flag Points — the fastest route to every Surplus Vault unlock in the Cyber Desktop.',
      how: 'Credits your Practice Bank immediately — repeatable anytime.'
    },
    {
      id: 'bank_100000', kind: 'payout', glyph: '💎', name: 'Wire $100,000 to Practice Bank', price: 400, repeatable: true, amount: 100000,
      cat: 'Dark-Web Cashout',
      blurb: 'The whale transfer: $100,000 into your Practice Bank. Only a long, deliberate flag grind gets you here.',
      how: 'Credits your Practice Bank immediately — repeatable anytime.'
    },
    {
      id: 'master_key', kind: 'relic', glyph: '👑', name: 'Zero-Day Master Key', price: 25,
      cat: 'Hidden Wiki Relics',
      blurb: 'The ultimate dark-web artifact: unlocks `masterkey <file>` (instantly opens ANY locked vault without a password), adds a 👑 crown to your prompt, and permanently DOUBLES all future Flag Points (+2 pts/flag)!',
      how: 'Permanent passive +2x Flag Point multiplier & `masterkey` command.'
    },
    {
      id: 'skeleton_key', kind: 'relic', glyph: '🗝️', name: 'The Skeleton Key', price: 300,
      cat: 'Hidden Wiki Relics',
      blurb: 'The final relic of the Flag Bazaar: the key every operator grinds toward. It raises every flag to 4 points each, opens ANY vault with `skeletonkey <file>`, and marks your prompt with a gold 🗝️ — the last thing on the Bazaar, and the hardest to earn.',
      how: 'Permanent 4x Flag Point multiplier, `skeletonkey <file>`, and the gold 📜 title.'
    }
  ];

  const byId = new Map(CATALOG.map(it => [it.id, it]));
  let watchers = [];

  function defaultState() {
    return {
      points: 0,
      totalEarned: 0,
      totalSpent: 0,
      flags: {},       /* key: "world:seed:FLAG{...}" -> timestamp */
      solvedCases: {}, /* key: "seed" -> { killer, at } */
      owned: {},       /* itemId -> count */
      theme: 'default',
      badge: 'default',
      seenSeeds: { drama: [], mystery: [] },
      history: []      /* [{ at, delta, label }] */
    };
  }

  const AI_CACHE_KEY = 'ms_sandbox_ai_v1';
  function readAiCache() {
    try {
      const raw = typeof localStorage !== 'undefined' && localStorage.getItem(AI_CACHE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) { return {}; }
  }
  function getAiStory(world, seed) {
    const bag = readAiCache();
    return bag[String(world) + ':' + String(seed)] || null;
  }
  function setAiStory(world, seed, payload) {
    try {
      if (typeof localStorage === 'undefined') return;
      const bag = readAiCache();
      bag[String(world) + ':' + String(seed)] = Object.assign({ at: Date.now() }, payload);
      const keys = Object.keys(bag);
      if (keys.length > 25) {
        keys.sort((a, b) => (bag[a].at || 0) - (bag[b].at || 0)).slice(0, keys.length - 25).forEach(k => delete bag[k]);
      }
      localStorage.setItem(AI_CACHE_KEY, JSON.stringify(bag));
    } catch (e) { }
  }

  function nextUniqueSeed(world) {
    const w = world === 'mystery' ? 'mystery' : 'drama';
    state.seenSeeds = state.seenSeeds || { drama: [], mystery: [] };
    const seen = new Set(state.seenSeeds[w] || []);
    let cand = 0;
    for (let tries = 0; tries < 50; tries++) {
      cand = Math.floor(100000 + Math.random() * 899999);
      if (!seen.has(cand)) break;
    }
    state.seenSeeds[w] = [...seen, cand].slice(-500);
    save();
    return cand;
  }

  function load() {
    try {
      const raw = typeof localStorage !== 'undefined' && localStorage.getItem(STORE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultState(), parsed || {});
    } catch (e) { return defaultState(); }
  }

  let state = load();

  function save() {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (e) { }
    for (const fn of watchers) { try { fn(getState()); } catch (e) { } }
  }

  function logHistory(delta, label) {
    state.history = state.history || [];
    state.history.unshift({ at: Date.now(), delta, label: String(label || '').slice(0, 120) });
    if (state.history.length > 60) state.history.length = 60;
  }

  /* the flag multiplier: the grinded Skeleton Key beats the Master Key */
  function multiplier() { return owns('skeleton_key') ? 4 : owns('master_key') ? 2 : 1; }

  function getState() {
    return {
      points: state.points || 0,
      totalEarned: state.totalEarned || 0,
      totalSpent: state.totalSpent || 0,
      flagsCount: Object.keys(state.flags || {}).length,
      solvedCount: Object.keys(state.solvedCases || {}).length,
      owned: Object.assign({}, state.owned || {}),
      theme: state.theme || 'default',
      badge: state.badge || 'default',
      multiplier: multiplier(),
      history: (state.history || []).slice(0, 20)
    };
  }

  function owns(id) {
    return !!(state.owned && state.owned[id] > 0);
  }

  function flagKey(world, seed, code) {
    return String(world || 'drama') + ':' + String(seed || 0) + ':' + String(code || '').trim().toUpperCase();
  }

  function foundFlagsFor(world, seed) {
    const prefix = String(world || 'drama') + ':' + String(seed || 0) + ':';
    const out = new Set();
    for (const k of Object.keys(state.flags || {})) {
      if (k.startsWith(prefix)) out.add(k.slice(prefix.length));
    }
    return out;
  }

  function submitFlag(code, world, seed, validFlags) {
    const norm = String(code || '').trim();
    if (!norm) return { ok: false, reason: 'empty', message: 'Usage: flag FLAG{...}' };
    const upper = norm.toUpperCase();
    const list = Array.isArray(validFlags) ? validFlags : [];
    const matched = list.find(f => String(f.code || f).toUpperCase() === upper);
    if (!matched) {
      return { ok: false, reason: 'invalid', message: 'Flag not recognized in this seed. Double-check spelling (including FLAG{...}) or make sure you are in the right sandbox world.' };
    }
    const canon = String(matched.code || matched);
    const key = flagKey(world, seed, canon);
    if (state.flags && state.flags[key]) {
      return { ok: true, already: true, code: canon, points: state.points, message: 'Already redeemed ' + canon + ' on seed #' + seed + '. Balance: ' + state.points + ' pts.' };
    }
    const pts = multiplier();
    state.flags = state.flags || {};
    state.flags[key] = Date.now();
    state.points = (state.points || 0) + pts;
    state.totalEarned = (state.totalEarned || 0) + pts;
    logHistory(pts, 'Flag redeemed: ' + canon + (matched.source ? ' (' + matched.source + ')' : ''));
    save();
    return {
      ok: true, already: false, awarded: pts, code: canon, source: matched.source || '',
      points: state.points,
      message: '🚩 FLAG ACCEPTED! ' + canon + ' (+' + pts + ' pt' + (pts > 1 ? 's' : '') + ') · Balance: ' + state.points + ' pts'
    };
  }

  function awardMysteryWin(seed, killerName, basePoints) {
    const key = String(seed || 0);
    state.solvedCases = state.solvedCases || {};
    if (state.solvedCases[key]) {
      return { ok: true, already: true, awarded: 0, points: state.points };
    }
    const base = Math.max(1, parseInt(basePoints, 10) || 5);
    const pts = base * multiplier();
    state.solvedCases[key] = { killer: String(killerName || ''), at: Date.now() };
    state.points = (state.points || 0) + pts;
    state.totalEarned = (state.totalEarned || 0) + pts;
    logHistory(pts, 'Murder Mystery solved (Seed #' + key + ' · killer: ' + killerName + ')');
    save();
    return { ok: true, already: false, awarded: pts, points: state.points };
  }

  function buy(id) {
    const item = byId.get(String(id || '').toLowerCase());
    if (!item) return { ok: false, reason: 'missing', message: 'Unknown Flag Bazaar item.' };
    if (!item.repeatable && owns(item.id)) {
      return { ok: true, already: true, item, points: state.points, message: 'You already own ' + item.name + '.' };
    }
    if ((state.points || 0) < item.price) {
      const short = item.price - (state.points || 0);
      return { ok: false, reason: 'funds', short, item, points: state.points, message: 'Need ' + short + ' more Flag Point' + (short === 1 ? '' : 's') + ' (cost: ' + item.price + ' pts, balance: ' + (state.points || 0) + ' pts).' };
    }
    state.points -= item.price;
    state.totalSpent = (state.totalSpent || 0) + item.price;
    state.owned = state.owned || {};
    state.owned[item.id] = (state.owned[item.id] || 0) + 1;
    let extraNote = '';
    if (item.kind === 'payout' && item.amount) {
      try {
        if (typeof A !== 'undefined' && A && A.cyberBank && typeof A.cyberBank.credit === 'function') {
          A.cyberBank.credit(item.amount, 'Hidden Wiki Flag Bazaar cashout (' + item.price + ' flag pts)', 'bazaar');
          extraNote = ' $' + item.amount.toLocaleString('en-US') + ' wired directly to your Practice Bank!';
        } else {
          extraNote = ' Practice Bank payout recorded ($' + item.amount.toLocaleString('en-US') + ').';
        }
      } catch (e) { }
    }
    if (item.kind === 'theme') {
      state.theme = item.id;
      extraNote = ' Theme equipped in MoundShell!';
    }
    logHistory(-item.price, 'Purchased: ' + item.name);
    save();
    return { ok: true, already: false, item, points: state.points, message: 'Unlocked ' + item.glyph + ' ' + item.name + '!' + extraNote };
  }

  function equipTheme(name) {
    const raw = String(name || '').trim().toLowerCase();
    const map = {
      default: 'default', classic: 'default', off: 'default', reset: 'default',
      amber: 'theme_amber', theme_amber: 'theme_amber',
      crimson: 'theme_crimson', red: 'theme_crimson', theme_crimson: 'theme_crimson',
      matrix: 'theme_matrix', green: 'theme_matrix', theme_matrix: 'theme_matrix',
      cyberpunk: 'theme_cyberpunk', neon: 'theme_cyberpunk', synth: 'theme_cyberpunk', theme_cyberpunk: 'theme_cyberpunk',
      void: 'theme_void', black: 'theme_void', theme_void: 'theme_void',
      solar: 'theme_solar', flare: 'theme_solar', orange: 'theme_solar', theme_solar: 'theme_solar',
      ice: 'theme_ice', arctic: 'theme_ice', frozen: 'theme_ice', theme_ice: 'theme_ice'
    };
    const id = map[raw];
    if (!id) return { ok: false, message: 'Unknown theme. Choices: default, amber, crimson, matrix, cyberpunk.' };
    if (id !== 'default' && !owns(id)) {
      const it = byId.get(id);
      return { ok: false, message: (it ? it.name : id) + ' is locked (' + (it ? it.price : 3) + ' pts). Buy it on The Hidden Wiki → Flag Bazaar!' };
    }
    state.theme = id;
    save();
    return { ok: true, theme: THEMES[id], message: 'MoundShell theme set to: ' + THEMES[id].name };
  }

  function equipBadge(name) {
    const raw = String(name || '').trim().toLowerCase();
    const found = BADGES.find(b => b.id === raw);
    if (!found) return { ok: false, message: 'Unknown badge. Choices: ' + BADGES.map(b => b.id).join(', ') };
    const req = found.req || 'handle_vip';
    if (found.id !== 'default' && !owns(req)) {
      const pack = byId.get(req);
      return { ok: false, message: (pack ? pack.name : 'That handle pack') + ' is locked (' + (pack ? pack.price : 10) + ' pts). Buy it on The Hidden Wiki → Flag Bazaar!' };
    }
    state.badge = found.id;
    save();
    return { ok: true, badge: found, message: 'MoundShell sandbox handle set to: ' + found.label };
  }

  function activeTheme() { return THEMES[state.theme] || THEMES.default; }
  function activeBadge() { return BADGES.find(b => b.id === state.badge) || BADGES[0]; }

  /* ------------------------------------------------------------------ Hidden Wiki Dark-Web Store HTML renderer */
  function renderStorePage(path, query, basePrefix) {
    const p = String(path || '/').replace(/\/+$/, '') || '/';
    const pre = basePrefix || '/flag-store';
    const q = query instanceof URLSearchParams ? query : new URLSearchParams(String(query || ''));
    let banner = '';

    const buyMatch = /\/buy\/([a-z0-9_]+)$/i.exec(p);
    if (buyMatch) {
      const res = buy(buyMatch[1]);
      banner = '<div class="fb-notice ' + (res.ok ? 'fb-ok' : 'fb-err') + '"><b>' +
        (res.ok ? (res.already ? 'Already Owned' : 'Transaction Confirmed') : 'Insufficient Flag Points') +
        ':</b> ' + esc(res.message) + '</div>';
    }
    const useMatch = /\/use\/([a-z0-9_]+)$/i.exec(p);
    if (useMatch) {
      const res = equipTheme(useMatch[1]);
      banner = '<div class="fb-notice ' + (res.ok ? 'fb-ok' : 'fb-err') + '"><b>Theme:</b> ' + esc(res.message) + '</div>';
    }
    const badgeMatch = /\/badge\/([a-z0-9_]+)$/i.exec(p);
    if (badgeMatch) {
      const res = equipBadge(badgeMatch[1]);
      banner = '<div class="fb-notice ' + (res.ok ? 'fb-ok' : 'fb-err') + '"><b>Handle:</b> ' + esc(res.message) + '</div>';
    }

    const st = getState();
    const filterCat = String(q.get('cat') || '');
    const cats = [...new Set(CATALOG.map(c => c.cat))];
    const items = CATALOG.filter(it => !filterCat || it.cat === filterCat);

    const css =
      '.fb-wrap{font:13.5px/1.55 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;color:#e8edf5;background:#0b0e14;border:1px solid #263042;border-radius:10px;padding:18px 20px;margin:8px 0}' +
      '.fb-top{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;border-bottom:1px solid #232d3f;padding-bottom:14px;margin-bottom:14px}' +
      '.fb-title{font-size:21px;font-weight:800;letter-spacing:-.01em;color:#fff;margin:0}.fb-sub{color:#94a6c0;font-size:12.5px;margin:3px 0 0}' +
      '.fb-bal{display:flex;gap:10px;align-items:center;flex-wrap:wrap}' +
      '.fb-pill{background:#131a26;border:1px solid #2e3c54;border-radius:999px;padding:6px 13px;font-weight:700;font-size:12.5px;color:#ffd166}' +
      '.fb-pill.dim{color:#9ab0ce;font-weight:600}' +
      '.fb-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 14px}' +
      '.fb-tabs a{display:inline-block;padding:5px 11px;border-radius:6px;border:1px solid #29364c;background:#111722;color:#b8c7de;text-decoration:none;font-size:12px;font-weight:600}' +
      '.fb-tabs a.on,.fb-tabs a:hover{background:#1d2a40;border-color:#5ea8ff;color:#fff}' +
      '.fb-notice{padding:10px 13px;border-radius:8px;margin:0 0 14px;font-size:13px}' +
      '.fb-ok{background:#0e261a;border:1px solid #2b8a57;color:#9ef2c2}' +
      '.fb-err{background:#2a1215;border:1px solid #a8323e;color:#ffb4bd}' +
      '.fb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}' +
      '.fb-card{background:#121824;border:1px solid #243044;border-radius:10px;padding:13px 14px;display:flex;flex-direction:column;gap:7px}' +
      '.fb-card.owned{border-color:#2e7d53;background:#101e18}' +
      '.fb-chead{display:flex;align-items:center;justify-content:space-between;gap:8px}' +
      '.fb-cname{font-weight:750;font-size:14.5px;color:#fff}.fb-price{font-family:ui-monospace,monospace;font-weight:700;font-size:12px;padding:2px 8px;border-radius:999px;background:#1f293c;color:#ffd166}' +
      '.fb-cat{font-size:10.5px;text-transform:uppercase;letter-spacing:.08em;color:#7d93b4;font-weight:700}' +
      '.fb-desc{color:#c0cee3;font-size:12.5px;margin:0;flex:1}' +
      '.fb-how{font-size:11.5px;color:#8399b8;background:#0c111a;border:1px solid #1d2738;border-radius:6px;padding:5px 8px;font-family:ui-monospace,monospace}' +
      '.fb-act{display:flex;gap:8px;align-items:center;margin-top:4px;flex-wrap:wrap}' +
      '.fb-btn{display:inline-block;padding:6px 12px;border-radius:7px;font-weight:700;font-size:12px;text-decoration:none;border:1px solid #4c8dff;background:#2563eb;color:#fff!important}' +
      '.fb-btn:hover{background:#1d4ed8}.fb-btn.ghost{background:#182131;border-color:#334561;color:#d6e2f5!important}.fb-btn.done{background:#153827;border-color:#2c8a5a;color:#8ef0bc!important}.fb-btn.dis{opacity:.55;background:#1a2230;border-color:#2c3648;color:#93a3ba!important}' +
      '.fb-sec{margin-top:18px;border-top:1px solid #222c3d;padding-top:14px}' +
      '.fb-hist{width:100%;border-collapse:collapse;font-size:12px}.fb-hist th,.fb-hist td{padding:6px 8px;border-bottom:1px solid #1d2636;text-align:left;color:#c7d4e8}.fb-hist th{color:#7f94b4;font-size:11px;text-transform:uppercase}';

    const cardHtml = it => {
      const has = owns(it.id);
      const afford = st.points >= it.price;
      const equipped = it.kind === 'theme' && st.theme === it.id;
      let actions = '';
      if (it.repeatable) {
        actions = '<a class="fb-btn' + (afford ? '' : ' dis') + '" href="' + pre + '/buy/' + it.id + '">Cash Out · ' + it.price + ' pts</a>' +
          (has ? '<span style="font-size:11.5px;color:#8ef0bc">Used ' + st.owned[it.id] + '×</span>' : '');
      } else if (has) {
        if (it.kind === 'theme') {
          actions = equipped
            ? '<span class="fb-btn done">✓ Equipped</span><a class="fb-btn ghost" href="' + pre + '/use/default">Reset Classic</a>'
            : '<a class="fb-btn" href="' + pre + '/use/' + it.id + '">Equip Theme</a>';
        } else if (it.kind === 'badge') {
          actions = BADGES.map(b =>
            '<a class="fb-btn ' + (st.badge === b.id ? 'done' : 'ghost') + '" href="' + pre + '/badge/' + b.id + '">' + esc(b.id) + '</a>'
          ).join('');
        } else {
          actions = '<span class="fb-btn done">✓ Unlocked</span>';
        }
      } else {
        actions = '<a class="fb-btn' + (afford ? '' : ' dis') + '" href="' + pre + '/buy/' + it.id + '">Unlock · ' + it.price + ' Flag Pt' + (it.price === 1 ? '' : 's') + '</a>';
      }
      return '<div class="fb-card' + (has && !it.repeatable ? ' owned' : '') + '">' +
        '<div class="fb-cat">' + esc(it.cat) + '</div>' +
        '<div class="fb-chead"><span class="fb-cname">' + it.glyph + ' ' + esc(it.name) + '</span><span class="fb-price">🚩 ' + it.price + ' pt' + (it.price === 1 ? '' : 's') + '</span></div>' +
        '<p class="fb-desc">' + esc(it.blurb) + '</p>' +
        '<div class="fb-how">' + esc(it.how) + '</div>' +
        '<div class="fb-act">' + actions + '</div>' +
        '</div>';
    };

    const histRows = st.history.slice(0, 10).map(h =>
      '<tr><td style="color:' + (h.delta >= 0 ? '#6ee7a0' : '#fda4af') + ';font-weight:700">' + (h.delta >= 0 ? '+' + h.delta : h.delta) + ' pts</td><td>' + esc(h.label) + '</td></tr>'
    ).join('');

    return '<style>' + css + '</style><div class="fb-wrap">' +
      '<div class="fb-top">' +
        '<div><h1 class="fb-title">🏴 The Hidden Wiki — Flag Bazaar</h1>' +
        '<p class="fb-sub">Spend Flag Points earned in MoundShell Sandbox (Drama PC flags + Murder Mystery solves) on real shell forensics tools, themes, dark-web handles &amp; Practice Bank payouts.</p></div>' +
        '<div class="fb-bal">' +
          '<span class="fb-pill">🚩 ' + st.points + ' Flag Pt' + (st.points === 1 ? '' : 's') + '</span>' +
          '<span class="fb-pill dim">Flags found: ' + st.flagsCount + '</span>' +
          '<span class="fb-pill dim">Cases solved: ' + st.solvedCount + '</span>' +
          (st.multiplier > 1 ? '<span class="fb-pill">👑 2× Multiplier</span>' : '') +
        '</div>' +
      '</div>' +
      banner +
      '<div class="fb-tabs">' +
        '<a class="' + (!filterCat ? 'on' : '') + '" href="' + pre + '">All Items (' + CATALOG.length + ')</a>' +
        cats.map(c => '<a class="' + (filterCat === c ? 'on' : '') + '" href="' + pre + '?cat=' + encodeURIComponent(c) + '">' + esc(c) + '</a>').join('') +
      '</div>' +
      '<div class="fb-grid">' + items.map(cardHtml).join('') + '</div>' +
      '<div class="fb-sec"><h3 style="margin:0 0 8px;color:#dbe7f9;font-size:14px">How to earn Flag Points</h3>' +
        '<p style="margin:0 0 10px;color:#9bb0ce;font-size:12.5px">Open <b>MoundShell (Ctrl+T)</b> → switch scope to <b>🏝 Sandbox</b>. Explore the <b>Drama PC</b> (every photo &amp; secret vault hides a <code>FLAG{...}</code> — run <code>open &lt;photo&gt;</code>, <code>unlock &lt;file&gt; &lt;pass&gt;</code>, and <code>flag FLAG{...}</code> for <b>+1 pt</b> each!) or crack the <b>Murder Mystery</b> (<code>accuse &lt;suspect&gt;</code> for <b>+5 bonus pts</b>). Hit <b>🎲 Scramble</b> anytime for a brand-new randomized seed &amp; fresh flags!</p>' +
        (histRows ? '<h3 style="margin:12px 0 6px;color:#dbe7f9;font-size:13px">Recent Flag Ledger</h3><table class="fb-hist"><thead><tr><th style="width:90px">Change</th><th>Activity</th></tr></thead><tbody>' + histRows + '</tbody></table>' : '') +
      '</div>' +
    '</div>';
  }

  const api = {
    catalog: () => CATALOG.slice(),
    item: id => byId.get(String(id || '').toLowerCase()) || null,
    themes: () => Object.assign({}, THEMES),
    badges: () => BADGES.slice(),
    state: getState,
    points: () => state.points || 0,
    owns,
    foundFlagsFor,
    submitFlag,
    awardMysteryWin,
    buy,
    equipTheme,
    equipBadge,
    activeTheme,
    activeBadge,
    multiplier,
    nextUniqueSeed,
    getAiStory,
    setAiStory,
    renderStorePage,
    watch: fn => { if (typeof fn === 'function') watchers.push(fn); },
    resetForTest: () => { state = defaultState(); save(); }
  };

  if (typeof window !== 'undefined') window.MoundSandboxStore = api;
  if (typeof A !== 'undefined' && A) A.flagStore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
