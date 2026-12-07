// Cyber > Reverse engineering lab > Decompile with Ghidra: names, log phases, input checks, routes, the lab hook, and
// (when engines\ghidra is installed) one real headless decompile of a small system program. Run by tests/run.js.
const path = require('path'), fs = require('fs');
module.exports = async function (ok) {
  const G = require(path.join(__dirname, '..', 'lib', 'ghidra.js'));
  ok('ghidra: file names are made safe for the work folder', G.safeName('..\\..\\evil name?.exe') === 'evil_name_.exe' && G.safeName('') === 'program', G.safeName('..\\..\\evil name?.exe'));
  ok('ghidra: Java comes from Adoptium in the version Ghidra asks for', /^https:\/\/api\.adoptium\.net\/v3\/binary\/latest\/25\/ga\//.test(G.jdkUrl(25)), G.jdkUrl(25));
  ok('ghidra: log lines map to phases', G.phaseOf('INFO  ANALYZING all memory and code: ram:00400000') === 'Analysing: finding functions, data and references' && G.phaseOf('MOUNDSHROUD_PROGRESS 5') === null && G.phaseOf('random') === undefined);

  const st = G.status();
  if (!st.installed) ok('ghidra: decompile is refused until installed', /not installed/.test(G.start(Buffer.from('MZ'), 'x.exe').error || ''));
  else {
    ok('ghidra: an empty file is refused', /empty/.test(G.start(Buffer.alloc(0), 'x').error || ''));
    ok('ghidra: an oversized file is refused', /over/.test(G.start(Buffer.alloc(G.MAX_BYTES + 1), 'x').error || ''));
  }

  const srv = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  ok('ghidra: install, decompile and cancel need POST', ['install', 'decompile', 'cancel'].every(r => new RegExp("'/api/ghidra/" + r + "' && req\\.method === 'POST'").test(srv)));
  ok('ghidra: a running decompile is stopped on shutdown', /ghidra\.stopAll\(\)/.test(srv));
  const lab = fs.readFileSync(path.join(__dirname, '..', 'web', 'js', 'cyber-reverse.js'), 'utf8');
  ok('ghidra: the lab shows the panel after a file is read', /ghidraPanel\(out\.querySelector\('#rev-ghidra'\), cur\)/.test(lab) && /id="rev-ghidra"/.test(lab));
  ok('ghidra: the lab never opens Ghidra’s own window', !/ghidraRun|openPage|runDetached/.test(lab + fs.readFileSync(path.join(__dirname, '..', 'lib', 'ghidra.js'), 'utf8')));
  ok('ghidra: the post-script is in py\\ghidra', fs.existsSync(path.join(__dirname, '..', 'py', 'ghidra', 'MoundshroudDecompile.java')));

  if (!st.installed) { ok('ghidra: not installed here, real decompile skipped', true); return; }
  const sample = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'whoami.exe') : '/bin/true';
  const r = G.start(fs.readFileSync(sample), path.basename(sample), { max: 25 });
  ok('ghidra: a decompile of ' + path.basename(sample) + ' starts', r && r.id, JSON.stringify(r));
  const t0 = Date.now(); let v = G.view();
  while (v.state === 'running' && Date.now() - t0 < 600000) { await new Promise(res => setTimeout(res, 1000)); v = G.view(); }
  const fns = (v.result && v.result.functions) || [];
  ok('ghidra: the decompile finishes with functions', v.state === 'done' && fns.length > 0 && fns.length <= 25, v.error || v.state + ' ' + fns.length);
  ok('ghidra: most functions come back as C', fns.length > 0 && fns.filter(f => f.c && /\{[\s\S]*\}/.test(f.c)).length >= fns.length * 0.8, fns.filter(f => !f.c).map(f => f.name + ': ' + f.error).slice(0, 3).join('; '));
  ok('ghidra: the work folder is cleaned up', await new Promise(res => setTimeout(() => {
    let left = []; try { left = fs.readdirSync(path.join(G.ROOT, 'work')); } catch (e) { }
    res(left.length === 0);
  }, 1500)));
};
