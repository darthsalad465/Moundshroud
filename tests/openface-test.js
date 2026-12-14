// Tools > ⬇ Model downloads (lib/openface.js, web/js/model-downloads.js): search, sizes and downloads through a stand-in
// openface program and a stand-in catalog, so nothing reaches the network and no real model is downloaded.
const fs = require('fs'), os = require('os'), path = require('path'), { EventEmitter } = require('events');

module.exports = async ok => {
  const ROOT = path.join(__dirname, '..');
  const OF = require(path.join(ROOT, 'lib', 'openface.js'));
  const calls = [];
  let runOut = { code: 0, stdout: '', stderr: '' };
  const run = async (file, args, opts) => { calls.push(['run', file, args, opts.env.OPENFACE_NO_UPDATE_CHECK]); return runOut; };
  let child = null;
  const spawn = (file, args, opts) => { calls.push(['spawn', file, args, opts.env.OPENFACE_NO_UPDATE_CHECK]); child = new EventEmitter(); child.stdout = new EventEmitter(); child.stderr = new EventEmitter(); child.kill = () => { calls.push(['kill']); }; child.pid = 0; return child; };
  const manifest = { manifest: { repo_id: 'unsloth/Qwen4-35B-A3B-GGUF', revision: 'abc', files: [
    { path: 'Qwen4-35B-A3B-Q4_K_M.gguf', size_bytes: 21e9 },
    { path: 'Qwen4-35B-A3B-UD-Q4_K_M.gguf', size_bytes: 22e9 },
    { path: 'UD-Q2_K_XL/Qwen4-35B-A3B-UD-Q2_K_XL-00001-of-00002.gguf', size_bytes: 16e9 },
    { path: 'UD-Q2_K_XL/Qwen4-35B-A3B-UD-Q2_K_XL-00002-of-00002.gguf', size_bytes: 11.5e9 },
    { path: 'mmproj-F16.gguf', size_bytes: 0.9e9 }, { path: 'README.md', size_bytes: 9000 },
  ] }, seeder_count: 4 };
  const fetched = [];
  const fakeFetch = async (u, o) => { fetched.push([u, o && o.redirect]); if (/nope\/missing/.test(u)) return { status: 404, ok: false }; return { status: 200, ok: true, json: async () => manifest }; };
  let net = true;
  const of = OF.create({ exe: '/fake/openface', run, spawn, fetch: fakeFetch, netOn: () => net });

  /* ---- search ---- */
  runOut = { code: 0, stderr: '', stdout: 'note: using cached catalog\n' + JSON.stringify({ query: 'qwen4', total_matched: 3, items: [
    { repo_id: 'unsloth/Qwen4-35B-A3B-GGUF', repo_type: 'model', size_bytes: 90e9, seeders: 4, official_org: false },
    { repo_id: 'Qwen/Qwen4-35B-A3B', repo_type: 'model', size_bytes: 70e9, seeders: 9, official_org: true, has_python_code: true },
  ] }) };
  const s = await of.search('qwen4');
  ok('model downloads: search asks openface for JSON, with the update check off', calls.some(c => c[0] === 'run' && JSON.stringify(c[2]) === JSON.stringify(['search', 'qwen4', '--limit', '25', '--json']) && c[3] === '1'));
  ok('model downloads: search results come back even after a warning line', s.items && s.items.length === 2 && s.items[0].repo === 'unsloth/Qwen4-35B-A3B-GGUF' && s.items[1].official && s.items[1].python && s.total === 3);
  runOut = { code: 1, stdout: '', stderr: 'error: catalog unreachable' };
  ok('model downloads: a failed search says why', /catalog unreachable/.test((await of.search('x')).error || ''));
  ok('model downloads: an empty or odd search is refused before anything runs', (await of.search('')).error && (await of.search('a\u0001b')).error && (await of.search('x'.repeat(101))).error);

  /* ---- sizes ---- */
  const f = await of.files('unsloth/Qwen4-35B-A3B-GGUF');
  ok('model downloads: the catalog is asked for the model, with redirects refused', fetched.some(x => x[0] === 'https://openface.co/api/v1/repos/model/unsloth/Qwen4-35B-A3B-GGUF' && x[1] === 'error'));
  ok('model downloads: GGUF files are grouped into sizes, smallest first', f.quants && f.quants.map(q => q.quant).join(',') === 'Q4_K_M,UD-Q4_K_M,UD-Q2_K_XL', JSON.stringify(f.quants && f.quants.map(q => q.quant)));
  const q2 = f.quants.find(q => q.quant === 'UD-Q2_K_XL');
  ok('model downloads: a size split into parts is one choice with both parts and their total', q2 && q2.files.length === 2 && q2.size === 27.5e9 && q2.files.every(x => x.startsWith('UD-Q2_K_XL/')));
  ok('model downloads: Q4_K_M and UD-Q4_K_M stay separate sizes', f.quants.find(q => q.quant === 'Q4_K_M').files.length === 1 && f.quants.find(q => q.quant === 'UD-Q4_K_M').files.length === 1);
  ok('model downloads: the vision file is noted, not offered as a size', f.vision && !f.quants.some(q => /mmproj/i.test(q.quant)));
  ok('model downloads: a model the catalog lacks says so', /no copy/.test((await of.files('nope/missing')).error || ''));
  ok('model downloads: a name that is not owner/model is refused before any request', (await of.files('../etc')).error && (await of.files('a b/c')).error && !fetched.some(x => /etc|a b/.test(x[0])));

  /* ---- downloads ---- */
  calls.length = 0;
  const p = of.pull({ repo: 'unsloth/Qwen4-35B-A3B-GGUF', quant: 'UD-Q2_K_XL', files: q2.files });
  const sp = calls.find(c => c[0] === 'spawn');
  ok('model downloads: a download goes to the Hugging Face cache, never seeds, and fetches the exact files', p.ok && sp && JSON.stringify(sp[2]) === JSON.stringify(['pull', '--hf-cache', '--no-seed', '--file', q2.files[0], '--file', q2.files[1], 'unsloth/Qwen4-35B-A3B-GGUF']) && sp[3] === '1');
  ok('model downloads: P2P is off unless asked for', !sp[2].includes('--p2p'));
  ok('model downloads: one download at a time', !of.pull({ repo: 'a/b' }).ok);
  child.stdout.emit('data', 'downloading Qwen4-35B-A3B-UD-Q2_K_XL-00001-of-00002.gguf\r 12.5% 2.0 GB / 16 GB\r 47% 7.5 GB / 16 GB\n');
  ok('model downloads: progress is read from what openface prints', of.job().pct === 47 && of.job().state === 'running' && of.job().lines.some(l => /downloading/.test(l)));
  child.emit('close', 0);
  ok('model downloads: a finished download says so at 100%', of.job().state === 'done' && of.job().pct === 100);
  calls.length = 0;
  of.pull({ repo: 'Qwen/Qwen4-35B-A3B', p2p: true });
  ok('model downloads: a whole model downloads without file filters, and P2P when ticked', JSON.stringify(calls.find(c => c[0] === 'spawn')[2]) === JSON.stringify(['pull', '--hf-cache', '--no-seed', '--p2p', 'Qwen/Qwen4-35B-A3B']));
  child.stderr.emit('data', 'error: checksum mismatch on shard 3\n'); child.emit('close', 2);
  ok('model downloads: a failed download keeps openface\'s last words', of.job().state === 'error' && /checksum mismatch/.test(of.job().error));
  of.pull({ repo: 'a/b' });
  const cancelled = of.cancel();
  ok('model downloads: cancel stops the download', cancelled.job.state === 'cancelled');
  child.emit('close', null);
  ok('model downloads: a cancelled download stays cancelled when the program exits', of.job().state === 'cancelled');
  ok('model downloads: unsafe file names are refused', !of.pull({ repo: 'a/b', files: ['../../evil.gguf'] }).ok && !of.pull({ repo: 'a/b', files: ['-rf'] }).ok && !of.pull({ repo: 'a/b', files: ['C:/x.gguf'] }).ok);
  ok('model downloads: an unsafe repo name is refused', !of.pull({ repo: '--seed' }).ok && !of.pull({ repo: 'a/b c' }).ok);
  net = false;
  ok('model downloads: with internet access off, nothing is searched or downloaded', /Internet access is off/.test((await of.search('x')).error) && /Internet access is off/.test((await of.files('a/b')).error) && /Internet access is off/.test(of.pull({ repo: 'a/b' }).error));
  net = true;
  const none = OF.create({ exe: '', run, spawn, fetch: fakeFetch, netOn: () => true });
  ok('model downloads: without the program, the page is told how to install it', !none.status().installed && /not installed/.test((await none.search('x')).error || ''));
  runOut = { code: 0, stdout: 'seeder stopped', stderr: '' };
  ok('model downloads: sharing can be stopped', (await of.seedOff()).ok && calls.some(c => c[0] === 'run' && JSON.stringify(c[2]) === '["seed","off"]'));

  /* ---- the server, the page and the Tools tab ---- */
  const srv = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8'), tools = fs.readFileSync(path.join(ROOT, 'web', 'js', 'tools.js'), 'utf8'), page = fs.readFileSync(path.join(ROOT, 'web', 'js', 'model-downloads.js'), 'utf8'), idx = fs.readFileSync(path.join(ROOT, 'web', 'index.html'), 'utf8');
  ok('model downloads: the server answers every route the page calls', ['status', 'job', 'search', 'files', 'pull', 'cancel', 'seed-off'].every(r => srv.includes("'/api/openface/" + r + "'")) && ['status', 'job', 'search', 'files', 'pull', 'cancel', 'seed-off'].every(r => page.includes("/api/openface/" + r)));
  ok('model downloads: the page is a Tools tab and its script loads', /\['models', '⬇ Model downloads'\]/.test(tools) && /models: x => A\.modelDownloads\.render\(x\)/.test(tools) && idx.includes('/web/js/model-downloads.js'));
  ok('model downloads: P2P starts unticked on the page', /<input type="checkbox" id="md-p2p">/.test(page));
  ok('model downloads: the download stops when Moundshroud closes', /\['OpenFace download', \(\) => openface\.stopAll\(\)\]/.test(srv));
};
