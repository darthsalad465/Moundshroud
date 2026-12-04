'use strict';

// Standalone relay. This process never receives invite secrets or project keys.
const http = require('node:http');
const { timingSafeEqual } = require('node:crypto');

const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const MAX_FRAME = 600_000;
const MAX_BODY = 2_500_000;
const MAX_QUEUE = 2_400_000;
const MAX_GUEST_QUEUE_FRAMES = 128;
const MAX_HOST_QUEUE_FRAMES = 1024;
const MAX_AGE = 8 * 60 * 60 * 1000;
const MAX_IDLE = 5 * 60 * 1000;
const MAX_MEMBER_IDLE = 90_000;
const MAX_BATCH = 8;
const DEFAULT_PARTICIPANTS = 128;
const MAX_PARTICIPANTS = 256;
const RELAY_PROTOCOL = 'ms-collab-v2';

function validToken(value) {
  return typeof value === 'string' && TOKEN.test(value);
}

function equal(a, b) {
  return validToken(a) && validToken(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

async function readBody(req, limit = MAX_BODY) {
  const parts = [];
  let bytes = 0;
  for await (const part of req) {
    bytes += part.length;
    if (bytes > limit) throw new Error('Request is too large.');
    parts.push(part);
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}

function createRelay({ maxRooms = 100, now = Date.now, creationKey, maxParticipants = DEFAULT_PARTICIPANTS } = {}) {
  const capacity = Number.isInteger(maxParticipants) ? Math.max(2, Math.min(maxParticipants, MAX_PARTICIPANTS)) : DEFAULT_PARTICIPANTS;
  const rooms = new Map();
  const peer = token => ({ token, accepted: 0, issued: 0, bytes: 0, pending: [], seenAt: now(), active: false });
  const textFrame = (value, limit = MAX_FRAME) => typeof value === 'string' &&
    value.length <= limit && /^[\x20-\x7e]+$/.test(value);
  const frameBytes = frame => frame.data.length + (frame.key?.length || 0);

  const server = http.createServer({ requestTimeout: 12_000, headersTimeout: 8000, keepAliveTimeout: 2000 }, async (req, res) => {
    const reply = (status, value) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(value));
    };
    if (req.method === 'GET' && req.url === '/health') return reply(200, { ok: true, protocol: RELAY_PROTOCOL });
    if (req.method !== 'POST' || !['/v2/room', '/v2/join', '/v2/sync', '/v2/leave'].includes(req.url)) {
      return reply(404, { error: 'Unknown route.' });
    }

    let body;
    try { body = await readBody(req); } catch {
      if (!res.destroyed) reply(400, { error: 'Invalid request body.' });
      return;
    }
    const { room, token, capability, member: id } = body || {};
    if (!validToken(room) || !validToken(token) || (id !== 'host' && !validToken(id))) {
      return reply(400, { error: 'Invalid room or member token.' });
    }
    const time = now();
    for (const [id, state] of rooms) {
      if (time - state.created >= MAX_AGE || time - state.host.seenAt >= MAX_IDLE) rooms.delete(id);
    }
    let state = rooms.get(room);
    if (req.url === '/v2/room') {
      if (creationKey && !equal(body.creationKey, creationKey)) return reply(403, { error: 'Room creation is disabled on this endpoint.' });
      if (id !== 'host' || !validToken(capability) || !textFrame(body.hello, 4096)) {
        return reply(400, { error: 'Invalid invitation proof or host key.' });
      }
      if (state) return equal(token, state.host.token) && equal(capability, state.capability) ?
        reply(200, { ok: true, capacity }) : reply(409, { error: 'Room already exists.' });
      if (rooms.size >= maxRooms) return reply(503, { error: 'The relay is full.' });
      state = { host: peer(token), guests: new Map(), capability, hello: body.hello, created: time };
      rooms.set(room, state);
      return reply(200, { ok: true, capacity });
    }
    if (!state) return reply(404, { error: 'Room expired or closed.' });
    for (const [guest, member] of state.guests) {
      if (time - member.seenAt >= MAX_MEMBER_IDLE) state.guests.delete(guest);
    }
    if (req.url === '/v2/join') {
      if (id === 'host' || !equal(capability, state.capability)) return reply(403, { error: 'Invalid invitation proof.' });
      const guest = state.guests.get(id);
      if (guest && !equal(token, guest.token)) return reply(409, { error: 'Member already exists.' });
      if (!guest && state.guests.size >= capacity - 1) return reply(409, { error: 'This room has reached its participant limit.' });
      if (!guest) state.guests.set(id, peer(token));
      return reply(200, { ok: true, hello: state.hello, capacity });
    }
    const isHost = id === 'host';
    const member = isHost ? state.host : state.guests.get(id);
    if (!member || !equal(token, member.token)) return reply(403, { error: 'Your room membership expired or was closed.' });
    if (req.url === '/v2/leave') {
      if (isHost) rooms.delete(room);
      else state.guests.delete(id);
      return reply(200, { ok: true });
    }

    const { seen, frames } = body;
    if (!Number.isSafeInteger(seen) || seen < 0 || seen > member.issued ||
        !Array.isArray(frames) || frames.length > MAX_BATCH) return reply(400, { error: 'Invalid sync request.' });
    member.pending = member.pending.filter(frame => frame.id > seen);
    member.bytes = member.pending.reduce((length, frame) => length + frameBytes(frame), 0);
    member.seenAt = time;
    let accepted = member.accepted;
    const deliveries = [];
    for (const frame of frames) {
      if (!Number.isSafeInteger(frame?.id) || frame.id < 1 || !textFrame(frame.data)) return reply(400, { error: 'Invalid frame.' });
      if (frame.id <= accepted) continue;
      if (frame.id !== accepted + 1) return reply(409, { error: 'Missing frame.' });
      if (isHost && frame.to === 'group') {
        if (!Array.isArray(frame.keys) || frame.keys.length >= capacity) return reply(400, { error: 'Invalid group update.' });
        const recipients = new Set();
        for (const item of frame.keys) {
          if (!validToken(item?.to) || recipients.has(item.to) || !textFrame(item.key, 2048)) return reply(400, { error: 'Invalid group recipient.' });
          recipients.add(item.to);
          deliveries.push({ to: item.to, data: frame.data, key: item.key });
        }
      } else if (isHost ? validToken(frame.to) : frame.to === 'host') {
        deliveries.push({ to: frame.to, data: frame.data, ready: isHost && frame.ready === true });
      } else return reply(400, { error: 'Invalid frame recipient.' });
      accepted++;
    }
    if (!isHost && (state.host.pending.length + deliveries.length > MAX_HOST_QUEUE_FRAMES ||
        state.host.bytes + deliveries.reduce((total, delivery) => total + frameBytes(delivery), 0) > MAX_QUEUE)) {
      return reply(429, { error: 'The host has a backlog. Your updates will retry.' });
    }
    for (const delivery of deliveries) {
      const target = delivery.to === 'host' ? state.host : state.guests.get(delivery.to);
      if (!target) continue;
      const bytes = frameBytes(delivery);
      if (target.bytes + bytes > MAX_QUEUE || (delivery.to !== 'host' && target.pending.length >= MAX_GUEST_QUEUE_FRAMES)) {
        state.guests.delete(delivery.to);
        continue;
      }
      target.pending.push({ id: ++target.issued, from: id, data: delivery.data, key: delivery.key });
      target.bytes += bytes;
      if (delivery.ready) target.active = true;
    }
    member.accepted = accepted;
    const batch = [];
    let size = 0;
    for (const frame of member.pending) {
      size += frameBytes(frame);
      if (batch.length === MAX_BATCH || size > MAX_BODY - 8192) break;
      batch.push(frame);
    }
    const roster = isHost ? [...state.guests.keys()] : undefined;
    const participants = 1 + [...state.guests.values()].filter(guest => guest.active).length;
    return reply(200, { accepted, roster, participants, capacity, more: member.pending.length > batch.length, frames: batch });
  });
  server.maxConnections = MAX_PARTICIPANTS * 2;
  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT || 8787);
  const host = process.env.HOST || '127.0.0.1';
  const maxParticipants = Number(process.env.MOUNDSHROUD_COLLAB_MAX_PARTICIPANTS || DEFAULT_PARTICIPANTS);
  createRelay({ maxParticipants }).listen(port, host, () => process.stdout.write(`Moundshroud relay listening on ${host}:${port}\n`));
}

module.exports = { createRelay, MAX_FRAME, MAX_BODY, MAX_BATCH, MAX_PARTICIPANTS, RELAY_PROTOCOL, validToken };
