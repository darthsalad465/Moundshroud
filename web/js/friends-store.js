// Unified Cryptographic Identity & Verified Friends Store shared across MoundLounge and Multi-User Workspace.
// Uses WebCrypto ECDSA P-256 signed Friend Cards (MSF2.) with SHA-256 key-bound fingerprints, 6-emoji safety codes,
// and live cross-view synchronization so friends, identity, and Tailscale presence carry over everywhere seamlessly.
'use strict';

window.MoundFriends = (() => {
  const KEY_FRIENDS = 'moundshroud_lounge_friends';
  const KEY_FP = 'moundshroud_friend_fp';
  const KEY_ID = 'moundshroud_identity_jwk_v1';
  const KEY_NAME = 'moundshroud_lounge_name';
  const KEY_ROOM_NAME = 'moundshroud_room_name';
  const KEY_GH = 'moundshroud_room_gh';
  const KEY_GH_NR = 'moundshroud_room_gh_nr';

  const EMOJIS = [
    '🦊', '⚡', '🛡️', '🌊', '🔮', '🍀', '🦉', '🔥',
    '🌙', '🧭', '🦅', '💎', '🌲', '🐙', '🚀', '🎯',
    '🐝', '🌋', '❄️', '🎵', '🦋', '⚓', '🧩', '🌟',
    '🐺', '🍀', '🪐', '🐉', '🦚', '🗝️', '🌈', '🦁'
  ];

  const enc = new TextEncoder();
  const b64 = u8 => btoa(String.fromCharCode(...u8));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const hexFp = buf => Array.from(new Uint8Array(buf).slice(0, 8), x => x.toString(16).padStart(2, '0').toUpperCase())
    .join('').match(/.{4}/g).join('-');

  function emojiCode(fp) {
    const clean = String(fp || '').replace(/[^A-F0-9]/gi, '');
    if (clean.length < 12) return '🛡️-🔐-⚡-🌊-🔮-🍀';
    const out = [];
    for (let i = 0; i < 6; i++) {
      const idx = parseInt(clean.slice(i * 2, i * 2 + 2), 16) % EMOJIS.length;
      out.push(EMOJIS[idx]);
    }
    return out.join(' ');
  }

  function emitChange() {
    try { window.dispatchEvent(new CustomEvent('moundfriends:change')); } catch { }
  }

  function getProfile() {
    let name = '', ghLogin = '', ghNoreply = '', fp = '';
    try { name = String(localStorage.getItem(KEY_NAME) || localStorage.getItem(KEY_ROOM_NAME) || 'You').trim().slice(0, 40) || 'You'; } catch { name = 'You'; }
    try { ghLogin = String(localStorage.getItem(KEY_GH) || '').trim(); } catch { }
    try { ghNoreply = String(localStorage.getItem(KEY_GH_NR) || '').trim(); } catch { }
    try { fp = String(localStorage.getItem(KEY_FP) || '').trim(); } catch { }
    return { name, ghLogin, ghNoreply, fp, emoji: emojiCode(fp) };
  }

  function setProfile({ name, ghLogin, ghNoreply } = {}) {
    try {
      if (typeof name === 'string' && name.trim()) {
        const clean = name.trim().slice(0, 40);
        localStorage.setItem(KEY_NAME, clean);
        localStorage.setItem(KEY_ROOM_NAME, clean);
      }
      if (typeof ghLogin === 'string') localStorage.setItem(KEY_GH, ghLogin.trim().replace(/^@/, ''));
      if (typeof ghNoreply === 'string') localStorage.setItem(KEY_GH_NR, ghNoreply.trim());
    } catch { }
    emitChange();
  }

  async function fpFromPubJwk(pubJwk) {
    const canonical = JSON.stringify({ crv: pubJwk.crv, kty: pubJwk.kty, x: pubJwk.x, y: pubJwk.y });
    const digest = await crypto.subtle.digest('SHA-256', enc.encode(canonical));
    return hexFp(digest);
  }

  let cachedIdentity = null;
  async function ensureIdentity(forceRotate = false) {
    if (cachedIdentity && !forceRotate) return cachedIdentity;
    if (!forceRotate) {
      try {
        const raw = JSON.parse(localStorage.getItem(KEY_ID) || 'null');
        if (raw && raw.priv && raw.pub) {
          const privKey = await crypto.subtle.importKey('jwk', raw.priv, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
          const pubKey = await crypto.subtle.importKey('jwk', raw.pub, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify']);
          const fp = await fpFromPubJwk(raw.pub);
          try { localStorage.setItem(KEY_FP, fp); } catch { }
          cachedIdentity = { privKey, pubKey, pubJwk: raw.pub, fp, emoji: emojiCode(fp) };
          return cachedIdentity;
        }
      } catch { }
    }
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const priv = await crypto.subtle.exportKey('jwk', pair.privateKey);
    const pub = await crypto.subtle.exportKey('jwk', pair.publicKey);
    const fp = await fpFromPubJwk(pub);
    try {
      localStorage.setItem(KEY_ID, JSON.stringify({ priv, pub, createdAt: Date.now() }));
      localStorage.setItem(KEY_FP, fp);
    } catch { }
    cachedIdentity = { privKey: pair.privateKey, pubKey: pair.publicKey, pubJwk: pub, fp, emoji: emojiCode(fp) };
    emitChange();
    return cachedIdentity;
  }

  function getFriends() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY_FRIENDS) || '[]');
      return Array.isArray(raw) ? raw.filter(f => f && f.fp && f.name) : [];
    } catch { return []; }
  }

  function saveFriends(list) {
    try { localStorage.setItem(KEY_FRIENDS, JSON.stringify(list)); } catch { }
    emitChange();
  }

  function addFriend(entry) {
    if (!entry || !entry.fp) throw new Error('Missing friend fingerprint.');
    const myFp = getProfile().fp;
    const cleanFp = String(entry.fp).trim().toUpperCase();
    if (cleanFp === myFp) throw new Error('That is your own Friend Card.');
    if (!/^[A-F0-9]{4}(?:-[A-F0-9]{4}){3}$/.test(cleanFp)) throw new Error('Invalid friend fingerprint format.');
    const cleanName = String(entry.name || 'Friend').trim().slice(0, 40) || 'Friend';
    const cleanTs = String(entry.tsIp || '').trim().slice(0, 48);
    const cleanGh = String(entry.ghLogin || '').trim().replace(/^@/, '').slice(0, 40);
    const list = getFriends();
    const prev = list.find(f => f.fp === cleanFp);
    if (prev) {
      prev.name = cleanName;
      if (cleanTs) prev.tsIp = cleanTs;
      if (cleanGh) prev.ghLogin = cleanGh;
      if (entry.pubJwk) prev.pubJwk = entry.pubJwk;
      if (entry.verifiedSig) prev.verifiedSig = true;
    } else {
      list.push({
        fp: cleanFp,
        name: cleanName,
        tsIp: cleanTs,
        ghLogin: cleanGh,
        pubJwk: entry.pubJwk || null,
        verifiedSig: !!entry.verifiedSig,
        addedAt: Date.now()
      });
    }
    saveFriends(list);
    return list.find(f => f.fp === cleanFp);
  }

  function removeFriend(fp) {
    const cleanFp = String(fp || '').trim().toUpperCase();
    saveFriends(getFriends().filter(f => f.fp !== cleanFp));
  }

  async function makeSignedCard({ tsIp = '', ghLogin = '' } = {}) {
    const id = await ensureIdentity();
    const prof = getProfile();
    const payload = {
      v: 2,
      name: prof.name || 'Friend',
      fp: id.fp,
      pub: { crv: id.pubJwk.crv, kty: id.pubJwk.kty, x: id.pubJwk.x, y: id.pubJwk.y },
      tsIp: String(tsIp || '').trim().slice(0, 48),
      ghLogin: String(ghLogin || prof.ghLogin || '').trim().replace(/^@/, '').slice(0, 40),
      at: Date.now()
    };
    const msgBytes = enc.encode(JSON.stringify(payload));
    const sigBuf = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, id.privKey, msgBytes);
    const envelope = JSON.stringify({ p: payload, s: b64(new Uint8Array(sigBuf)) });
    return 'MSF2.' + btoa(unescape(encodeURIComponent(envelope)));
  }

  async function importCard(raw) {
    const s = String(raw || '').trim();
    if (s.startsWith('MSF2.')) {
      const env = JSON.parse(decodeURIComponent(escape(atob(s.slice(5)))));
      if (!env || !env.p || !env.s || !env.p.pub || !env.p.fp) throw new Error('Malformed MSF2 Friend Card.');
      const expectedFp = await fpFromPubJwk(env.p.pub);
      if (expectedFp !== String(env.p.fp).toUpperCase()) {
        throw new Error('Security check failed: Friend Card fingerprint does not match its public key!');
      }
      const pubKey = await crypto.subtle.importKey('jwk', env.p.pub, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pubKey, unb64(env.s), enc.encode(JSON.stringify(env.p)));
      if (!ok) throw new Error('Security check failed: Friend Card cryptographic signature is invalid!');
      return addFriend({
        name: env.p.name,
        fp: expectedFp,
        tsIp: env.p.tsIp || '',
        ghLogin: env.p.ghLogin || '',
        pubJwk: env.p.pub,
        verifiedSig: true
      });
    }
    if (s.startsWith('MSF1.')) {
      const obj = JSON.parse(decodeURIComponent(escape(atob(s.slice(5)))));
      if (!obj || !obj.fp) throw new Error('Incomplete MSF1 Friend Card.');
      return addFriend({ name: obj.name, fp: obj.fp, tsIp: obj.tsIp || '', verifiedSig: false });
    }
    throw new Error('Paste a valid Moundshroud Friend Card (starts with MSF2. or MSF1.).');
  }

  async function openEasyAddDialog({ tsIp = '', tsPeers = [], onAdded } = {}) {
    if (typeof A === 'undefined' || typeof A.dlg !== 'function') return;
    const id = await ensureIdentity();
    const prof = getProfile();
    const card = await makeSignedCard({ tsIp, ghLogin: prof.ghLogin });
    const onlinePeers = (Array.isArray(tsPeers) ? tsPeers : []).filter(p => p && p.online && p.ip && p.ip !== tsIp);
    const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    A.dlg(
      '<div class="hd"><b>🛡️ Add Verified Friend (ECDSA P-256 Signed)</b></div>' +
      '<div class="bd" style="max-width:520px">' +
        '<div style="background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:12px;margin-bottom:12px">' +
          '<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:6px">' +
            '<b>1. Share Your Signed Friend Card</b>' +
            '<span class="small" style="color:var(--ok)">✓ ECDSA-P256 Signed</span>' +
          '</div>' +
          '<div class="small mute" style="margin-bottom:8px">ID: <code>' + esc(id.fp) + '</code> · Visual Code: <b>' + esc(id.emoji) + '</b></div>' +
          '<div class="row" style="gap:8px">' +
            '<input id="mf-my-card" readonly value="' + esc(card) + '" style="flex:1;font-family:monospace;font-size:11px">' +
            '<button class="pri" id="mf-copy-card">📋 Copy Card</button>' +
          '</div>' +
        '</div>' +
        '<div style="background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:12px;margin-bottom:12px">' +
          '<b style="display:block;margin-bottom:6px">2. Paste Your Friend\'s Card</b>' +
          '<div class="small mute" style="margin-bottom:8px">Moundshroud automatically verifies the ECDSA cryptographic signature before adding them.</div>' +
          '<div class="row" style="gap:8px">' +
            '<input id="mf-paste-card" placeholder="Paste MSF2.… Friend Card here" style="flex:1">' +
            '<button class="pri" id="mf-add-btn">✓ Verify &amp; Add</button>' +
          '</div>' +
          '<div id="mf-err" class="small" style="color:var(--bad);margin-top:6px;min-height:1em"></div>' +
        '</div>' +
        (onlinePeers.length ? (
          '<div style="background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:12px;margin-bottom:12px">' +
            '<b style="display:block;margin-bottom:6px">3. Nearby on Your Tailscale Mesh (' + onlinePeers.length + ' online)</b>' +
            onlinePeers.slice(0, 6).map(p =>
              '<div class="row" style="justify-content:space-between;align-items:center;padding:4px 0">' +
                '<span class="small">🟢 <b>' + esc(p.hostName || p.name || p.ip) + '</b> <code class="mute">' + esc(p.ip) + '</code></span>' +
                '<button class="ib" data-mf-ts="' + esc(p.ip) + '" data-mf-name="' + esc(p.hostName || p.name || 'Tailscale Friend') + '">＋ Quick Add</button>' +
              '</div>'
            ).join('') +
          '</div>'
        ) : '') +
        '<div class="row" style="justify-content:flex-end"><button class="ib" id="mf-close">Done</button></div>' +
      '</div>'
    );

    const copyBtn = document.getElementById('mf-copy-card');
    if (copyBtn) copyBtn.onclick = async () => {
      try { await navigator.clipboard.writeText(card); A.toast?.('Signed Friend Card copied!'); }
      catch { document.getElementById('mf-my-card')?.select(); }
    };
    const addBtn = document.getElementById('mf-add-btn');
    if (addBtn) addBtn.onclick = async () => {
      const inp = document.getElementById('mf-paste-card'), err = document.getElementById('mf-err');
      if (err) err.textContent = '';
      try {
        const added = await importCard(inp ? inp.value : '');
        A.closeDlg();
        A.toast?.('🛡️ Verified & added ' + added.name + ' (' + emojiCode(added.fp) + ')!');
        if (onAdded) onAdded(added);
      } catch (e) { if (err) err.textContent = e.message || String(e); }
    };
    document.querySelectorAll('[data-mf-ts]').forEach(btn => {
      btn.onclick = async () => {
        const ip = btn.dataset.mfTs, nm = btn.dataset.mfName || 'Tailscale Friend';
        const d = await crypto.subtle.digest('SHA-256', enc.encode('ts:' + ip));
        const added = addFriend({ name: nm, fp: hexFp(d), tsIp: ip, verifiedSig: false });
        A.closeDlg();
        A.toast?.('🟢 Added Tailscale friend ' + added.name + ' (' + ip + ')!');
        if (onAdded) onAdded(added);
      };
    });
    const closeBtn = document.getElementById('mf-close');
    if (closeBtn) closeBtn.onclick = () => A.closeDlg();
  }

  // Kick off identity initialization in background
  ensureIdentity().catch(() => { });

  return {
    emojiCode,
    getProfile,
    setProfile,
    ensureIdentity,
    getFriends,
    addFriend,
    removeFriend,
    makeSignedCard,
    importCard,
    openEasyAddDialog
  };
})();
