// The Moundshroud Code bench (lib/mcode-bench-tasks.js): every job's check must fail on the starting files and pass on
// a correct answer, or the score it gives a model means nothing. No model runs here.
const fs = require('fs'), os = require('os'), path = require('path');

module.exports = async ok => {
  const { TASKS } = require(path.join(__dirname, '..', 'lib', 'mcode-bench-tasks.js'));
  ok('mcode bench: there are 30 jobs with unique names', TASKS.length === 30 && new Set(TASKS.map(t => t.id)).size === 30, TASKS.length + ' jobs');
  const fake = text => ({ events: text ? [{ kind: 'result', text }] : [] });
  const bad = [];
  for (const t of TASKS) {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mbt-'));
    try {
      t.setup(d);
      const before = t.check(d, fake(''));
      t.solve(d);
      const after = t.check(d, fake(t.proof || ''));
      if (before.pass || !after.pass) bad.push(t.id + (before.pass ? ' passes untouched' : ' fails its own answer: ' + after.why));
    } catch (e) { bad.push(t.id + ' threw ' + e.message); }
    try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) { }
  }
  ok('mcode bench: every check fails before the job and passes after a correct answer', !bad.length, bad.join('; '));
};
