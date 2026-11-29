// Fast scope checks for styles that belong to the desktop chrome rather than nested panels.
const fs = require('node:fs');
const path = require('node:path');

function chromeLeaks(source) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');
  const leaks = [];
  for (const [prelude] of code.matchAll(/[^{}]+(?=\{)/g)) {
    let depth = 0, start = 0;
    for (let i = 0; i <= prelude.length; i++) {
      const char = prelude[i];
      if (char === '(' || char === '[') depth++;
      if (char === ')' || char === ']') depth--;
      if (depth || (i < prelude.length && char !== ',')) continue;
      const selector = prelude.slice(start, i).trim();
      start = i + 1;
      if (/^(?:&\s+|html(?:[.#][\w-]+)*\s+|body(?:[.#][\w-]+)+\s+)?(?:(?:header|main)(?=[\s:{.#>+~]|$)|nav(?=[\s{:.>+~]|$)(?!:where\(#nav\)|#nav))/.test(selector)) {
        leaks.push(selector);
      }
    }
  }
  return leaks;
}

function run(ok) {
  const read = file => fs.readFileSync(path.join(__dirname, '..', 'web', file), 'utf8');
  const files = ['style.css', 'pro.css', 'shroud.css', 'motion.css', 'anim.css', 'flair.css', 'os.css', 'games-ui.css'];
  const leaks = files.flatMap(file => chromeLeaks(read(file)).map(selector => file + ': ' + selector));
  ok('layout CSS: app chrome does not target embedded headers, navigation, or main content', leaks.length === 0, leaks.join(' | '));
  ok('layout CSS: the guard catches an unscoped rule inside a media block',
    chromeLeaks('@media (max-width:600px){ #widget header, header b, nav button {display:none} }').join('|') === 'header b|nav button');
  ok('layout CSS: main and header have scoped rules for the app and the OS window',
    /:where\(body, #oswin\) > header\{display:flex/.test(read('style.css')) &&
    /:where\(body, #oswin\) > main\{flex:1/.test(read('style.css')) &&
    /html\.os #nav\{display:none/.test(read('os.css')));
}

module.exports = run;
if (require.main === module) {
  run((label, passed, detail) => {
    console.log((passed ? 'PASS ' : 'FAIL ') + label + (passed || !detail ? '' : ' → ' + detail));
    if (!passed) process.exitCode = 1;
  });
}
