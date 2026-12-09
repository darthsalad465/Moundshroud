'use strict';

// Exercises collaboration invitations, relay limits, and shared workspace state.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { createRelay, MAX_PARTICIPANTS, MAX_BATCH } = require('../lib/collab-relay');
const { createWorkspaceClient, backup, restore } = require('../lib/collab');
const P = require('../web/js/collab-project');
const R = require('../web/js/collab-room');

module.exports = async ok => {
  const project = [{ name: 'src/main.js', text: 'let left = 1;\nlet right = 2;\n' }];
  const base = project[0].text;
  const hostText = base.replace('1', '8');
  const guestText = base.replace('2', '9');
  const changed = P.update([{ name: project[0].name, text: hostText }], project[0].name, guestText, base);
  ok('collaboration merges two independent edits to the same file', changed.text === 'let left = 8;\nlet right = 9;\n');
  ok('collaboration retains a draft rather than guessing at overlapping edits',
    P.update([{ name: project[0].name, text: hostText }], project[0].name, base.replace('1', '3'), base).conflict &&
    P.merge('abc', 'aXbc', 'aYbc') === null);
  assert.throws(() => P.read([{ name: '../local.js', text: '' }]));
  assert.throws(() => P.read([{ name: 'main.js', text: '' }, { name: 'MAIN.js', text: '' }]));
  ok('collaboration validates file names, uniqueness and size', !P.validText('💻'.repeat(31_000)));

  const saved = backup(project);
  assert.deepEqual(restore(saved.file, saved.recoveryKey), project);
  assert.throws(() => restore(saved.file, backup(project).recoveryKey));
  const bytes = Buffer.from(saved.file.data, 'base64url');
  bytes[0] ^= 1;
  assert.throws(() => restore({ ...saved.file, data: bytes.toString('base64url') }, saved.recoveryKey));
  ok('encrypted exports authenticate the contents and require the recovery key',
    !JSON.stringify(saved.file).includes('src/main.js') && !JSON.stringify(saved.file).includes(saved.recoveryKey));

  const person = 'a'.repeat(43), otherPerson = 'b'.repeat(43);
  const journal = R.host(() => 1000);
  journal.members(['host', person, otherPerson]);
  journal.profile('host', { name: 'Ada', model: 'coder' });
  journal.profile(person, { name: 'Bea', model: 'local-model', focus: project[0].name, typing: true });
  journal.profile(otherPerson, { name: 'Cam' });
  const task = { clientId: '00000000-0000-4000-8000-000000000001', kind: 'task', body: 'Check the edit merge', name: 'Forged', assignee: otherPerson };
  assert.equal(journal.post(person, task), true);
  assert.equal(journal.post(person, task), false);
  assert.equal(journal.post(person, { clientId: '00000000-0000-4000-8000-000000000002', speaker: 'model',
    body: 'I can write the edge-case checks.', model: 'local-model', replyClientId: task.clientId }), true);
  assert.equal(journal.task('c'.repeat(43), { seq: 1, done: true }), false);
  assert.equal(journal.task(otherPerson, { seq: 1, done: true }), true);
  journal.record(person, 'edits', project[0].name, 'Edited a file');
  const journalSnapshot = journal.snapshot();
  assert.deepEqual(journalSnapshot.messages.map(entry => [entry.name, entry.replyTo]), [['Bea', null], ['Bea', 1]]);
  ok('the room attributes human and model messages and tracks tasks and file activity',
    journalSnapshot.totals.human === 1 && journalSnapshot.totals.models === 1 &&
    journalSnapshot.totals.closed === 1 && journalSnapshot.messages[0].assignedName === 'Cam' && journalSnapshot.totals.files['$src/main.js'] === 1 &&
    journalSnapshot.people.find(entry => entry.id === person)?.typing > 1000);
  const graph = R.projectMap([
    { name: 'src/app.ts', text: 'import {\n  run\n} from "./lib";\nconst ui = import("./view");\nimport fs from "node:fs";' },
    { name: 'src/lib/index.ts', text: 'export const run = 1;' },
    { name: 'src/view.ts', text: 'export default 1;' },
    { name: 'web/index.html', text: '<script src="../src/app.ts"></script><link href="missing.css" rel="stylesheet">' },
    { name: 'kit/start.py', text: 'from .helpers import start' },
    { name: 'kit/helpers.py', text: 'def start(): pass' }
  ]);
  assert.deepEqual(graph[0].outgoing, ['src/lib/index.ts', 'src/view.ts']);
  assert.deepEqual(graph[0].incoming, ['web/index.html']);
  assert.deepEqual(graph[3].missing, ['missing.css']);
  assert.deepEqual(graph[4].outgoing, ['kit/helpers.py']);
  ok('project map resolves local TypeScript, HTML and Python links and labels unresolved references', true);

  const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const html = read('web/index.html'), chat = read('web/js/agent.js'), page = read('web/js/code-lessons.js'), ui = read('web/js/collab-workspace.js');
  ok('Chat opens the multiplayer workspace and its assistant uses the local-only model path',
    html.includes('/web/js/collab-project.js') && html.includes('/web/js/collab-workspace.js') &&
    html.includes('data-ct="collab"') && chat.includes('A.collabWorkspace?.mount(') &&
    !page.includes('data-cl="collab"') && ui.includes('localOnly: true') &&
    !ui.includes('innerHTML = response'));

  if (!createWorkspaceClient().info().supported) {
    ok('native workspace checks require Node 24.7 or newer', true);
    return;
  }
  const relay = createRelay({ maxParticipants: MAX_PARTICIPANTS });
  relay.listen(0, '127.0.0.1');
  await once(relay, 'listening');
  const origin = 'http://127.0.0.1:' + relay.address().port;
  const observed = [];
  let corruptMember = '', dropResponse = false, replaceHostKey = false;
  const transport = async (target, action, data) => {
    observed.push([action, data]);
    const res = await fetch(target.origin + '/v2/' + action, { method: 'POST', body: JSON.stringify(data) });
    const result = await res.json();
    if (!res.ok) throw Object.assign(new Error(result.error), { relayStatus: res.status });
    if (dropResponse && action === 'sync' && data.frames.length) {
      dropResponse = false;
      throw new Error('Simulated lost response.');
    }
    if (replaceHostKey && action === 'join') result.hello += 'A';
    if (data.member === corruptMember && result.frames?.[0]?.key) {
      const frame = JSON.parse(result.frames[0].data);
      const payload = Buffer.from(frame[1], 'base64url');
      payload[0] ^= 1;
      frame[1] = payload.toString('base64url');
      result.frames[0].data = JSON.stringify(frame);
    }
    return result;
  };
  const host = createWorkspaceClient({ configured: origin, request: transport });
  const newGuest = () => createWorkspaceClient({ configured: origin, request: transport });
  const guests = Array.from({ length: MAX_PARTICIPANTS - 1 }, newGuest);
  const stranger = newGuest();
  const [guest, second] = guests;
  try {
    const { invite } = await host.start({ action: 'host' });
    host.send({ type: 'snapshot', files: project });
    host.send(journalSnapshot);
    for (let i = 0; i < guests.length; i += 24) await Promise.all(guests.slice(i, i + 24).map(client => client.start({ action: 'join', invite })));
    await assert.rejects(stranger.start({ action: 'join', invite }), /participant limit/);
    assert.throws(() => guest.send({ files: project }), /Wait for the encrypted connection/);
    for (let i = 0; i < guests.length; i += 24) await Promise.all(guests.slice(i, i + 24).map(client => client.sync()));
    let state;
    for (let i = 0; i < Math.ceil(2 * guests.length / MAX_BATCH) + 4; i++) {
      state = await host.sync();
      if (!state.more) break;
    }
    for (let i = 0; i < guests.length; i += 24) {
      const results = await Promise.all(guests.slice(i, i + 24).map(client => client.sync()));
      assert.ok(results.every(result => result.secure && result.participants === MAX_PARTICIPANTS &&
        result.messages[0]?.files[0].text === base && result.messages[1]?.people[1].name === 'Bea'));
    }
    ok('one reusable invitation securely admits ' + MAX_PARTICIPANTS + ' participants including the host', state.participants === MAX_PARTICIPANTS);

    const secret = JSON.parse(Buffer.from(invite.split('.')[1], 'base64url'))[2];
    const update = [{ ...project[0], text: hostText }];
    host.send({ type: 'snapshot', files: update });
    dropResponse = true;
    await assert.rejects(host.sync(), /lost response/);
    await host.sync();
    const delivered = await guest.sync();
    assert.deepEqual(delivered.messages, [{ type: 'files', files: update }]);
    assert.deepEqual((await second.sync()).messages, delivered.messages);
    assert.deepEqual((await guest.sync()).messages, []);
    const group = observed.findLast(([action, data]) => action === 'sync' && data.frames.some(frame => frame.keys?.length === guests.length))[1].frames[0];
    ok('broadcasts send one ciphertext with distinct per-participant key envelopes',
      group.keys.length === guests.length && new Set(group.keys.map(item => item.key)).size === guests.length);
    ok('relay retries deliver an update once, with filenames, contents and invite secret hidden',
      !JSON.stringify(observed).includes(secret) && !JSON.stringify(observed).includes(project[0].name));

    journal.post('host', { clientId: '00000000-0000-4000-8000-000000000003', kind: 'decision', body: 'Run the merge checks before we ship.' });
    const latestRoom = journal.snapshot();
    host.send(latestRoom);
    await host.sync();
    const [socialUpdate] = (await second.sync()).messages;
    assert.equal(socialUpdate.type, 'room-update');
    assert.equal(socialUpdate.messages.length, 1);
    assert.deepEqual(R.apply(journalSnapshot, socialUpdate), latestRoom);
    assert.equal((await guest.sync()).messages[0].messages[0].kind, 'decision');
    ok('chat and analytics updates send encrypted deltas to the group',
      !JSON.stringify(observed).includes(socialUpdate.messages[0].body));

    guest.send({ type: 'edit', text: guestText });
    await guest.sync();
    const [edit] = (await host.sync()).messages;
    assert.equal(edit.text, guestText);
    host.send({ type: 'result', text: guestText }, edit.from);
    await host.sync();
    assert.deepEqual((await guest.sync()).messages, [{ type: 'result', text: guestText }]);
    assert.deepEqual((await second.sync()).messages, []);
    ok('encrypted guest edits have authenticated sender identity and replies stay private', true);

    await guests.at(-1).leave();
    assert.equal((await host.sync()).participants, MAX_PARTICIPANTS - 1);
    replaceHostKey = true;
    await assert.rejects(stranger.start({ action: 'join', invite }), /host key does not match/);
    replaceHostKey = false;
    await stranger.start({ action: 'join', invite });
    await stranger.sync();
    await host.sync();
    await host.sync();
    assert.deepEqual((await stranger.sync()).messages, [{ type: 'snapshot', files: update }, latestRoom]);
    ok('guest departure keeps the room alive and a late join gets the current snapshot', true);

    host.send({ type: 'snapshot', files: project });
    await host.sync();
    corruptMember = edit.from;
    const rejected = await guest.sync();
    ok('changing the encrypted payload blocks its delivery without closing other guests',
      rejected.closed && !rejected.messages && !guest.info().secure &&
      (await second.sync()).messages[0]?.files[0].text === base);

    stranger.send({ type: 'edit', text: 'Slow client test' });
    await stranger.sync();
    const [slow] = (await host.sync()).messages;
    for (let i = 0; i < 130; i++) {
      host.send({ type: 'result', i }, slow.from);
      await host.sync();
    }
    assert.equal((await stranger.sync()).closed, true);
    host.send({ type: 'snapshot', files: update });
    await host.sync();
    ok('a guest that falls behind does not stall the rest of the room', (await second.sync()).messages[0]?.files[0].text === hostText);
    await host.leave();
  } finally {
    host.clear(); guests.forEach(client => client.clear()); stranger.clear();
    await new Promise(resolve => { relay.close(resolve); relay.closeAllConnections(); });
  }
};

if (require.main === module) {
  module.exports((name, passed) => {
    (passed ? console.log : console.error)((passed ? 'PASS ' : 'FAIL ') + name);
    if (!passed) process.exitCode = 1;
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
