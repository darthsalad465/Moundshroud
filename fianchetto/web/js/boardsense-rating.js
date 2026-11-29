// Board Sense ratings: Glicko-2 as pure functions (Glickman's paper, no package). Loaded before boardsense.js; the numbers live in BoardSense.config.core.glicko.
(function (root) {
  const Q = Math.log(10) / 400, MID = 1500;                         // scale between the Glicko and Glicko-2 numbers; the paper's centre (it cancels out in every difference)
  const g = phi => 1 / Math.sqrt(1 + 3 * phi * phi / (Math.PI * Math.PI));
  const E = (mu, mj, pj) => 1 / (1 + Math.exp(-g(pj) * (mu - mj)));
  /* chance the player scores against the item, 0..1. Both are { r, rd }. */
  const expected = (p, it) => E((p.r - MID) * Q, (it.r - MID) * Q, it.rd * Q);
  /* a round's score 0..1 as a Glicko result: 0.9 or more = win, 0.5 or less = loss, between = draw */
  const outcome = (s, k) => s >= k.win ? 1 : s <= k.loss ? 0 : 0.5;
  /* one rating period: p = { r, rd, vol }, results = [{ r, rd, s }] (s = 0, 0.5 or 1). Returns the new { r, rd, vol }. */
  const update = (p, results, k) => {
    const mu = (p.r - MID) * Q, phi = p.rd * Q, tau = k.tau;
    if (!results.length) { const ph = Math.min(Math.sqrt(phi * phi + p.vol * p.vol), k.rdMax * Q); return { r: p.r, rd: ph / Q, vol: p.vol }; }
    let v = 0, dsum = 0;
    results.forEach(o => { const gj = g(o.rd * Q), e = E(mu, (o.r - MID) * Q, o.rd * Q); v += gj * gj * e * (1 - e); dsum += gj * (o.s - e); });
    v = 1 / v; const delta = v * dsum;
    const a = Math.log(p.vol * p.vol), f = x => { const ex = Math.exp(x), d2 = phi * phi + v + ex; return ex * (delta * delta - d2) / (2 * d2 * d2) - (x - a) / (tau * tau); };
    let A = a, B;
    if (delta * delta > phi * phi + v) B = Math.log(delta * delta - phi * phi - v);
    else { let n = 1; while (f(a - n * tau) < 0) n++; B = a - n * tau; }
    let fA = f(A), fB = f(B);
    for (let i = 0; i < 100 && Math.abs(B - A) > 1e-6; i++) { const C = A + (A - B) * fA / (fB - fA), fC = f(C); if (fC * fB <= 0) { A = B; fA = fB; } else fA /= 2; B = C; fB = fC; }
    const vol = Math.exp(A / 2), star = Math.sqrt(phi * phi + vol * vol), nphi = 1 / Math.sqrt(1 / (star * star) + 1 / v), nmu = mu + nphi * nphi * dsum;
    return { r: nmu / Q + MID, rd: Math.min(Math.max(nphi / Q, k.rdMin), k.rdMax), vol };
  };
  root.BSRating = { expected, outcome, update };
})(typeof window !== 'undefined' ? window : globalThis);
