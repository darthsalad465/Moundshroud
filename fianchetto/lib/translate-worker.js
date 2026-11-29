// Worker thread for lib/translate-offline.js: keeps each loaded language pack and translates text with it (fxtranslate, MPL-2.0).
'use strict';
const { parentPort, workerData } = require('worker_threads'), fs = require('fs'), path = require('path');
const wasm = require(path.join(workerData.fx, 'wasm', 'fxtranslate_wasm.js'));
const loaded = new Map();   // from -> { key, engine }
parentPort.on('message', m => {
  if (m.drop) { const x = loaded.get(m.drop); if (x) { try { x.engine.free(); } catch (e) { } loaded.delete(m.drop); } return; }
  try {
    const key = m.files.model + '|' + m.files.srcVocab; let x = loaded.get(m.from);
    if (!x || x.key !== key) {
      if (x) try { x.engine.free(); } catch (e) { }
      const b = p => new Uint8Array(fs.readFileSync(p)), sv = b(m.files.srcVocab);
      x = { key, engine: new wasm.Translator(b(m.files.model), sv, m.files.trgVocab === m.files.srcVocab ? sv : b(m.files.trgVocab)) }; loaded.set(m.from, x);
    }
    parentPort.postMessage({ id: m.id, out: m.texts.map(t => t.trim() ? x.engine.translate_long(t) : t) });
  } catch (e) { parentPort.postMessage({ id: m.id, error: String(e && e.message || e).slice(0, 200) }); }
});
