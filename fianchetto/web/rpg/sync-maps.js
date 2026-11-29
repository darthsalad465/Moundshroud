// Copies every map in web/rpg/maps/*.json into web/js/rpg-maps.js (the built-in copies the RPG uses when fetch fails, e.g. with no server).
// Run after editing a map: node web/rpg/sync-maps.js   (tools/rpg-test.js fails while the two differ)
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, 'maps'), out = path.join(__dirname, '..', 'js', 'rpg-maps.js');
const names = fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort();
const body = names.map(n => '  ' + JSON.stringify(n) + ': ' + JSON.stringify(JSON.parse(fs.readFileSync(path.join(dir, n + '.json'), 'utf8')))).join(',\n');
fs.writeFileSync(out, '// rpg-maps.js: built-in copies of web/rpg/maps/*.json (used when fetch fails). Made by node web/rpg/sync-maps.js: do not edit by hand, edit the json and run it.\n' +
  '(function (root) {\n  root.RpgMaps = {\n' + body + '\n  };\n})(typeof window !== \'undefined\' ? window : globalThis);\n');
console.log('rpg-maps.js: ' + names.join(', '));
