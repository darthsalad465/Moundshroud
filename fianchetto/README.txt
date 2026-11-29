Fianchetto - Leif's own standalone chess app.

RUN
  Double-click START-Fianchetto.bat   (it opens your browser; if not, use the address it prints, usually http://127.0.0.1:47260 )
  On a computer with no Node.js the first start downloads a private copy by itself (about 30 MB, into %LOCALAPPDATA%\Fianchetto\node, nothing installed, no admin needed). Needs internet that one time.

STOCKFISH (one manual step)
  Copy stockfish.exe into  engines\stockfish\stockfish.exe
  (from Moundshroud:  engines\stockfish\stockfish.exe). Without it the app still works with its built-in engine.

BOOKS
  Put PDF / HTML / text books into  books\  (a file, or a folder with an index.html), then press Rescan in the Library tab.
  Optional:  node get-books.js            downloads Capablanca's Chess Fundamentals
             node get-books.js 33870 123  downloads Project Gutenberg books by number
  books\index.json (optional) sets title, author, level, topic, cover for each book.
  Library > "Get books" downloads public-domain books and searches other sites (needs internet and online mode on).

LOOKS (layout + theme)
  First start shows a picker. The round Settings button (bottom right, on every layout) or Ctrl+Shift+L opens it again, with a live preview. If lost, add ?resetlook=1 to the address.
  Layouts: classic (plain, no emojis), moundshroud (original), webtheme1 (side menu), webtheme2 (top bar with drop-downs).
  Themes: colours, background image and board colours; any theme works with any layout. Special themes (Settings > Themes) take over the whole screen.
  Add a theme:  add one T('id', 'Name', {colours}, 'background-image css') line in  web\js\looks-data.js
                (your own picture:  put it in web\themes\images\ and use  "url(/web/themes/images/yourfile.jpg)" as the image)
  Add a layout: make web\layouts\<id>\layout.css and layout.js (copy classic as a start), then add one line to LAYOUTS in looks-data.js.
  Menu groups (which tabs sit under Play, Learn, ...) are in looks-data.js under GROUPS; the sub-tab rows (Courses, Analysis) are under SUBS.

AI (OPTIONAL)
  Settings (round button) > AI: one on/off switch and an optional server address (for example http://192.168.1.20:11434 for another PC running Ollama).
  Off means no AI buttons and nothing breaks.

WITHOUT THE NODE SERVER
  node server.js --build   writes web\precache.json and books\books.json, so a plain web host can serve the app.
  The installed app saves every app file the first time it opens (web\sw.js) and opens with no network after that.

WHAT IS WHERE
  server.js            small server (chess routes, books, optional Ollama proxy)
  lib\                 server helpers (chess-sf.js Stockfish control, getbooks.js, news.js)
  web\js\              the app: chess-*, boardsense-*, book-*, theme-* / mode-* / rpg-*, and more
  tools\               self-checks: node tools/run-tests.js runs them all
  docs\CODE-MAP.md     the full code map
  TODO.md              the roadmap
