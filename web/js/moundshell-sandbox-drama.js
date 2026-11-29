/* MoundShell Sandbox World 1: Expansive "Drama PC" (Seeded & Scramblable).
   Generates a massive, extraordinarily juicy personal + executive PC with:
   - 100+ interconnected files across 24 realistic folders
   - 24 unique viewable photographs & screenshots (EVERY photo hides its own FLAG{...})
   - 8 password-protected encrypted vaults (.vault / .enc / .zip.locked) with solvable trails
   - 40+ total redeemable flags per seed (1 Flag Point each; 2 pts with Zero-Day Master Key)
   - Deterministic seeded PRNG so clicking "Scramble" creates an entirely fresh drama world! */
(function () {
  function mulberry32(a) {
    return function () {
      let t = a += 0x6D2B79F5;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function toBase64(str) {
    try {
      if (typeof Buffer !== 'undefined') return Buffer.from(str, 'utf8').toString('base64');
      return btoa(unescape(encodeURIComponent(str)));
    } catch (e) { return str; }
  }
  function toHex(str) {
    return Array.from(String(str)).map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).join(' ');
  }
  function rot13(str) {
    return String(str).replace(/[a-zA-Z]/g, c => {
      const b = c <= 'Z' ? 65 : 97;
      return String.fromCharCode(((c.charCodeAt(0) - b + 13) % 26) + b);
    });
  }

  const OWNERS = [
    ['Jordan Vance', 'jvance'], ['Devon Sterling', 'dsterling'], ['Blake Mercer', 'bmercer'],
    ['Morgan Hale', 'mhale'], ['Taylor Ashford', 'tashford'], ['Cameron Brooks', 'cbrooks'],
    ['Reese Holloway', 'rholloway'], ['Quinn Kensington', 'qkensington']
  ];
  const SPOUSES = ['Elena', 'Victoria', 'Marcus', 'Claire', 'Nathaniel', 'Sophia', 'Julian', 'Lauren'];
  const LOVERS = ['Sienna Cross', 'Damian Reyes', 'Chloe Sinclair', 'Adrian Cole', 'Nadia Voss', 'Lucas Thorne', 'Giselle Monroe', 'Theo Bennett'];
  const CFOS = ['Arthur Pendelton', 'Evelyn Frost', 'Victor Caldwell', 'Diane Prescott', 'Gregory Shaw', 'Meredith Kane'];
  const INTERNS = ['Maya Lin', 'Samir Patel', 'Owen Park', 'Zoe Alvarez', 'Liam O\'Connor', 'Priya Nair'];
  const BESTIES = ['Tessa', 'Rory', 'Jules', 'Milo', 'Harper', 'Devon B.'];
  const PI_NAMES = ['H. Kowalski PI', 'R. Marlowe Investigations', 'S. Delgado Private Eye', 'D. Vance-Cole Forensics'];
  const HOA_PRES = ['Brenda Hawthorne (HOA Pres)', 'Carol Whitmore (HOA Board)', 'Keith Abernathy (HOA Chair)', 'Linda Crump (HOA VP)'];
  const COMPANIES = ['Aegis Capital Partners', 'Vespera BioTech', 'Meridian Apex Group', 'Obsidian Cloud Corp', 'Solstice Ventures', 'Helios Logistics'];
  const CITIES = [
    { city: 'Miami', code: 'MIA', hotel: 'The Sovereign Grand', gps: '25.7617° N, 80.1918° W' },
    { city: 'Nassau', code: 'NAS', hotel: 'Coral Spire Resort', gps: '25.0443° N, 77.3504° W' },
    { city: 'Aspen', code: 'ASE', hotel: 'Silverpine Chalet', gps: '39.1911° N, 106.8175° W' },
    { city: 'Las Vegas', code: 'LAS', hotel: 'Bellagio Sky Villas', gps: '36.1126° N, 115.1767° W' },
    { city: 'Monte Carlo', code: 'MCM', hotel: 'Hôtel de l\'Étoile', gps: '43.7384° N, 7.4246° E' },
    { city: 'St. Barts', code: 'SBH', hotel: 'Eden Cove Marina', gps: '17.9000° N, 62.8333° W' }
  ];
  const ALIBI_CITIES = ['Chicago', 'Cleveland', 'Des Moines', 'Pittsburgh', 'Detroit', 'Indianapolis'];
  const CRYPTO_COINS = ['MOONPEARL ($MPRL)', 'AURAFI ($AURA)', 'TITANX ($TTX)', 'VELVETCOIN ($VLVT)', 'NOVAEDGE ($NVE)'];
  const YACHTS = ['S/Y OFFSHORE ALIBI', 'M/Y TAX DEDUCTION', 'S/Y SILENT PARTNER', 'M/Y SECOND CHANCE', 'M/Y NO COMMENT'];
  const PASS_WORDS = ['velvet', 'cayman', 'rooftop', 'midnight', 'burner', 'champagne', 'alibi', 'obsidian', 'phantom', 'scarlet', 'whisper', 'amber', 'caviar', 'diamond', 'mirage', 'eclipse'];

  const DIFFICULTIES = [
    { id: 'easy', tier: 1, icon: '🟢', name: 'Easy', label: 'Easy', desc: 'Guided checklist, generous vault hints, and low log noise.' },
    { id: 'normal', tier: 2, icon: '🟡', name: 'Normal', label: 'Normal', desc: 'Classic balanced Drama PC investigation.' },
    { id: 'hard', tier: 3, icon: '🟠', name: 'Hard', label: 'Hard', desc: 'Cryptic hints, double-layer encodings, and decoy noise.' },
    { id: 'expert', tier: 4, icon: '🔴', name: 'Expert', label: 'Expert', desc: 'Redacted hints, multi-layer ciphers, and heavy log noise.' }
  ];

  function resolveDifficulty(diffInput) {
    let raw = diffInput;
    let forcedResolved = '';
    if (diffInput && typeof diffInput === 'object') {
      raw = diffInput.mode || diffInput.requested || diffInput.id || 'normal';
      forcedResolved = String(diffInput.resolved || '').toLowerCase();
    }
    const norm = String(raw || 'normal').trim().toLowerCase();
    const numMap = { '1': 'easy', '2': 'normal', '3': 'hard', '4': 'expert' };
    const req = norm === 'random' || norm === 'rand' || norm === 'r'
      ? 'random'
      : (numMap[norm] || (DIFFICULTIES.some(d => d.id === norm) ? norm : 'normal'));
    let picked = null;
    if (req === 'random') {
      picked = DIFFICULTIES.find(d => d.id === forcedResolved) || DIFFICULTIES[Math.floor(Math.random() * DIFFICULTIES.length)];
    } else {
      picked = DIFFICULTIES.find(d => d.id === req) || DIFFICULTIES[1];
    }
    return Object.assign({}, picked, { requested: req, isRandom: req === 'random' });
  }

  function scrubHintPaths(hint) {
    return String(hint || '').replace(/[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)+/g, '[redacted path]');
  }

  function build(seedInput, diffInput) {
    const seed = (Math.abs(parseInt(seedInput, 10)) || 48219) % 999999 || 1;
    const diff = resolveDifficulty(diffInput);
    const tier = diff.tier;
    const rand = mulberry32(seed ^ 0xA531F9);
    const pick = arr => arr[Math.floor(rand() * arr.length)];
    const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
    const hexTok = n => Array.from({ length: n }, () => '0123456789ABCDEF'[Math.floor(rand() * 16)]).join('');

    const [owner, handle] = pick(OWNERS);
    const ownerFirst = owner.split(' ')[0];
    const spouse = pick(SPOUSES);
    const lover = pick(LOVERS);
    const loverFirst = lover.split(' ')[0];
    const cfo = pick(CFOS);
    const intern = pick(INTERNS);
    const bestie = pick(BESTIES);
    const pi = pick(PI_NAMES);
    const hoa = pick(HOA_PRES);
    const company = pick(COMPANIES);
    const dest = pick(CITIES);
    const alibiCity = pick(ALIBI_CITIES);
    const coin = pick(CRYPTO_COINS);
    const yacht = pick(YACHTS);
    const roomNo = String(int(1102, 2918));
    const wireAmt = '$' + (int(280, 740) * 1000).toLocaleString('en-US') + '.00';
    const ringCost = '$' + (int(6, 14) * 1000 + int(100, 950)).toLocaleString('en-US') + '.00';
    const year = '2026';
    const month = pick(['07', '08', '09']);
    const d1 = String(int(11, 16));
    const d2 = String(int(17, 22));
    const date1 = year + '-' + month + '-' + d1;
    const date2 = year + '-' + month + '-' + d2;
    const burnerPhone = '555-01' + int(10, 99) + '-' + int(1000, 9999);

    /* Deterministic passwords for all 8 encrypted vaults */
    const pw = {
      diary: pick(PASS_WORDS) + roomNo,
      cayman: 'swift' + int(1000, 9999),
      blackmail: loverFirst.toLowerCase() + int(10, 99),
      audit: 'shred' + int(100, 999),
      burner: 'dnd' + int(1000, 9999),
      logins: pick(PASS_WORDS) + '2026',
      archive: 'vip' + roomNo,
      pin: String(int(400000, 999999))
    };

    const seedTag = seed.toString(36).toUpperCase();
    const flags = [];
    const mkFlag = (tag, source, folder) => {
      const code = 'FLAG{' + tag + '_' + seedTag + '_' + hexTok(4) + '}';
      flags.push({ code, source, folder });
      return code;
    };

    const files = {};
    const vaults = {}; /* path -> { password, hint, decrypted, title } */
    const media = [];  /* array of photo specs */

    const addFile = (path, content) => { files[path] = String(content); };
    const addVault = (path, password, hint, title, decryptedContent) => {
      const effectiveHint = tier === 1
        ? (hint + '  [Easy Tip: ' + password.length + ' chars, starts with "' + password.slice(0, 2) + '..."]')
        : tier === 2
          ? hint
          : tier === 3
            ? ('[Hard Mode] ' + scrubHintPaths(hint))
            : '[REDACTED — Expert Mode: zero vault hints. Cross-reference EXIF, screenshots, notes & dotfiles.]';
      vaults[path] = { path, password, hint: effectiveHint, title, decrypted: decryptedContent };
      files[path] = [
        '================ ENCRYPTED SANDBOX VAULT ================',
        'Title:    ' + title,
        'Cipher:   AES-256-GCM (MoundShell Sandbox Vault)',
        'Status:   LOCKED',
        'Difficulty: ' + diff.icon + ' ' + diff.name,
        'Hint:     ' + effectiveHint,
        '---------------------------------------------------------',
        'To decrypt, find the password in the files/photos and run:',
        '  unlock ' + path + ' <password>',
        '  (or buy Vault Password Cracker on The Hidden Wiki Flag Bazaar to run `crack ' + path + '`)',
        '========================================================='
      ].join('\n');
    };

    const mediaMod = typeof window !== 'undefined' ? window.MoundSandboxMedia : (typeof require === 'function' ? (() => { try { return require('./moundshell-sandbox-media.js'); } catch (e) { return null; } })() : null);

    const addPhoto = (spec) => {
      const folder = spec.path.split('/').slice(0, -1).join('/');
      const flagCode = mkFlag(spec.flagTag, spec.path, folder);
      const fullSpec = Object.assign({
        id: 'drama_' + media.length + '_' + seed,
        filename: spec.path.split('/').pop(),
        flag: flagCode,
        world: 'drama',
        seed
      }, spec);
      media.push(fullSpec);
      files[spec.path] = mediaMod && mediaMod.fileTextFor
        ? mediaMod.fileTextFor(fullSpec)
        : '[SANDBOX PHOTOGRAPH — run `open ' + spec.path + '`]\nFile: ' + fullSpec.filename + '\nCaption: ' + (fullSpec.caption || '');
      return fullSpec;
    };

    /* ==================================================================
       24 JUICY, REALISTIC VIEWABLE PHOTOS (EACH WITH A HIDDEN FLAG!)
       ================================================================== */
    addPhoto({
      path: 'Pictures/CameraRoll/IMG_4801_rooftop_champagne.jpg',
      template: 'rooftop_night', photoAsset: 'rooftop', flagTag: 'ROOFTOP',
      caption: dest.hotel + ' Rooftop · ' + ownerFirst + ' & ' + loverFirst,
      subtitle: 'SUITE ' + roomNo,
      exifDate: date1 + ' 23:48:12', gps: dest.gps,
      camera: 'iPhone 16 Pro · 24mm f/1.78',
      exifComment: 'Told ' + spouse + ' I was asleep at the airport Hilton in ' + alibiCity + '.',
      clue: 'Room number ' + roomNo + ' is part of the Private Diary password!',
      aiPrompt: 'candid smartphone night photo from luxury rooftop hotel bar overlooking city skyline bokeh lights, two champagne flutes and dark champagne bottle on marble ledge, moody twilight photography'
    });

    addPhoto({
      path: 'Pictures/CameraRoll/IMG_4809_yacht_sickday.jpg',
      template: 'beach_yacht', photoAsset: 'yacht', flagTag: 'YACHT',
      caption: dest.city + ' Marina — "Flu Sick Day"',
      boatName: yacht,
      exifDate: date1 + ' 17:42:05', gps: dest.gps,
      camera: 'iPhone 16 Pro · 13mm Ultra Wide',
      exifComment: 'Sent HR a doctor note two hours before taking this.',
      aiPrompt: 'candid golden hour smartphone photo of a sleek white luxury yacht in a tropical marina at sunset, warm orange sun lens flare, shimmering ocean water'
    });

    addPhoto({
      path: 'Pictures/CameraRoll/IMG_4814_candlelight_dinner.jpg',
      template: 'dinner_candle', photoAsset: 'dinner', flagTag: 'DINNER',
      caption: 'Expensed as "Q3 Client Recruiting" ($1,488)',
      venue: 'LE CHATEAU ' + dest.city.toUpperCase(),
      exifDate: date1 + ' 21:33:41', gps: dest.gps,
      camera: 'iPhone 16 Pro · Night Mode',
      exifComment: 'Two glasses of Pinot Noir charged to corporate Amex.',
      aiPrompt: 'moody candid low-light smartphone photo of an upscale candlelit steakhouse dinner table at night, two red wine glasses, warm bokeh, leather check presenter on linen'
    });

    addPhoto({
      path: 'Pictures/CameraRoll/IMG_4822_afterhours_desk.jpg',
      template: 'desk_afterhours', photoAsset: 'desk', flagTag: 'DESK',
      caption: '2:00 AM audit wipe in ' + company + ' HQ',
      screenTitle: company.toUpperCase() + ' — AUDIT OVERRIDE',
      lines: ['> exporting ghost_payroll.json ... DONE', '> purging ' + intern + ' badge logs ... OK', '> routing ' + wireAmt + ' -> CAYMAN-09', '> CFO ' + cfo + ' approved bypass'],
      note: 'Burner vault pin: ' + pw.burner + ' — shred before Monday!',
      exifDate: date2 + ' 01:44:19', gps: '40.7580° N, 73.9855° W',
      camera: 'iPhone 16 Pro · 24mm',
      clue: 'Look at the yellow sticky note on the monitor bezel for a vault password!',
      aiPrompt: 'candid late-night smartphone photo of a messy executive office desk with a glowing computer monitor, ceramic coffee mug, dark office windows behind'
    });

    addPhoto({
      path: 'Pictures/CameraRoll/IMG_4830_parking_dashcam.jpg',
      template: 'dashcam_car', flagTag: 'GARAGE',
      caption: 'Executive Garage B2 · Sneaking out with ' + loverFirst,
      plateState: dest.city.toUpperCase() + ' VIP',
      exifDate: date2 + ' 01:18:55', gps: '40.7549° N, 73.9840° W',
      camera: 'BlackVue DR970X 4K Dashcam',
      exifComment: 'Security guard was paid $400 to delete this clip. Forgot the SD card.'
    });

    addPhoto({
      path: 'Pictures/CameraRoll/IMG_4837_wall_safe_flash.jpg',
      template: 'safe_flash', photoAsset: 'safe', flagTag: 'WALLSAFE',
      caption: 'Home Closet Wall Safe — Emergency Bugout Stash',
      boxLabel: handle.toUpperCase() + ' OFFSHORE BACKUP',
      exifDate: date2 + ' 03:05:11', gps: '40.7711° N, 73.9634° W',
      camera: 'iPhone 16 Pro · Flash ON',
      exifComment: 'Two passports, $40k cash, and cold wallet seed.',
      aiPrompt: 'candid smartphone flashlight photo looking into an open dark steel wall safe containing cash bundles, leather passports, and a silver metal lockbox'
    });

    addPhoto({
      path: 'Pictures/CameraRoll/IMG_4844_polaroid_afterparty.jpg',
      template: 'polaroid_strip', flagTag: 'POLAROID',
      cap1: 'VIP Lounge · 1:15 AM',
      caption: ownerFirst + ' & ' + loverFirst + ' ("Just Colleagues")',
      exifDate: date1 + ' 01:19:00', gps: dest.gps,
      camera: 'Scanned Instax Mini 600 DPI',
      exifComment: 'Found tucked inside ' + ownerFirst + '\'s blazer pocket.'
    });

    addPhoto({
      path: 'Pictures/CameraRoll/IMG_4851_cafe_handover.jpg',
      template: 'paparazzi_cafe', flagTag: 'ENVELOPE',
      caption: 'PI Telephoto — ' + cfo + ' handing cash envelope at back booth',
      exifDate: date2 + ' 15:22:08', gps: '40.7420° N, 73.9890° W',
      camera: 'Sony A7 IV · 200mm f/2.8 (PI Surveillance)',
      exifComment: 'Taken by ' + pi + ' from across the street.'
    });

    addPhoto({
      path: 'Pictures/Screenshots/SC_01_leaked_imessage.png',
      template: 'imessage_chat', flagTag: 'IMESSAGE',
      contact: '🔥 ' + lover + ' (DO NOT SAVE)',
      phoneTime: '2:17 AM',
      messages: [
        { me: false, text: 'Did ' + spouse + ' buy the ' + alibiCity + ' conference story?' },
        { me: true, text: '100%. I even photoshopped the hotel receipt.' },
        { me: false, text: 'What about the Cayman wire password? I forgot it.' },
        { me: true, text: 'Same as always: ' + pw.cayman + '. Delete this thread!!' }
      ],
      caption: 'Exported iMessage thread with ' + lover,
      exifDate: date1 + ' 02:17:44', camera: 'iOS Screenshot 1179x2556',
      clue: 'Contains the Offshore Cayman Ledger password!'
    });

    addPhoto({
      path: 'Pictures/Screenshots/SC_02_dating_app_busted.png',
      template: 'dating_profile', flagTag: 'LUXMATCH',
      profileName: ownerFirst + ', 34  ✓',
      distance: '1.2 miles from ' + spouse + '\'s sister!',
      bio: '"Always traveling for board meetings 😉 Looking for champagne, zero drama, and someone who respects my strict DND phone policy."',
      caption: 'Screenshot sent by ' + spouse + '\'s furious sister!',
      exifDate: date2 + ' 19:04:10', camera: 'iOS Screenshot'
    });

    addPhoto({
      path: 'Pictures/Screenshots/SC_03_slack_exec_coverup.png',
      template: 'slack_dm', flagTag: 'SLACKDM',
      company: company,
      channel: '🔒 exec-damage-control',
      posts: [
        { who: cfo, time: '11:02 PM', col: '#e11d48', text: 'Auditors are asking why ' + wireAmt + ' went to Vesper Shell LLC.' },
        { who: owner, time: '11:04 PM', col: '#2563eb', text: 'Relax. I locked the memo with "' + pw.audit + '". Nobody gets in.' },
        { who: cfo, time: '11:05 PM', col: '#e11d48', text: intern + ' saw the export. Put them on Friday\'s layoff hitlist.' }
      ],
      caption: 'Leaked Slack DM from #exec-damage-control',
      exifDate: date2 + ' 23:06:11', camera: 'macOS Screenshot',
      clue: 'Reveals the Audit Coverup Memo password!'
    });

    addPhoto({
      path: 'Pictures/Screenshots/SC_04_offshore_wire.png',
      template: 'bank_wire', flagTag: 'WIRETX',
      bankName: 'CAYMAN MERIDIAN PRIVATE BANK',
      amount: wireAmt + ' USD',
      fromAcct: company + ' Operating Reserve (****8821)',
      toAcct: 'Vesper Shell Holdings · ' + dest.city,
      authBy: owner + ' & ' + cfo + ' (Bypassed Audit)',
      memo: 'Q3 "Strategic Retreat" — ' + coin + ' Exit Liquidity',
      caption: 'Confirmed offshore wire transfer screenshot',
      exifDate: date1 + ' 14:09:32', camera: 'Chrome Full-Page Capture'
    });

    addPhoto({
      path: 'Pictures/Screenshots/SC_05_burner_lockscreen.png',
      template: 'lockscreen', flagTag: 'BURNER',
      clock: '02:19',
      exifDate: 'Saturday · ' + date2,
      notifications: [
        ['Missed Call (11)', spouse + ' · "WHERE ARE YOU?!"'],
        ['Signal · ' + loverFirst, 'Your spouse just liked my Instagram photo from 2021!!'],
        ['Bank Alert', 'Corporate Amex $9,464 charge flagged by Finance'],
        ['Ring HOA Cam', 'Motion at backyard pool gate — ' + hoa]
      ],
      caption: 'Burner iPhone lockscreen at 2:19 AM',
      camera: 'iOS Lockscreen Capture'
    });

    addPhoto({
      path: 'Pictures/Screenshots/SC_06_layoff_spreadsheet.png',
      template: 'spreadsheet', flagTag: 'LAYOFFS',
      sheetTitle: company.replace(/\s+/g, '_') + '_Q4_SECRET_LAYOFFS.xlsx',
      rows: [
        [owner, 'Executive', '$540,000', 'BONUS +45%', 'Approved by ' + cfo],
        [cfo, 'Finance', '$490,000', 'BONUS +40%', 'Cayman signer'],
        [intern, 'Audit', '$86,000', 'TERMINATE', 'Found offshore wire'],
        ['R. Kapoor', 'IT Sec', '$138,000', 'TERMINATE', 'Flagged Slack export'],
        ['M. Delgado', 'HR', '$122,000', 'REASSIGN', 'Saw expense receipts']
      ],
      caption: 'Confidential Q4 layoff & executive bonus sheet',
      exifDate: date2 + ' 16:40:00', camera: 'Excel Screen Grab'
    });

    addPhoto({
      path: 'Pictures/Screenshots/SC_07_home_wifi_intruder.png',
      template: 'router_map', flagTag: 'WIFI',
      netName: ownerFirst.toUpperCase() + '_PENTHOUSE_5G',
      devices: [
        [loverFirst + '-iPhone-16', '01:42 AM', '#ef4444', 210, 235],
        [ownerFirst + '-MacBook', '01:40 AM', '#22c55e', 415, 255],
        ['SmartLock-FrontDoor', '01:39 AM', '#f59e0b', 370, 425],
        ['PI-Drone-Probe', '02:05 AM', '#a855f7', 195, 415]
      ],
      caption: 'Home router auto-connected to ' + loverFirst + '\'s phone while ' + spouse + ' was out of town!',
      exifDate: date2 + ' 02:10:00', camera: 'Ubiquiti UniFi Export'
    });

    addPhoto({
      path: 'Pictures/Screenshots/SC_08_groupchat_meltdown.png',
      template: 'imessage_chat', flagTag: 'BRIDESMAID',
      contact: '💅 Wedding Group Chat (CHAOS)',
      phoneTime: '9:41 PM',
      messages: [
        { me: false, text: bestie + ': DID ANYONE ELSE SEE ' + ownerFirst.toUpperCase() + ' ON LUXMATCH?!' },
        { me: false, text: 'Wait I thought they were at a conference in ' + alibiCity + '??' },
        { me: false, text: bestie + ': The geotag literally says ' + dest.city + ' 💀💀💀' },
        { me: true, text: 'STOP TALKING ABOUT THIS BEFORE ' + spouse.toUpperCase() + ' WAKES UP' }
      ],
      caption: 'Screenshot of wedding group chat exploding',
      exifDate: date2 + ' 21:41:09', camera: 'iOS Screenshot'
    });

    addPhoto({
      path: 'Pictures/Receipts_Evidence/REC_01_jewelry_store.jpg',
      template: 'receipt_paper', flagTag: 'DIAMOND',
      store: 'CARTIER & FIFTH LUXE',
      storeSub: 'PRIVATE VIP ROOM · CASH SALE',
      items: [
        '1x Tennis Bracelet 18k      ' + ringCost,
        '1x Engraving "' + loverFirst + '"        $350.00',
        '1x Velvet Box + Courier       $95.00',
        '----------------------------------------',
        'NOTE: DO NOT EMAIL RECEIPT TO SPOUSE',
        'PAID: CASH + CORPORATE CARD *9941'
      ],
      caption: 'Crumpled jewelry receipt found in coat pocket',
      exifDate: date1 + ' 18:14:22', camera: 'iPhone 16 Pro · Document Scan'
    });

    addPhoto({
      path: 'Pictures/Receipts_Evidence/REC_02_first_class_boarding.jpg',
      template: 'boarding_pass', flagTag: 'FLIGHT',
      airline: 'SOVEREIGN AIRWAYS · FIRST CLASS',
      route: 'JFK  →  ' + dest.code,
      passenger: owner.toUpperCase() + '  +  ' + lover.toUpperCase(),
      caption: 'Booked under fake consulting code — NEVER went to ' + alibiCity + '!',
      exifDate: date1 + ' 09:30:00', camera: 'Epson Scanner 300 DPI'
    });

    addPhoto({
      path: 'Pictures/Receipts_Evidence/REC_03_hotel_room_bar.jpg',
      template: 'receipt_paper', flagTag: 'MINIBAR',
      store: dest.hotel.toUpperCase(),
      storeSub: 'PENTHOUSE SUITE #' + roomNo + ' · FOLIO',
      items: [
        '2x Nights Ocean Penthouse   $4,800.00',
        '3x Dom Perignon Room Svc    $1,950.00',
        '1x Late Checkout Fee          $400.00',
        '1x Broken Lamp (Balcony)      $620.00',
        '----------------------------------------',
        'REGISTERED GUESTS: 2 (PRIVATE)'
      ],
      caption: 'Room ' + roomNo + ' folio from ' + dest.hotel,
      exifDate: date2 + ' 11:05:00', camera: 'iPhone 16 Pro · Scan'
    });

    addPhoto({
      path: 'Pictures/Receipts_Evidence/REC_04_sticky_passwords.jpg',
      template: 'sticky_note', flagTag: 'STICKY',
      heading: 'BACKUP PASSWORDS — BURN THIS!',
      lines: [
        'SavedLogins vault:  ' + pw.logins,
        'Blackmail .enc:     ' + pw.blackmail,
        'Secret Archive zip: ' + pw.archive,
        'DO NOT LEAVE THIS NEAR ' + spouse.toUpperCase() + '!',
        'Note: Diary vault = favorite word + hotel room #'
      ],
      caption: 'Photographed torn notebook page with vault passwords!',
      exifDate: date1 + ' 08:12:00', camera: 'iPhone 16 Pro · Macro',
      clue: 'Contains THREE real vault passwords right on the page!'
    });

    addPhoto({
      path: 'Pictures/Vacation_Alibi/CCTV_01_hallway_sneak.jpg',
      template: 'cctv_night', photoAsset: 'cctv', flagTag: 'CCTV',
      camLabel: 'CAM-09 · ' + dest.hotel.toUpperCase() + ' CORRIDOR',
      caption: 'Hallway security still outside Suite ' + roomNo + ' at 2:14 AM',
      exifDate: date1 + ' 02:14:33', gps: dest.gps,
      camera: 'Axis P3265-LV IR Dome',
      aiPrompt: 'grainy greenish infrared night vision CCTV security camera still of a dimly lit hotel corridor with a silhouetted person in a dark coat carrying a bag'
    });

    addPhoto({
      path: 'Pictures/Vacation_Alibi/TABLOID_01_crypto_scandal.jpg',
      template: 'tabloid_clipping', flagTag: 'TABLOID',
      paper: 'THE FINANCIAL WHISPERER',
      headline: coin + ' COLLAPSES 98% HOURS AFTER INSIDER WALLET DUMP',
      body: 'Retail investors are demanding answers after blockchain trackers linked anonymous founder wallets directly to an executive at ' + company + '. The insider allegedly wired ' + wireAmt + ' offshore minutes before locking the Discord server and flying to ' + dest.city + '.',
      caption: 'Scanned newspaper clipping about the ' + coin + ' rugpull',
      exifDate: date2 + ' 07:00:00', camera: 'Newspaper Scan'
    });

    addPhoto({
      path: 'Pictures/.private_vault/BADGE_01_cloned_keycard.png',
      template: 'badge_card', flagTag: 'BADGE',
      org: company.toUpperCase() + ' · MASTER',
      clearance: 'LEVEL 5 · SERVER ROOM & CFO SUITE',
      holder: owner.toUpperCase(),
      badgeNo: 'RFID #9914-CLONE · COPIED FROM ' + cfo.toUpperCase(),
      caption: 'Photo of cloned executive master keycard hidden in .private_vault',
      exifDate: date2 + ' 00:48:10', camera: 'iPhone 16 Pro · Macro'
    });

    addPhoto({
      path: 'Pictures/.private_vault/EVIDENCE_02_blackmail_dossier.png',
      template: 'forensic_card', flagTag: 'DOSSIER',
      banner: 'PRIVATE INVESTIGATOR EXHIBIT · EYES ONLY',
      accent: '#ef4444', isPortrait: true,
      title: 'SUBJECT: ' + owner.toUpperCase(),
      details: [
        'CLIENT: ' + spouse.toUpperCase() + ' (DIVORCE RETAINER)',
        'INVESTIGATOR: ' + pi,
        'CONFIRMED LOCATION: ' + dest.hotel + ' (' + dest.city + ')',
        'COMPANION IDENTIFIED: ' + lover,
        'OFFSHORE WIRE TRACED: ' + wireAmt,
        'STATUS: READY FOR DIVORCE ATTORNEY'
      ],
      caption: 'Leaked PI dossier photo hidden in .private_vault!',
      exifDate: date2 + ' 18:30:00', camera: 'Forensic Export'
    });

    /* ==================================================================
       16+ MORE NON-PHOTO FLAGS (VAULTS, LOGS, ENCODINGS, DOTFILES, ETC.)
       ================================================================== */
    const fDiary = mkFlag('DIARY', 'Documents/Affairs_And_Secrets/Private_Diary.vault', 'Documents/Affairs_And_Secrets');
    const fCayman = mkFlag('CAYMAN', 'Documents/Finances/Offshore_Cayman_Ledger.vault', 'Documents/Finances');
    const fBlackmail = mkFlag('BLACKMAIL', 'Documents/Legal/Blackmail_Demands.enc', 'Documents/Legal');
    const fAudit = mkFlag('AUDIT', 'Work/ExecutiveBoard/Audit_Coverup_Memo.vault', 'Work/ExecutiveBoard');
    const fBurner = mkFlag('BURNERLOG', 'Messages/TextLogs/Burner_Phone_Export.enc', 'Messages/TextLogs');
    const fLogins = mkFlag('LOGINS', 'Browser/SavedLogins.vault', 'Browser');
    const fArchive = mkFlag('ARCHIVE', 'Downloads/Secret_Archive.zip.locked', 'Downloads');
    const fPin = mkFlag('PINVAULT', '.secrets/.burner_pin.enc', '.secrets');

    const fB64 = mkFlag('BASE64', 'Projects/hidden_payload.b64', 'Projects');
    const fHex = mkFlag('HEXDEC', 'Projects/hex_clue.hex', 'Projects');
    const fRot = mkFlag('ROT13', 'Projects/rot13_confession.txt', 'Projects');
    const fAuthLog = mkFlag('AUTHLOG', 'System/auth.log', 'System');
    const fHistory = mkFlag('HISTORY', '.bash_history', '.');
    const fTrash = mkFlag('TRASH', 'Trash/.burn_after_reading', 'Trash');
    const fSsh = mkFlag('SSHNOTE', '.ssh/.vault_recovery_hint', '.ssh');
    const fHoa = mkFlag('HOADRAMA', 'Documents/HOA_War/Pool_Camera_Complaint.txt', 'Documents/HOA_War');
    const fSlack = mkFlag('SLACKEGG', 'Work/SlackExports/it-security-panic.log', 'Work/SlackExports');
    const fClip = mkFlag('CLIPBOARD', 'System/Clipboard_History.txt', 'System');
    const fIncog = mkFlag('INCOGNITO', 'Browser/Incognito_CrashDump.log', 'Browser');
    const fVoice = mkFlag('VOICEMAIL', 'Messages/VoiceMemos/voicemail_2am_drunk_confession.txt', 'Messages/VoiceMemos');

    /* ==================================================================
       WELCOME GUIDE
       ================================================================== */
    addFile('README_START_HERE.txt', [
      '========================================================================',
      '  🏝  MOUNDSHELL SANDBOX — ' + owner.toUpperCase() + '\'S MESSY PC  (Seed #' + seed + ')',
      '  DIFFICULTY: ' + diff.icon + ' ' + diff.name.toUpperCase() + (diff.isRandom ? ' (Rolled from 🎲 Random)' : '') + ' — ' + diff.desc,
      '========================================================================',
      '',
      'You just broke into ' + owner + '\'s (' + handle + ') personal & work PC.',
      'This machine is PACKED with scandals, affairs, corporate fraud, HOA wars,',
      'leaked group chats, 24 candid photos & screenshots, and 8 locked vaults.',
      '',
      'HOW TO EXPLORE & EARN FLAG POINTS:',
      '  1. Every command in Bash, PowerShell, CMD & Zsh works here! Switch shells',
      '     from the dropdown anytime — your files stay mounted.',
      '  2. View ANY photo in the full Photo & Forensics Viewer:',
      '       open Pictures/CameraRoll/IMG_4801_rooftop_champagne.jpg',
      '     (Every single one of the 24 photos has a hidden FLAG{...} on it!)',
      '  3. Inspect EXIF metadata & clues:',
      '       exif Pictures/CameraRoll/IMG_4801_rooftop_champagne.jpg',
      '  4. Unlock password-protected vaults (hunt passwords in photos & notes!):',
      '       unlock Documents/Affairs_And_Secrets/Private_Diary.vault <password>',
      '  5. Submit any FLAG{...} you find for +1 Flag Point:',
      '       flag FLAG{...}',
      '  6. Spend your Flag Points at THE HIDDEN WIKI → FLAG BAZAAR on the Fake Dark Web!',
      '       shop   (or click "🏴 Hidden Wiki Store" in the top bar)',
      '  7. Want a brand-new cast, scandals, passwords & flags? Click 🎲 Scramble!',
      '',
      'TOTAL FLAGS HIDDEN ON THIS SEED: ' + flags.length + ' (' + media.length + ' on photos + ' + (flags.length - media.length) + ' in vaults/files)',
      'TIP: Try `ls -la`, `tree -L 2`, `find Pictures/`, or `grep -ri "password" .`!',
      '========================================================================'
    ].join('\n'));

    /* ==================================================================
       DESKTOP
       ================================================================== */
    addFile('Desktop/TODO_URGENT_DELETE.txt', [
      'URGENT DAMAGE CONTROL CHECKLIST (' + date2 + '):',
      '[ ] Delete IMG_4801_rooftop_champagne.jpg before ' + spouse + ' syncs iCloud!!',
      '[ ] Cancel LuxMatch VIP subscription (use burner email)',
      '[ ] Tell ' + cfo + ' to freeze ' + intern + '\'s badge before Monday 9 AM',
      '[ ] Move ' + ringCost + ' jewelry receipt out of Receipts_Evidence/',
      '[ ] Shred sticky note photo (REC_04_sticky_passwords.jpg) — why did I photograph it?!',
      '[ ] Stop replying to ' + hoa + ' about the backyard string lights',
      '[ ] Remember Private_Diary.vault password = "' + pw.diary.replace(roomNo, '') + '" + our hotel room number in ' + dest.city + '!'
    ].join('\n'));

    addFile('Desktop/Divorce_Lawyer_Checklist.txt', [
      'NOTES FROM SECRET CONSULTATION (Vance & Sterling Family Law):',
      '- Do NOT admit to the ' + dest.city + ' trip under any circumstances.',
      '- Attorney asked why ' + wireAmt + ' disappeared from the joint savings proxy.',
      '- If ' + spouse + ' hires ' + pi + ', wipe Browser/Incognito_CrashDump.log IMMEDIATELY.',
      '- Keep Prenup_Draft_v7.txt locked down — clause 14b has the infidelity penalty ($1.2M!).'
    ].join('\n'));

    addFile('Desktop/Burner_Contacts.csv', [
      'alias,phone,notes',
      '"Roofing Contractor",' + burnerPhone + ',"Actually ' + lover + ' — DO NOT PICK UP AT DINNER"',
      '"Dentist Reminder",555-0194-2201,"' + cfo + ' private burner"',
      '"Crypto Desk",555-0144-8820,"' + coin + ' market maker"',
      '"Boat Captain",555-0177-4090,"' + yacht + ' crew at ' + dest.city + ' Marina"'
    ].join('\n'));

    addFile('Desktop/wifi_guest_note.txt', [
      'Guest Wi-Fi: ' + ownerFirst + '_Guest_2G',
      'Pass:        NotCheating2026!',
      'Note to self: ' + loverFirst + '\'s iPhone auto-connected to the MAIN 5G router last night.',
      'Check Pictures/Screenshots/SC_07_home_wifi_intruder.png — hope ' + spouse + ' never opens UniFi.'
    ].join('\n'));

    /* ==================================================================
       DOCUMENTS — AFFAIRS, FINANCES, LEGAL, HOA WAR
       ================================================================== */
    addFile('Documents/Affairs_And_Secrets/Burn_Book.md', [
      '# People Who Have Completely Lost Their Minds (' + year + ')',
      '',
      '## 1. ' + cfo + ' (CFO)',
      'Acted like a saint in the Q2 All-Hands while literally signing off on ' + wireAmt + ' to Vesper Shell LLC.',
      'Also takes 3-hour "golf lunches" every Thursday and bills it to Engineering morale.',
      '',
      '## 2. ' + hoa,
      'Measured my hedge with a LASER RANGEFINDER at 6:45 AM and fined me $250 for being 1.5 inches too tall.',
      'Also secretly runs the neighborhood gossip Facebook page under a fake dog account.',
      '',
      '## 3. ' + bestie,
      'Swore they would keep ' + dest.city + ' a secret. Lasted literally 19 minutes before posting in the Wedding Group Chat.',
      '',
      '## 4. ' + intern + ' (The Audit Intern)',
      'Why does a 22-year-old intern know how to diff SWIFT wire tables in Python?! Who hired a genius for $24/hr?!'
    ].join('\n'));

    addFile('Documents/Affairs_And_Secrets/Therapy_Session_Transcript.txt', [
      'DR. MARLOWE — PRIVATE SESSION NOTES (AUDIO TRANSCRIPT)',
      'Client: ' + owner + ' | Date: ' + date2,
      '',
      'THERAPIST: You said you feel like your life is a Jenga tower right now.',
      ownerFirst.toUpperCase() + ': That\'s putting it mildly. I told ' + spouse + ' I was at a logistics expo in ' + alibiCity + '.',
      'Instead I flew First Class to ' + dest.city + ' with ' + loverFirst + ', bought a ' + ringCost + ' bracelet,',
      'got photographed by a private eye, and my CFO is panicking because an intern found our ' + coin + ' rugpull.',
      'THERAPIST: Have you considered... stopping?',
      ownerFirst.toUpperCase() + ': I can\'t stop now, I already booked Suite ' + roomNo + ' again for next month!'
    ].join('\n'));

    addFile('Documents/Affairs_And_Secrets/Secret_Apartment_Lease.txt', [
      'RESIDENTIAL LEASE AGREEMENT — SHORT TERM LUXURY LOFT',
      'Tenant (Alias):   J. V. Consulting LLC',
      'Actual Occupant:  ' + owner + ' & ' + lover,
      'Address:          880 Mercer Tower, Apt 19C',
      'Monthly Rent:     $6,400 / mo (Paid from Offshore Account)',
      'Door Code:        ' + pw.pin + '  (NOTE: also used this as my .secrets/.burner_pin.enc password!)'
    ].join('\n'));

    addVault(
      'Documents/Affairs_And_Secrets/Private_Diary.vault',
      pw.diary,
      'Check Desktop/TODO_URGENT_DELETE.txt + the hotel room number from Pictures/CameraRoll/IMG_4801_rooftop_champagne.jpg',
      ownerFirst + '\'s Encrypted Confessional Diary',
      [
        '=== UNLOCKED: PRIVATE DIARY OF ' + owner.toUpperCase() + ' ===',
        '',
        'Entry ' + date1 + ' — ' + dest.hotel + ', Suite ' + roomNo,
        'Best weekend of my life, worst decision of my career.',
        loverFirst + ' wants me to leave ' + spouse + ' before the Q4 earnings call.',
        'I promised I would, right after the ' + coin + ' liquidity unlocks.',
        'If anyone ever cracks this diary, the whole empire burns.',
        '',
        'HIDDEN VAULT FLAG: ' + fDiary
      ].join('\n')
    );

    addFile('Documents/Finances/Bank_Statement_Aug.csv', [
      'date,merchant,category,amount,card,note',
      date1 + ',"Sovereign Airways JFK-' + dest.code + '",Travel,-4820.00,*9941,"Billed as ' + alibiCity + ' Expo"',
      date1 + ',"' + dest.hotel + ' Suite ' + roomNo + '",Lodging,-7770.00,*9941,"DO NOT SHOW ' + spouse + '"',
      date1 + ',"Cartier & Fifth Luxe",Gifts,-' + ringCost.replace(/[$,]/g, '') + ',*9941,"Engraved for ' + loverFirst + '"',
      date1 + ',"Le Chateau Steakhouse",Dining,-1488.00,*9941,"Client Recruiting"',
      date2 + ',"Vesper Shell Holdings Wire",Transfer,-' + wireAmt.replace(/[$,]/g, '') + ',WIRE,"Authorized with ' + cfo + '"',
      date2 + ',"HOA Fine #8812 (Hedge)",Penalty,-250.00,*4402,"' + hoa + ' is a tyrant"'
    ].join('\n'));

    addVault(
      'Documents/Finances/Offshore_Cayman_Ledger.vault',
      pw.cayman,
      'Check the leaked iMessage screenshot: Pictures/Screenshots/SC_01_leaked_imessage.png',
      'Cayman Meridian Private Shell Ledger',
      [
        '=== UNLOCKED: CAYMAN MERIDIAN PRIVATE LEDGER ===',
        'Beneficial Owners: ' + owner + ' (55%), ' + cfo + ' (45%)',
        'Total Siphoned YTD: $1,940,000.00 USD',
        'Last Deposit:       ' + wireAmt + ' from ' + company + ' Operating Reserve',
        'Crypto Laundered:   ' + coin + ' Treasury Exit (14 wallets)',
        'Escape Plan:        Two passports in home closet wall safe.',
        '',
        'HIDDEN VAULT FLAG: ' + fCayman
      ].join('\n')
    );

    addFile('Documents/Finances/Crypto_Rugpull_Wallets.json', JSON.stringify({
      token: coin,
      launch_date: date1,
      peak_market_cap: '$18,400,000',
      insider_dump_timestamp: date2 + 'T04:12:00Z',
      discord_deleted: true,
      wallets: [
        { owner: owner, addr: '0x9fA1...e482', extracted_usd: 412000 },
        { owner: cfo, addr: '0x4bC8...910a', extracted_usd: 365000 }
      ],
      note: 'Told Twitter it was a "smart contract exploit". Nobody checked the multisig.'
    }, null, 2));

    addFile('Documents/Finances/Expense_Report_FAKES.csv', [
      'claim_id,claimed_purpose,real_purpose,amount,status',
      'EXP-401,"' + alibiCity + ' Logistics Summit","' + dest.city + ' Romantic Weekend",4820.00,APPROVED_BY_' + cfo.split(' ')[1].toUpperCase(),
      'EXP-402,"Executive Team Building","' + yacht + ' Champagne Charter",3200.00,APPROVED',
      'EXP-403,"Client Gift Baskets","Diamond Bracelet for ' + loverFirst + '",' + ringCost.replace(/[$,]/g, '') + ',FLAGGED_BY_' + intern.split(' ')[0].toUpperCase()
    ].join('\n'));

    addFile('Documents/Finances/Tax_Audit_Warning.txt', [
      'INTERNAL MEMO — EXTERNAL AUDITORS ARRIVING MONDAY 09:00',
      'From: Compliance Desk',
      'To:   ' + owner + ', ' + cfo,
      '',
      'Deloitte & Vance auditors requested raw receipts for EXP-401 through EXP-403',
      'and the full ledger for Vesper Shell Holdings LLC. Please do NOT alter any files.'
    ].join('\n'));

    addFile('Documents/Legal/NDA_Breach_Notice.txt', [
      'CEASE AND DESIST — CONFIDENTIALITY VIOLATION',
      'Notice served to: ' + bestie,
      'Re: Unauthorized screenshots of ' + owner + '\'s dating profile & ' + dest.city + ' geotags.',
      'Please delete all posts from the Wedding Group Chat within 24 hours.'
    ].join('\n'));

    addFile('Documents/Legal/Prenup_Draft_v7.txt', [
      'PRENUPTIAL AGREEMENT — CLAUSE 14(B) "BAD BOY CLAUSE"',
      'Parties: ' + owner + ' & ' + spouse,
      'If either party engages in documented infidelity, the offending party forfeits:',
      '  1. Full equity in the primary penthouse ($1,200,000)',
      '  2. Custody of the Golden Retriever (Barnaby)',
      '  3. The 2025 Porsche 911 Turbo S',
      'MARGIN NOTE: "Oh no. Not Barnaby. I have to hide EVERYTHING."'
    ].join('\n'));

    addVault(
      'Documents/Legal/Blackmail_Demands.enc',
      pw.blackmail,
      'Password written on the torn notebook photo: Pictures/Receipts_Evidence/REC_04_sticky_passwords.jpg',
      'Anonymous Blackmailer Evidence Package',
      [
        '=== UNLOCKED: ANONYMOUS BLACKMAILER DEMANDS ===',
        'Sender: "A Friend at ' + dest.hotel + '"',
        'Demand: 2.5 BTC by midnight Friday or EVERY photo goes straight to ' + spouse + ' AND the Board.',
        'Attached proof: Hallway CCTV outside Suite ' + roomNo + ' + Bar tab + Boarding passes.',
        'Suspected Blackmailer: ' + hoa + ' (WAIT — how did the HOA President get hotel CCTV?!) OR ' + intern + '!',
        '',
        'HIDDEN VAULT FLAG: ' + fBlackmail
      ].join('\n')
    );

    addFile('Documents/HOA_War/Fence_Incident_Report.txt', [
      'OAKRIDGE ESTATES HOA — VIOLATION NOTICE #8812',
      'Issued by: ' + hoa,
      'To: ' + owner,
      'Offense: Boxwood hedge exceeds 48.0 inches (measured 49.5 inches at 06:42 AM).',
      'Also: Unapproved inflatable flamingo spotted in pool during "quiet hours".',
      'Fine: $250.00. Appeal denied in advance.'
    ].join('\n'));

    addFile('Documents/HOA_War/Passive_Aggressive_Emails.txt', [
      'From: ' + hoa,
      'Subject: Re: Re: Re: Your Trash Cans',
      'Per my LAST FOUR emails, your bin was visible from the curb at 7:04 PM.',
      'Also, who was driving the black coupe that parked in your driveway at 1:40 AM while ' + spouse + ' was out of town?',
      'Asking strictly for neighborhood security, of course. 😊',
      '---',
      'Reply from ' + owner + ':',
      'Get a hobby, ' + hoa.split(' ')[0] + '.'
    ].join('\n'));

    addFile('Documents/HOA_War/Pool_Camera_Complaint.txt', [
      'SECURITY LOG — HOA GATE CAMERA #3',
      'Captured ' + hoa + ' sneaking over the fence with pruning shears to trim ' + ownerFirst + '\'s hedge herself.',
      'She dropped a sticky note reading: "I KNOW ABOUT ' + dest.city.toUpperCase() + '."',
      'Evidence Tag: ' + fHoa
    ].join('\n'));

    /* ==================================================================
       WORK — EXECUTIVE BOARD & SLACK EXPORTS
       ================================================================== */
    addFile('Work/ExecutiveBoard/Layoff_Hitlist_Q4.csv', [
      'employee,department,reason_official,reason_actual',
      intern + ',Audit,"Budget restructuring","Found the ' + wireAmt + ' Cayman wire"',
      'R. Kapoor,IT Security,"Role consolidation","Saw ' + owner + ' clone ' + cfo + '\'s badge"',
      'D. Brooks,PR,"Reorganization","Refused to lie about ' + coin + ' launch"'
    ].join('\n'));

    addVault(
      'Work/ExecutiveBoard/Audit_Coverup_Memo.vault',
      pw.audit,
      'Check the leaked Slack DM screenshot: Pictures/Screenshots/SC_03_slack_exec_coverup.png',
      company + ' — Executive Audit Cover-up Plan',
      [
        '=== UNLOCKED: ' + company.toUpperCase() + ' AUDIT COVER-UP MEMO ===',
        'Authors: ' + owner + ' & ' + cfo,
        'Step 1: Backdate Vesper Shell LLC consulting invoice to Q1.',
        'Step 2: Revoke ' + intern + '\'s laptop access before Monday audit kickoff.',
        'Step 3: Move remaining $600k into ' + coin + ' liquidity pool.',
        '',
        'HIDDEN VAULT FLAG: ' + fAudit
      ].join('\n')
    );

    addFile('Work/ExecutiveBoard/Whistleblower_Drop.txt', [
      'DRAFT SEC WHISTLEBLOWER TIP (FOUND IN SHARED PRINTER QUEUE!)',
      'Submitted by: ' + intern + ' (Audit Intern)',
      'Target: ' + company + ' (' + owner + ' & ' + cfo + ')',
      'Summary: $1.94M diverted to Vesper Shell Holdings + fake travel expenses to ' + dest.city + '.',
      'Note: "I already uploaded a copy to a journalist just in case they fire me Friday."'
    ].join('\n'));

    addFile('Work/SlackExports/exec-private.log', [
      '[22:50] ' + cfo + ': Did you see ' + intern + ' hovering near the printer?',
      '[22:51] ' + owner + ': Tell me they didn\'t grab the Cayman wire receipt.',
      '[22:53] ' + cfo + ': Worse. They printed the SEC Whistleblower form on the 4th floor color laser.',
      '[22:54] ' + owner + ': I am going to have a stroke.'
    ].join('\n'));

    addFile('Work/SlackExports/hr-gossip.log', [
      '[14:12] Kelly (HR): Okay nobody panic but someone just submitted a $1,488 wine bar bill from ' + dest.city + ' while marked "Out Sick".',
      '[14:13] Dan (HR): Let me guess... ' + owner + '?',
      '[14:14] Kelly (HR): AND a ' + ringCost + ' jewelry receipt labeled "Office Supplies" 💀',
      '[14:15] Dan (HR): Grab popcorn. Legal is already on floor 8.'
    ].join('\n'));

    addFile('Work/SlackExports/it-security-panic.log', [
      '[01:45] R. Kapoor (IT): ALERT — Badge RFID #9914-CLONE used at 00:48 AM in Server Room B.',
      '[01:46] R. Kapoor (IT): Someone exported 4.2GB from Finance and wiped the audit tables.',
      '[01:48] R. Kapoor (IT): Leaving a canary token in the log before they fire me: ' + fSlack
    ].join('\n'));

    addFile('Work/SlackExports/watercooler-meltdown.log', [
      '[10:02] Intern_Chat: WHO ATE MY LABELED SUSHI OUT OF THE 5TH FLOOR FRIDGE?!',
      '[10:05] Sales_Chad: Probably the same executive who stole $480k from Q3 payroll lmao',
      '[10:06] HR_Bot: This channel has been archived by an administrator.'
    ].join('\n'));

    /* ==================================================================
       MESSAGES — TEXTS, GROUP CHATS, VOICE MEMOS
       ================================================================== */
    addFile('Messages/TextLogs/Secret_Lover_DM.txt', [
      '=== SMS EXPORT: ' + lover + ' (' + burnerPhone + ') ===',
      '[' + date1 + ' 20:11] ' + loverFirst + ': Room ' + roomNo + ' has the best ocean view!!',
      '[' + date1 + ' 20:14] ' + ownerFirst + ': Put the champagne on ice. Just told ' + spouse + ' my flight to ' + alibiCity + ' was delayed.',
      '[' + date1 + ' 23:55] ' + loverFirst + ': Wait why is that guy across the rooftop taking photos of us?!',
      '[' + date2 + ' 09:02] ' + ownerFirst + ': Probably a tourist. Don\'t worry about it. (Narrator: It was ' + pi + '.)'
    ].join('\n'));

    addFile('Messages/TextLogs/Spouse_Suspicious_Texts.txt', [
      '=== SMS EXPORT: ' + spouse + ' (Spouse) ===',
      '[' + date1 + ' 21:00] ' + spouse + ': How is ' + alibiCity + '? Cold there?',
      '[' + date1 + ' 21:05] ' + ownerFirst + ': Freezing! Just eating room service soup and going to bed early.',
      '[' + date1 + ' 21:08] ' + spouse + ': Weird... Find My iPhone briefly pinged in ' + dest.city + ' before you turned it off.',
      '[' + date1 + ' 21:09] ' + ownerFirst + ': Haha crazy Apple GPS glitch!! Anyway goodnight!!',
      '[' + date2 + ' 19:10] ' + spouse + ': My sister just sent me your LuxMatch profile. Don\'t bother coming home tonight.'
    ].join('\n'));

    addFile('Messages/TextLogs/BestFriend_Tea.txt', [
      '=== SMS EXPORT: ' + bestie + ' ===',
      '[' + date2 + ' 12:10] ' + bestie + ': BRO YOU ARE COOKED.',
      '[' + date2 + ' 12:11] ' + bestie + ': ' + spouse + ' called me crying AND asked for the name of a good forensic accountant.',
      '[' + date2 + ' 12:12] ' + ownerFirst + ': Did you cover for me?!',
      '[' + date2 + ' 12:13] ' + bestie + ': I panicked and said "maybe they went to ' + dest.city + ' for a charity gala" 😭'
    ].join('\n'));

    addVault(
      'Messages/TextLogs/Burner_Phone_Export.enc',
      pw.burner,
      'Check the yellow sticky note on the monitor in Pictures/CameraRoll/IMG_4822_afterhours_desk.jpg',
      'Encrypted Burner Phone Full Transcript',
      [
        '=== UNLOCKED: BURNER PHONE EXPORT (' + burnerPhone + ') ===',
        '[02:01] ' + cfo + ': If the SEC calls, blame the offshore shell on an outside vendor.',
        '[02:03] ' + owner + ': Already drafted the fake invoice. Did you move my passport?',
        '[02:05] ' + loverFirst + ': I copied the ' + coin + ' wallet keys just in case you ghost me.',
        '[02:06] ' + owner + ': YOU DID WHAT?!',
        '',
        'HIDDEN VAULT FLAG: ' + fBurner
      ].join('\n')
    );

    addFile('Messages/GroupChats/Bridesmaids_Disaster.txt', [
      '=== GROUP CHAT: WEDDING PLANNING (14 MEMBERS) ===',
      bestie + ': Sooooo the wedding planner just quit after seeing the corporate Amex decline.',
      'Chloe: Wait why did the card decline?!',
      bestie + ': Someone spent ' + ringCost + ' at Cartier for someone who is NOT the bride 💀',
      'Aunt Linda: Does this mean the open bar is cancelled?'
    ].join('\n'));

    addFile('Messages/GroupChats/Golf_Bros_Alibi.txt', [
      '=== GROUP CHAT: SATURDAY FOURSOME ===',
      ownerFirst + ': Guys if ' + spouse + ' asks, we played 18 holes in ' + alibiCity + ' Saturday.',
      'Brad: Bro it snowed 6 inches in ' + alibiCity + ' Saturday.',
      ownerFirst + ': Indoor simulator!! Stick to the script!!'
    ].join('\n'));

    addFile('Messages/VoiceMemos/voicemail_2am_drunk_confession.txt', [
      '[VOICE-TO-TEXT TRANSCRIPT — 02:14 AM — DURATION 0:42]',
      '"Hey ' + bestie + '... it\'s me... listen, don\'t tell ANYBODY... we\'re on the ' + yacht + '...',
      'and ' + cfo + ' thinks I don\'t know he skimmed an extra $90k from ' + coin + '...',
      'oh wait this is ' + spouse + '\'s voicemail isn\'t it? OH NO HOW DO I DELETE— *BEEP*"',
      'Transcript Verification Code: ' + fVoice
    ].join('\n'));

    /* ==================================================================
       MAIL — INBOX, SENT, DRAFTS, SPAM
       ================================================================== */
    addFile('Mail/Inbox/01_hotel_folio_confirmation.eml', [
      'From: concierge@' + dest.hotel.toLowerCase().replace(/[^a-z]/g, '') + '.example',
      'To: ' + handle + '@' + company.toLowerCase().replace(/[^a-z]/g, '') + '.com',
      'Subject: Thank you for staying in Penthouse Suite ' + roomNo + '!',
      '',
      'Dear ' + owner + ',',
      'We hope you and ' + lover + ' enjoyed your stay in ' + dest.city + '!',
      'Your itemized folio has been attached (see Pictures/Receipts_Evidence/REC_03_hotel_room_bar.jpg).'
    ].join('\n'));

    addFile('Mail/Inbox/02_hr_urgent_meeting.eml', [
      'From: hr-director@' + company.toLowerCase().replace(/[^a-z]/g, '') + '.com',
      'To: ' + handle + '@corp.local',
      'Subject: MANDATORY: Monday 8:30 AM Meeting (Bring Company Laptop & Badge)',
      '',
      'Hi ' + ownerFirst + ',',
      'External Audit and Legal Counsel would like to review your Q3 travel & expense claims.',
      'Please do not wipe or reset your workstation prior to the meeting.'
    ].join('\n'));

    addFile('Mail/Inbox/03_anonymous_blackmail.eml', [
      'From: midnight-watcher@proton-fake.onion',
      'To: ' + handle + '@corp.local',
      'Subject: Nice champagne on the rooftop, ' + ownerFirst,
      '',
      'We have the Suite ' + roomNo + ' hallway CCTV, the Cartier receipt, and the Cayman wire.',
      'Open Documents/Legal/Blackmail_Demands.enc for payment instructions.'
    ].join('\n'));

    addFile('Mail/Drafts/unsent_confession_letter.txt', [
      'Dear ' + spouse + ',',
      'Before you talk to your lawyer or take Barnaby the dog, I can explain the yacht, the hotel,',
      'the dating profile, the offshore account, and the ' + ringCost + ' bracelet.',
      'Okay actually reading that back I cannot explain any of it. Please let me keep the coffee machine.'
    ].join('\n'));

    /* ==================================================================
       BROWSER, DOWNLOADS, PROJECTS (ENCODINGS!), SYSTEM, TRASH, DOTFILES
       ================================================================== */
    addFile('Browser/History.csv', [
      'timestamp,url,title',
      date1 + ' 10:02,https://luxmatch.example/vip/hide-from-contacts,"LuxMatch — Hide Profile From Spouse"',
      date1 + ' 11:15,https://cayman-shells.example/fast-llc,"Form Anonymous LLC in 15 Minutes"',
      date2 + ' 01:55,https://search.example/?q=how+to+fake+exif+gps+location,"How to fake photo GPS"',
      date2 + ' 02:20,https://search.example/?q=non+extradition+countries+with+good+beaches,"Non-extradition islands"',
      date2 + ' 03:10,https://hiddenwiki.onion/flag-store,"The Hidden Wiki — Flag Bazaar"'
    ].join('\n'));

    addVault(
      'Browser/SavedLogins.vault',
      pw.logins,
      'Check the torn notebook photo: Pictures/Receipts_Evidence/REC_04_sticky_passwords.jpg',
      'Chrome Exported Saved Passwords',
      [
        '=== UNLOCKED: BROWSER SAVED LOGINS ===',
        'LuxMatch VIP:        ' + handle + '_single@burner.local / DiamondHeart99!',
        'Cayman Meridian:     vesper_exec / ' + pw.cayman,
        coin + ' Multisig:   admin_rug / ToTheMoonZero!',
        'Hidden Wiki Mirror:  shadow_buyer / SpendYourFlags',
        '',
        'HIDDEN VAULT FLAG: ' + fLogins
      ].join('\n')
    );

    addFile('Browser/Incognito_CrashDump.log', [
      '[CHROME CRASH DUMP — INCOGNITO SESSION RECOVERY]',
      'Tab 1: "Can a prenup take my dog if I cheated in ' + dest.city + '"',
      'Tab 2: "Delete voicemail after sending urgent"',
      'Tab 3: "How to tell if a private investigator is following my Porsche"',
      'Memory Residual String: ' + fIncog
    ].join('\n'));

    addVault(
      'Downloads/Secret_Archive.zip.locked',
      pw.archive,
      'Check the torn notebook photo: Pictures/Receipts_Evidence/REC_04_sticky_passwords.jpg',
      'Backup Archive of Deleted Evidence',
      [
        '=== UNLOCKED: SECRET_ARCHIVE.ZIP ===',
        'Extracted 3 files:',
        '  1. original_audit_numbers.csv (shows $1.94M shortfall)',
        '  2. ' + dest.city + '_private_jet_manifest.pdf',
        '  3. backup_key.txt -> ' + fArchive
      ].join('\n')
    );

    /* Encoding challenges for base64 -d, xxd -r, tr / rot13, and autodecode! */
    const rawB64 = 'DECODED BASE64 SECRET: ' + owner + ' hid an extra stash in ' + dest.city + '! Flag: ' + fB64 + '\n';
    const rawHex = 'HEX DECODED: ' + cfo + ' kept a copy of the Cayman ledger! Flag: ' + fHex + '\n';
    const rawRot = 'ROT13 CONFESSION: ' + intern + ' already emailed the SEC everything! Flag: ' + fRot;
    if (tier === 4) {
      addFile('Projects/hidden_payload.b64', toBase64(toBase64(rot13(rawB64))));
      addFile('Projects/hex_clue.hex', toHex(toBase64(rawHex)));
      addFile('Projects/rot13_confession.txt', rot13(toBase64(rot13(rawRot))));
    } else if (tier === 3) {
      addFile('Projects/hidden_payload.b64', toBase64(rot13(rawB64)));
      addFile('Projects/hex_clue.hex', toHex(rot13(rawHex)));
      addFile('Projects/rot13_confession.txt', rot13(toBase64(rawRot)));
    } else {
      addFile('Projects/hidden_payload.b64', toBase64(rawB64));
      addFile('Projects/hex_clue.hex', toHex(rawHex));
      addFile('Projects/rot13_confession.txt', rot13(rawRot));
    }

    addFile('Projects/alibi_generator.js', [
      '// Quick script ' + ownerFirst + ' wrote to generate fake conference excuses',
      'const excuses = ["Flight delayed in ' + alibiCity + '", "Wi-Fi down at hotel", "Phone fell in soup"];',
      'console.log("Alibi:", excuses[Math.floor(Math.random() * excuses.length)]);'
    ].join('\n'));

    /* Realistic auth.log scaled by difficulty with buried flag anomaly! */
    const authTotal = tier === 1 ? 45 : tier === 2 ? 110 : tier === 3 ? 240 : 420;
    const authHit = tier === 1 ? 28 : tier === 2 ? 73 : tier === 3 ? 173 : 317;
    const logLines = [];
    for (let i = 1; i <= authTotal; i++) {
      const hh = String(Math.floor(i / 5) % 24).padStart(2, '0');
      const mm = String((i * 7) % 60).padStart(2, '0');
      if (i === authHit) {
        logLines.push('Aug ' + d2 + ' ' + hh + ':' + mm + ':14 ' + handle + '-pc sshd[9914]: ACCEPTED keycard-clone for root from 10.44.8.19 port 51204 — ANOMALY_TOKEN=' + fAuthLog);
      } else if (tier >= 3 && i % 19 === 0) {
        logLines.push('Aug ' + d2 + ' ' + hh + ':' + mm + ':22 ' + handle + '-pc sshd[' + (4100 + i) + ']: Failed password for invalid user admin from 198.51.100.' + (i % 250) + ' port ' + (42000 + i) + ' — ANOMALY_CHECK=FALSE_POSITIVE');
      } else {
        logLines.push('Aug ' + d2 + ' ' + hh + ':' + mm + ':0' + (i % 9) + ' ' + handle + '-pc systemd[1]: session check ok for uid=1000 (' + handle + ')');
      }
    }
    addFile('System/auth.log', logLines.join('\n'));

    addFile('System/Clipboard_History.txt', [
      '=== OS CLIPBOARD RING BUFFER (LAST 6 COPIES) ===',
      '[1] "I swear I was in ' + alibiCity + ' the whole weekend!!"',
      '[2] ' + burnerPhone,
      '[3] ' + wireAmt,
      '[4] https://hiddenwiki.onion/flag-store',
      '[5] ' + fClip,
      '[6] rm -rf Pictures/.private_vault  (cancelled)'
    ].join('\n'));

    addFile('System/USB_Mount_History.log', [
      date1 + ' 23:10  MOUNT /dev/sdb1  "SANDISK_CAYMAN_BACKUP" (64GB)',
      date2 + ' 00:52  MOUNT /dev/sdb1  "CLONED_RFID_DUMPS" (16GB)',
      date2 + ' 01:47  EJECT /dev/sdb1  (4.2 GB written in 3 minutes)'
    ].join('\n'));

    addFile('Trash/oops_wrong_chat.txt', [
      'Drafted message accidentally pasted into #general instead of ' + loverFirst + ':',
      '"Pack the swimsuit babe, ' + spouse + ' thinks I\'m in ' + alibiCity + ' until Tuesday 😘"',
      'Deleted after 4 seconds. 37 coworkers already screenshotted it.'
    ].join('\n'));

    addFile('Trash/.burn_after_reading', [
      'YOU FOUND A HIDDEN DOTFILE IN THE TRASH!',
      'Inside is a torn receipt from ' + pi + ' proving ' + spouse + ' hired them 3 weeks ago.',
      'Flag: ' + fTrash
    ].join('\n'));

    const sshCard = [
      'SSH & VAULT RECOVERY CARD (HIDDEN IN ~/.ssh):',
      '- Diary vault:     see Desktop/TODO_URGENT_DELETE.txt + hotel room in IMG_4801',
      '- Cayman vault:    see Pictures/Screenshots/SC_01_leaked_imessage.png',
      '- Audit vault:     see Pictures/Screenshots/SC_03_slack_exec_coverup.png',
      '- Burner enc:      see sticky note in Pictures/CameraRoll/IMG_4822_afterhours_desk.jpg',
      '- Pin vault:       see door code in Documents/Affairs_And_Secrets/Secret_Apartment_Lease.txt',
      '- 3 more vaults:   see Pictures/Receipts_Evidence/REC_04_sticky_passwords.jpg',
      'Bonus Hidden SSH Flag: ' + fSsh
    ].join('\n');
    if (tier === 4) {
      addFile('.ssh/.audit_token', toBase64('EXPERT HIDDEN SSH AUDIT TOKEN: ' + fSsh + '\n'));
    } else if (tier === 3) {
      addFile('.ssh/.vault_recovery_hint', '# ROT13-ENCODED RECOVERY CARD (HARD MODE)\n' + rot13(sshCard));
    } else {
      addFile('.ssh/.vault_recovery_hint', sshCard);
    }

    if (tier === 1) {
      addFile('EASY_INVESTIGATION_GUIDE.txt', [
        '========================================================================',
        '  🟢 EASY MODE — STARTER INVESTIGATION GUIDE (Seed #' + seed + ')',
        '========================================================================',
        '1. PHOTO FLAGS (24 total): run `open Pictures/CameraRoll/IMG_4801_rooftop_champagne.jpg`',
        '   and inspect every photo in Pictures/CameraRoll/, Screenshots/, Receipts_Evidence/.',
        '2. ENCODED CLUES IN Projects/:',
        '   - `base64 -d Projects/hidden_payload.b64`',
        '   - `xxd -r -p Projects/hex_clue.hex`',
        '   - `tr A-Za-z N-ZA-Mn-za-m < Projects/rot13_confession.txt`',
        '3. HIDDEN DOTFILES & LOGS:',
        '   - `cat .bash_history`, `cat .ssh/.vault_recovery_hint`, `cat Trash/.burn_after_reading`',
        '   - `grep ANOMALY System/auth.log`',
        '4. ALL 8 VAULT CLUE LOCATIONS:',
        '   - Private_Diary.vault     -> Desktop/TODO_URGENT_DELETE.txt + IMG_4801 room #',
        '   - Cayman_Wire.vault       -> Pictures/Screenshots/SC_01_leaked_imessage.png',
        '   - Audit_Coverup.vault     -> Pictures/Screenshots/SC_03_slack_exec_coverup.png',
        '   - Burner_Messages.enc     -> Pictures/CameraRoll/IMG_4822_afterhours_desk.jpg',
        '   - .secrets/.burner_pin.enc-> Documents/Affairs_And_Secrets/Secret_Apartment_Lease.txt',
        '   - 3 remaining vaults      -> Pictures/Receipts_Evidence/REC_04_sticky_passwords.jpg',
        '========================================================================'
      ].join('\n'));
    } else if (tier >= 3) {
      addFile('Downloads/corrupted_export_01.tmp', '0xDEADBEEF // truncated archive header (decoy artifact — no valid flag here)\n');
      addFile('System/cron_audit_noise.log', Array.from({ length: tier === 4 ? 60 : 25 }, (_, i) =>
        date2 + ' 0' + (i % 9) + ':' + String((i * 11) % 60).padStart(2, '0') + ' CRON[88' + i + ']: (root) CMD (/usr/local/bin/rotate_cache --quiet) status=0'
      ).join('\n'));
      addFile('Documents/Finances/Decoy_Expense_Dump.csv', 'date,vendor,category,amount,notes\n' +
        date1 + ',Office Depot,Supplies,$142.19,Printer toner\n' +
        date1 + ',Metro Parking,Travel,$38.00,Garage receipt\n' +
        date2 + ',CloudHost LLC,Hosting,$899.00,Staging cluster\n');
    }

    addVault(
      '.secrets/.burner_pin.enc',
      pw.pin,
      'Same 6-digit door code as the secret apartment lease in Documents/Affairs_And_Secrets/Secret_Apartment_Lease.txt',
      'Hidden Burner SIM & Safe Combo',
      [
        '=== UNLOCKED: .BURNER_PIN.ENC ===',
        'Wall Safe Combo: 14-28-09',
        'Burner SIM PUK:  88410299',
        'Escape Flight:   Private charter booked under alias "M. Vance"',
        '',
        'HIDDEN VAULT FLAG: ' + fPin
      ].join('\n')
    );

    const histLines = [
      'cd Pictures/CameraRoll',
      'ls -la',
      'exif IMG_4801_rooftop_champagne.jpg',
      'echo "hope nobody reads .bash_history: ' + fHistory + '" > /dev/null',
      'grep -rn "Cayman" Documents/',
      'rm -f Trash/oops_wrong_chat.txt   # oops forgot to actually run it',
      'base64 -d Projects/hidden_payload.b64',
      'clear'
    ].join('\n');
    addFile('.bash_history', histLines);
    addFile('.zsh_history', histLines);

    return {
      world: 'drama',
      seed,
      difficulty: diff,
      title: owner + '\'s Drama PC',
      owner,
      handle,
      summary: owner + ' (' + company + ') — secret trip to ' + dest.city + ' with ' + lover + ', ' + wireAmt + ' offshore wire with CFO ' + cfo + ', ' + coin + ' rugpull & HOA war.',
      files,
      vaults,
      media,
      flags
    };
  }

  function applyAiDrama(worldData, ai) {
    if (!worldData || !ai || typeof ai !== 'object') return false;
    if (ai.scandalTitle) worldData.summary = String(ai.scandalTitle).slice(0, 180) + ' · ' + worldData.summary;
    if (ai.breakingEmail) {
      worldData.files['Mail/Inbox/00_BREAKING_SCANDAL.eml'] =
        'From: anonymous-insider@leakdrop.example\nTo: ' + worldData.handle + '@corp.local\nSubject: ' + (ai.scandalTitle || 'WE KNOW EVERYTHING') + '\n\n' + String(ai.breakingEmail);
    }
    if (ai.groupChat) {
      worldData.files['Messages/GroupChats/AI_Leaked_Meltdown.txt'] =
        '=== LEAKED GROUP CHAT (SEED #' + worldData.seed + ' · AI GENERATED DRAMA) ===\n\n' + String(ai.groupChat);
    }
    if (ai.secretDiary) {
      worldData.files['Documents/Affairs_And_Secrets/AI_Bonus_Confession.txt'] =
        '=== UNFILTERED CONFESSION (SEED #' + worldData.seed + ') ===\n\n' + String(ai.secretDiary);
    }
    if (ai.tabloidHeadline && worldData.media) {
      const tab = worldData.media.find(m => m.template === 'tabloid_clipping');
      if (tab) {
        tab.headline = String(ai.tabloidHeadline).toUpperCase().slice(0, 90);
        if (ai.tabloidBody) tab.body = String(ai.tabloidBody).slice(0, 340);
      }
    }
    worldData.aiEnriched = true;
    return true;
  }

  async function enrichWithAI(worldData) {
    if (!worldData) return false;
    const store = (typeof window !== 'undefined' && window.MoundSandboxStore) || null;
    const cached = store && store.getAiStory ? store.getAiStory('drama', worldData.seed) : null;
    if (cached) return applyAiDrama(worldData, cached);
    const aiApi = typeof A !== 'undefined' && A && A.ai;
    if (!aiApi || typeof aiApi.stream !== 'function') return false;
    try {
      const model = typeof aiApi.localModel === 'function' ? await aiApi.localModel() : '';
      if (!model) return false;
      const prompt = 'You are writing fictional, juicy, PG-13 soap-opera corporate & personal PC drama for a computer forensics sandbox game (Seed #' + worldData.seed + '). ' +
        'Owner: ' + worldData.owner + '. Premise: ' + worldData.summary + '.\n' +
        'Invent a BRAND-NEW wild twist unique to Seed #' + worldData.seed + '. Reply with ONLY valid JSON (no markdown fences) with keys: ' +
        'scandalTitle (short punchy title), breakingEmail (4-6 juicy lines), groupChat (5 funny chaotic text lines between friends/coworkers), secretDiary (4 dramatic lines), tabloidHeadline (ALL CAPS headline), tabloidBody (2 sentences).';
      const raw = await aiApi.stream([{ role: 'user', content: prompt }], () => { });
      const m = String(raw || '').match(/\{[\s\S]*\}/);
      if (!m) return false;
      const parsed = JSON.parse(m[0]);
      if (store && store.setAiStory) store.setAiStory('drama', worldData.seed, parsed);
      return applyAiDrama(worldData, parsed);
    } catch (e) { return false; }
  }

  const api = { build, enrichWithAI, applyAiDrama, DIFFICULTIES, resolveDifficulty };
  if (typeof window !== 'undefined') window.MoundSandboxDrama = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
