// Log in with chess.com (OAuth 2.0 Authorization Code + PKCE, browser only) for My games > Linked accounts: after login the username is linked and synced by import-games.js.
// Needs a client ID from chess.com (Settings > Connections, store 'chesscom.client') and the page on http(s). Hidden otherwise.
(() => {
  // TODO: chess.com does not publish these addresses or scopes; they come with the client credentials after chess.com approves the OAuth request
  // (https://chesscom.notion.site/Getting-started-with-Chess-com-OAuth-2-0-Server-5958e57c8c934a3aa7abda2d670969e8). Fill them in then; the button stays hidden while they are empty.
  const CFG = { authorize: '', token: '', scope: 'openid profile' };
  const web = /^https?:$/.test(location.protocol), CA = () => window.ChessApp, client = () => { try { return (CA().store.get('chesscom.client', '') || '').trim(); } catch (e) { return ''; } };
  const b64 = a => btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const redirect = () => location.origin + location.pathname;
  const ready = () => web && !!client() && !!CFG.authorize && !!CFG.token;
  const login = async () => {
    const v = b64(crypto.getRandomValues(new Uint8Array(32))), st = b64(crypto.getRandomValues(new Uint8Array(12)));
    sessionStorage.setItem('chesscom.pkce', JSON.stringify({ v, st }));
    const ch = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
    location.href = CFG.authorize + '?' + new URLSearchParams({ response_type: 'code', client_id: client(), redirect_uri: redirect(), scope: CFG.scope, code_challenge_method: 'S256', code_challenge: ch, state: st });
  };
  // TODO: the username claim name is not documented publicly; check it against a real ID token
  const userOf = idt => { try { const p = JSON.parse(atob(idt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return p.preferred_username || p.nickname || p.username || p.name || ''; } catch (e) { return ''; } };
  const finish = async () => {                                     // back from chess.com with ?code=..&state=.. (only when this module started the login)
    const q = new URLSearchParams(location.search), code = q.get('code'); let p = null; try { p = JSON.parse(sessionStorage.getItem('chesscom.pkce')); } catch (e) { }
    if (!code || !p) return; sessionStorage.removeItem('chesscom.pkce'); history.replaceState(null, '', redirect() + location.hash);
    if (q.get('state') !== p.st) return alert('chess.com login failed (state did not match). Try again.');
    try {
      const r = await fetch(CFG.token, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: p.v, redirect_uri: redirect(), client_id: client() }) });
      const j = await r.json(); if (!j.access_token) throw new Error(j.error_description || j.error || r.status);
      const u = userOf(j.id_token || ''), IM = CA() && CA().importer;
      if (!u) return alert('Logged in, but chess.com did not send a username. Link chess.com by username instead.');
      CA().store.set('chesscom.user', u); if (IM && IM.link('chesscom', u)) IM.sync().catch(() => { });
    } catch (e) { try { console.warn(e); } catch (x) { } alert('chess.com login did not work. Check your connection and try again, or link chess.com by username instead.'); }
  };
  if (web) finish();
  window.ChesscomLogin = { CFG, ready, login };
})();
