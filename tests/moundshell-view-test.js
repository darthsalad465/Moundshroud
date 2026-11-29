// MoundShell chrome regression tests using DOM-shaped objects without starting a shell.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

module.exports = function (ok) {
  const read = rel => fs.readFileSync(path.join(__dirname, '..', 'web', rel), 'utf8');
  const get = (file, name) => vm.runInNewContext(read('js/' + file) + '\n' + name);
  const view = get('moundshell-view.js', 'MoundShellView');
  const controls = get('moundshell-sandbox-controls.js', 'MoundShellSandboxControls');
  const escape = text => String(text).replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const lines = [{ k: 'cmd', t: '<draft>' }, { k: 'dim', t: 'status' }];
  let htmlWrites = 0, html = '';
  const output = { dataset: {}, scrollHeight: 42, set innerHTML(value) { htmlWrites++; html = value; } };
  view.transcript(output, lines, '#abcdef', escape);
  view.transcript(output, lines, '#abcdef', escape);
  ok('shell view: transcript escapes command text and leaves an unchanged selection alone',
    htmlWrites === 1 && html.includes('&lt;draft&gt;') && output.scrollTop === 42);

  const select = {};
  const selected = view.shellSelect(select, [{ id: 'bash', name: 'Bash' },
    { id: 'all', name: 'All shells' }, { id: 'other', name: 'Other', available: false }], 'other', 'pc', escape);
  ok('shell view: the menu keeps the active shell and puts All shells first',
    selected === 'other' && select.value === 'other' && select.innerHTML.startsWith('<option value="all"') &&
    select.innerHTML.includes('Other (not installed)'));

  const ui = new Map(['#aeshelldiff', '#aeshelldiffbadge', '#aeshellseed', '#aeshellscramble', '.aeshell-seed-entry'].map(id => [id, { style: {} }]));
  const bar = { querySelector: id => ui.get(id) };
  controls.render(bar, { available: true, seed: 7, difficulty: 'random', rolled: { icon: '★', name: 'Hard' } });
  const visible = !ui.get('#aeshelldiffbadge').hidden && ui.get('#aeshellseed').textContent === 'Seed #7';
  controls.render(bar, { available: false });
  ok('shell view: difficulty and seed controls follow their availability without leaving stale badges',
    visible && [...ui.values()].every(element => element.hidden && element.style.display === 'none'));

  const index = read('index.html');
  const mount = index.indexOf('/web/js/moundshell.js"');
  ok('shell view: the app loads all view modules before mounting the shell', mount >= 0 &&
    ['moundshell-view', 'moundshell-sandbox-controls', 'moundshell-notepad'].every(name => {
      const position = index.indexOf('/web/js/' + name + '.js"');
      return position >= 0 && position < mount;
    }));
};
