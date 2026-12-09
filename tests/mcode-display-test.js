// Checks terminal text widths and runs the native renderer from its public entry point.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');
const { clip, plain, sw, wrap } = require('../lib/mcode-display');

test('native terminal keeps wide characters and overlong text within the viewport', () => {
  assert.equal(sw('\u001b[31mA中\u001b[0m'), 3);
  assert.equal(clip('example', 0), '');
  assert.deepEqual(wrap('one two three', 8), ['one two', 'three']);
});

test('native terminal renders its demo without starting a model', () => {
  const cli = path.join(__dirname, '../lib/moundshroud-code.js');
  const result = spawnSync(process.execPath, [cli, '--demo', '--width', '80', '--height', '30'], {
    encoding: 'utf8', timeout: 10000, windowsHide: true,
  });
  assert.equal(result.status, 0, result.error?.message || result.stderr);
  assert.match(plain(result.stdout).split('\n')[0], /Moundshroud/i);
});
