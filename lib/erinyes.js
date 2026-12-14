// Cyber > 🐍 Malware hunter: erinyes (github.com/CarterPerez-dev/erinyes, AGPL-3.0, v0.2.0 in engines\erinyes).
// It reads source files against a catalog of YAML signatures (trojanized Python and JavaScript, npm install hooks,
// VS Code auto-run tasks, MSBuild build events, download-and-run droppers, hidden Unicode) and gives each file a
// verdict (malicious, suspicious, clean) with a confidence. Two modes are wired here:
//   scan  <folder or file>  reads files on this PC and makes no network calls
//   sweep <owner/repo>      reads a GitHub repository's files through the GitHub API; it needs a GitHub token,
//                           which erinyes takes from GITHUB_TOKEN, GH_TOKEN or the gh CLI's login
// Both print one JSON report (--format json). The exe runs hidden; nothing opens a window.
const cp = require('child_process'), fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..');
const EXE = path.join(ROOT, 'engines', 'erinyes', process.platform === 'win32' ? 'erinyes.exe' : 'erinyes');
const OFFLINE = 'Offline mode is on. Turn it off in Settings to sweep GitHub. Scanning a folder works offline.';
const offlineNow = () => { try { return require('./offline').isAppOffline(); } catch (e) { return false; } };
const installed = () => fs.existsSync(EXE);

function run(args, timeout) {
  return new Promise(resolve => {
    cp.execFile(EXE, args.concat(['--format', 'json', '--no-color']), { windowsHide: true, timeout, maxBuffer: 64 * 1024 * 1024 }, (err, stdout, stderr) => {
      /* erinyes exits non-zero when it finds something, so the report decides, not the exit code */
      try { return resolve(shape(JSON.parse(stdout))); } catch (e) { }
      if (err && err.killed) return resolve({ error: 'The scan took too long and was stopped.' });
      resolve({ error: (String(stderr || '').trim().split('\n').pop() || (err && err.message) || 'erinyes gave no report.').slice(0, 400) });
    });
  });
}

/* worst first; clean files are only counted, so a scan of a big folder stays a short list */
const RANK = { malicious: 0, suspicious: 1, low_signal: 2, clean: 3 };
function shape(doc) {
  /* a "clean" file that still hit an indicator is a weak signal: listed last, so the summary and the list agree */
  const results = (doc.results || []).map(r => r.verdict === 'clean' && (r.hits || []).length ? Object.assign({}, r, { verdict: 'low_signal' }) : r)
    .filter(r => r.verdict && r.verdict !== 'clean')
    .sort((a, b) => (RANK[a.verdict] ?? 9) - (RANK[b.verdict] ?? 9) || (b.total_score || 0) - (a.total_score || 0))
    .slice(0, 500)
    .map(r => ({ file: r.file || r.path || '', repo: r.repo || '', verdict: r.verdict, confidence: r.confidence || '', score: r.total_score || 0,
      threshold: r.threshold || 0, signature: r.signature || '', family: r.family || '', severity: r.severity || '', sha256: r.sha256 || '',
      hits: (r.hits || []).map(h => ({ indicator: h.indicator, count: h.count, weight: h.weight })) }));
  return { mode: doc.mode, target: doc.target, version: doc.version, signatures: (doc.signatures_loaded || []).length, summary: doc.summary || {}, results };
}

function create(dataDir) {
  const cache = path.join(dataDir, 'erinyes-cache');

  async function scan(target) {
    target = String(target || '').trim().replace(/^"|"$/g, '');
    if (!installed()) return { error: 'erinyes is not installed in engines\\erinyes.' };
    if (!target || !path.isAbsolute(target)) return { error: 'Give a full path to a folder or file, like C:\\Users\\you\\Downloads\\some-project.' };
    if (!fs.existsSync(target)) return { error: 'That path does not exist.' };
    return run(['scan', target], 10 * 60 * 1000);
  }

  async function sweep(target) {
    target = String(target || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$|\/$/g, '');
    if (!installed()) return { error: 'erinyes is not installed in engines\\erinyes.' };
    if (!/^[\w.-]+(\/[\w.-]+)?$/.test(target)) return { error: 'Give a GitHub owner or owner/repo, like someone/project.' };
    if (offlineNow()) return { error: OFFLINE };
    fs.mkdirSync(cache, { recursive: true });
    return run(['sweep', target, '--limit', '25', '--cache-dir', cache], 15 * 60 * 1000);
  }

  const status = () => ({ installed: installed() });
  return { status, scan, sweep };
}

module.exports = { create, shape };
