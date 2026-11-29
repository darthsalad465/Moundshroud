// Premoves vs a bot: resolve(fen, { from, to }) -> the legal move (int, queen on promotion) or null when it is no longer legal. Pure: the play board decides what to do with the answer.
(() => {
  const resolve = (fen, pm) => { if (!pm) return null; const c = Chess.Pos ? new Chess.Pos().setFen(fen).legal().filter(x => (x & 63) === pm.from && ((x >> 6) & 63) === pm.to) : []; return c.find(x => ((x >> 12) & 7) === (pm.promo || 5)) ?? c[0] ?? null; };
  window.ChessPremove = { resolve };
})();
