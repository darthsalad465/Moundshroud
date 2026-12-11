// Cyber > Leak check: has this password already appeared in a breach, and which breaches hold this email or this
// domain. A password never leaves the PC: only the first five characters of its SHA-1 hash are sent, and the answer
// is a list of the rest of the hashes, compared here (this is the "k-anonymity" method the Pwned Passwords service
// exists for, and it needs no account). Email and domain lookups need a Have I Been Pwned key, which is paid:
// https://haveibeenpwned.com/API/Key . The key is kept in data/hibp.json and never sent anywhere else.
const https = require('https'), fs = require('fs'), path = require('path');

const RANGE_HOST = 'api.pwnedpasswords.com', API_HOST = 'haveibeenpwned.com';
const UA = 'Moundshroud-leak-check';
const MAXB = 3 * 1024 * 1024;
const OFFLINE = 'Offline mode is on. Turn it off in Settings if you want Moundshroud to ask the leak services.';

/* one GET, plain text or JSON back; the answer is capped so a strange reply cannot fill the memory */
function fetchText(host, p, key) {
  return new Promise(resolve => {
    let settled = false;
    const done = v => { if (!settled) { settled = true; resolve(v); } };
    const headers = { 'user-agent': UA, accept: 'application/json, text/plain, */*', 'accept-encoding': 'identity' };
    if (key) headers['hibp-api-key'] = key;
    let req;
    try { req = https.get({ host, path: p, headers, timeout: 15000 }, r => {
      const chunks = []; let n = 0;
      r.on('data', c => { n += c.length; if (n > MAXB) { req.destroy(); return done({ error: 'The answer was too big.' }); } chunks.push(c); });
      r.on('end', () => done({ status: r.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
      r.on('error', () => done({ error: 'The answer was cut off.' }));
    }); } catch (e) { return done({ error: e.message }); }
    req.on('error', e => done({ error: 'Could not reach the leak service: ' + e.message }));
    req.on('timeout', () => { req.destroy(); done({ error: 'The leak service did not answer in time.' }); });
  });
}

const offlineNow = () => { try { return require('./offline').isAppOffline(); } catch (e) { return false; } };

function create(dataDir) {
  const FILE = path.join(dataDir, 'hibp.json');
  let cached = null;
  const state = () => {
    if (cached) return cached;
    try { cached = JSON.parse(fs.readFileSync(FILE, 'utf8')) || {}; } catch (e) { cached = {}; }
    return cached;
  };
  const key = () => String(state().key || '').trim();
  const save = () => { try { fs.mkdirSync(dataDir, { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(cached, null, 2)); } catch (e) { } };

  function setKey(v) {
    state();
    const k = String(v || '').trim();
    if (k) cached.key = k; else delete cached.key;
    save();
    return { set: Boolean(key()) };
  }
  const keyInfo = () => ({ set: Boolean(key()) });
  const needKey = () => ({ needsKey: true, error: 'This check needs a Have I Been Pwned key. Paste one in the box above (it is paid, a few dollars a month), or use the password check, which needs no key.' });

  /* the range answer is a few hundred lines: "0018A45C4D1DEF81644B54AB7F969B88D65:21" */
  async function range(prefix) {
    const p = String(prefix || '').trim().toUpperCase();
    if (!/^[0-9A-F]{5}$/.test(p)) return { error: 'Send the first five characters of the SHA-1 hash.' };
    if (offlineNow()) return { error: OFFLINE };
    const r = await fetchText(RANGE_HOST, '/range/' + p);
    if (r.error) return r;
    if (r.status !== 200) return { error: 'The password service answered ' + r.status + '.' };
    const list = [];
    for (const line of String(r.body).split(/\r?\n/)) {
      const m = /^([0-9A-F]{35}):(\d+)$/i.exec(line.trim());
      if (m) list.push({ suffix: m[1].toUpperCase(), count: +m[2] });
    }
    return { prefix: p, list };
  }

  async function account(email) {
    const e = String(email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(e)) return { error: 'That does not look like an email address.' };
    if (offlineNow()) return { error: OFFLINE };
    if (!key()) return needKey();
    const r = await fetchText(API_HOST, '/api/v3/breachedaccount/' + encodeURIComponent(e) + '?truncateResponse=false', key());
    if (r.error) return r;
    if (r.status === 404) return { email: e, breaches: [] };
    if (r.status === 401) return { error: 'Have I Been Pwned refused the key. Check that you pasted all of it, and that it has not run out.' };
    if (r.status === 429) return { error: 'That is too many checks for now. Wait a minute and try again.' };
    if (r.status !== 200) return { error: 'Have I Been Pwned answered ' + r.status + '.' };
    let list; try { list = JSON.parse(r.body); } catch (err) { return { error: 'The answer could not be read.' }; }
    return {
      email: e,
      breaches: (Array.isArray(list) ? list : []).map(b => ({
        name: b.Name, title: b.Title, domain: b.Domain, date: b.BreachDate,
        pwned: b.PwnCount, data: b.DataClasses || [], verified: !!b.IsVerified, sensitive: !!b.IsSensitive
      }))
    };
  }

  /* the domain answer is an object: { "someone@example.com": ["Breach1", "Breach2"] } */
  async function domain(raw) {
    const d = String(raw || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)) return { error: 'That does not look like a domain name, like example.com.' };
    if (offlineNow()) return { error: OFFLINE };
    if (!key()) return needKey();
    const r = await fetchText(API_HOST, '/api/v3/breacheddomain/' + encodeURIComponent(d), key());
    if (r.error) return r;
    if (r.status === 404) return { domain: d, accounts: [] };
    if (r.status === 400) return { error: 'Have I Been Pwned could not check that domain. Does the key cover domain checks?' };
    if (r.status === 401) return { error: 'Have I Been Pwned refused the key. Check that you pasted all of it, and that it has not run out.' };
    if (r.status === 403) return { error: 'That domain is not verified on your Have I Been Pwned account, so it cannot be checked. Verify it on haveibeenpwned.com first.' };
    if (r.status === 429) return { error: 'That is too many checks for now. Wait a minute and try again.' };
    if (r.status !== 200) return { error: 'Have I Been Pwned answered ' + r.status + '.' };
    let j; try { j = JSON.parse(r.body); } catch (err) { return { error: 'The answer could not be read.' }; }
    const accounts = Object.entries(j || {}).map(([alias, breaches]) => ({ alias, breaches: Array.isArray(breaches) ? breaches : [] }));
    return { domain: d, accounts };
  }

  return { range, account, domain, setKey, keyInfo, key };
}

module.exports = { create };
