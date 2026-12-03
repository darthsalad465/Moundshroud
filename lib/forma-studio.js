// Installs the pinned Forma CAD WebAssembly runtime and exposes its local assets to Studio.
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { gunzipSync } = require('node:zlib');

const VERSION = '0.4.3';
const ARCHIVE = 'https://registry.npmjs.org/forma-3d/-/forma-3d-' + VERSION + '.tgz';
const INTEGRITY = '7FRmtaKgBJFbbR9SqkLpbQCaQYZV8n+Tdh13dpaYVzQw0YCPM+nhKa1hSaqQwg48sD9kxolM4VkWCoA5h+u8lQ==';
const files = { 'edge.mjs': 'package/lib/edge.mjs', 'forma.wasm': 'package/wasm/forma.wasm', 'LICENSE.txt': 'package/LICENSE' };
const text = b => b.toString('utf8').replace(/\0.*$/, '');

function unpack(archive) {
  if (createHash('sha512').update(archive).digest('base64') !== INTEGRITY) throw new Error('The Forma download failed its integrity check.');
  const tar = gunzipSync(archive, { maxOutputLength: 2_000_000 });
  const names = new Map(Object.entries(files).map(([target, name]) => [name, target]));
  const contents = new Map();
  for (let i = 0; i + 512 <= tar.length;) {
    const block = tar.subarray(i, i + 512);
    const name = text(block.subarray(0, 100));
    if (!name) break;
    const size = parseInt(text(block.subarray(124, 136)), 8);
    const offset = i + 512;
    if (!Number.isSafeInteger(size) || size < 0 || offset + size > tar.length) throw new Error('The Forma archive is invalid.');
    if (names.has(name) && (block[156] === 0 || block[156] === 48)) contents.set(names.get(name), tar.subarray(offset, offset + size));
    i = offset + Math.ceil(size / 512) * 512;
  }
  if (contents.size !== names.size) throw new Error('The Forma archive is missing engine files.');
  return contents;
}

function create(dataDir, download = (...args) => fetch(...args)) {
  const root = path.join(dataDir, 'forma-engine', VERSION);
  const marker = path.join(root, 'installed');
  let pending;
  function status() {
    return { installed: fs.existsSync(marker) && Object.keys(files).every(name => fs.existsSync(path.join(root, name))), version: VERSION };
  }
  async function install() {
    if (status().installed) return { ok: true, ...status() };
    if (pending) return pending;
    pending = (async () => {
      try {
        const response = await download(ARCHIVE, { redirect: 'error', signal: AbortSignal.timeout(45_000) });
        if (!response.ok || !response.body) throw new Error('Could not download Forma (HTTP ' + response.status + ').');
        const chunks = [];
        let total = 0;
        for await (const chunk of response.body) {
          total += chunk.length;
          if (total > 1_000_000) throw new Error('The Forma archive is larger than expected.');
          chunks.push(chunk);
        }
        const contents = unpack(Buffer.concat(chunks));
        await fsp.mkdir(root, { recursive: true });
        for (const [name, bytes] of contents) await fsp.writeFile(path.join(root, name), bytes);
        await fsp.writeFile(marker, VERSION);
        return { ok: true, ...status() };
      } catch (e) {
        return { ok: false, error: e.message };
      } finally { pending = null; }
    })();
    return pending;
  }
  return { root, status, install, hasAsset: name => Object.hasOwn(files, name) && status().installed };
}

module.exports = { create, ARCHIVE };
