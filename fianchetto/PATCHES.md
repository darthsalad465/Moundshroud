# Moundshroud changes to Fianchetto

`scripts/sync-fianchetto.js` keeps these files when it re-syncs and reports the ones that changed upstream, so the change can be made again by hand.

- `lib/chess-sf.js`: data and engines folders read `CHESSAPP_DATA` and `CHESSAPP_ENGINES` (line 7).
- `lib/getengines.js`: engines folder reads `CHESSAPP_ENGINES`.
- `lib/getbooks.js`: the catalog cache lives in `CHESSAPP_DATA`. Moundshroud also sets `GETBOOKS_DIR` to its books folder.
- `lib/news.js`: the news cache lives in `CHESSAPP_DATA`.
- `lib/translate-offline.js`: translation models live in `CHESSAPP_DATA`.
- `web/index.html`: loads `web/js/moundshroud-bridge.js` first, before `looks-data.js`.

New file (not in Leif's repo): `web/js/moundshroud-bridge.js`.

Not needed: a cache-busting step for `web/sw.js`. It serves from the network first, so updates show up on their own.

Baseline of Leif's suite (`node tools/run-tests.js` in the clone, commit 3e955ca, 2026-11-28): 261 of 275 pass. The 14 that fail need folders his repo leaves out of git or a browser (ai-trial, book-cover, book-solpair, human-file, ladder-human, ladder-stats, lichess-speed, net-data, piece-clf-extract, piece-clf-synth, rig, run-tests-pick, scan-fixes, server-watch-browser).
