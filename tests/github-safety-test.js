// The push safety check (scripts/check-github-safety.js): two Tesseract OCR files in Fianchetto embed a 2.86 MB WebAssembly
// program as base64, and one run of its characters (AKIA plus 16 characters, including a 0 no real AWS key ID can hold) matched the
// AWS key pattern. Exactly those two files skip the credential scan (the user agreed on 2026-11-29); every other file,
// and every other check on those two (path, size), still applies.
const fs = require('fs'), path = require('path'), cp = require('child_process');

module.exports = async ok => {
  const root = path.join(__dirname, '..'), src = fs.readFileSync(path.join(root, 'scripts', 'check-github-safety.js'), 'utf8');
  const m = /const SECRET_SCAN_EXEMPT = \[([^\]]*)\]/.exec(src);
  const list = m ? (m[1].match(/'[^']+'/g) || []).map(s => s.slice(1, -1)) : [];
  ok('github safety: exactly the two Tesseract files skip the credential scan', list.length === 2 && list.every(p => /^fianchetto\/web\/vendor\/tesseract\/tesseract-core(-simd)?-lstm\.wasm\.js$/.test(p)), JSON.stringify(list));
  ok('github safety: both the tree scan and the history scan leave out only those files', /git\(\['grep'[^\n]*\.\.\.exemptSpecs\]\)/.test(src) && /'-G', SECRET_PATTERN, localSha\][\s\S]{0,300}exemptSpecs/.test(src));
  let out = '';
  try { out = cp.execFileSync(process.execPath, [path.join(root, 'scripts', 'check-github-safety.js'), '--revision', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { out = String(e.stdout || '') + String(e.stderr || ''); }
  ok('github safety: the committed tree no longer trips on the Tesseract files', !/tesseract-core/.test(out), out.slice(0, 300));
};
