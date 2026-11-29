// Piece classifier runtime (no AI, no network): a tiny MLP 837 -> H -> heads over one scanned square. Head 1: 7 kinds (0 mark/empty, 1..6 = p n b r q k). Head 2: white / black (probability white, on the result as .pw).
// Weights come from web/models/piece-clf.json (tools/piece-clf-train.js writes it). Used by DiagramScan.setClassifier; plain script, sets window.PieceClf.
(function (root) {
  const NIN = 837, NC = 7, q8 = x => Math.max(0, Math.min(255, Math.round(x * 255))) / 255;
  /* features of one cells() entry: silhouette 16x16, ink of the clean grey 24x24 (1 - grey, so paper = 0), solid, s2, ink, occ; all rounded to 1/255 like the training files; then 1 when the square is a dark one */
  function features(c, out) {
    const x = out || new Float32Array(NIN); for (let i = 0; i < 256; i++) x[i] = q8(c.shape[i]); for (let i = 0; i < 576; i++) x[256 + i] = 1 - q8(c.v[i]);
    x[832] = q8(c.solid || 0); x[833] = q8(c.s2 || 0); x[834] = q8(c.ink || 0); x[835] = q8(c.occ || 0); x[836] = c.dark ? 1 : 0; return x;
  }
  const b64 = s => { if (typeof Buffer !== 'undefined') return new Int8Array(Buffer.from(s, 'base64')); const t = atob(s), a = new Int8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i) << 24 >> 24; return a; };
  /* json { v:2, h, w1:base64 int8 (h x 837), s1:[h scales], b1, w2:base64 int8 (7 x h), s2:[7], b2, w3:base64 int8 (2 x h), s3:[2], b3 } -> model with float weights, or null when it is not a model */
  function decode(j) {
    if (!j || j.v !== 2 || !j.h || !j.w1 || !j.w2 || !j.w3) return null; const h = j.h, q1 = b64(j.w1), q2 = b64(j.w2), q3 = b64(j.w3);
    if (q1.length !== h * NIN || q2.length !== NC * h || q3.length !== 2 * h) return null;
    const W1 = new Float32Array(h * NIN), W2 = new Float32Array(NC * h), W3 = new Float32Array(2 * h);
    for (let i = 0; i < h; i++) for (let k = 0; k < NIN; k++) W1[i * NIN + k] = q1[i * NIN + k] * j.s1[i];
    for (let i = 0; i < NC; i++) for (let k = 0; k < h; k++) W2[i * h + k] = q2[i * h + k] * j.s2[i];
    for (let i = 0; i < 2; i++) for (let k = 0; k < h; k++) W3[i * h + k] = q3[i * h + k] * j.s3[i];
    return { h, W1, b1: Float32Array.from(j.b1), W2, b2: Float32Array.from(j.b2), W3, b3: Float32Array.from(j.b3) };
  }
  /* probabilities for the 7 kinds (sum 1); the result also has .pw = probability the piece is white */
  function predict(m, x) {
    const h = m.h, a = new Float32Array(h); for (let i = 0; i < h; i++) { let s = m.b1[i]; const o = i * NIN; for (let k = 0; k < NIN; k++) if (x[k]) s += m.W1[o + k] * x[k]; a[i] = s > 0 ? s : 0; }
    const z = new Float64Array(NC); let mx = -1e9; for (let c = 0; c < NC; c++) { let s = m.b2[c]; for (let i = 0; i < h; i++) s += m.W2[c * h + i] * a[i]; z[c] = s; if (s > mx) mx = s; }
    let t = 0; for (let c = 0; c < NC; c++) { z[c] = Math.exp(z[c] - mx); t += z[c]; } const out = Float32Array.from(z, v => v / t); let c0 = m.b3[0], c1 = m.b3[1]; for (let i = 0; i < h; i++) { c0 += m.W3[i] * a[i]; c1 += m.W3[h + i] * a[i]; } out.pw = 1 / (1 + Math.exp(c1 - c0)); return out;
  }
  /* named models: '' or 'default' = the shipped web/models/piece-clf.json; 'hatch' = web/models/piece-clf-hatch.json (read from Half a Century's hatched font). load(name) -> the json, or null when the file is missing */
  const modelUrl = name => '/web/models/piece-clf' + (name && name !== 'default' ? '-' + name : '') + '.json';
  async function load(name) { try { const r = await fetch(modelUrl(name)); return r.ok ? await r.json() : null; } catch (e) { return null; } }
  root.PieceClf = { NIN, NC, features, decode, predict, modelUrl, load };
})(typeof window !== 'undefined' ? window : globalThis);
