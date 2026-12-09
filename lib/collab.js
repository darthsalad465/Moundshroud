'use strict';

// Handles collaboration invitations, relay connections, and workspace membership.
const crypto = require('node:crypto');
const http = require('node:http');
const https = require('node:https');
const dns = require('node:dns/promises');
const { BlockList, isIP } = require('node:net');
const { MAX_FRAME, MAX_BODY, MAX_BATCH, MAX_PARTICIPANTS, RELAY_PROTOCOL, validToken } = require('./collab-relay');

const protocol = RELAY_PROTOCOL;
const MAX_TEXT = 420_000;
const MAX_PENDING = MAX_PARTICIPANTS * 2 + 8;
const SESSION_AGE = 8 * 60 * 60 * 1000;
const random = () => crypto.randomBytes(32).toString('base64url');
const pack = value => Buffer.from(JSON.stringify(value));
const unpack = bytes => JSON.parse(bytes.toString('utf8'));
const supported = () => typeof crypto.encapsulate === 'function' && typeof crypto.decapsulate === 'function';
const proof = (secret, data) => crypto.createHmac('sha256', secret).update(pack(data)).digest('base64url');
const digest = value => crypto.createHash('sha384').update(value).digest('base64url');

function decode(text, bytes) {
  if (typeof text !== 'string' || !/^[A-Za-z0-9_-]+$/.test(text)) throw new Error('Invalid encoded data.');
  const result = Buffer.from(text, 'base64url');
  if ((bytes !== undefined && result.length !== bytes) || result.toString('base64url') !== text) throw new Error('Invalid encoded data.');
  return result;
}

function authenticated(secret, message, tag) {
  return crypto.timingSafeEqual(decode(tag, 32), decode(proof(secret, message), 32));
}

function seal(key, nonce, context, data) {
  const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce);
  cipher.setAAD(context);
  return Buffer.concat([cipher.update(data), cipher.final(), cipher.getAuthTag()]).toString('base64url');
}

function open(key, nonce, context, text) {
  const data = decode(text);
  if (data.length < 16) throw new Error('Incomplete encrypted data.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, nonce);
  decipher.setAAD(context);
  decipher.setAuthTag(data.subarray(-16));
  return Buffer.concat([decipher.update(data.subarray(0, -16)), decipher.final()]);
}

function safetyCodeFor(room, publicKey) {
  const bytes = crypto.createHash('sha384').update(pack([protocol, 'safety', room, publicKey])).digest();
  const groups = [];
  for (let i = 0; i < 4; i++) {
    const n = bytes.readUInt32BE(i * 4) % 100000;
    groups.push(String(n).padStart(5, '0'));
  }
  return groups.join(' ');
}

// Signal-style symmetric chain ratchet (KDF_CK): derives a one-time message key and
// advances the chain key, immediately erasing the previous chain key for forward secrecy.
function ratchetStep(chains, idx) {
  const current = chains[idx];
  const messageKey = crypto.createHmac('sha256', current).update(Buffer.from([0x01])).digest();
  const nextChain = crypto.createHmac('sha256', current).update(Buffer.from([0x02])).digest();
  current.fill(0);
  chains[idx] = nextChain;
  return messageKey;
}

function channel(secret, sharedKey, room, member, hostKey, kemCiphertext, isHost) {
  const context = [protocol, 'pqxdh-mlkem1024-x25519', room, member, hostKey, kemCiphertext];
  const salt = decode(proof(secret, ['transcript', ...context]), 32);
  const chains = ['host-to-guest', 'guest-to-host'].map(direction =>
    Buffer.from(crypto.hkdfSync('sha256', sharedKey, salt, pack([protocol, room, member, direction]), 32)));
  let sent = 0, received = 0;
  const nonce = sequence => {
    const value = Buffer.alloc(12);
    value.writeBigUInt64BE(BigInt(sequence), 4);
    return value;
  };
  const outbound = isHost ? 0 : 1;
  return {
    encrypt(message) {
      const data = pack(message);
      if (data.length > MAX_TEXT) throw new Error('The workspace update is too large.');
      const sequence = sent + 1;
      const msgKey = ratchetStep(chains, outbound);
      try {
        const encrypted = seal(msgKey, nonce(sequence), pack([protocol, room, member, outbound, sequence]), data);
        sent = sequence;
        return ['data', sequence, encrypted];
      } finally { msgKey.fill(0); }
    },
    decrypt([, sequence, encrypted]) {
      if (sequence !== received + 1 || !Number.isSafeInteger(sequence)) throw new Error('Unexpected encrypted frame sequence.');
      const direction = 1 - outbound;
      const msgKey = ratchetStep(chains, direction);
      try {
        const value = unpack(open(msgKey, nonce(sequence), pack([protocol, room, member, direction, sequence]), encrypted));
        received = sequence;
        return value;
      } finally { msgKey.fill(0); }
    },
    destroy() { chains.forEach(key => key.fill(0)); }
  };
}

const blocked = new BlockList();
for (const [network, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]
]) blocked.addSubnet(network, bits, 'ipv4');

const isDirectIp = ip =>
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}$/.test(ip) ||
  /^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/.test(ip);

function endpoint(value, configured, allowDirect = false) {
  const url = new URL(value);
  const local = url.protocol === 'http:' && url.hostname === '127.0.0.1' && url.origin === configured;
  const direct = allowDirect && url.protocol === 'http:' && isDirectIp(url.hostname) && Number(url.port) >= 1024 && Number(url.port) <= 65535;
  if (!local && !direct && (url.protocol !== 'https:' || !url.hostname.includes('.') || url.port || isIP(url.hostname))) {
    throw new Error('Use the public HTTPS origin of a Moundshroud relay.');
  }
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Enter just the relay origin, without a path, credentials, or query.');
  }
  return { origin: url.origin, local, direct };
}

async function relayRequest(target, action, value, signal) {
  const url = new URL('/v2/' + action, target.origin);
  const payload = pack(value);
  const resolved = (target.local || target.direct) ? [{ address: url.hostname }] : await dns.lookup(url.hostname, { family: 4, all: true });
  if (!resolved.length || resolved.some(({ address }) => blocked.check(address, 'ipv4') && !target.local && !target.direct)) {
    throw new Error('The relay must resolve to a public IPv4 address.');
  }
  return new Promise((resolve, reject) => {
    const client = (target.local || target.direct) ? http : https;
    const req = client.request(url, {
      method: 'POST', family: 4, agent: false, autoSelectFamily: false,
      lookup: (_host, opts, cb) => opts.all ? cb(null, [{ address: resolved[0].address, family: 4 }]) : cb(null, resolved[0].address, 4),
      headers: { 'Content-Type': 'application/json', 'Content-Length': payload.length },
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10_000)]) : AbortSignal.timeout(10_000)
    }, res => {
      const parts = [];
      let size = 0;
      res.on('error', reject);
      res.on('data', chunk => {
        size += chunk.length;
        if (size > MAX_BODY) res.destroy(new Error('Relay response is too large.'));
        else parts.push(chunk);
      });
      res.on('end', () => {
        try {
          const result = unpack(Buffer.concat(parts));
          if (res.statusCode !== 200) throw Object.assign(new Error(result.error || 'The relay rejected the request.'), { relayStatus: res.statusCode });
          resolve(result);
        } catch (error) { reject(error); }
      });
    });
    req.on('error', reject);
    req.end(payload);
  });
}

function inviteFor(origin, room, secret, publicKey, direct = false) {
  return (direct ? 'MS2D.' : 'MS2.') + pack([origin, room, secret.toString('base64url'), digest(publicKey)]).toString('base64url');
}

function readInvite(invite, configured) {
  if (typeof invite !== 'string' || invite.length > 2048 || (!invite.startsWith('MS2.') && !invite.startsWith('MS2D.'))) {
    throw new Error('Paste a current Moundshroud group invitation.');
  }
  const direct = invite.startsWith('MS2D.');
  const [origin, room, encoded, fingerprint] = unpack(decode(invite.slice(direct ? 5 : 4)));
  if (!validToken(room)) throw new Error('Invalid session code.');
  decode(fingerprint, 48);
  return { target: endpoint(origin, configured, direct), room, secret: decode(encoded, 32), fingerprint, direct };
}

// Encrypt the contents once. Each authenticated channel gets just its own
// envelope for the one-message key and digest, so guests cannot forge another
// guest's copy and a departed guest has no key for later updates.
function broadcast(state, message, recipients) {
  if (!recipients.length) return;
  const content = pack(message);
  if (content.length > MAX_TEXT) throw new Error('The workspace update is too large.');
  const key = crypto.randomBytes(32);
  const nonce = crypto.randomBytes(12);
  try {
    const data = JSON.stringify([nonce.toString('base64url'), seal(key, nonce, pack([protocol, state.room, 'group']), content)]);
    const envelope = { key: key.toString('base64url'), hash: digest(data) };
    const keys = recipients.map(([to, peer]) => ({ to, key: JSON.stringify(peer.channel.encrypt(envelope)) }));
    state.queue('group', data, { keys });
  } finally { key.fill(0); }
}

function readBroadcast(state, frame) {
  const envelope = state.channel.decrypt(JSON.parse(frame.key));
  if (envelope?.hash !== digest(frame.data)) throw new Error('The group update does not match its authenticated envelope.');
  const key = decode(envelope.key, 32);
  try {
    const [nonce, ciphertext] = JSON.parse(frame.data);
    return unpack(open(key, decode(nonce, 12), pack([protocol, state.room, 'group']), ciphertext));
  } finally { key.fill(0); }
}

function changedFiles(previous, next) {
  if (previous?.type !== 'snapshot' || next?.type !== 'snapshot' ||
      !Array.isArray(previous.files) || !Array.isArray(next.files)) return next;
  const before = new Map(previous.files.map(file => [file.name, file.text]));
  const after = new Set(next.files.map(file => file.name));
  if ([...before.keys()].some(name => !after.has(name))) return next;
  const files = next.files.filter(file => before.get(file.name) !== file.text);
  return files.length ? { type: 'files', files } : null;
}

function changedRoom(previous, next) {
  if (!previous) return next;
  const update = { type: 'room-update' };
  for (const key of ['started', 'people', 'totals', 'activity', 'floor']) {
    if (JSON.stringify(previous[key]) !== JSON.stringify(next[key])) update[key] = next[key];
  }
  if (Array.isArray(next.messages)) {
    const last = previous.messages?.at(-1)?.seq || 0;
    const messages = next.messages.filter(message => message.seq > last);
    if (messages.length) update.messages = messages;
  }
  return Object.keys(update).length > 1 ? update : null;
}

function createWorkspaceClient({ configured = '', request = relayRequest, provision, provisionDirect } = {}) {
  let session;
  let starting;
  const info = () => ({ supported: supported(), relay: configured, active: Boolean(session), secure: Boolean(session?.secure), safetyCode: session?.safetyCode || '', suite: 'ML-KEM-1024 + X25519 + Ratchet' });
  function queue(state, to, data, extra = {}) {
    state.outbox.push({ id: ++state.sent, to, data, ...extra });
  }
  function directed(state, to, message, ready = false) {
    const link = state.host ? state.peers.get(to)?.channel : state.channel;
    if (!link) return;
    queue(state, to, JSON.stringify(link.encrypt(message)), ready ? { ready } : {});
  }

  function clear(state = session) {
    starting?.abort();
    if (!state) return;
    clearTimeout(state.expiry);
    state.abort.abort();
    state.tunnel?.close();
    state.secret?.fill(0);
    state.key = null;
    state.dhKey = null;
    state.channel?.destroy();
    for (const peer of state.peers.values()) peer.channel.destroy();
    if (session === state) session = undefined;
  }

  async function start(body) {
    if (!supported()) throw new Error('This workspace requires the Moundshroud build with native ML-KEM support.');
    if (session || starting) throw new Error('Leave the current workspace before starting another.');
    const abort = starting = new AbortController();
    let state;
    let tunnel;
    let registered = false;
    try {
      const host = body.action === 'host';
      const directMode = host && (body.mode === 'tailscale' || body.mode === 'lan');
      if (directMode) {
        if (!provisionDirect) throw new Error('Direct Tailscale/LAN mode is not configured.');
        tunnel = await provisionDirect(body.mode, abort.signal);
      } else if (host && !body.relay && !configured && provision) {
        tunnel = await provision(abort.signal);
      }
      abort.signal.throwIfAborted();
      const invite = host ? {
        target: endpoint(tunnel?.localOrigin || body.relay || configured, tunnel?.localOrigin || configured, Boolean(tunnel?.direct)),
        room: random(), secret: crypto.randomBytes(32), direct: Boolean(tunnel?.direct)
      } : readInvite(body.invite?.trim(), configured);
      const { target, room, secret } = invite;
      const token = random(), member = host ? 'host' : random();
      const capability = proof(secret, [protocol, 'join-relay', room]);
      state = { ...invite, host, token, member, abort, tunnel, secure: host, sent: 0, seen: 0, accepted: 0,
        outbox: [], peers: new Map(), rejected: new Set() };
      state.queue = (to, data, extra) => queue(state, to, data, extra);
      if (host) {
        const pqKeys = crypto.generateKeyPairSync('ml-kem-1024');
        const dhKeys = crypto.generateKeyPairSync('x25519');
        state.key = pqKeys.privateKey;
        state.dhKey = dhKeys.privateKey;
        state.publicKey = pqKeys.publicKey.export({ type: 'spki', format: 'der' }).toString('base64url') + '.' +
          dhKeys.publicKey.export({ type: 'spki', format: 'der' }).toString('base64url');
        state.safetyCode = safetyCodeFor(room, state.publicKey);
      }
      const connected = await request(target, host ? 'room' : 'join', {
        room, token, member, capability, hello: state.publicKey, creationKey: tunnel?.creationKey
      }, abort.signal);
      registered = true;
      if (!host) beginGuest(state, connected.hello);
      abort.signal.throwIfAborted();
      session = state;
      state.expiry = setTimeout(() => clear(state), SESSION_AGE);
      state.expiry.unref();
      return host ? { member, safetyCode: state.safetyCode, direct: Boolean(tunnel?.direct), invite: inviteFor(tunnel?.origin || target.origin, room, secret, state.publicKey, Boolean(tunnel?.direct)) } : { member, safetyCode: state.safetyCode, direct: Boolean(invite.direct) };
    } catch (error) {
      if (registered && !tunnel && !abort.signal.aborted) {
        const { target, room, token, member } = state;
        await request(target, 'leave', { room, token, member }, abort.signal).catch(() => {});
      }
      clear(state);
      tunnel?.close();
      throw error;
    } finally {
      starting = undefined;
    }
  }

  function beginGuest(state, hello) {
    const { secret, room, member } = state;
    if (typeof hello !== 'string' || digest(hello) !== state.fingerprint) throw new Error('The host key does not match the invitation.');
    const parts = hello.split('.');
    if (parts.length !== 2) throw new Error('Unexpected hybrid host key format.');
    const pqPub = crypto.createPublicKey({ key: decode(parts[0]), type: 'spki', format: 'der' });
    const dhPub = crypto.createPublicKey({ key: decode(parts[1]), type: 'spki', format: 'der' });
    if (pqPub.asymmetricKeyType !== 'ml-kem-1024' || dhPub.asymmetricKeyType !== 'x25519') throw new Error('Unexpected key-exchange algorithm.');
    const { sharedKey: pqShared, ciphertext } = crypto.encapsulate(pqPub);
    const eph = crypto.generateKeyPairSync('x25519');
    const dhShared = crypto.diffieHellman({ privateKey: eph.privateKey, publicKey: dhPub });
    const sharedKey = Buffer.concat([pqShared, dhShared]);
    const encoded = ciphertext.toString('base64url') + '.' + eph.publicKey.export({ type: 'spki', format: 'der' }).toString('base64url');
    state.safetyCode = safetyCodeFor(room, hello);
    try {
      state.channel = channel(secret, sharedKey, room, member, hello, encoded, false);
    } finally { pqShared.fill(0); dhShared.fill(0); sharedKey.fill(0); }
    queue(state, 'host', JSON.stringify(['kem', encoded, proof(secret, [protocol, room, member, 'kem', hello, encoded])]));
    directed(state, 'host', { confirm: true });
    secret.fill(0);
  }

  function receiveHost(state, { data, from }, joined) {
    if (!validToken(from) || state.rejected.has(from)) return;
    const { secret, room, publicKey } = state;
    try {
      const frame = JSON.parse(data);
      const [type, value, tag] = frame;
      const peer = state.peers.get(from);
      if (type === 'kem' && !peer) {
        if (!authenticated(secret, [protocol, room, from, 'kem', publicKey, value], tag)) throw new Error('Invalid guest proof.');
        const parts = typeof value === 'string' ? value.split('.') : [];
        if (parts.length !== 2) throw new Error('Invalid hybrid key exchange.');
        const pqShared = crypto.decapsulate(state.key, decode(parts[0], 1568));
        const guestDhPub = crypto.createPublicKey({ key: decode(parts[1]), type: 'spki', format: 'der' });
        if (guestDhPub.asymmetricKeyType !== 'x25519') throw new Error('Unexpected guest key-exchange algorithm.');
        const dhShared = crypto.diffieHellman({ privateKey: state.dhKey, publicKey: guestDhPub });
        const sharedKey = Buffer.concat([pqShared, dhShared]);
        try {
          state.peers.set(from, { channel: channel(secret, sharedKey, room, from, publicKey, value, true), secure: false });
        } finally { pqShared.fill(0); dhShared.fill(0); sharedKey.fill(0); }
        return;
      }
      if (type !== 'data' || !peer) throw new Error('Unexpected key exchange message.');
      const message = peer.channel.decrypt(frame);
      if (peer.secure) return message && typeof message === 'object' ? { ...message, from } : undefined;
      if (message?.confirm !== true) throw new Error('Missing encrypted key confirmation.');
      peer.secure = true;
      directed(state, from, { confirm: true }, true);
      joined.push([from, peer]);
    } catch {
      state.peers.get(from)?.channel.destroy();
      state.peers.delete(from);
      state.rejected.add(from);
    }
  }

  function receiveGuest(state, frame) {
    if (frame.from !== 'host') throw new Error('The frame did not come from the host.');
    if (frame.key !== undefined) {
      if (!state.secure) throw new Error('Missing encrypted key confirmation.');
      return readBroadcast(state, frame);
    }
    const value = JSON.parse(frame.data);
    if (value[0] !== 'data') throw new Error('Unexpected key exchange message.');
    const message = state.channel.decrypt(value);
    if (state.secure) return message;
    if (message?.confirm !== true) throw new Error('Missing encrypted key confirmation.');
    state.secure = true;
  }

  async function sync() {
    const state = session;
    if (!state) return { closed: true };
    if (state.tunnel?.isClosed()) { clear(state); return { closed: true, error: 'The temporary relay stopped.' }; }
    if (state.syncing) throw new Error('A sync is already in progress.');
    state.syncing = true;
    try {
      const sent = [];
      let bytes = 0;
      for (const frame of state.outbox) {
        bytes += pack(frame).length;
        if (sent.length === MAX_BATCH || bytes > MAX_BODY - 8192) break;
        sent.push(frame);
      }
      const { target, room, token, member, seen } = state;
      const reply = await request(target, 'sync', { room, token, member, seen, frames: sent }, state.abort.signal);
      if (session !== state) return { closed: true };
      const messages = [];
      try {
        if (reply?.accepted !== (sent.at(-1)?.id ?? state.accepted) || !Array.isArray(reply.frames) || reply.frames.length > MAX_BATCH) {
          throw new Error('Invalid relay response.');
        }
        const joined = [];
        let roster;
        if (state.host) {
          if (!Array.isArray(reply.roster) || reply.roster.length >= MAX_PARTICIPANTS || !reply.roster.every(validToken)) throw new Error('Invalid room membership list.');
          roster = new Set(reply.roster);
          for (const [id, peer] of state.peers) {
            if (roster.has(id)) continue;
            peer.channel.destroy();
            state.peers.delete(id);
          }
          for (const id of state.rejected) if (!roster.has(id)) state.rejected.delete(id);
        }
        for (const frame of reply.frames) {
          if (frame.id !== state.seen + 1 || typeof frame.data !== 'string' || frame.data.length > MAX_FRAME) throw new Error('Invalid relay frame.');
          const message = state.host ? (roster.has(frame.from) && receiveHost(state, frame, joined)) : receiveGuest(state, frame);
          state.seen++;
          if (message) messages.push(message);
        }
        if (state.host && joined.length) {
          const recipients = joined.filter(([id, peer]) => state.peers.get(id) === peer);
          if (state.snapshot) broadcast(state, state.snapshot, recipients);
          if (state.roomSnapshot) broadcast(state, state.roomSnapshot, recipients);
        }
      } catch (error) {
        clear(state);
        if (!state.host) void request(state.target, 'leave', { room: state.room, token: state.token, member: state.member }).catch(() => {});
        return { closed: true, error: error.message };
      }
      state.accepted = reply.accepted;
      state.outbox = state.outbox.filter(frame => frame.id > state.accepted);
      const members = state.host ? ['host', ...[...state.peers].filter(([, peer]) => peer.secure).map(([id]) => id)] : undefined;
      return { secure: state.secure, participants: members?.length ?? reply.participants, members,
        capacity: reply.capacity, more: Boolean(reply.more || state.outbox.length), messages };
    } catch (error) {
      if (error.relayStatus === 404 || error.relayStatus === 403) { clear(state); return { closed: true, error: error.message }; }
      throw error;
    } finally { state.syncing = false; }
  }

  function send(message, to) {
    if (!session?.secure) throw new Error('Wait for the encrypted connection.');
    if (session.outbox.length >= MAX_PENDING) throw new Error('Waiting for earlier room updates to sync.');
    if (!session.host) directed(session, 'host', message);
    else if (to) directed(session, to, message);
    else {
      if (pack(message).length > MAX_TEXT) throw new Error('The workspace update is too large.');
      const social = message?.type === 'room-state';
      const update = social ? changedRoom(session.roomSnapshot, message) : changedFiles(session.snapshot, message);
      if (update) broadcast(session, update, [...session.peers].filter(([, peer]) => peer.secure));
      if (message?.type === 'snapshot') session.snapshot = message;
      if (social) session.roomSnapshot = message;
    }
    return {};
  }

  async function leave() {
    const state = session;
    clear(state);
    if (state && !state.tunnel) {
      try { await request(state.target, 'leave', { room: state.room, token: state.token, member: state.member }); } catch { }
    }
    return {};
  }
  return { info, start, sync, send, leave, clear };
}

const BACKUP = Buffer.from('moundshroud-encrypted-project-v1');
function backup(project) {
  const data = pack(project);
  if (data.length > MAX_TEXT) throw new Error('The project is too large to save.');
  const key = crypto.randomBytes(32);
  const nonce = crypto.randomBytes(12);
  try {
    const file = { format: BACKUP.toString(), nonce: nonce.toString('base64url'), data: seal(key, nonce, BACKUP, data) };
    return { file, recoveryKey: key.toString('base64url') };
  } finally { key.fill(0); }
}

function restore(file, recoveryKey) {
  if (file?.format !== BACKUP.toString() || typeof file.data !== 'string' || file.data.length > MAX_FRAME) {
    throw new Error('Choose a Moundshroud encrypted project file.');
  }
  const key = decode(recoveryKey, 32);
  try { return unpack(open(key, decode(file.nonce, 12), BACKUP, file.data)); }
  catch { throw new Error('The file or its recovery key is incorrect.'); }
  finally { key.fill(0); }
}

module.exports = { createWorkspaceClient, backup, restore };
