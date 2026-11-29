// The process lib/fianchetto.js starts: loads Leif's Fianchetto server and exits as soon as Moundshroud's process is gone,
// so a crashed or force-closed Moundshroud never leaves Fianchetto (or the Stockfish it started) running.
//   node lib/fianchetto-child.js <path to fianchetto/server.js> <Moundshroud pid>
'use strict';
const [app, ppid] = process.argv.slice(2);
setInterval(() => { try { process.kill(+ppid, 0); } catch (e) { process.exit(0); } }, 3000).unref();   // process.exit runs Fianchetto's exit handlers, which kill its Stockfish
require(app);
