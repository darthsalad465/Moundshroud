// Cyber > 🕵️ Leak check: three questions about data that has already leaked, and one audit of your own passwords.
// 1. Has this password appeared in a breach? Only the first five characters of its SHA-1 hash leave the PC.
// 2. Which breaches hold this email address? (needs a Have I Been Pwned key)
// 3. Which accounts on this domain are in a breach? (needs the same key, and a verified domain)
// 4. Which of my accounts share one password? Nothing leaves the PC; nothing is saved.
// None of it tries a password at a web site: it reads leak lists, it does not attack anything.
(() => {
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nb = n => Number(n).toLocaleString('en-US');
  const get = async p => { const r = await fetch(p, { cache: 'no-store' }); return r.json(); };
  const hex = buf => [...new Uint8Array(buf)].map(b => ('0' + b.toString(16)).slice(-2)).join('');
  const digest = async s => hex(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)));

  const CSS = `.lx-in{width:100%;box-sizing:border-box;font:13px/1.5 Consolas,"Cascadia Mono",monospace;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--panel2);color:var(--text)}
.lx-card{border:1px solid var(--line);border-radius:12px;padding:14px;margin:12px 0;background:var(--panel)}
.lx-card h3{margin:0 0 4px;font-size:15px}
.lx-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}
.lx-bad{border:1px solid var(--bad,#e5484d);background:rgba(229,72,77,.10);border-radius:10px;padding:10px 12px;margin:10px 0}
.lx-good{border:1px solid var(--ok,#30a46c);background:rgba(48,164,108,.10);border-radius:10px;padding:10px 12px;margin:10px 0}
.lx-list{margin:8px 0;padding:0;list-style:none}
.lx-list li{border-top:1px solid var(--line);padding:6px 0;font-size:13px}
.lx-mono{font-family:Consolas,"Cascadia Mono",monospace}.lx-mute{color:var(--mute)}`;

  const inject = () => { if (!document.getElementById('cyberexp-css')) { const s = document.createElement('style'); s.id = 'cyberexp-css'; s.textContent = CSS; document.head.appendChild(s); } };
  const wrap = (el, inner) => { el.innerHTML = '<div class="lab"><div class="lab-wrap" style="max-width:920px">' + inner + '</div></div>'; return el.querySelector('.lab-wrap'); };

  function leaks(el) {
    inject();
    const w = wrap(el,
      '<h2>🕵️ Leak check</h2>' +
      '<div class="sub">Checks data that has <b>already leaked</b> — the big breach dumps that are sold and passed around. It reads those lists; it never types a password at a web site and never tries to break into an account.<br><br>' +
      '<b>How it stays private:</b> a password never leaves this PC. Moundshroud takes its SHA-1 hash and sends only the first five characters; the service sends back every hash that starts with those five, and the rest of the comparison happens here. That is why this part needs no account and no key.</div>' +

      '<div class="lx-card"><h3>1 · Has my password appeared in a breach?</h3>' +
      '<div class="small lx-mute" style="margin-bottom:8px">Type a password you use. It is hashed here; only five characters of the hash go out. The answer is how many times that password shows up in the breach lists.</div>' +
      '<div class="lx-row"><input class="lx-in" id="lx-pw" type="password" placeholder="the password to check" autocomplete="off" spellcheck="false" style="flex:1;min-width:220px"><button class="btn" id="lx-pwgo">Check it</button></div>' +
      '<div id="lx-pwout"></div></div>' +

      '<div class="lx-card"><h3>2 · Is my email in a breach?</h3>' +
      '<div class="small lx-mute" style="margin-bottom:8px">Lists the breaches that hold your address, the date, and what leaked with it (passwords, phone numbers, card numbers). This one needs a Have I Been Pwned key.</div>' +
      '<div class="lx-row"><span class="small lx-mute" id="lx-keyinfo">looking…</span><button class="ib2" id="lx-keybtn">Paste a key</button></div>' +
      '<div id="lx-keyset" style="display:none"><div class="lx-row"><input class="lx-in" id="lx-key" type="password" placeholder="your Have I Been Pwned API key" autocomplete="off" spellcheck="false" style="flex:1;min-width:220px"><button class="ib2" id="lx-keysave">Save it on this PC</button></div>' +
      '<div class="small lx-mute">The key is kept in data/hibp.json on this PC and sent only to haveibeenpwned.com. Get one at haveibeenpwned.com/API/Key.</div></div>' +
      '<div class="lx-row" style="margin-top:10px"><input class="lx-in" id="lx-mail" type="email" placeholder="you@example.com" autocomplete="off" spellcheck="false" style="flex:1;min-width:220px"><button class="btn" id="lx-mailgo">Check it</button></div>' +
      '<div id="lx-mailout"></div></div>' +

      '<div class="lx-card"><h3>3 · Watch a domain I own</h3>' +
      '<div class="small lx-mute" style="margin-bottom:8px">Shows which addresses on one of your domains appear in a breach, and in which breach — the report you want before you warn your users. The domain must be verified on your Have I Been Pwned account.</div>' +
      '<div class="lx-row"><input class="lx-in" id="lx-dom" placeholder="example.com" autocomplete="off" spellcheck="false" style="flex:1;min-width:220px"><button class="btn" id="lx-domgo">Check it</button></div>' +
      '<div id="lx-domout"></div></div>' +

      '<div class="lx-card"><h3>4 · Which of my accounts share a password?</h3>' +
      '<div class="small lx-mute" style="margin-bottom:8px">Add your accounts one at a time. Moundshroud keeps only a fingerprint of each password, in this tab: nothing is saved, nothing is sent, and the password itself is never shown again. One breached password then tells you exactly which other accounts to change.</div>' +
      '<div class="lx-row"><input class="lx-in" id="lx-acct" placeholder="account (for example: gmail, bank, steam)" style="flex:1;min-width:160px"><input class="lx-in" id="lx-acctpw" type="password" placeholder="its password" autocomplete="off" style="flex:1;min-width:160px"><button class="ib2" id="lx-acctadd">Add</button><button class="ib2" id="lx-acctclear">Clear all</button></div>' +
      '<div id="lx-acctout"></div></div>' +

      '<div class="note" style="margin-top:10px">A password that shows up in a breach is not safe even if it looks complicated: the lists hold billions of real passwords, and a computer tries them in seconds. Change it everywhere it is used, and turn on two-step sign-in. A passphrase of four or five random words beats a short complicated one, and every account should have its own.</div>' +
      '<div class="note" style="margin-top:6px">These services only answer questions about lists that already leaked. This page never signs in to anything, never guesses a password at a site, and never contacts a site you name.</div>');

    const $ = s => w.querySelector(s);

    /* ---------- 1. password ---------- */
    const pwOut = $('#lx-pwout');
    const pwSay = (html) => { pwOut.innerHTML = html; };
    $('#lx-pwgo').onclick = async () => {
      const pw = $('#lx-pw').value;
      if (!pw) return pwSay('<div class="lx-bad">Type the password you want to check.</div>');
      pwSay('<div class="small lx-mute">Checking…</div>');
      try {
        const h = (await digest(pw)).toUpperCase(), pre = h.slice(0, 5), rest = h.slice(5);
        const j = await get('/api/hibp/range?p=' + pre);
        if (j.error) return pwSay('<div class="lx-bad">' + esc(j.error) + '</div>');
        const hit = (j.list || []).find(x => x.suffix === rest);
        if (hit) {
          pwSay('<div class="lx-bad">⚠️ <b>Found.</b> This password appears <b>' + nb(hit.count) + '</b> times in the breach lists. Anyone with those lists tries it on every account they can. Change it now on every account that uses it.</div>' +
            '<div class="small lx-mute lx-mono">checked range ' + esc(pre) + '… — ' + nb((j.list || []).length) + ' hashes came back, compared here</div>');
        } else {
          pwSay('<div class="lx-good">✅ Not in the breach lists. That is good news, but it does not make a short password safe: this list holds known leaks only. Long and unique still matters.</div>' +
            '<div class="small lx-mute lx-mono">checked range ' + esc(pre) + '… — ' + nb((j.list || []).length) + ' hashes came back, compared here</div>');
        }
      } catch (e) { pwSay('<div class="lx-bad">The check failed: ' + esc(e.message) + '</div>'); }
    };

    /* ---------- the key ---------- */
    const keyInfo = async () => {
      try {
        const j = await get('/api/hibp/key');
        $('#lx-keyinfo').textContent = j.set ? 'A key is saved on this PC.' : 'No key saved yet — the email and domain checks need one.';
        $('#lx-keybtn').textContent = j.set ? 'Replace the key' : 'Paste a key';
      } catch (e) { $('#lx-keyinfo').textContent = ''; }
    };
    $('#lx-keybtn').onclick = () => { const b = $('#lx-keyset'); b.style.display = b.style.display === 'none' ? '' : 'none'; };
    $('#lx-keysave').onclick = async () => {
      const k = $('#lx-key').value.trim();
      if (!k) return;
      try {
        const r = await fetch('/api/hibp/key', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: k }) });
        const j = await r.json();
        $('#lx-key').value = '';
        $('#lx-keyinfo').textContent = j.set ? 'The key is saved in data/hibp.json.' : 'The key could not be saved.';
        keyInfo();
      } catch (e) { $('#lx-keyinfo').textContent = 'The key could not be saved: ' + e.message; }
    };
    keyInfo();

    /* ---------- 2. email ---------- */
    const mailOut = $('#lx-mailout');
    const breachList = breaches => '<ul class="lx-list">' + breaches.map(b =>
      '<li><b>' + esc(b.title || b.name) + '</b> <span class="small lx-mute">' + esc(b.domain || '') + ' · ' + esc(b.date || '') + '</span>' +
      (b.pwned ? '<div class="small lx-mute">' + nb(b.pwned) + ' accounts in this breach</div>' : '') +
      (b.data && b.data.length ? '<div class="small">What leaked: ' + esc(b.data.join(', ')) + '</div>' : '') +
      (b.verified ? '' : '<div class="small lx-mute">This breach is not verified.</div>') + '</li>').join('') + '</ul>';
    $('#lx-mailgo').onclick = async () => {
      const e = $('#lx-mail').value.trim();
      if (!e) return;
      mailOut.innerHTML = '<div class="small lx-mute">Asking haveibeenpwned.com…</div>';
      try {
        const j = await get('/api/hibp/account?e=' + encodeURIComponent(e));
        if (j.needsKey) { $('#lx-keyset').style.display = ''; return mailOut.innerHTML = '<div class="lx-bad">' + esc(j.error) + '</div>'; }
        if (j.error) return mailOut.innerHTML = '<div class="lx-bad">' + esc(j.error) + '</div>';
        if (!j.breaches || !j.breaches.length) return mailOut.innerHTML = '<div class="lx-good">✅ No breach lists this address. Good — still turn on two-step sign-in.</div>';
        mailOut.innerHTML = '<div class="lx-bad">⚠️ <b>Found in ' + nb(j.breaches.length) + ' breach' + (j.breaches.length === 1 ? '' : 'es') + '.</b> Change the password on that account, and on every other account that uses the same one. The reuse audit below tells you which those are.</div>' + breachList(j.breaches);
      } catch (err) { mailOut.innerHTML = '<div class="lx-bad">The check failed: ' + esc(err.message) + '</div>'; }
    };

    /* ---------- 3. domain ---------- */
    const domOut = $('#lx-domout');
    $('#lx-domgo').onclick = async () => {
      const d = $('#lx-dom').value.trim();
      if (!d) return;
      domOut.innerHTML = '<div class="small lx-mute">Asking haveibeenpwned.com…</div>';
      try {
        const j = await get('/api/hibp/domain?d=' + encodeURIComponent(d));
        if (j.needsKey) { $('#lx-keyset').style.display = ''; return domOut.innerHTML = '<div class="lx-bad">' + esc(j.error) + '</div>'; }
        if (j.error) return domOut.innerHTML = '<div class="lx-bad">' + esc(j.error) + '</div>';
        if (!j.accounts || !j.accounts.length) return domOut.innerHTML = '<div class="lx-good">✅ No address on ' + esc(d) + ' is in a breach list.</div>';
        domOut.innerHTML = '<div class="lx-bad">⚠️ <b>' + nb(j.accounts.length) + '</b> address' + (j.accounts.length === 1 ? '' : 'es') + ' on ' + esc(d) + ' are in a breach.</div><ul class="lx-list">' +
          j.accounts.map(a => '<li><b class="lx-mono">' + esc(a.alias) + '</b> <span class="small lx-mute">' + esc((a.breaches || []).join(', ')) + '</span></li>').join('') + '</ul>';
      } catch (err) { domOut.innerHTML = '<div class="lx-bad">The check failed: ' + esc(err.message) + '</div>'; }
    };

    /* ---------- 4. reuse audit ---------- */
    const rows = [];
    const acctOut = $('#lx-acctout');
    const draw = () => {
      if (!rows.length) { acctOut.innerHTML = '<div class="small lx-mute">No accounts added yet.</div>'; return; }
      const groups = new Map();
      for (const r of rows) { if (!groups.has(r.fp)) groups.set(r.fp, []); groups.get(r.fp).push(r.name); }
      const shared = [...groups.values()].filter(g => g.length > 1);
      const worst = shared.length ? Math.max(...shared.map(g => g.length)) : 0;
      acctOut.innerHTML =
        '<div class="small" style="margin:6px 0"><b>' + nb(rows.length) + '</b> account' + (rows.length === 1 ? '' : 's') + ', <b>' + nb(groups.size) + '</b> different password' + (groups.size === 1 ? '' : 's') + '.</div>' +
        (shared.length
          ? '<div class="lx-bad">⚠️ <b>' + nb(shared.length) + '</b> password' + (shared.length === 1 ? ' is' : 's are') + ' used on more than one account. One leak opens up to ' + nb(worst) + ' of them. Give each its own password.</div>' +
            '<ul class="lx-list">' + shared.map(g => '<li>Shared by <b>' + nb(g.length) + '</b>: ' + g.map(n => esc(n)).join(', ') + '</li>').join('') + '</ul>'
          : '<div class="lx-good">✅ Every account you added has its own password.</div>') +
        '<ul class="lx-list">' + rows.map(r => '<li>' + esc(r.name) + ' <span class="small lx-mute">fingerprint ' + r.fp.slice(0, 8) + '…</span></li>').join('') + '</ul>';
    };
    $('#lx-acctadd').onclick = async () => {
      const name = $('#lx-acct').value.trim(), pw = $('#lx-acctpw').value;
      if (!name || !pw) return;
      rows.push({ name, fp: await digest('reuse:' + pw) });
      $('#lx-acctpw').value = '';
      draw();
    };
    $('#lx-acctclear').onclick = () => { rows.length = 0; draw(); };
    draw();

    /* the tests and the AI tools can use the grouping without the page */
    A.cyberLeaks = { groups: list => { const m = new Map(); for (const r of list) { if (!m.has(r.fp)) m.set(r.fp, []); m.get(r.fp).push(r.name); } return [...m.values()].filter(g => g.length > 1); } };
  }

  if (typeof A !== 'undefined') A.cyberLabs = Object.assign(A.cyberLabs || {}, { leaks });
})();
