/* MoundShell Sandbox World 2: Massive Seeded "Murder Mystery" Investigation Game.
   Generates an expansive 90+ file, 20-photo forensic homicide investigation PC with:
   - Randomized setting, victim, time of death, weapon, motive, and 7 richly written suspects
   - 1 true killer with a 100% logically provable 4-way contradiction web across keycard logs,
     CCTV photos, Wi-Fi/valet alibi checks, forensics reports, and password-protected victim vaults
   - Juicy red-herring scandals for every innocent suspect so you MUST cross-reference evidence
   - 10 bonus hidden FLAG{...} codes (+1 pt each) + +5 Bonus Flag Points for solving via `accuse`!
   - Deterministic seeded PRNG so clicking "Scramble" creates an entirely fresh homicide case! */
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

  function rot13(str) {
    return String(str).replace(/[a-zA-Z]/g, c => {
      const base = c <= 'Z' ? 65 : 97;
      return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
    });
  }

  const DIFFICULTIES = [
    { id: 'easy', tier: 1, icon: '🟢', name: 'Easy', label: 'Easy', solveBonus: 5, desc: 'Rookie checklist, labeled security logs, and generous vault hints.' },
    { id: 'normal', tier: 2, icon: '🟡', name: 'Normal', label: 'Normal', solveBonus: 5, desc: 'Classic balanced 7-suspect forensic murder mystery.' },
    { id: 'hard', tier: 3, icon: '🟠', name: 'Hard', label: 'Hard', solveBonus: 7, desc: 'Anonymized badge/MAC logs, decoy traffic, and cryptic vault hints (+7 pts).' },
    { id: 'expert', tier: 4, icon: '🔴', name: 'Expert', label: 'Expert', solveBonus: 10, desc: 'Redacted hints, dense noisy logs, subtle SMS, and multi-layer ciphers (+10 pts).' }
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

  const SETTINGS = [
    { name: 'Blackwood Cliffside Manor', room: 'Mahogany Study', gps: '41.4901° N, 71.3128° W', city: 'Newport, RI' },
    { name: 'Penthouse 88 Gala — The Spire', room: 'Private Vault Library', gps: '40.7644° N, 73.9745° W', city: 'Manhattan, NY' },
    { name: 'Superyacht M/Y Obsidian Star', room: 'Owner\'s Aft Suite', gps: '43.7333° N, 7.4167° E', city: 'Monaco Harbor' },
    { name: 'Silverpeak Alpine Chateau', room: 'Cigar & Map Room', gps: '39.1911° N, 106.8175° W', city: 'Aspen, CO' },
    { name: 'Château Bellavista Vineyard', room: 'Reserve Wine Cellar', gps: '38.5025° N, 122.4697° W', city: 'Napa Valley, CA' }
  ];

  const VICTIMS = [
    { name: 'Julian Vance-Sterling', role: 'Billionaire FinTech Founder', worth: '$840M' },
    { name: 'Eleanor Ashworth', role: 'Pharma & Media Matriarch', worth: '$1.2B' },
    { name: 'Harrison Thorne', role: 'Hedge Fund Magnate', worth: '$690M' },
    { name: 'Genevieve Moreau', role: 'Luxury Art & Auction Baron', worth: '$950M' },
    { name: 'Alistair Kensington', role: 'Aerospace Tycoon', worth: '$1.5B' }
  ];

  const WEAPONS = [
    { id: 'aconite', name: 'Aconite Poison (Monkshood Extract)', trace: 'Rare botanical alkaloid residue on decanter rim & dark purple vial stain', purchase: 'Botanical Apothecary Cash Order ($420)', forensicTag: 'TOX-ALKALOID-9' },
    { id: 'candlestick', name: 'Weighted Antique Bronze Candlestick', trace: 'Oxidized green patina flecks + velvet cuff fiber caught in engraving', purchase: 'Antique Restorer Wax Polish Receipt', forensicTag: 'BLUNT-BRONZE-4' },
    { id: 'digitalis', name: 'Concentrated Digitalis (Medication Swap)', trace: 'Tampered prescription seal + latex powder + syringe micro-puncture', purchase: 'Compounding Pharmacy Courier Slip', forensicTag: 'TOX-DIGOXIN-7' },
    { id: 'letteropener', name: 'Damascus Steel Letter Opener', trace: 'Distinctive folded-steel micro-striation + monogrammed silk thread', purchase: 'Bespoke Cutlery Sharpening Tag', forensicTag: 'SHARP-STEEL-2' },
    { id: 'garrote', name: 'Braided Piano Wire', trace: 'Nickel-alloy groove marks + rosin dust transferred to collar', purchase: 'Music Supply Wire Spool Cash Receipt', forensicTag: 'LIGATURE-NI-6' }
  ];

  const FIRST_NAMES = ['Marcus', 'Vivienne', 'Damian', 'Clara', 'Sebastian', 'Nadia', 'Arthur', 'Celeste', 'Lukas', 'Helena', 'Roman', 'Camille', 'Gideon', 'Sloane'];
  const LAST_NAMES = ['Mercer', 'Voss', 'Caldwell', 'Sinclair', 'Reyes', 'Pendelton', 'Holloway', 'Cross', 'Kowalski', 'Delgado', 'Prescott', 'Marlowe', 'Thorne', 'Bellamy'];

  const ARCHETYPES = [
    { role: 'Disinherited Heir', redHerring: 'Secretly sold three of the victim\'s priceless paintings to cover $400k in Monaco poker debts.', motive: 'The victim drafted a new will cutting them out completely at midnight tonight.' },
    { role: 'Business Partner / CFO', redHerring: 'Quietly routing offshore consulting fees to a private Swiss shell company.', motive: 'The victim discovered a $14M embezzlement scheme and scheduled an FBI call for 8:00 AM.' },
    { role: 'Bitter Ex-Spouse', redHerring: 'Hired a private investigator to track the victim\'s new romance and broke into their car.', motive: 'The victim threatened to invoke an ironclad NDA penalty stripping their $25M trust.' },
    { role: 'Private Physician', redHerring: 'Prescribing off-label concierge cocktails to wealthy gala guests for cash.', motive: 'The victim uncovered their falsified clinical trial data and planned to revoke their license.' },
    { role: 'Chief of Security', redHerring: 'Accepting bribes from paparazzi to leak guest lists and floorplans.', motive: 'The victim caught them disabling vault alarms during an inside heist last month.' },
    { role: 'Investigative Biographer', redHerring: 'Secretly recording private dinner conversations with a hidden lapel mic.', motive: 'The victim had proof the biographer fabricated a Pulitzer-nominated exposé and threatened ruin.' },
    { role: 'Executive Assistant', redHerring: 'Leaking company M&A rumors to a day-trader boyfriend for kickbacks.', motive: 'The victim discovered they forged executive wire signatures and locked them in a blackmail ledger.' }
  ];

  const INNOCENT_ALIBIS = [
    { claim: 'At the main ballroom bar talking to the head sommelier from 22:25 to 23:10.', proof: 'Bar POS terminal #2 logged 3 tab charges signed by them at 22:34, 22:47, and 22:58 + sommelier signed statement.' },
    { claim: 'On the south terrace taking a 35-minute phone call with London counsel.', proof: 'Cell tower sector SOUTH-3 + carrier call detail record confirms continuous active voice call 22:28–23:04.' },
    { claim: 'Out by the valet driveway retrieving luggage from their car.', proof: 'Valet gate camera & ticket #409 timestamped their signature at 22:44 and 22:53 with two valets watching.' },
    { claim: 'In the conservatory playing chess with two other gala guests.', proof: 'Conservatory Wi-Fi AP-WEST logged continuous iPad chess session + two independent witness signatures.' },
    { claim: 'In the kitchen arguing loudly with the caterer about the dessert menu.', proof: 'Four kitchen staff signed affidavits confirming they never left the kitchen between 22:30 and 23:05.' },
    { claim: 'Sitting in the guest library livestreaming a cello rehearsal to followers.', proof: 'Router bandwidth log shows uninterrupted 4.8 Mbps upstream livestream from Library AP-EAST 22:20–23:12.' }
  ];

  const KILLER_FAKE_ALIBIS = [
    'I retired early to Guest Suite 2B with a migraine at 22:15 and never left my room until the screams.',
    'I stepped out to the garden gazebo alone for fresh air from 22:30 to 23:00 — nobody saw me.',
    'I was reading alone in the upstairs smoking lounge with my phone on Airplane Mode from 22:20 to 23:05.'
  ];

  const COLORS = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6'];

  function build(seedInput, diffInput) {
    const seed = (Math.abs(parseInt(seedInput, 10)) || 77104) % 999999 || 1;
    const diff = resolveDifficulty(diffInput);
    const tier = diff.tier;
    const rand = mulberry32(seed ^ 0x5F19C3);
    const pick = arr => arr[Math.floor(rand() * arr.length)];
    const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
    const hexTok = n => Array.from({ length: n }, () => '0123456789ABCDEF'[Math.floor(rand() * 16)]).join('');

    const shuffle = arr => {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };

    const setting = pick(SETTINGS);
    const victim = pick(VICTIMS);
    const weapon = pick(WEAPONS);
    const caseNo = 'HOM-' + (2026) + '-' + String(seed % 9000 + 1000);
    const dateStr = '2026-10-' + String(int(12, 26));
    const todMin = int(41, 52);
    const todExact = '22:' + String(todMin).padStart(2, '0');
    const todWindow = '22:38 – 22:56';
    const enterTime = '22:' + String(todMin - 3).padStart(2, '0') + ':14';
    const exitTime = '22:' + String(todMin + 4).padStart(2, '0') + ':49';

    /* Build 7 unique suspects */
    const fNames = shuffle(FIRST_NAMES).slice(0, 7);
    const lNames = shuffle(LAST_NAMES).slice(0, 7);
    const killerIdx = Math.floor(rand() * 7);
    const innAlibis = shuffle(INNOCENT_ALIBIS);
    let innPtr = 0;

    const suspects = ARCHETYPES.map((arch, idx) => {
      const full = fNames[idx] + ' ' + lNames[idx];
      const slug = lNames[idx];
      const isKiller = idx === killerIdx;
      const badgeId = 'RFID-' + String(401 + idx);
      const mac = 'A4:C3:F0:' + hexTok(2) + ':' + hexTok(2) + ':' + hexTok(2);
      const alibiObj = isKiller ? null : innAlibis[innPtr++];
      return {
        idx,
        name: full,
        first: fNames[idx],
        last: slug,
        role: arch.role,
        isKiller,
        badgeId,
        mac,
        color: COLORS[idx % COLORS.length],
        redHerring: arch.redHerring,
        motive: arch.motive,
        statedAlibi: isKiller ? pick(KILLER_FAKE_ALIBIS) : alibiObj.claim,
        alibiProof: isKiller
          ? 'UNCORROBORATED! Zero witness sightings, zero bar/valet receipts, AND Wi-Fi/Keycard/CCTV logs contradict this claim!'
          : alibiObj.proof
      };
    });

    const killer = suspects[killerIdx];
    const vaultPass1 = 'estate' + int(1000, 9999);
    const vaultPass2 = killer.last.toLowerCase().slice(0, 4) + int(100, 999);

    const seedTag = seed.toString(36).toUpperCase();
    const flags = [];
    const mkFlag = (tag, source, folder) => {
      const code = 'FLAG{' + tag + '_' + seedTag + '_' + hexTok(4) + '}';
      flags.push({ code, source, folder });
      return code;
    };

    const files = {};
    const vaults = {};
    const media = [];
    const addFile = (path, content) => { files[path] = String(content); };
    const addVault = (path, password, hint, title, decryptedContent) => {
      const effectiveHint = tier === 1
        ? (hint + '  [Easy Tip: ' + password.length + ' chars, starts with "' + password.slice(0, 2) + '..."]')
        : tier === 2
          ? hint
          : tier === 3
            ? ('[Hard Mode] ' + scrubHintPaths(hint))
            : '[REDACTED — Expert Mode: zero vault hints. Inspect evidence photos & encoded trash yourself.]';
      vaults[path] = { path, password, hint: effectiveHint, title, decrypted: decryptedContent };
      files[path] = [
        '================ ENCRYPTED EVIDENCE VAULT ================',
        'Case:       ' + caseNo,
        'Title:      ' + title,
        'Status:     LOCKED (AES-256)',
        'Difficulty: ' + diff.icon + ' ' + diff.name,
        'Hint:       ' + effectiveHint,
        '----------------------------------------------------------',
        'Unlock with: unlock ' + path + ' <password>',
        '=========================================================='
      ].join('\n');
    };

    const mediaMod = typeof window !== 'undefined' ? window.MoundSandboxMedia : (typeof require === 'function' ? (() => { try { return require('./moundshell-sandbox-media.js'); } catch (e) { return null; } })() : null);

    const addPhoto = (spec) => {
      const folder = spec.path.split('/').slice(0, -1).join('/');
      const flagCode = spec.flagTag ? mkFlag(spec.flagTag, spec.path, folder) : '';
      const fullSpec = Object.assign({
        id: 'mystery_' + media.length + '_' + seed,
        filename: spec.path.split('/').pop(),
        flag: flagCode,
        world: 'mystery',
        seed
      }, spec);
      media.push(fullSpec);
      files[spec.path] = mediaMod && mediaMod.fileTextFor
        ? mediaMod.fileTextFor(fullSpec)
        : '[EVIDENCE PHOTO — run `open ' + spec.path + '`]\nFile: ' + fullSpec.filename;
      return fullSpec;
    };

    /* ==================================================================
       20 CRIME-SCENE, FORENSICS, CCTV & SUSPECT EVIDENCE PHOTOS
       ================================================================== */
    addPhoto({
      path: 'Evidence_Photos/01_Crime_Scene_Floorplan.png',
      template: 'crime_floorplan', flagTag: 'FLOORPLAN',
      venue: setting.name.toUpperCase() + ' — ' + setting.room.toUpperCase(),
      caption: 'Crime Scene Blueprint · TOD ' + todWindow + ' · CAM-04 covers ' + setting.room + ' door',
      exifDate: dateStr + ' 23:45:00', gps: setting.gps, camera: 'Forensic CAD Export'
    });

    addPhoto({
      path: 'Evidence_Photos/02_CCTV_Hallway_TOD.jpg',
      template: 'cctv_night', photoAsset: 'cctv', flagTag: 'CCTVTOD',
      camLabel: 'CAM-04 · OUTSIDE ' + setting.room.toUpperCase(),
      caption: 'Figure entering ' + setting.room + ' at ' + enterTime + ' using badge ' + killer.badgeId + '!',
      exifDate: dateStr + ' ' + enterTime, gps: setting.gps, camera: 'Axis IR Dome 1080p',
      clue: 'Timestamp matches keycard swipe of ' + killer.badgeId + ' — cross-check Security/Keycard_Access.csv!',
      aiPrompt: 'grainy night vision CCTV security camera still of upscale manor hallway outside mahogany study door, dark silhouetted figure walking toward door at night'
    });

    addPhoto({
      path: 'Evidence_Photos/03_Weapon_Forensic_Exhibit.png',
      template: 'forensic_card', flagTag: 'WEAPON',
      banner: 'FORENSIC EXHIBIT #A1 — MURDER WEAPON ANALYSIS',
      accent: '#ef4444', icon: '🧪',
      title: weapon.name.toUpperCase(),
      details: [
        'CASE: ' + caseNo + ' · ' + setting.room,
        'LAB CODE: ' + weapon.forensicTag,
        'TRACE: ' + weapon.trace.slice(0, 44),
        'PURCHASE TRAIL: ' + weapon.purchase,
        'TIME OF DEATH: ' + todExact + ' (' + todWindow + ')'
      ],
      caption: 'Forensic lab card for the murder weapon',
      exifDate: dateStr + ' 01:15:00', camera: 'Metro Lab Scanner'
    });

    addPhoto({
      path: 'Evidence_Photos/04_Victim_Desk_AfterHours.jpg',
      template: 'desk_afterhours', photoAsset: 'desk', flagTag: 'VICTIMDESK',
      screenTitle: victim.name.toUpperCase() + ' — FINAL DRAFT',
      lines: [
        '> "I know what ' + killer.first + ' did. Calling authorities at 8 AM."',
        '> Vault Blackmail_Ledger.vault updated 22:12',
        '> Sticky note password reminder left on desk bezel'
      ],
      note: 'Blackmail vault pass: ' + vaultPass1 + '  (Safe pass in deleted SMS!)',
      caption: 'Victim\'s desk photographed before body removal — check sticky note!',
      exifDate: dateStr + ' 23:28:00', gps: setting.gps, camera: 'Crime Scene Nikon Z8',
      clue: 'Yellow sticky note contains the password to Victim_PC/Blackmail_Ledger.vault!'
    });

    addPhoto({
      path: 'Evidence_Photos/05_WiFi_Intrusion_Map.png',
      template: 'router_map', flagTag: 'ESTATEWIFI',
      netName: setting.name.split(' ')[0].toUpperCase() + '_PRIVATE_5G',
      devices: [
        [killer.first + '-Phone (' + killer.mac.slice(-5) + ')', enterTime.slice(0, 5), '#ef4444', 210, 235],
        ['SmartLock-' + setting.room.split(' ')[0], enterTime.slice(0, 5), '#f59e0b', 370, 425],
        ['Ballroom-POS-02', '22:47', '#22c55e', 420, 260],
        ['Valet-Cam-North', '22:44', '#a855f7', 195, 415]
      ],
      caption: 'AP-STUDY router caught ' + killer.first + '\'s phone pinging right outside ' + setting.room + ' at ' + enterTime + '!',
      exifDate: dateStr + ' 23:55:00', camera: 'Forensic Network Dump'
    });

    addPhoto({
      path: 'Evidence_Photos/06_Torn_Will_And_Note.jpg',
      template: 'sticky_note', flagTag: 'WILLNOTE',
      heading: 'HANDWRITTEN CODICIL — ' + victim.name.toUpperCase(),
      lines: [
        'Effective Midnight ' + dateStr + ':',
        '1. All previous trusts are FROZEN pending forensic audit.',
        '2. Whoever thinks they can silence me before 8:00 AM is mistaken.',
        '3. Evidence against ' + killer.role + ' is sealed in Secret_Safe_Contents.vault.',
        '4. Safe pass: first 4 letters of their last name + ' + vaultPass2.slice(4)
      ],
      caption: 'Torn handwritten note pulled from the victim\'s fireplace grate!',
      exifDate: dateStr + ' 23:39:00', camera: 'CSI Macro 100mm',
      clue: 'Explains how to construct the password for Victim_PC/Secret_Safe_Contents.vault!'
    });

    addPhoto({
      path: 'Evidence_Photos/07_Weapon_Cash_Receipt.jpg',
      template: 'receipt_paper', flagTag: 'RECEIPT',
      store: 'SPECIALTY SUPPLY HOUSE',
      storeSub: 'CASH COUNTER · NO ID CHECKED',
      items: [
        weapon.purchase.slice(0, 38),
        '1x Heavy Gloves (Black)          $28.00',
        '1x Burner SIM Top-up             $35.00',
        '----------------------------------------',
        'CARD USED FOR PARKING GARAGE: ' + killer.last.toUpperCase() + ' *4419',
        'CLERK NOTE: Buyer wore monogrammed cuff'
      ],
      caption: 'Crumpled purchase receipt recovered from estate dumpster!',
      exifDate: dateStr + ' 16:20:00', camera: 'CSI Evidence Scan'
    });

    addPhoto({
      path: 'Evidence_Photos/08_Victim_Wall_Safe.jpg',
      template: 'safe_flash', photoAsset: 'safe', flagTag: 'ESTATESAFE',
      boxLabel: victim.name.toUpperCase() + ' — BLACKMAIL ARCHIVE',
      caption: 'Victim\'s wall safe found slightly ajar after the murder',
      exifDate: dateStr + ' 23:50:00', camera: 'CSI Flash Macro'
    });

    addPhoto({
      path: 'Evidence_Photos/09_Keycard_Scanner_Badge.png',
      template: 'badge_card', flagTag: 'KEYCARD',
      org: setting.name.toUpperCase(),
      clearance: 'ESTATE ACCESS · ' + killer.badgeId,
      holder: killer.name.toUpperCase(),
      badgeNo: killer.badgeId + ' · SWIPED AT ' + enterTime,
      caption: 'RFID badge matched to ' + setting.room + ' door lock during TOD!',
      exifDate: dateStr + ' 23:59:00', camera: 'Security Audit Export'
    });

    addPhoto({
      path: 'Evidence_Photos/10_Tabloid_Breaking_News.jpg',
      template: 'tabloid_clipping', flagTag: 'HEADLINE',
      paper: 'THE MORNING DISPATCH — EXTRA EDITION',
      headline: victim.name.toUpperCase() + ' FOUND DEAD AT ' + setting.name.toUpperCase(),
      body: 'Police sealed ' + setting.name + ' after ' + victim.role + ' ' + victim.name + ' (' + victim.worth + ') was discovered dead in the ' + setting.room + ' at ' + todExact + '. Seven inner-circle guests remain detained as forensic detectives examine digital logs, CCTV stills, and encrypted files.',
      caption: 'Front-page breaking news clipping',
      exifDate: dateStr + ' 06:00:00', camera: 'Press Archive'
    });

    /* 7 Suspect Dossier Photos + 3 Atmospheric Scene Photos = 20 Total! */
    suspects.forEach((s, idx) => {
      addPhoto({
        path: 'Evidence_Photos/Suspect_' + String(idx + 1).padStart(2, '0') + '_' + s.last + '.png',
        template: 'forensic_card',
        banner: 'SUSPECT DOSSIER #' + (idx + 1) + ' · ' + s.role.toUpperCase(),
        accent: s.color, isPortrait: true, silhouette: '#64748b',
        title: s.name.toUpperCase(),
        details: [
          'ROLE: ' + s.role,
          'RFID BADGE: ' + s.badgeId,
          'PHONE MAC: ' + s.mac,
          'ALIBI: ' + s.statedAlibi.slice(0, 42) + '...',
          'RED HERRING / DRAMA: See Suspects/' + s.last + '/'
        ],
        caption: 'Police interview portrait & dossier for ' + s.name,
        exifDate: dateStr + ' 00:' + String(10 + idx * 4).padStart(2, '0') + ':00',
        camera: 'Det. Booking Cam'
      });
    });

    addPhoto({
      path: 'Evidence_Photos/18_Gala_Dinner_Table.jpg',
      template: 'dinner_candle', photoAsset: 'dinner',
      venue: setting.name.toUpperCase() + ' BANQUET',
      caption: 'Last dinner table photo before guests dispersed at 22:15',
      exifDate: dateStr + ' 21:55:00', gps: setting.gps, camera: 'Guest iPhone 16 Pro'
    });

    addPhoto({
      path: 'Evidence_Photos/19_Estate_Terrace_Night.jpg',
      template: 'rooftop_night', photoAsset: 'rooftop',
      subtitle: setting.city.toUpperCase(),
      caption: 'Terrace balcony overlooking ' + setting.city + ' where witness took London call',
      exifDate: dateStr + ' 22:38:00', gps: setting.gps, camera: 'Guest iPhone 16 Pro'
    });

    addPhoto({
      path: 'Evidence_Photos/20_Deleted_Burner_Texts.png',
      template: 'imessage_chat',
      contact: '☠️ UNKNOWN BURNER (WIPED)',
      phoneTime: '22:35 PM',
      messages: [
        { me: true, text: 'Victim is alone in the ' + setting.room + '. Moving in at ' + enterTime.slice(0, 5) + '.' },
        { me: false, text: 'Leave your phone on Airplane Mode! Don\'t let AP-STUDY log your MAC.' },
        { me: true, text: 'Too late, Wi-Fi auto-joined for 12 seconds. Doesn\'t matter, nobody checks router logs.' },
        { me: false, text: 'Hide the ' + weapon.name.split(' ')[0].toLowerCase() + ' receipt and stick to your solo alibi.' }
      ],
      caption: 'Recovered screenshot from a wiped burner phone found in the hedges!',
      exifDate: dateStr + ' 22:35:19', camera: 'Cellebrite Mobile Extraction'
    });

    /* ==================================================================
       CASE BRIEFING & FORENSICS
       ================================================================== */
    addFile('CASE_BRIEFING.txt', [
      '========================================================================',
      '  🩸  HOMICIDE INVESTIGATION FILE: ' + caseNo + '  (Seed #' + seed + ')',
      '  DIFFICULTY: ' + diff.icon + ' ' + diff.name.toUpperCase() + (diff.isRandom ? ' (Rolled from 🎲 Random)' : '') + ' — ' + diff.desc,
      '========================================================================',
      '',
      'VICTIM:        ' + victim.name + ' (' + victim.role + ', net worth ' + victim.worth + ')',
      'LOCATION:      ' + setting.name + ' — ' + setting.room + ' (' + setting.city + ')',
      'DATE:          ' + dateStr,
      'TIME OF DEATH: ' + todWindow + ' (Coroner pinpoint: ~' + todExact + ')',
      'CAUSE:         ' + weapon.name,
      '',
      'SUSPECTS DETAINED ON SITE (7):',
      ...suspects.map((s, i) => '  ' + (i + 1) + '. ' + s.name.padEnd(22) + ' [' + s.role + ']  (' + s.badgeId + ')'),
      '',
      'DETECTIVE INSTRUCTIONS:',
      '  - EVERY suspect has juicy secrets and lies, but ONLY ONE is the killer!',
      '  - Cross-reference Security/ logs, Forensics/, Victim_PC/, Suspects/*/,',
      '    and open the 20 evidence photos with `open Evidence_Photos/<photo>`!',
      '  - Useful detective commands:',
      '      case                  re-print this briefing',
      '      suspects              list all 7 suspects & stated alibis',
      '      open <photo>          inspect crime scene, CCTV & suspect photos',
      '      unlock <vault> <pw>   decrypt locked victim files',
      '      timeline              (Flag Bazaar unlock) full cross-referenced timeline',
      '      contradictions        (Flag Bazaar unlock) highlight broken alibis',
      '      accuse <name>         make your formal accusation (+' + diff.solveBonus + ' Bonus Flag Points!)',
      '  - Also 10 bonus FLAG{...} codes are hidden on Evidence Photos (+1 pt each)!',
      '  - Click 🎲 Scramble anytime for a brand-new killer, cast, weapon & mystery!',
      ...(tier === 1 ? [
        '',
        '🟢 EASY MODE — ROOKIE DETECTIVE CHECKLIST:',
        '  1. Check `cat Security/Keycard_Access.csv` for who unlocked ' + setting.room + ' during ' + todWindow + '.',
        '  2. Confirm their phone MAC in `cat Security/WiFi_Router_DHCP.csv` on AP-STUDY-CORRIDOR.',
        '  3. Check `cat Suspects/<LastName>/04_Alibi_Check.txt` — 6 alibis are proven, 1 is UNCORROBORATED.',
        '  4. Run `open Evidence_Photos/02_CCTV_Hallway_TOD.jpg` and then `accuse <name>`!'
      ] : []),
      '========================================================================'
    ].join('\n'));

    addFile('Forensics/Autopsy_Report.txt', [
      'MEDICAL EXAMINER AUTOPSY REPORT — ' + caseNo,
      'Decedent:       ' + victim.name,
      'Time of Death:  Between ' + todWindow + ' (estimated peak: ' + todExact + ')',
      'Primary Cause:  ' + weapon.name,
      'Forensic Trace: ' + weapon.trace,
      'Lab Ref Code:   ' + weapon.forensicTag,
      'Note:           Victim\'s wristwatch shattered at ' + todExact + ' during struggle/collapse.'
    ].join('\n'));

    addFile('Forensics/DNA_And_Fibers.txt', [
      'TRACE EVIDENCE & FIBER LAB — ' + caseNo,
      '1. Sample #1 (Door handle): Multiple staff & guest prints (inconclusive).',
      '2. Sample #2 (Weapon trace): ' + weapon.trace + '.',
      '3. Sample #3 (Trash recovery): Crumpled cash receipt for "' + weapon.purchase + '" — see Evidence_Photos/07_Weapon_Cash_Receipt.jpg!',
      tier >= 3
        ? '4. Sample #4 (Study doorway): Partial size 10.5 formal dress shoe print — inconclusive without correlating Security/ logs.'
        : '4. Sample #4 (Study doorway): Faint footprint matching size of ' + killer.role + ' shoes.'
    ].join('\n'));

    addFile('Forensics/Crime_Scene_Notes.txt', [
      'DETECTIVE FIRST-RESPONDER WALKTHROUGH (' + dateStr + ' 23:25):',
      '- Victim found inside ' + setting.room + ' behind locked RFID door.',
      '- Wall safe stood 2 inches ajar; Blackmail_Ledger.vault & Secret_Safe_Contents.vault copied from desk PC.',
      '- Fireplace contained a half-burned codicil (photographed as Evidence_Photos/06_Torn_Will_And_Note.jpg).',
      '- Every innocent guest claims an alibi with witnesses/receipts — verify EACH ONE in Security/ & Suspects/!'
    ].join('\n'));

    /* ==================================================================
       SECURITY LOGS (KEYCARDS, WIFI, VALET, CCTV — 100% CONSISTENT!)
       ================================================================== */
    const keyHeader = 'timestamp,door,badge_id,holder,result';
    const keyEntries = [
      dateStr + ' 21:40:11,Main_Ballroom,RFID-400,' + (tier >= 3 ? 'UNMAPPED' : victim.name) + ',GRANTED',
      dateStr + ' 22:08:02,' + setting.room.replace(/\s+/g, '_') + ',RFID-400,' + (tier >= 3 ? 'UNMAPPED' : victim.name) + ',GRANTED'
    ];
    suspects.forEach((s, i) => {
      if (!s.isKiller) {
        keyEntries.push(dateStr + ' 22:' + String(18 + i * 4).padStart(2, '0') + ':19,Ballroom_Or_Terrace,' + s.badgeId + ',' + (tier >= 3 ? 'UNMAPPED' : s.name) + ',GRANTED');
        if (tier >= 3) {
          keyEntries.push(dateStr + ' 21:' + String(12 + i * 6).padStart(2, '0') + ':04,West_Corridor_Door,' + s.badgeId + ',UNMAPPED,GRANTED');
          keyEntries.push(dateStr + ' 23:' + String(19 + i).padStart(2, '0') + ':31,Main_Ballroom,' + s.badgeId + ',UNMAPPED,GRANTED');
        }
      }
    });
    if (tier === 4) {
      for (let d = 0; d < 18; d++) {
        const hh = d < 9 ? '21' : '22';
        const mm = String((d * 3 + 5) % 58).padStart(2, '0');
        const ss = String((d * 17 + 11) % 59).padStart(2, '0');
        keyEntries.push(dateStr + ' ' + hh + ':' + mm + ':' + ss + ',Service_Pantry,RFID-' + (510 + d) + ',UNMAPPED,GRANTED');
      }
    }
    keyEntries.push(dateStr + ' ' + enterTime + ',' + setting.room.replace(/\s+/g, '_') + ',' + killer.badgeId + ',' + (tier >= 3 ? 'UNMAPPED' : killer.name) + ',GRANTED' + (tier <= 2 ? '  <-- INSIDE TOD WINDOW' : ''));
    keyEntries.push(dateStr + ' ' + exitTime + ',' + setting.room.replace(/\s+/g, '_') + ',' + killer.badgeId + ',' + (tier >= 3 ? 'UNMAPPED' : killer.name) + ',EXIT_SENSOR');
    keyEntries.push(dateStr + ' 23:18:05,' + setting.room.replace(/\s+/g, '_') + ',RFID-999,' + (tier >= 3 ? 'STAFF_MASTER' : 'Estate_Butler_Discovery') + ',GRANTED');
    if (tier >= 3) keyEntries.sort();
    addFile('Security/Keycard_Access.csv', [keyHeader, ...keyEntries].join('\n'));

    const wifiHeader = 'timestamp,access_point,mac_address,device_owner,signal_dbm';
    const wifiEntries = [];
    suspects.forEach((s, i) => {
      const ap = s.isKiller ? 'AP-STUDY-CORRIDOR' : pick(['AP-BALLROOM-BAR', 'AP-TERRACE-SOUTH', 'AP-CONSERVATORY', 'AP-KITCHEN', 'AP-LIBRARY-EAST']);
      const tm = s.isKiller ? enterTime : ('22:' + String(32 + i * 3).padStart(2, '0') + ':40');
      wifiEntries.push(dateStr + ' ' + tm + ',' + ap + ',' + s.mac + ',' + (tier >= 3 ? 'UNKNOWN_CLIENT' : s.name) + ',-' + (38 + i * 3));
      if (tier >= 3 && !s.isKiller) {
        wifiEntries.push(dateStr + ' 21:' + String(44 + i * 2).padStart(2, '0') + ':12,AP-STUDY-CORRIDOR,' + s.mac + ',UNKNOWN_CLIENT,-' + (62 + i));
      }
    });
    if (tier === 4) {
      for (let d = 0; d < 16; d++) {
        wifiEntries.push(dateStr + ' 22:' + String((d * 4 + 2) % 58).padStart(2, '0') + ':09,AP-BALLROOM-BAR,B8:27:EB:10:4A:' + String(10 + d).padStart(2, '0') + ',UNKNOWN_CLIENT,-' + (50 + (d % 15)));
      }
    }
    if (tier >= 3) wifiEntries.sort();
    addFile('Security/WiFi_Router_DHCP.csv', [wifiHeader, ...wifiEntries].join('\n'));

    addFile('Security/CCTV_Motion_Index.log', [
      dateStr + ' 22:08:04  CAM-04 (' + setting.room + ' Hallway): Victim ' + victim.name + ' enters alone.',
      dateStr + ' 22:25:10  CAM-01 (Main Ballroom): Multiple guests visible at bar and terrace.',
      dateStr + ' 22:44:02  CAM-07 (Valet Driveway): Guest retrieving luggage under bright lights.',
      dateStr + ' ' + enterTime + '  CAM-04 (' + setting.room + ' Hallway): Hooded figure unlocks ' + setting.room + (tier === 4 ? ' (badge unreadable on low-light feed — correlate Security/Keycard_Access.csv at TOD)' : (' with ' + killer.badgeId)) + ' -> saved as Evidence_Photos/02_CCTV_Hallway_TOD.jpg!',
      dateStr + ' ' + exitTime + '  CAM-04 (' + setting.room + ' Hallway): Same figure exits hurriedly toward service stairs.'
    ].join('\n'));

    /* ==================================================================
       VICTIM PC & LOCKED VAULTS
       ================================================================== */
    addFile('Victim_PC/Emails_Last_48h.txt', [
      '=== VICTIM INBOX EXCERPTS (' + victim.name + ') ===',
      ...suspects.map(s =>
        'From: ' + s.name + ' (' + s.role + ')\nSubject: We need to talk tonight\nBody: Please don\'t make a scene at the gala. Give me until Monday to fix everything.\n---'
      )
    ].join('\n'));

    addVault(
      'Victim_PC/Blackmail_Ledger.vault',
      vaultPass1,
      'Check the yellow sticky note on the monitor in Evidence_Photos/04_Victim_Desk_AfterHours.jpg',
      victim.name + '\'s Private Leverage Ledger',
      [
        '=== UNLOCKED: VICTIM BLACKMAIL & LEVERAGE LEDGER ===',
        ...suspects.map(s => '• ' + s.name + ' (' + s.role + '): ' + (s.isKiller ? s.motive + ' [MEETING SCHEDULED ' + todExact + ' — CRITICAL THREAT]' : s.redHerring)),
        '',
        'NOTE: Full evidence dossier against the #1 threat is locked in Victim_PC/Secret_Safe_Contents.vault!'
      ].join('\n')
    );

    addVault(
      'Victim_PC/Secret_Safe_Contents.vault',
      vaultPass2,
      'Check the torn handwritten codicil in Evidence_Photos/06_Torn_Will_And_Note.jpg (or decode Trash_And_Deleted/deleted_burner_sms.b64)',
      'Victim\'s Emergency "If I Die" Insurance Folder',
      [
        '=== UNLOCKED: IF ANYTHING HAPPENS TO ME ===',
        'Written by ' + victim.name + ' on ' + dateStr + ' at 22:15:',
        '',
        'If I am found dead tonight, look straight at ' + killer.name + ' (' + killer.role + ').',
        'Reason: ' + killer.motive,
        'They tried to buy my silence an hour ago and threatened me when I refused.',
        'I also noticed their RFID badge (' + killer.badgeId + ') had unauthorized clearance for the ' + setting.room + '.'
      ].join('\n')
    );

    /* ==================================================================
       7 SUSPECT FOLDERS (35 FILES!)
       ================================================================== */
    suspects.forEach(s => {
      const dir = 'Suspects/' + s.last;
      addFile(dir + '/01_Sworn_Statement.txt', [
        'SWORN POLICE STATEMENT — ' + s.name.toUpperCase() + ' (' + s.role + ')',
        'Case: ' + caseNo + ' | Recorded: ' + dateStr + ' 00:30',
        '',
        'Q: Where were you between ' + todWindow + '?',
        'A: "' + s.statedAlibi + '"',
        '',
        'Q: Did you argue with ' + victim.name + ' tonight?',
        'A: "Everyone argues with ' + victim.name.split(' ')[0] + '. Check the other guests — they had way more to lose than I did!"'
      ].join('\n'));

      addFile(dir + '/02_Text_Messages.log', s.isKiller ? (tier === 4 ? [
        '=== RECOVERED SMS LOG: ' + s.name + ' ===',
        '[' + dateStr + ' 15:40] To Unknown: Errand handled in cash. Receipt disposed.',
        '[' + dateStr + ' 21:58] To ' + victim.name + ': Still on for our private discussion later. No witnesses.',
        '[' + dateStr + ' 22:30] [MESSAGE DELETED — SEE Evidence_Photos/20_Deleted_Burner_Texts.png]'
      ].join('\n') : [
        '=== RECOVERED SMS LOG: ' + s.name + ' ===',
        '[' + dateStr + ' 15:40] To Unknown: Picked up the ' + weapon.purchase.split(' ')[0] + ' order in cash. Nobody knows.',
        '[' + dateStr + ' 21:58] To ' + victim.name + ': Meet me in the ' + setting.room + ' at ' + enterTime.slice(0, 5) + '. Alone.',
        '[' + dateStr + ' 22:30] [MESSAGE DELETED — SEE Evidence_Photos/20_Deleted_Burner_Texts.png]'
      ].join('\n')) : [
        '=== RECOVERED SMS LOG: ' + s.name + ' ===',
        '[' + dateStr + ' 19:15] Friend: Are you still stressed about ' + s.redHerring.slice(0, 60) + '?',
        '[' + dateStr + ' 19:18] ' + s.first + ': Don\'t text about that!! Yes, I\'m terrified ' + victim.name.split(' ')[0] + ' will find out.',
        '[' + dateStr + ' 22:45] ' + s.first + ': Still stuck with people here — will call you after midnight.'
      ].join('\n'));

      addFile(dir + '/03_Financial_Audit.csv', [
        'date,account,description,amount',
        dateStr + ',' + s.last.toUpperCase() + ' *4419,"Gala Attire & Car Service",-1240.00',
        s.isKiller
          ? (dateStr + ',' + s.last.toUpperCase() + ' *4419,"Parking Garage next to Specialty Supply House (' + weapon.purchase + ')",-24.00')
          : (dateStr + ',' + s.last.toUpperCase() + ' *4419,"Unrelated personal wire (Red Herring — ' + s.role + ')",-18500.00')
      ].join('\n'));

      addFile(dir + '/04_Alibi_Check.txt', [
        'DETECTIVE ALIBI VERIFICATION — ' + s.name,
        'Stated Alibi: ' + s.statedAlibi,
        'Verification: ' + s.alibiProof,
        'RFID Badge:   ' + s.badgeId + ' | Phone MAC: ' + s.mac
      ].join('\n'));

      addFile(dir + '/05_Background_Dossier.txt', [
        'BACKGROUND SUMMARY — ' + s.name + ' (' + s.role + ')',
        'Known Scandal / Leverage: ' + s.redHerring,
        'Potential Motive:         ' + s.motive,
        'Photo Dossier:            Evidence_Photos/Suspect_' + String(s.idx + 1).padStart(2, '0') + '_' + s.last + '.png'
      ].join('\n'));
    });

    /* Trash / encoded clue */
    const rawBurnerSms = 'RECOVERED BURNER BACKUP: Badge ' + killer.badgeId + ' entered ' + setting.room + ' at ' + enterTime +
      ' with ' + weapon.name + '. Victim Safe Vault password: ' + vaultPass2 + '\n';
    addFile('Trash_And_Deleted/deleted_burner_sms.b64',
      tier === 4 ? toBase64(toBase64(rot13(rawBurnerSms)))
        : tier === 3 ? toBase64(rot13(rawBurnerSms))
          : toBase64(rawBurnerSms)
    );

    const timeline = [
      '21:55  Last banquet dinner photo taken (Evidence_Photos/18_Gala_Dinner_Table.jpg)',
      '22:08  Victim ' + victim.name + ' enters ' + setting.room + ' alone (Keycard RFID-400)',
      '22:15  Victim writes emergency note & locks Victim_PC/Secret_Safe_Contents.vault',
      '22:35  Wiped burner phone texts: "Moving in at ' + enterTime.slice(0, 5) + '" (Evidence_Photos/20_Deleted_Burner_Texts.png)',
      enterTime + '  CRITICAL: ' + killer.badgeId + ' (' + killer.name + ') unlocks ' + setting.room + ' + AP-STUDY logs ' + killer.mac + ' + CAM-04 captures hooded figure!',
      todExact + '  Estimated Time of Death (' + weapon.name + ')',
      exitTime + '  CAM-04 captures figure exiting ' + setting.room + ' toward service stairs',
      '23:18  Butler discovers body; police seal ' + setting.name
    ];

    const contradictions = [
      '1. BROKEN ALIBI: ' + killer.name + ' claimed: "' + killer.statedAlibi + '" — zero witnesses or receipts.',
      '2. KEYCARD MATCH: Security/Keycard_Access.csv logged ' + killer.badgeId + ' (' + killer.name + ') unlocking ' + setting.room + ' at ' + enterTime + '.',
      '3. WI-FI MATCH: Security/WiFi_Router_DHCP.csv logged ' + killer.mac + ' (' + killer.name + ') on AP-STUDY-CORRIDOR at ' + enterTime + '.',
      '4. WEAPON RECEIPT: Evidence_Photos/07_Weapon_Cash_Receipt.jpg links parking card ' + killer.last.toUpperCase() + ' *4419 to "' + weapon.purchase + '".',
      '5. ALL 6 OTHER SUSPECTS: Verified by bar POS receipts, cell-tower calls, valet cams, kitchen staff, or livestream logs.'
    ];

    return {
      world: 'mystery',
      seed,
      difficulty: diff,
      solveBonus: diff.solveBonus,
      caseNo,
      title: 'Murder Mystery · ' + setting.name,
      setting,
      victim,
      weapon,
      todExact,
      todWindow,
      suspects,
      killer,
      timeline,
      contradictions,
      files,
      vaults,
      media,
      flags
    };
  }

  function applyAiMystery(worldData, ai) {
    if (!worldData || !ai || typeof ai !== 'object') return false;
    if (ai.caseTwist) {
      worldData.files['Victim_PC/00_AI_Case_Twist.txt'] =
        '=== CASE TWIST & BACKSTORY (SEED #' + worldData.seed + ' · ' + worldData.caseNo + ') ===\n\n' + String(ai.caseTwist);
    }
    if (ai.anonymousTip) {
      worldData.files['Trash_And_Deleted/anonymous_witness_tip.txt'] =
        '=== ANONYMOUS WITNESS TIP (RECOVERED) ===\n\n' + String(ai.anonymousTip);
    }
    if (ai.detectiveNotes) {
      worldData.files['Forensics/00_Detective_Field_Notes.txt'] =
        '=== LEAD DETECTIVE FIELD NOTES ===\n\n' + String(ai.detectiveNotes);
    }
    if (ai.headline && worldData.media) {
      const tab = worldData.media.find(m => m.template === 'tabloid_clipping');
      if (tab) {
        tab.headline = String(ai.headline).toUpperCase().slice(0, 90);
        if (ai.tabloidBody) tab.body = String(ai.tabloidBody).slice(0, 340);
      }
    }
    worldData.aiEnriched = true;
    return true;
  }

  async function enrichWithAI(worldData) {
    if (!worldData) return false;
    const store = (typeof window !== 'undefined' && window.MoundSandboxStore) || null;
    const cached = store && store.getAiStory ? store.getAiStory('mystery', worldData.seed) : null;
    if (cached) return applyAiMystery(worldData, cached);
    const aiApi = typeof A !== 'undefined' && A && A.ai;
    if (!aiApi || typeof aiApi.stream !== 'function') return false;
    try {
      const model = typeof aiApi.localModel === 'function' ? await aiApi.localModel() : '';
      if (!model) return false;
      const names = worldData.suspects.map(s => s.name + ' (' + s.role + ')').join(', ');
      const prompt = 'You are writing a fictional Agatha Christie-style whodunit murder mystery case (Seed #' + worldData.seed + ', Case ' + worldData.caseNo + '). ' +
        'Setting: ' + worldData.setting.name + '. Victim: ' + worldData.victim.name + '. Weapon: ' + worldData.weapon.name + '. Suspects: ' + names + '. ' +
        'DO NOT reveal who the killer is! Reply with ONLY valid JSON (no markdown fences) with keys: ' +
        'caseTwist (4 atmospheric sentences about the tense gala night), anonymousTip (3 cryptic clue lines pointing detectives to check keycard/Wi-Fi logs & photos), detectiveNotes (4 noir detective observations), headline (ALL CAPS newspaper headline), tabloidBody (2 sentences).';
      const raw = await aiApi.stream([{ role: 'user', content: prompt }], () => { });
      const m = String(raw || '').match(/\{[\s\S]*\}/);
      if (!m) return false;
      const parsed = JSON.parse(m[0]);
      if (store && store.setAiStory) store.setAiStory('mystery', worldData.seed, parsed);
      return applyAiMystery(worldData, parsed);
    } catch (e) { return false; }
  }

  const api = { build, enrichWithAI, applyAiMystery, DIFFICULTIES, resolveDifficulty };
  if (typeof window !== 'undefined') window.MoundSandboxMystery = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
