// MoundLounge: Discord-feel, Moundshroud-look encrypted messaging with Direct Messages,
// Saved Group Chats, Temporary Invite-Code Rooms (Internet / Tailscale / Offline Wi-Fi),
// hideable & rotatable cryptographic IDs, P2P WebRTC Voice & Screen Sharing, polls, and reactions.
'use strict';

(() => {
  const QUICK_EMOJIS = ['🔥', '😂', '❤️', '👍', '👀', '🚀', '🎉', '💯'];
  const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
  const timeFmt = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit' });
  const DEFAULT_CHANNELS = [
    { id: 'general', name: 'general', topic: 'Hang out & chat — ML-KEM-1024 + X25519 encrypted' },
    { id: 'media', name: 'media', topic: 'Drop screenshots, memes, and encrypted images' },
    { id: 'off-topic', name: 'off-topic', topic: 'Games, music, polls, and random ideas' }
  ];

  const genFp = () => {
    const b = new Uint8Array(8);
    crypto.getRandomValues(b);
    return Array.from(b, x => x.toString(16).padStart(2, '0').toUpperCase()).join('').match(/.{4}/g).join('-');
  };

  let view = null;
  let supportsRooms = true;
  let netInfo = { tailscaleInstalled: false, tailscaleIp: '', lanIp: '', installHint: '' };
  let tsStatus = { installed: false, connected: false, selfIp: '', tailnet: '', peers: [] };
  let hostMode = 'internet';

  // User Identity & Privacy
  let displayName = '', customStatus = '', myFingerprint = '', hideId = false, stealthMode = false;
  try { displayName = String(localStorage.getItem('moundshroud_lounge_name') || localStorage.getItem('moundshroud_room_name') || 'You').trim().slice(0, 40) || 'You'; } catch { displayName = 'You'; }
  try { customStatus = String(localStorage.getItem('moundshroud_lounge_status') || '').trim().slice(0, 60); } catch { }
  try { hideId = localStorage.getItem('moundshroud_lounge_hide_id') === '1'; } catch { }
  try { stealthMode = localStorage.getItem('moundshroud_lounge_stealth') === '1'; } catch { }
  try {
    myFingerprint = String(localStorage.getItem('moundshroud_friend_fp') || '').trim();
    if (!/^[A-F0-9]{4}(?:-[A-F0-9]{4}){3}$/.test(myFingerprint)) {
      myFingerprint = genFp();
      localStorage.setItem('moundshroud_friend_fp', myFingerprint);
    }
  } catch { myFingerprint = genFp(); }

  // Persistent local data (Friends, DMs, Saved Group Chats) — 100% local, zero central server
  let friends = []; // [{ fp, name, tsIp, addedAt }]
  let spaces = [];  // [{ id, kind:'dm'|'group'|'temp', name, friendFp?, channels:[...], messages:[...], createdAt, ephemeral? }]
  try {
    const rawF = JSON.parse(localStorage.getItem('moundshroud_lounge_friends') || '[]');
    if (Array.isArray(rawF)) friends = rawF.filter(f => f && f.fp && f.name);
  } catch { }
  try {
    const rawS = JSON.parse(localStorage.getItem('moundshroud_lounge_spaces') || '[]');
    if (Array.isArray(rawS)) spaces = rawS.filter(s => s && s.id && s.name && !s.ephemeral);
  } catch { }
  if (!spaces.length) {
    spaces.push({
      id: 'grp-main',
      kind: 'group',
      name: 'My Lounge',
      channels: DEFAULT_CHANNELS.map(c => ({ ...c })),
      messages: [],
      createdAt: Date.now()
    });
  }

  let activeSpaceId = 'home'; // 'home' or a space.id
  let activeChannel = 'general';
  let homeFilter = 'all'; // 'all' | 'friends' | 'dms' | 'groups'

  // Active Live Encrypted Room State (one live encrypted room at a time, bound to activeLiveSpaceId)
  let liveSpaceId = '', role = '', me = '', secure = false, starting = false, ending = false;
  let invite = '', safetyCode = '', participants = 0, statusText = '';
  let sessionFp = myFingerprint; // rotated per-temp-room if stealthMode is on
  let people = new Map(); // id -> { id, name, status, fp, tsIp, online, inVoice, sharing, muted }
  let unread = new Map();
  let generation = 0, pollTimer = null, retryDelay = 0;
  let replyTo = null, pendingImage = '', showPins = false, showMembers = true, showEmojiBar = false;
  let searchQuery = '', disappearingMs = 0;

  // WebRTC Voice & Screen Share
  let inVoice = false, micMuted = false, deafened = false, sharingScreen = false;
  let localAudioStream = null, localScreenStream = null;
  const peers = new Map();
  let activeScreenPeer = '';

  const el = name => view?.querySelector('[data-lg="' + name + '"]');
  const node = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const initials = name => String(name || '').trim().split(/\s+/).slice(0, 2).map(p => Array.from(p)[0] || '').join('').toUpperCase() || '?';
  const hueFor = seed => Array.from(String(seed || 'u')).reduce((s, c) => (s * 33 + c.codePointAt(0)) % 360, 0);
  const maskedFp = fp => hideId ? '••••-••••-••••-••••' : (fp || '----');
  const activeSpace = () => spaces.find(s => s.id === activeSpaceId) || null;
  const liveSpace = () => spaces.find(s => s.id === liveSpaceId) || null;
  const findFriend = fp => fp ? friends.find(f => f.fp === fp) : null;

  function saveFriends() { try { localStorage.setItem('moundshroud_lounge_friends', JSON.stringify(friends)); } catch { } }
  function saveSpaces() {
    try {
      const persisted = spaces.filter(s => !s.ephemeral).map(s => ({
        ...s,
        messages: (s.messages || []).slice(-120).map(m => ({ ...m, img: m.img && m.img.length < 180_000 ? m.img : '' }))
      }));
      localStorage.setItem('moundshroud_lounge_spaces', JSON.stringify(persisted));
    } catch { }
  }

  function makeAvatar(name, id, extraCls = '') {
    const a = node('span', initials(name), 'lg-avatar' + (extraCls ? ' ' + extraCls : ''));
    a.style.setProperty('--lg-hue', hueFor(id || name));
    a.setAttribute('aria-hidden', 'true');
    return a;
  }

  function makeFriendCard() {
    const payload = JSON.stringify({ name: displayName || 'Friend', fp: myFingerprint, tsIp: netInfo.tailscaleIp || '' });
    return 'MSF1.' + btoa(unescape(encodeURIComponent(payload)));
  }

  function addFriendEntry(entry) {
    if (!entry || !entry.fp || entry.fp === myFingerprint) return false;
    const cleanFp = String(entry.fp).trim().toUpperCase();
    if (!/^[A-F0-9]{4}(?:-[A-F0-9]{4}){3}$/.test(cleanFp)) throw new Error('Invalid friend fingerprint.');
    const cleanName = String(entry.name || 'Friend').trim().slice(0, 40) || 'Friend';
    const cleanTs = String(entry.tsIp || '').trim().slice(0, 40);
    const prev = friends.find(f => f.fp === cleanFp);
    if (prev) { prev.name = cleanName; if (cleanTs) prev.tsIp = cleanTs; }
    else friends.push({ fp: cleanFp, name: cleanName, tsIp: cleanTs, addedAt: Date.now() });
    saveFriends();
    renderAll();
    return true;
  }

  function importFriendCard(raw) {
    const s = String(raw || '').trim();
    if (!s.startsWith('MSF1.')) throw new Error('Paste a valid MoundLounge Friend Card (starts with MSF1.).');
    const obj = JSON.parse(decodeURIComponent(escape(atob(s.slice(5)))));
    if (!obj || !obj.fp) throw new Error('Incomplete Friend Card.');
    addFriendEntry(obj);
    return obj;
  }

  async function refreshTailscale() {
    try {
      const [n, ts] = await Promise.all([
        fetch('/api/lounge/network').then(r => r.json()).catch(() => null),
        fetch('/api/tailscale/status').then(r => r.json()).catch(() => null)
      ]);
      if (n && typeof n === 'object') netInfo = n;
      if (ts && typeof ts === 'object') {
        tsStatus = ts;
        if (ts.selfIp) netInfo.tailscaleIp = ts.selfIp;
        if (ts.installed) netInfo.tailscaleInstalled = true;
      }
      if (activeSpaceId === 'home') renderFeed();
    } catch { }
  }

  async function connectTailscaleNow() {
    if (!tsStatus.installed && !netInfo.tailscaleInstalled) {
      setStatus('Installing bundled Tailscale…');
      const r = await fetch('/api/tailscale/install', { method: 'POST' }).then(x => x.json());
      if (r.error) throw new Error(r.error);
      A.toast?.(r.status || 'Tailscale setup started', 6000);
      await refreshTailscale();
      return;
    }
    setStatus('Connecting to Tailscale network…');
    const r = await fetch('/api/tailscale/connect', { method: 'POST' }).then(x => x.json());
    if (r.needsLogin && r.authUrl) {
      window.open(r.authUrl, '_blank', 'noopener');
      setStatus('Sign in to Tailscale in the opened tab to finish connecting.');
      A.toast?.('Sign in to Tailscale in your browser to connect.', 7000);
      return;
    }
    if (!r.ok) throw new Error(r.error || 'Could not connect to Tailscale.');
    await refreshTailscale();
    setStatus('🛡️ Tailscale connected (' + (tsStatus.selfIp || r.selfIp) + ')');
    A.toast?.('Tailscale connected: ' + (tsStatus.selfIp || r.selfIp));
  }

  async function autoRouteSpace(sp) {
    if (hostMode !== 'tailscale' || !sp) return;
    let targetIp = sp.tsPeerIp || '';
    if (!targetIp && sp.friendFp) {
      const f = findFriend(sp.friendFp);
      if (f && f.tsIp) targetIp = f.tsIp;
    }
    if (!targetIp) return;
    setStatus('🛡️ Auto-routing to ' + sp.name + ' (' + targetIp + ') over Tailscale…');
    try {
      const r = await fetch('/api/tailscale/route', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ip: targetIp })
      }).then(x => x.json());
      if (r && r.ok) setStatus('🛡️ ' + (r.summary || ('Routed to ' + targetIp)));
      else if (r && r.error) setStatus(r.error);
    } catch { }
  }

  function openOrCreateDM(friend) {
    let dm = spaces.find(s => s.kind === 'dm' && s.friendFp === friend.fp);
    if (!dm) {
      dm = {
        id: 'dm-' + friend.fp.toLowerCase(),
        kind: 'dm',
        name: friend.name,
        friendFp: friend.fp,
        channels: [{ id: 'direct', name: friend.name, topic: 'Direct encrypted messages with ' + friend.name }],
        messages: [],
        createdAt: Date.now()
      };
      spaces.unshift(dm);
      saveSpaces();
    }
    activeSpaceId = dm.id;
    activeChannel = 'direct';
    renderAll();
    autoRouteSpace(dm);
    return dm;
  }

  function createGroupSpace(name, isTemp = false) {
    const clean = String(name || '').trim().slice(0, 40) || (isTemp ? 'Temp Room' : 'New Group');
    const sp = {
      id: (isTemp ? 'tmp-' : 'grp-') + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      kind: isTemp ? 'temp' : 'group',
      name: clean,
      ephemeral: isTemp,
      channels: isTemp
        ? [{ id: 'temp', name: 'temp-chat', topic: 'Ephemeral invite-code room — burns from RAM when closed' }]
        : DEFAULT_CHANNELS.map(c => ({ ...c })),
      messages: [],
      createdAt: Date.now()
    };
    spaces.push(sp);
    if (!isTemp) saveSpaces();
    activeSpaceId = sp.id;
    activeChannel = sp.channels[0].id;
    renderAll();
    return sp;
  }

  async function api(action, args = {}) {
    const res = await fetch('/api/lounge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...args })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Lounge request failed.');
    return data;
  }

  function setStatus(msg) {
    statusText = msg || '';
    const s = el('status');
    if (s) s.textContent = statusText;
  }

  function myProfile() {
    return {
      type: 'lg-profile',
      id: me,
      name: displayName || 'Guest',
      status: customStatus,
      fp: stealthMode ? sessionFp : (hideId ? '' : myFingerprint),
      tsIp: hideId ? '' : (netInfo.tailscaleIp || ''),
      inVoice,
      sharing: sharingScreen,
      muted: micMuted,
      online: true
    };
  }

  function buildSnapshot() {
    const sp = liveSpace();
    return {
      type: 'lg-snapshot',
      spaceName: sp ? sp.name : 'Lounge',
      spaceKind: sp ? sp.kind : 'temp',
      channels: sp ? sp.channels : DEFAULT_CHANNELS,
      messages: sp ? sp.messages.slice(-160) : [],
      people: [...people.values()],
      disappearingMs
    };
  }

  async function broadcastState(payload, to) {
    if (!role || !secure) return;
    try { await api('send', to ? { message: payload, to } : { message: payload }); } catch { }
  }

  function upsertPerson(p) {
    if (!p || !p.id) return;
    const prev = people.get(p.id) || { id: p.id, name: 'Guest', status: '', fp: '', tsIp: '', online: true, inVoice: false, sharing: false, muted: false };
    people.set(p.id, Object.assign(prev, p, { online: p.online !== false }));
  }

  function applyEvent(evt, fromId, targetSpace) {
    if (!evt || typeof evt !== 'object') return;
    const sp = targetSpace || liveSpace() || activeSpace();
    const sender = evt.from || fromId || evt.id || '';
    if (evt.type === 'lg-snapshot' && role === 'guest' && sp) {
      if (evt.spaceName) sp.name = String(evt.spaceName).slice(0, 40);
      if (Array.isArray(evt.channels) && evt.channels.length) {
        sp.channels = evt.channels;
        if (!sp.channels.some(c => c.id === activeChannel)) activeChannel = sp.channels[0].id;
      }
      if (Array.isArray(evt.messages)) sp.messages = evt.messages;
      if (Array.isArray(evt.people)) {
        people.clear();
        for (const p of evt.people) upsertPerson(p);
      }
      if (typeof evt.disappearingMs === 'number') disappearingMs = evt.disappearingMs;
      if (!sp.ephemeral) saveSpaces();
      renderAll();
      return;
    }
    if (evt.type === 'lg-profile') {
      const p = { ...evt, id: sender || evt.id };
      upsertPerson(p);
      if (role === 'host') broadcastState(buildSnapshot());
      if (p.inVoice && inVoice && p.id && p.id !== me && !peers.has(p.id)) {
        if (me < p.id || role === 'host') startRtcOffer(p.id);
      }
      if (!p.inVoice && !p.sharing && peers.has(p.id)) closePeer(p.id);
      renderMembers();
      renderVoicePanel();
      return;
    }
    if (evt.type === 'lg-channel-add' && sp) {
      const id = String(evt.name || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
      if (id && !sp.channels.some(c => c.id === id)) {
        sp.channels.push({ id, name: id, topic: String(evt.topic || 'Encrypted channel').slice(0, 100) });
        if (!sp.ephemeral) saveSpaces();
        if (role === 'host' && sp.id === liveSpaceId) broadcastState(buildSnapshot());
        renderChannels();
      }
      return;
    }
    if (evt.type === 'lg-ttl') {
      disappearingMs = Number(evt.ms) || 0;
      if (role === 'host') broadcastState(buildSnapshot());
      renderHeader();
      return;
    }
    if (evt.type === 'lg-msg' && sp) {
      if (sp.messages.some(m => m.id === evt.id)) return;
      const msg = {
        id: String(evt.id || crypto.randomUUID()),
        ch: sp.channels.some(c => c.id === evt.ch) ? evt.ch : sp.channels[0].id,
        author: sender || evt.author || 'local',
        name: String(evt.name || people.get(sender)?.name || displayName || 'You').slice(0, 40),
        fp: String(evt.fp || people.get(sender)?.fp || '').slice(0, 32),
        at: Number(evt.at) || Date.now(),
        text: String(evt.text || '').slice(0, 4000),
        img: typeof evt.img === 'string' && evt.img.startsWith('data:image/') && evt.img.length < 360_000 ? evt.img : '',
        replyTo: evt.replyTo || null,
        poll: evt.poll || null,
        reactions: evt.reactions || {},
        pinned: !!evt.pinned,
        ttl: Number(evt.ttl) || 0
      };
      sp.messages.push(msg);
      if (sp.messages.length > 220) sp.messages.shift();
      if (!sp.ephemeral) saveSpaces();
      if ((sp.id !== activeSpaceId || msg.ch !== activeChannel) && msg.author !== (me || 'local')) {
        const key = sp.id + ':' + msg.ch;
        unread.set(key, (unread.get(key) || 0) + 1);
      }
      if (role === 'host' && sp.id === liveSpaceId) broadcastState(buildSnapshot());
      renderSpacesRail();
      renderChannels();
      renderFeed();
      return;
    }
    if (evt.type === 'lg-react' && sp) {
      const m = sp.messages.find(x => x.id === evt.msgId);
      if (!m || !evt.emoji) return;
      m.reactions = m.reactions || {};
      const list = new Set(m.reactions[evt.emoji] || []);
      const who = sender || evt.who || me || 'local';
      if (list.has(who)) list.delete(who); else list.add(who);
      if (list.size) m.reactions[evt.emoji] = [...list]; else delete m.reactions[evt.emoji];
      if (!sp.ephemeral) saveSpaces();
      if (role === 'host' && sp.id === liveSpaceId) broadcastState(buildSnapshot());
      renderFeed();
      return;
    }
    if (evt.type === 'lg-pin' && sp) {
      const m = sp.messages.find(x => x.id === evt.msgId);
      if (!m) return;
      m.pinned = !m.pinned;
      if (!sp.ephemeral) saveSpaces();
      if (role === 'host' && sp.id === liveSpaceId) broadcastState(buildSnapshot());
      renderFeed();
      return;
    }
    if (evt.type === 'lg-vote' && sp) {
      const m = sp.messages.find(x => x.id === evt.msgId);
      if (!m || !m.poll || !Array.isArray(m.poll.options)) return;
      const idx = Number(evt.option);
      if (idx < 0 || idx >= m.poll.options.length) return;
      const who = sender || evt.who || me || 'local';
      for (const opt of m.poll.options) opt.votes = (opt.votes || []).filter(v => v !== who);
      m.poll.options[idx].votes.push(who);
      if (!sp.ephemeral) saveSpaces();
      if (role === 'host' && sp.id === liveSpaceId) broadcastState(buildSnapshot());
      renderFeed();
      return;
    }
    if (evt.type === 'lg-rtc') {
      if (role === 'host' && evt.target && evt.target !== 'host' && evt.target !== me) {
        broadcastState({ ...evt, from: sender }, evt.target);
        return;
      }
      if (!evt.target || evt.target === me) handleRtcSignal(sender, evt);
    }
  }

  /* ---- WebRTC Voice & Screen Sharing ---- */
  function sendRtcSignal(targetPeer, signal) {
    const payload = { type: 'lg-rtc', target: targetPeer, ...signal };
    if (role === 'host') broadcastState({ ...payload, from: me }, targetPeer);
    else broadcastState(payload);
  }
  function ensurePeer(peerId) {
    if (peers.has(peerId)) return peers.get(peerId);
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const entry = { pc, audioEl: null, screenStream: null };
    peers.set(peerId, entry);
    if (localAudioStream) for (const t of localAudioStream.getTracks()) pc.addTrack(t, localAudioStream);
    if (localScreenStream) for (const t of localScreenStream.getTracks()) pc.addTrack(t, localScreenStream);
    pc.onicecandidate = ev => { if (ev.candidate) sendRtcSignal(peerId, { ice: ev.candidate.toJSON() }); };
    pc.ontrack = ev => {
      const stream = ev.streams && ev.streams[0];
      if (!stream) return;
      if (ev.track.kind === 'video') {
        entry.screenStream = stream;
        activeScreenPeer = peerId;
        ev.track.onended = () => {
          if (entry.screenStream === stream) entry.screenStream = null;
          if (activeScreenPeer === peerId) activeScreenPeer = sharingScreen ? 'self' : '';
          renderStage();
        };
        renderStage();
      } else if (ev.track.kind === 'audio') {
        if (!entry.audioEl) { entry.audioEl = document.createElement('audio'); entry.audioEl.autoplay = true; entry.audioEl.muted = deafened; }
        entry.audioEl.srcObject = stream;
      }
    };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') closePeer(peerId); };
    return entry;
  }
  async function startRtcOffer(peerId) {
    if (!peerId || peerId === me) return;
    try {
      const { pc } = ensurePeer(peerId);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      sendRtcSignal(peerId, { sdp: pc.localDescription });
    } catch { }
  }
  async function handleRtcSignal(fromPeer, msg) {
    if (!fromPeer || fromPeer === me) return;
    try {
      const { pc } = ensurePeer(fromPeer);
      if (msg.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        if (msg.sdp.type === 'offer') {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendRtcSignal(fromPeer, { sdp: pc.localDescription });
        }
      } else if (msg.ice) await pc.addIceCandidate(new RTCIceCandidate(msg.ice));
    } catch { }
  }
  function closePeer(peerId) {
    const entry = peers.get(peerId);
    if (!entry) return;
    try { entry.pc.close(); } catch { }
    if (entry.audioEl) { entry.audioEl.srcObject = null; entry.audioEl = null; }
    peers.delete(peerId);
    if (activeScreenPeer === peerId) activeScreenPeer = sharingScreen ? 'self' : '';
    renderStage();
  }
  function stopAllMedia() {
    if (localAudioStream) { localAudioStream.getTracks().forEach(t => t.stop()); localAudioStream = null; }
    if (localScreenStream) { localScreenStream.getTracks().forEach(t => t.stop()); localScreenStream = null; }
    for (const id of [...peers.keys()]) closePeer(id);
    inVoice = false; micMuted = false; sharingScreen = false; activeScreenPeer = '';
  }
  async function toggleVoice() {
    if (inVoice) {
      if (localAudioStream) { localAudioStream.getTracks().forEach(t => t.stop()); localAudioStream = null; }
      inVoice = false; micMuted = false;
      if (!sharingScreen) for (const id of [...peers.keys()]) closePeer(id);
      syncMyProfile(); renderVoicePanel(); renderStage(); return;
    }
    try {
      localAudioStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
      inVoice = true; micMuted = false; syncMyProfile();
      for (const p of people.values()) {
        if (p.online && p.id !== me && (p.inVoice || p.sharing)) {
          const entry = ensurePeer(p.id);
          for (const t of localAudioStream.getTracks()) entry.pc.addTrack(t, localAudioStream);
          await startRtcOffer(p.id);
        }
      }
      renderVoicePanel(); renderStage();
      A.toast?.('Joined encrypted Voice');
    } catch (e) { A.toast?.('Microphone unavailable: ' + (e.message || e)); }
  }
  async function toggleScreenShare() {
    if (sharingScreen) {
      if (localScreenStream) { localScreenStream.getTracks().forEach(t => t.stop()); localScreenStream = null; }
      sharingScreen = false; if (activeScreenPeer === 'self') activeScreenPeer = '';
      syncMyProfile(); renderVoicePanel(); renderStage(); return;
    }
    try {
      localScreenStream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true });
      sharingScreen = true; activeScreenPeer = 'self';
      const vTrack = localScreenStream.getVideoTracks()[0];
      if (vTrack) vTrack.onended = () => { if (sharingScreen) toggleScreenShare(); };
      syncMyProfile();
      for (const p of people.values()) {
        if (p.online && p.id !== me) {
          const entry = ensurePeer(p.id);
          for (const t of localScreenStream.getTracks()) entry.pc.addTrack(t, localScreenStream);
          await startRtcOffer(p.id);
        }
      }
      renderVoicePanel(); renderStage();
      A.toast?.('Screen share live (P2P encrypted)');
    } catch (e) { if (e && e.name !== 'NotAllowedError') A.toast?.('Screen share failed: ' + (e.message || e)); }
  }
  function toggleMute() {
    micMuted = !micMuted;
    if (localAudioStream) localAudioStream.getAudioTracks().forEach(t => { t.enabled = !micMuted; });
    syncMyProfile(); renderVoicePanel();
  }
  function toggleDeafen() {
    deafened = !deafened;
    for (const entry of peers.values()) if (entry.audioEl) entry.audioEl.muted = deafened;
    renderVoicePanel();
  }
  function syncMyProfile() {
    if (!me || !role) return;
    const prof = myProfile();
    upsertPerson(prof);
    if (role === 'host') broadcastState(buildSnapshot());
    else broadcastState(prof);
    renderMembers();
  }

  /* ---- Live Encrypted Session Management ---- */
  function disconnected(msg) {
    clearTimeout(pollTimer);
    generation++;
    stopAllMedia();
    const prevLive = liveSpace();
    if (prevLive && prevLive.ephemeral) {
      spaces = spaces.filter(s => s.id !== prevLive.id);
      if (activeSpaceId === prevLive.id) activeSpaceId = 'home';
    }
    liveSpaceId = ''; role = ''; me = ''; secure = false; starting = false; ending = false;
    invite = ''; safetyCode = ''; participants = 0; people.clear();
    if (msg) setStatus(msg);
    renderAll();
  }

  async function poll(current) {
    if (current !== generation || !role) return;
    let more = false;
    try {
      const data = await api('sync');
      if (current !== generation) return;
      if (data.closed) { disconnected(data.error || 'Live session closed.'); return; }
      participants = data.participants || 1;
      more = Boolean(data.more);
      if (data.secure && !secure) {
        secure = true;
        setStatus(role === 'host' ? 'Encrypted session live — copy the invite code!' : 'Signal-grade encryption verified.');
        syncMyProfile();
      }
      if (role === 'host' && Array.isArray(data.members)) {
        const activeSet = new Set(data.members);
        let changed = false;
        for (const p of people.values()) {
          const on = activeSet.has(p.id);
          if (p.online !== on) { p.online = on; if (!on) { p.inVoice = false; p.sharing = false; closePeer(p.id); } changed = true; }
        }
        for (const id of activeSet) if (!people.has(id)) { upsertPerson({ id, name: id === 'host' ? displayName : 'Joining…', online: true }); changed = true; }
        if (changed) broadcastState(buildSnapshot());
      }
      const lsp = liveSpace();
      for (const m of data.messages || []) applyEvent(m, m.from, lsp);
      if (lsp) {
        const now = Date.now(), before = lsp.messages.length;
        lsp.messages = lsp.messages.filter(m => !m.ttl || (now - m.at) < m.ttl);
        if (lsp.messages.length !== before) renderFeed();
      }
      retryDelay = 0;
      renderHeader(); renderMembers();
    } catch (e) {
      if (current !== generation) return;
      if (String(e.message || '').includes('Offline Lockdown')) { disconnected(e.message); return; }
      retryDelay = Math.min(5000, retryDelay ? retryDelay * 2 : 700);
    }
    if (current === generation) {
      pollTimer = setTimeout(() => poll(current), (retryDelay || (more ? 100 : secure ? 420 : 750)) + Math.random() * 80);
    }
  }

  async function hostSpaceLive(sp, mode) {
    if (role || starting || ending) await leaveLive();
    if (!sp) sp = createGroupSpace('Temp Room', true);
    hostMode = mode || hostMode || 'internet';
    sessionFp = stealthMode ? genFp() : myFingerprint;
    liveSpaceId = sp.id;
    activeSpaceId = sp.id;
    if (!sp.channels.some(c => c.id === activeChannel)) activeChannel = sp.channels[0].id;
    starting = true;
    const current = ++generation;
    setStatus(hostMode === 'tailscale' ? 'Starting Tailscale encrypted room…' : hostMode === 'lan' ? 'Starting offline Wi-Fi room…' : 'Opening encrypted tunnel…');
    renderAll();
    try {
      const args = (hostMode === 'tailscale' || hostMode === 'lan') ? { mode: hostMode } : {};
      const res = await api('host', args);
      if (generation !== current) return;
      role = 'host'; me = res.member || 'host';
      invite = res.invite || ''; safetyCode = res.safetyCode || '';
      starting = false; secure = true; participants = 1;
      people.clear(); upsertPerson(myProfile());
      setStatus('Live & Signal-Encrypted! Copy the invite code to bring friends in.');
      A.toast?.('Room is live! Click Copy Invite to share.');
      renderAll();
      poll(current);
    } catch (e) {
      if (generation === current) { disconnected(e.message); A.toast?.(e.message); }
    }
  }

  async function joinWithCode(code) {
    const clean = String(code || '').trim();
    if (!clean) throw new Error('Paste an invite code (MS2. or MS2D.).');
    if (role || starting || ending) await leaveLive();
    const sp = createGroupSpace('Joined Room', true);
    sessionFp = stealthMode ? genFp() : myFingerprint;
    liveSpaceId = sp.id;
    activeSpaceId = sp.id;
    starting = true;
    const current = ++generation;
    setStatus('Completing ML-KEM-1024 + X25519 handshake…');
    renderAll();
    try {
      const res = await api('join', { invite: clean });
      if (generation !== current) return;
      role = 'guest'; me = res.member || '';
      invite = ''; safetyCode = res.safetyCode || '';
      starting = false; secure = false; participants = 1;
      people.clear(); upsertPerson(myProfile());
      renderAll();
      poll(current);
    } catch (e) {
      if (generation === current) { disconnected(e.message); A.toast?.(e.message); }
    }
  }

  async function leaveLive() {
    if (!role && !starting) return;
    ending = true; renderAll();
    try { await api('leave'); } catch { }
    disconnected('Disconnected from live session.');
  }

  /* ---- Messaging, Polls, Images ---- */
  function sendMessage() {
    const sp = activeSpace();
    if (!sp) return;
    const box = el('compose');
    const text = String(box ? box.value : '').trim();
    if (!text && !pendingImage) return;
    const evt = {
      type: 'lg-msg',
      id: crypto.randomUUID(),
      ch: activeChannel,
      author: (sp.id === liveSpaceId && me) ? me : 'local',
      name: displayName || 'You',
      fp: stealthMode ? sessionFp : (hideId ? '' : myFingerprint),
      at: Date.now(),
      text,
      img: pendingImage,
      replyTo: replyTo ? { id: replyTo.id, name: replyTo.name, text: (replyTo.text || '[image]').slice(0, 90) } : null,
      ttl: disappearingMs
    };
    if (box) box.value = '';
    pendingImage = ''; replyTo = null;
    applyEvent(evt, evt.author, sp);
    if (role === 'guest' && sp.id === liveSpaceId) broadcastState(evt);
    renderComposerContext();
  }

  async function createPoll() {
    const sp = activeSpace();
    if (!sp || typeof A.prompt !== 'function') return;
    const q = await A.prompt('Poll question:', { title: 'Create Live Poll', defaultValue: 'What are we doing next?', okLabel: 'Next' });
    if (!q || !q.trim()) return;
    const rawOpts = await A.prompt('Options separated by commas:', { title: 'Poll Options', defaultValue: 'Voice chat, Screen share, Games, Chill', okLabel: 'Post Poll' });
    if (!rawOpts) return;
    const opts = rawOpts.split(',').map(s => s.trim()).filter(Boolean).slice(0, 6);
    if (opts.length < 2) { A.toast?.('Enter at least two options.'); return; }
    const evt = {
      type: 'lg-msg', id: crypto.randomUUID(), ch: activeChannel,
      author: (sp.id === liveSpaceId && me) ? me : 'local', name: displayName || 'You', at: Date.now(), text: '',
      poll: { question: q.trim().slice(0, 200), options: opts.map(label => ({ label: label.slice(0, 80), votes: [] })) },
      ttl: disappearingMs
    };
    applyEvent(evt, evt.author, sp);
    if (role === 'guest' && sp.id === liveSpaceId) broadcastState(evt);
  }

  function handleImageFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 960, scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * scale));
        c.height = Math.max(1, Math.round(img.height * scale));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        pendingImage = c.toDataURL('image/webp', 0.78);
        if (pendingImage.length > 340_000) pendingImage = c.toDataURL('image/jpeg', 0.65);
        renderComposerContext();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  /* ---- Renderers ---- */
  function renderSpacesRail() {
    const rail = el('space-rail');
    if (!rail) return;
    rail.replaceChildren();
    const homeBtn = node('button', '🏠', 'lg-srv-btn' + (activeSpaceId === 'home' ? ' on' : ''));
    homeBtn.type = 'button'; homeBtn.title = 'Home · Friends & Direct Messages'; homeBtn.dataset.lg = 'go-home';
    rail.append(homeBtn, node('div', null, 'lg-srv-sep'));

    for (const sp of spaces) {
      const isLive = sp.id === liveSpaceId && Boolean(role || starting);
      const b = node('button', sp.kind === 'temp' ? '⏱️' : initials(sp.name),
        'lg-srv-btn' + (activeSpaceId === sp.id ? ' on' : '') + (sp.kind === 'temp' ? ' temp' : '') + (isLive ? ' live' : ''));
      b.type = 'button';
      b.title = sp.name + (sp.kind === 'dm' ? ' (DM)' : sp.kind === 'temp' ? ' (Temporary Code Room)' : ' (Group Chat)') + (isLive ? ' · LIVE' : '');
      b.dataset.lg = 'open-space';
      b.dataset.space = sp.id;
      b.style.setProperty('--lg-hue', hueFor(sp.id));
      rail.append(b);
    }

    const addBtn = node('button', '＋', 'lg-srv-btn lg-srv-add');
    addBtn.type = 'button'; addBtn.title = 'New Group Chat, Temporary Code Room, or Join by Code'; addBtn.dataset.lg = 'new-space-menu';
    rail.append(addBtn);
  }

  function renderHeader() {
    const sp = activeSpace();
    const isLiveHere = Boolean(sp && sp.id === liveSpaceId && role);
    const title = el('ch-title'), topic = el('ch-topic'), pill = el('conn-pill'), safe = el('safety-pill');
    const goLiveBtn = el('go-live-btn'), copyBtn = el('copy-invite'), leaveBtn = el('leave-live-btn');

    if (!sp) {
      if (title) title.textContent = '🏠 Friends & Direct Messages';
      if (topic) topic.textContent = 'Zero-server verified friends · Start a DM, Group Chat, or Temporary Code Room';
    } else {
      const ch = sp.channels.find(c => c.id === activeChannel) || sp.channels[0];
      if (title) title.textContent = (sp.kind === 'dm' ? '@ ' : '# ') + ch.name;
      if (topic) topic.textContent = ch.topic || '';
    }
    if (pill) {
      pill.dataset.state = (isLiveHere && secure) ? 'live' : starting ? 'connecting' : 'idle';
      pill.textContent = (isLiveHere && secure)
        ? ('Encrypted · ' + participants + ' online')
        : starting ? 'Connecting…' : (sp ? (sp.kind === 'temp' ? 'Temporary' : 'Local · Offline ready') : 'Ready');
    }
    if (safe) {
      safe.hidden = !(isLiveHere && safetyCode && secure);
      safe.textContent = safetyCode ? ('🛡️ ' + safetyCode) : '';
    }
    if (goLiveBtn) goLiveBtn.hidden = !sp || isLiveHere || starting;
    if (copyBtn) copyBtn.hidden = !(isLiveHere && invite);
    if (leaveBtn) leaveBtn.hidden = !(isLiveHere || starting);
    const ttlSel = el('ttl-select');
    if (ttlSel && String(ttlSel.value) !== String(disappearingMs)) ttlSel.value = String(disappearingMs);
  }

  function renderChannels() {
    const sp = activeSpace();
    const secHead = el('rail-sec-title'), plus = el('add-ch'), list = el('channels'), railName = el('rail-space-name');
    if (!list) return;
    list.replaceChildren();
    if (!sp) {
      if (railName) railName.textContent = 'MoundLounge';
      if (secHead) secHead.textContent = 'DIRECT MESSAGES & GROUPS';
      if (plus) plus.hidden = true;
      for (const s of spaces) {
        const b = node('button', null, 'lg-ch-btn' + (s.id === activeSpaceId ? ' on' : ''));
        b.type = 'button'; b.dataset.lg = 'open-space'; b.dataset.space = s.id;
        b.append(
          node('span', s.kind === 'dm' ? '@' : s.kind === 'temp' ? '⏱' : '#', 'lg-ch-hash'),
          node('span', s.name, 'lg-ch-name')
        );
        if (s.id === liveSpaceId && role) b.append(node('span', 'LIVE', 'lg-live-tag'));
        list.append(b);
      }
      return;
    }
    if (railName) railName.textContent = sp.name;
    if (secHead) secHead.textContent = sp.kind === 'dm' ? 'DIRECT MESSAGE' : sp.kind === 'temp' ? 'TEMPORARY ROOM' : 'TEXT CHANNELS';
    if (plus) plus.hidden = sp.kind === 'dm';
    for (const c of sp.channels) {
      const btn = node('button', null, 'lg-ch-btn' + (c.id === activeChannel ? ' on' : ''));
      btn.type = 'button'; btn.dataset.lg = 'select-ch'; btn.dataset.ch = c.id;
      btn.append(node('span', sp.kind === 'dm' ? '@' : '#', 'lg-ch-hash'), node('span', c.name, 'lg-ch-name'));
      const u = unread.get(sp.id + ':' + c.id) || 0;
      if (u > 0) btn.append(node('span', String(u), 'lg-unread'));
      list.append(btn);
    }
  }

  function renderVoicePanel() {
    const box = el('voice-box'), panel = el('voice-users');
    const sp = activeSpace();
    const isLiveHere = Boolean(sp && sp.id === liveSpaceId && role && secure);
    if (box) box.hidden = !sp;
    if (panel) {
      panel.replaceChildren();
      const inCall = isLiveHere ? [...people.values()].filter(p => p.online && (p.inVoice || p.sharing)) : [];
      if (!isLiveHere) {
        panel.append(node('div', 'Click "Go Live" above to enable voice & screen sharing.', 'lg-voice-empty'));
      } else if (!inCall.length) {
        panel.append(node('div', 'Voice channel empty — hop in!', 'lg-voice-empty'));
      } else {
        for (const p of inCall) {
          const row = node('div', null, 'lg-voice-user');
          row.append(makeAvatar(p.name, p.id, 'lg-avatar-sm' + (!p.muted ? ' speaking' : '')), node('span', p.name, 'lg-voice-name'));
          if (p.sharing) row.append(node('span', 'LIVE', 'lg-live-tag'));
          if (p.muted) row.append(node('span', '🔇', 'lg-mute-tag'));
          panel.append(row);
        }
      }
    }
    const vBtn = el('btn-voice'), sBtn = el('btn-screen'), mBtn = el('btn-mute'), dBtn = el('btn-deafen');
    if (vBtn) { vBtn.disabled = !isLiveHere; vBtn.textContent = inVoice ? '📞 Leave' : '🎙️ Voice'; vBtn.classList.toggle('active-danger', inVoice); }
    if (sBtn) { sBtn.disabled = !isLiveHere; sBtn.textContent = sharingScreen ? '⏹ Stop' : '🖥️ Screen'; sBtn.classList.toggle('active-live', sharingScreen); }
    if (mBtn) { mBtn.hidden = !inVoice; mBtn.textContent = micMuted ? '🔇 Unmute' : '🎤 Mute'; mBtn.classList.toggle('active-warn', micMuted); }
    if (dBtn) { dBtn.hidden = !inVoice; dBtn.textContent = deafened ? '🔇 Undeafen' : '🎧 Deafen'; dBtn.classList.toggle('active-warn', deafened); }
  }

  function renderStage() {
    const stage = el('stage');
    if (!stage) return;
    let stream = null, sharerName = '';
    if (activeScreenPeer === 'self' && localScreenStream) { stream = localScreenStream; sharerName = (displayName || 'You') + ' (Your Screen)'; }
    else if (activeScreenPeer && peers.get(activeScreenPeer)?.screenStream) { stream = peers.get(activeScreenPeer).screenStream; sharerName = (people.get(activeScreenPeer)?.name || 'Friend') + '\'s Screen'; }
    stage.hidden = !stream;
    if (!stream) return;
    const vid = el('stage-video'), who = el('stage-sharer');
    if (who) who.textContent = sharerName;
    if (vid && vid.srcObject !== stream) { vid.srcObject = stream; vid.muted = activeScreenPeer === 'self' || deafened; vid.play().catch(() => { }); }
  }

  function renderMembers() {
    const list = el('members'), cnt = el('member-count');
    const sp = activeSpace();
    const isLiveHere = Boolean(sp && sp.id === liveSpaceId && role);
    const online = isLiveHere ? [...people.values()].filter(p => p.online) : [];
    if (cnt) cnt.textContent = isLiveHere ? ('ONLINE — ' + online.length) : ('FRIENDS — ' + friends.length);
    if (!list) return;
    list.replaceChildren();
    if (isLiveHere) {
      for (const p of online) {
        const row = node('div', null, 'lg-member');
        const info = node('div', null, 'lg-member-info');
        const top = node('div', null, 'lg-member-top');
        top.append(node('strong', p.name));
        if (p.id === 'host') top.append(node('span', 'HOST', 'lg-host-tag'));
        if (p.fp && findFriend(p.fp)) top.append(node('span', '✓ Friend', 'lg-friend-badge'));
        if (p.sharing) top.append(node('span', 'LIVE', 'lg-live-tag'));
        else if (p.inVoice) top.append(node('span', '🎙️', 'lg-voice-dot'));
        info.append(top);
        if (p.status) info.append(node('span', p.status, 'lg-member-status'));
        row.append(makeAvatar(p.name, p.id, 'lg-avatar-md'), info);
        if (p.id !== me && p.fp && !findFriend(p.fp)) {
          const fb = node('button', '＋', 'lg-add-friend-mini');
          fb.type = 'button'; fb.title = 'Add ' + p.name + ' as verified friend';
          fb.dataset.lg = 'add-peer-friend'; fb.dataset.peer = p.id;
          row.append(fb);
        }
        list.append(row);
      }
      return;
    }
    if (!friends.length) {
      list.append(node('div', 'Add friends via Friend Card or click ＋ in any live room.', 'lg-empty'));
      return;
    }
    for (const f of friends) {
      const row = node('div', null, 'lg-member');
      const info = node('div', null, 'lg-member-info');
      const top = node('div', null, 'lg-member-top');
      top.append(node('strong', f.name), node('span', '✓', 'lg-friend-badge'));
      info.append(top, node('span', f.tsIp ? ('TS ' + f.tsIp) : f.fp.slice(0, 9), 'lg-member-status'));
      const dm = node('button', '💬', 'lg-add-friend-mini');
      dm.type = 'button'; dm.title = 'Message ' + f.name; dm.dataset.lg = 'dm-friend'; dm.dataset.fp = f.fp;
      row.append(makeAvatar(f.name, f.fp, 'lg-avatar-md'), info, dm);
      list.append(row);
    }
  }

  function renderComposerContext() {
    const ctx = el('composer-ctx');
    if (!ctx) return;
    ctx.replaceChildren();
    if (replyTo) {
      const bar = node('div', null, 'lg-ctx-pill');
      bar.append(node('span', '↩️ Replying to ' + replyTo.name + ': ' + replyTo.text));
      const x = node('button', '✕', 'lg-ctx-x'); x.type = 'button'; x.dataset.lg = 'clear-reply';
      bar.append(x); ctx.append(bar);
    }
    if (pendingImage) {
      const bar = node('div', null, 'lg-ctx-pill');
      const thumb = document.createElement('img'); thumb.src = pendingImage; thumb.className = 'lg-img-thumb';
      bar.append(thumb, node('span', 'Encrypted image ready'));
      const x = node('button', '✕', 'lg-ctx-x'); x.type = 'button'; x.dataset.lg = 'clear-img';
      bar.append(x); ctx.append(bar);
    }
    ctx.hidden = !ctx.childNodes.length;
  }

  function renderHomeView(container) {
    container.replaceChildren();
    const wrap = node('div', null, 'lg-home-wrap');

    // Quick Action Banner (Create Group, Temporary Code Room, Join by Code)
    const actions = node('div', null, 'lg-home-actions');
    const mkCard = (icon, title, sub, btnText, act, cls) => {
      const c = node('div', null, 'lg-quick-card ' + cls);
      c.append(node('div', icon, 'lg-quick-ico'), node('h4', title), node('p', sub, 'small mute'));
      const b = node('button', btnText, cls === 'q-pri' ? 'pri cw-btn-glow' : 'ib');
      b.type = 'button'; b.dataset.lg = act;
      c.append(b);
      return c;
    };
    actions.append(
      mkCard('👥', 'New Group Chat', 'Persistent channels for your squad, saved locally on your device.', '＋ Create Group', 'create-group', 'q-pri'),
      mkCard('⏱️', 'Temporary Code Room', 'One-time encrypted room with invite code. Burns from RAM when closed.', '⚡ Start Temp Room', 'create-temp', 'q-temp'),
      mkCard('🔑', 'Join by Invite Code', 'Paste an Internet (MS2.) or Offline Tailscale/LAN (MS2D.) code.', '→ Join Code', 'prompt-join', 'q-join')
    );

    // Network Mode Strip (Internet / Tailscale / Offline Wi-Fi)
    const netBar = node('div', null, 'lg-home-net');
    const modeGroup = node('div', null, 'lg-mode-bar');
    for (const [m, lbl] of [['internet', '🌐 Internet'], ['tailscale', '🛡️ Tailscale'], ['lan', '📡 Offline Wi-Fi']]) {
      const b = node('button', lbl, 'lg-mode-btn' + (hostMode === m ? ' on' : ''));
      b.type = 'button'; b.dataset.lg = 'set-mode'; b.dataset.lgMode = m;
      modeGroup.append(b);
    }
    const netMsg = hostMode === 'tailscale'
      ? (netInfo.tailscaleIp ? ('Tailscale ready: ' + netInfo.tailscaleIp + ' (WireGuard + ML-KEM-1024)') : ('Tailscale not connected — install: ' + (netInfo.installHint || 'tailscale.com')))
      : hostMode === 'lan'
        ? (netInfo.lanIp ? ('Offline Wi-Fi ready: ' + netInfo.lanIp + ' (zero internet required)') : 'No local Wi-Fi IPv4 detected')
        : 'Auto Cloudflare Tunnel — friends can join from anywhere';
    const tsBtn = node('button',
      tsStatus.connected ? ('🛡️ Tailscale: ' + tsStatus.selfIp)
        : (tsStatus.installed || netInfo.tailscaleInstalled) ? '🛡️ Connect Tailscale' : '⬇ Install Tailscale',
      tsStatus.connected ? 'ib cw-btn-join' : 'pri');
    tsBtn.type = 'button';
    tsBtn.dataset.lg = 'ts-connect';
    netBar.append(modeGroup, tsBtn, node('span', netMsg, 'small mute'));

    // Friends & Identity Card
    const fCard = node('div', null, 'cw-card lg-friends-card');
    const fHead = node('div', null, 'cw-heading');
    const fTitle = node('div');
    const fpLine = node('div', null, 'lg-fp-line');
    fpLine.append(
      node('span', 'Your ID: ', 'small mute'),
      node('code', maskedFp(myFingerprint), 'lg-my-fp'),
      node('span', stealthMode ? '🥷 Burner ID per Temp Room' : '🛡️ Verified ID', 'cw-crypto-tag')
    );
    fTitle.append(node('h4', '👥 Verified Friends (' + friends.length + ')'), fpLine);
    const fBtns = node('div', null, 'cw-room-actions');
    const mkB = (lbl, act, cls = 'ib') => { const b = node('button', lbl, cls); b.type = 'button'; b.dataset.lg = act; return b; };
    fBtns.append(
      mkB(hideId ? '👁️ Show ID' : '🙈 Hide ID', 'toggle-hide-id'),
      mkB('🔄 Change ID', 'rotate-id'),
      mkB(stealthMode ? '🥷 Stealth: ON' : '🥷 Stealth: OFF', 'toggle-stealth'),
      mkB('🪪 Copy Card', 'copy-friend-card'),
      mkB('＋ Add Friend', 'add-friend-card', 'pri')
    );
    fHead.append(fTitle, fBtns);
    fCard.append(fHead);

    const fGrid = node('div', null, 'lg-friends-list');
    if (!friends.length) {
      fGrid.append(node('div', 'No friends yet — click "Copy Card" to share your Friend Card, or "＋ Add Friend" to paste theirs.', 'lg-empty'));
    } else {
      for (const f of friends) {
        const row = node('div', null, 'lg-friend-row');
        const info = node('div', null, 'lg-friend-info');
        info.append(node('strong', f.name), node('span', '🛡️ ' + f.fp + (f.tsIp ? ' · TS ' + f.tsIp : ''), 'lg-friend-fp'));
        const dmBtn = mkB('💬 DM', 'dm-friend'); dmBtn.dataset.fp = f.fp;
        const rmBtn = node('button', '✕', 'lg-ctx-x'); rmBtn.type = 'button'; rmBtn.dataset.lg = 'rm-friend'; rmBtn.dataset.fp = f.fp;
        row.append(makeAvatar(f.name, f.fp, 'lg-avatar-sm'), info, dmBtn, rmBtn);
        fGrid.append(row);
      }
    }
    fCard.append(fGrid);

    wrap.append(actions, netBar, fCard);
    container.append(wrap);
  }

  function renderFeed() {
    const feed = el('feed'), compWrap = el('composer-wrap');
    if (!feed) return;
    const sp = activeSpace();
    if (!sp) {
      if (compWrap) compWrap.hidden = true;
      renderHomeView(feed);
      return;
    }
    if (compWrap) compWrap.hidden = false;
    const nearEnd = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 120;
    const q = searchQuery.trim().toLowerCase();
    const list = (sp.messages || []).filter(m => {
      if (m.ch !== activeChannel) return false;
      if (showPins && !m.pinned) return false;
      if (q && !((m.text || '').toLowerCase().includes(q) || (m.name || '').toLowerCase().includes(q) || (m.poll?.question || '').toLowerCase().includes(q))) return false;
      return true;
    });
    feed.replaceChildren();
    if (!list.length) {
      const hero = node('div', null, 'lg-feed-welcome');
      hero.append(
        node('div', sp.kind === 'dm' ? '💬' : sp.kind === 'temp' ? '⏱️' : '✨', 'lg-welcome-icon'),
        node('h3', showPins ? 'No pinned messages' : (sp.kind === 'dm' ? ('Direct messages with ' + sp.name) : ('Welcome to #' + activeChannel))),
        node('p', sp.kind === 'temp'
          ? 'This is a temporary encrypted room — everything lives in RAM only and burns when you close it.'
          : 'Messages stay locally on your device and sync with Signal-grade ML-KEM-1024 + X25519 + Per-Message Ratchet encryption whenever you click Go Live.')
      );
      feed.append(hero);
      return;
    }
    for (const m of list) {
      const row = node('article', null, 'lg-msg' + (m.pinned ? ' pinned' : ''));
      const body = node('div', null, 'lg-msg-body');
      const head = node('div', null, 'lg-msg-head');
      head.append(node('strong', m.name));
      if (m.fp && findFriend(m.fp)) head.append(node('span', '✓ Friend', 'lg-friend-badge'));
      head.append(node('time', timeFmt.format(m.at)));
      if (m.pinned) head.append(node('span', '📌 Pinned', 'lg-pin-badge'));
      if (m.ttl) head.append(node('span', '⏱️', 'lg-ttl-badge'));
      body.append(head);
      if (m.replyTo) body.append(node('div', '↩️ ' + m.replyTo.name + ': ' + m.replyTo.text, 'lg-reply-quote'));
      if (m.text) body.append(node('p', m.text, 'lg-msg-text'));
      if (m.img) { const im = document.createElement('img'); im.src = m.img; im.className = 'lg-msg-img'; im.alt = 'Encrypted image'; body.append(im); }
      if (m.poll) {
        const card = node('div', null, 'lg-poll-card');
        card.append(node('div', '📊 ' + m.poll.question, 'lg-poll-q'));
        const total = m.poll.options.reduce((s, o) => s + (o.votes?.length || 0), 0);
        m.poll.options.forEach((opt, idx) => {
          const votes = opt.votes?.length || 0, pct = total ? Math.round((votes / total) * 100) : 0;
          const b = node('button', null, 'lg-poll-opt' + ((opt.votes || []).includes(me || 'local') ? ' voted' : ''));
          b.type = 'button'; b.dataset.lg = 'vote'; b.dataset.msg = m.id; b.dataset.opt = String(idx);
          const fill = node('span', null, 'lg-poll-fill'); fill.style.width = pct + '%';
          b.append(fill, node('span', opt.label, 'lg-poll-lbl'), node('span', votes + ' (' + pct + '%)', 'lg-poll-pct'));
          card.append(b);
        });
        body.append(card);
      }
      const reactBar = node('div', null, 'lg-reactions');
      for (const [emoji, who] of Object.entries(m.reactions || {})) {
        if (!who.length) continue;
        const rb = node('button', emoji + ' ' + who.length, 'lg-react-pill' + (who.includes(me || 'local') ? ' mine' : ''));
        rb.type = 'button'; rb.dataset.lg = 'react'; rb.dataset.msg = m.id; rb.dataset.emoji = emoji;
        reactBar.append(rb);
      }
      if (reactBar.childNodes.length) body.append(reactBar);
      const tools = node('div', null, 'lg-msg-tools');
      for (const em of ['🔥', '😂', '❤️', '👍']) {
        const b = node('button', em, 'lg-tool-btn'); b.type = 'button'; b.dataset.lg = 'react'; b.dataset.msg = m.id; b.dataset.emoji = em;
        tools.append(b);
      }
      const rep = node('button', '↩️', 'lg-tool-btn'); rep.type = 'button'; rep.dataset.lg = 'reply'; rep.dataset.msg = m.id;
      const pin = node('button', '📌', 'lg-tool-btn'); pin.type = 'button'; pin.dataset.lg = 'pin'; pin.dataset.msg = m.id;
      tools.append(rep, pin);
      row.append(makeAvatar(m.name, m.author, 'lg-avatar-md'), body, tools);
      feed.append(row);
    }
    if (nearEnd) feed.scrollTop = feed.scrollHeight;
  }

  function renderAll() {
    if (!view || !view.isConnected) return;
    const memAside = el('members-aside');
    if (memAside) memAside.hidden = !showMembers;
    const pinsBtn = el('toggle-pins');
    if (pinsBtn) pinsBtn.classList.toggle('on', showPins);
    const emojiTray = el('emoji-tray');
    if (emojiTray) emojiTray.hidden = !showEmojiBar;
    const selfName = el('self-name'), selfAv = el('self-avatar'), selfFp = el('self-fp');
    if (selfName) selfName.textContent = displayName || 'You';
    if (selfAv) { selfAv.textContent = initials(displayName); selfAv.style.setProperty('--lg-hue', hueFor(myFingerprint)); }
    if (selfFp) selfFp.textContent = maskedFp(myFingerprint);
    const hideBtn = el('dock-hide-id');
    if (hideBtn) hideBtn.textContent = hideId ? '👁️' : '🙈';
    renderSpacesRail();
    renderHeader();
    renderChannels();
    renderVoicePanel();
    renderStage();
    renderMembers();
    renderFeed();
    renderComposerContext();
  }

  function mount(target) {
    view = target;
    view.classList.add('lg-root');
    view.innerHTML = `
      <div class="lg-discord">
        <nav class="lg-space-rail" data-lg="space-rail" aria-label="Spaces, DMs, Groups and Temp Rooms"></nav>

        <aside class="lg-rail" aria-label="Channels and Voice">
          <div class="lg-rail-head">
            <div class="lg-rail-title"><span class="lg-rail-icon">&#127897;&#65039;</span><b data-lg="rail-space-name">MoundLounge</b></div>
            <span class="cw-status-pill" data-lg="conn-pill" data-state="idle">Ready</span>
            <span class="cw-safety-pill" data-lg="safety-pill" hidden></span>
            <div class="lg-rail-live-row">
              <button type="button" class="pri cw-btn-glow lg-copy-btn" data-lg="go-live-btn" hidden>&#9889; Go Live &amp; Get Code</button>
              <button type="button" class="pri cw-btn-glow lg-copy-btn" data-lg="copy-invite" hidden>&#128279; Copy Invite</button>
              <button type="button" class="ib cw-btn-danger lg-leave-btn" data-lg="leave-live-btn" hidden>End</button>
            </div>
          </div>

          <div class="lg-rail-section">
            <div class="lg-rail-sec-head"><span data-lg="rail-sec-title">CHANNELS</span><button type="button" class="lg-plus-btn" data-lg="add-ch" title="Create channel">＋</button></div>
            <div class="lg-channels" data-lg="channels"></div>
          </div>

          <div class="lg-rail-section lg-voice-box" data-lg="voice-box" hidden>
            <div class="lg-rail-sec-head"><span>&#128266; VOICE &amp; SCREEN</span></div>
            <div class="lg-voice-users" data-lg="voice-users"></div>
            <div class="lg-voice-controls">
              <button type="button" class="lg-vbtn" data-lg="btn-voice">&#127897;&#65039; Voice</button>
              <button type="button" class="lg-vbtn" data-lg="btn-screen">&#128421;&#65039; Screen</button>
              <button type="button" class="lg-vbtn" data-lg="btn-mute" hidden>&#127908; Mute</button>
              <button type="button" class="lg-vbtn" data-lg="btn-deafen" hidden>&#127911; Deafen</button>
            </div>
          </div>

          <div class="lg-self-dock">
            <div class="lg-self-row">
              <span class="lg-avatar lg-avatar-sm" data-lg="self-avatar">?</span>
              <div class="lg-self-meta">
                <div class="lg-self-name-row">
                  <b data-lg="self-name">You</b>
                  <button type="button" class="lg-mini-ico" data-lg="edit-name" title="Change display name">✎</button>
                  <button type="button" class="lg-mini-ico" data-lg="dock-hide-id" title="Hide / Show your ID">🙈</button>
                  <button type="button" class="lg-mini-ico" data-lg="rotate-id" title="Rotate / Change your ID">🔄</button>
                </div>
                <span class="lg-self-fp" data-lg="self-fp"></span>
                <input class="lg-self-status-in" data-lg="self-status" maxlength="60" placeholder="Set custom status…">
              </div>
            </div>
            <div class="lg-self-actions">
              <select class="lg-ttl-sel" data-lg="ttl-select" title="Disappearing messages timer">
                <option value="0">⏱️ Keep msgs</option>
                <option value="300000">⏱️ 5 min</option>
                <option value="3600000">⏱️ 1 hour</option>
              </select>
              <button type="button" class="ib lg-leave-btn" data-lg="prompt-join" title="Join room by invite code">🔑 Join</button>
            </div>
          </div>
        </aside>

        <main class="lg-center">
          <header class="lg-ch-header">
            <div class="lg-ch-head-left">
              <h3 data-lg="ch-title">🏠 Friends &amp; Direct Messages</h3>
              <span class="lg-ch-topic" data-lg="ch-topic"></span>
            </div>
            <div class="lg-ch-head-right">
              <input class="lg-search" data-lg="search" type="search" placeholder="Search…">
              <button type="button" class="ib" data-lg="toggle-pins" title="Pinned messages">&#128204;</button>
              <button type="button" class="ib" data-lg="new-poll" title="Create poll">&#128202;</button>
              <button type="button" class="ib" data-lg="toggle-members" title="Toggle members">&#128101;</button>
            </div>
          </header>

          <section class="lg-stage" data-lg="stage" hidden>
            <div class="lg-stage-bar">
              <span class="lg-live-tag">LIVE</span>
              <b data-lg="stage-sharer">Screen Share</b>
              <button type="button" class="ib" data-lg="stage-fs">&#9974; Fullscreen</button>
            </div>
            <video class="lg-stage-video" data-lg="stage-video" autoplay playsinline></video>
          </section>

          <div class="lg-feed" data-lg="feed" role="log" aria-label="Lounge feed"></div>
          <p class="lg-status-msg" data-lg="status" role="status"></p>

          <div class="lg-composer-wrap" data-lg="composer-wrap" hidden>
            <div class="lg-composer-ctx" data-lg="composer-ctx" hidden></div>
            <div class="lg-emoji-tray" data-lg="emoji-tray" hidden>
              ${QUICK_EMOJIS.map(e => `<button type="button" class="lg-emoji-pick" data-lg="insert-emoji" data-emoji="${e}">${e}</button>`).join('')}
            </div>
            <div class="lg-composer">
              <input type="file" accept="image/*" data-lg="img-input" hidden>
              <button type="button" class="lg-cbtn" data-lg="pick-img" title="Send encrypted image">&#128206;</button>
              <button type="button" class="lg-cbtn" data-lg="toggle-emoji" title="Quick emojis">&#128522;</button>
              <textarea class="lg-compose-in" data-lg="compose" data-ownkeys rows="1" maxlength="4000" placeholder="Message… (Enter to send)"></textarea>
              <button type="button" class="pri cw-btn-glow lg-send-btn" data-lg="send-btn">Send</button>
            </div>
          </div>
        </main>

        <aside class="lg-members" data-lg="members-aside" aria-label="Members and Friends">
          <div class="lg-members-head" data-lg="member-count">FRIENDS — 0</div>
          <div class="lg-members-list" data-lg="members"></div>
        </aside>
      </div>
    `;

    el('self-status').value = customStatus;

    view.onclick = async ev => {
      const btn = ev.target.closest('[data-lg]');
      if (!btn) return;
      const act = btn.dataset.lg;
      try {
        if (act === 'go-home') { activeSpaceId = 'home'; renderAll(); }
        else if (act === 'open-space') {
          const sp = spaces.find(s => s.id === btn.dataset.space);
          if (sp) { activeSpaceId = sp.id; activeChannel = sp.channels[0].id; unread.delete(sp.id + ':' + activeChannel); renderAll(); autoRouteSpace(sp); }
        }
        else if (act === 'ts-connect') await connectTailscaleNow();
        else if (act === 'new-space-menu' || act === 'create-group') {
          const nm = typeof A.prompt === 'function' ? await A.prompt('Group chat name:', { title: 'New Group Chat', defaultValue: 'Squad Hangout', okLabel: 'Create Group' }) : 'Squad Hangout';
          if (nm && nm.trim()) createGroupSpace(nm.trim(), false);
        }
        else if (act === 'create-temp') {
          const nm = typeof A.prompt === 'function' ? await A.prompt('Temporary room name (burns on exit):', { title: 'Start Temporary Code Room', defaultValue: 'Quick Hangout', okLabel: 'Start Live Room' }) : 'Quick Hangout';
          if (nm && nm.trim()) { const sp = createGroupSpace(nm.trim(), true); await hostSpaceLive(sp, hostMode); }
        }
        else if (act === 'go-live-btn') await hostSpaceLive(activeSpace(), hostMode);
        else if (act === 'prompt-join') {
          const code = typeof A.prompt === 'function' ? await A.prompt('Paste an Internet (MS2.) or Tailscale/Offline Wi-Fi (MS2D.) invite code:', { title: 'Join by Invite Code', okLabel: 'Join Room' }) : '';
          if (code && code.trim()) await joinWithCode(code.trim());
        }
        else if (act === 'leave-live-btn') await leaveLive();
        else if (act === 'copy-invite') { await navigator.clipboard.writeText(invite); A.toast?.('Invite code copied!'); }
        else if (act === 'set-mode') { hostMode = btn.dataset.lgMode || 'internet'; renderFeed(); }
        else if (act === 'toggle-hide-id' || act === 'dock-hide-id') {
          hideId = !hideId;
          try { localStorage.setItem('moundshroud_lounge_hide_id', hideId ? '1' : '0'); } catch { }
          syncMyProfile(); renderAll();
          A.toast?.(hideId ? 'Your ID is now hidden' : 'Your ID is visible');
        }
        else if (act === 'toggle-stealth') {
          stealthMode = !stealthMode;
          try { localStorage.setItem('moundshroud_lounge_stealth', stealthMode ? '1' : '0'); } catch { }
          renderAll();
          A.toast?.(stealthMode ? 'Stealth ON: fresh burner ID for every temp room' : 'Stealth OFF: sharing verified ID');
        }
        else if (act === 'rotate-id') {
          const ok = typeof A.confirm === 'function' ? await A.confirm('Generate a brand-new cryptographic ID? Existing friends will need your new Friend Card to verify you.', { title: 'Change Cryptographic ID', okLabel: 'Generate New ID' }) : true;
          if (!ok) return;
          myFingerprint = genFp();
          sessionFp = myFingerprint;
          try { localStorage.setItem('moundshroud_friend_fp', myFingerprint); } catch { }
          syncMyProfile(); renderAll();
          A.toast?.('Generated new cryptographic ID!');
        }
        else if (act === 'edit-name') {
          const next = typeof A.prompt === 'function' ? await A.prompt('Your display name:', { title: 'Change Display Name', defaultValue: displayName, okLabel: 'Save' }) : '';
          if (next && next.trim()) {
            displayName = next.trim().slice(0, 40);
            try { localStorage.setItem('moundshroud_lounge_name', displayName); } catch { }
            syncMyProfile(); renderAll();
          }
        }
        else if (act === 'copy-friend-card') { await navigator.clipboard.writeText(makeFriendCard()); A.toast?.('Friend Card copied!'); }
        else if (act === 'add-friend-card') {
          const card = typeof A.prompt === 'function' ? await A.prompt('Paste your friend\'s MoundLounge Friend Card (MSF1.…):', { title: 'Add Verified Friend', okLabel: 'Add Friend' }) : '';
          if (card) { const a = importFriendCard(card); A.toast?.('Added verified friend ' + a.name + '!'); }
        }
        else if (act === 'add-peer-friend') {
          const p = people.get(btn.dataset.peer);
          if (p && p.fp) { addFriendEntry({ name: p.name, fp: p.fp, tsIp: p.tsIp || '' }); A.toast?.('Added ' + p.name + ' as verified friend!'); }
        }
        else if (act === 'dm-friend') { const f = findFriend(btn.dataset.fp); if (f) openOrCreateDM(f); }
        else if (act === 'rm-friend') { friends = friends.filter(f => f.fp !== btn.dataset.fp); saveFriends(); renderAll(); }
        else if (act === 'select-ch') {
          activeChannel = btn.dataset.ch;
          unread.delete(activeSpaceId + ':' + activeChannel);
          renderHeader(); renderChannels(); renderFeed();
        }
        else if (act === 'add-ch') {
          const sp = activeSpace();
          if (!sp) return;
          const chName = typeof A.prompt === 'function' ? await A.prompt('New channel name:', { title: 'Create Channel', defaultValue: 'gaming', okLabel: 'Create' }) : '';
          if (chName && chName.trim()) {
            const evt = { type: 'lg-channel-add', name: chName.trim() };
            applyEvent(evt, me, sp);
            if (role === 'guest' && sp.id === liveSpaceId) broadcastState(evt);
          }
        }
        else if (act === 'btn-voice') await toggleVoice();
        else if (act === 'btn-screen') await toggleScreenShare();
        else if (act === 'btn-mute') toggleMute();
        else if (act === 'btn-deafen') toggleDeafen();
        else if (act === 'stage-fs') el('stage-video')?.requestFullscreen?.().catch(() => { });
        else if (act === 'send-btn') sendMessage();
        else if (act === 'new-poll') await createPoll();
        else if (act === 'toggle-pins') { showPins = !showPins; renderAll(); }
        else if (act === 'toggle-members') { showMembers = !showMembers; renderAll(); }
        else if (act === 'toggle-emoji') { showEmojiBar = !showEmojiBar; renderAll(); }
        else if (act === 'insert-emoji') { const box = el('compose'); if (box) { box.value += btn.dataset.emoji; box.focus(); } }
        else if (act === 'pick-img') el('img-input')?.click();
        else if (act === 'clear-reply') { replyTo = null; renderComposerContext(); }
        else if (act === 'clear-img') { pendingImage = ''; renderComposerContext(); }
        else if (act === 'reply') {
          const sp = activeSpace(), m = sp?.messages.find(x => x.id === btn.dataset.msg);
          if (m) { replyTo = m; renderComposerContext(); el('compose')?.focus(); }
        }
        else if (act === 'pin') {
          const sp = activeSpace(), evt = { type: 'lg-pin', msgId: btn.dataset.msg };
          applyEvent(evt, me, sp);
          if (role === 'guest' && sp?.id === liveSpaceId) broadcastState(evt);
        }
        else if (act === 'react') {
          const sp = activeSpace(), evt = { type: 'lg-react', msgId: btn.dataset.msg, emoji: btn.dataset.emoji, who: me || 'local' };
          applyEvent(evt, me || 'local', sp);
          if (role === 'guest' && sp?.id === liveSpaceId) broadcastState(evt);
        }
        else if (act === 'vote') {
          const sp = activeSpace(), evt = { type: 'lg-vote', msgId: btn.dataset.msg, option: Number(btn.dataset.opt), who: me || 'local' };
          applyEvent(evt, me || 'local', sp);
          if (role === 'guest' && sp?.id === liveSpaceId) broadcastState(evt);
        }
      } catch (err) {
        setStatus(err.message || String(err));
        A.toast?.(err.message || String(err));
      }
    };

    view.oninput = ev => {
      const k = ev.target?.dataset?.lg;
      if (k === 'self-status') {
        customStatus = ev.target.value;
        try { localStorage.setItem('moundshroud_lounge_status', customStatus); } catch { }
        syncMyProfile();
      } else if (k === 'search') { searchQuery = ev.target.value; renderFeed(); }
    };

    view.onchange = ev => {
      const k = ev.target?.dataset?.lg;
      if (k === 'img-input' && ev.target.files?.[0]) { handleImageFile(ev.target.files[0]); ev.target.value = ''; }
      else if (k === 'ttl-select') {
        const evt = { type: 'lg-ttl', ms: Number(ev.target.value) || 0 };
        applyEvent(evt, me);
        if (role === 'guest') broadcastState(evt);
      }
    };

    view.onkeydown = ev => {
      if (ev.target === el('compose') && ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) {
        ev.preventDefault(); sendMessage();
      }
    };
    view.onpaste = ev => {
      const items = ev.clipboardData?.items || [];
      for (const it of items) if (it.type && it.type.startsWith('image/')) { handleImageFile(it.getAsFile()); break; }
    };

    renderAll();
    refreshTailscale();
    fetch('/api/lounge/status').then(r => r.json()).then(d => { supportsRooms = Boolean(d && d.supported); }).catch(() => { });
  }

  A.lounge = { mount };
})();
