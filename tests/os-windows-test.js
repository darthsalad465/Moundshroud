// The desktop's floating windows and taskbar (web/js/os-multitask.js, web/js/os-shell.js): opening an overlay twice
// quickly makes one window, a taskbar click brings a hidden overlay to the front before it minimises it, overlays never
// climb over the Start menu or the lock screen, and nothing can be dragged up under a taskbar at the top of the screen.
const fs = require('fs'), path = require('path');

module.exports = async ok => {
  const rd = f => { try { return fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); } catch (e) { return ''; } };
  const mt = rd('web/js/os-multitask.js'), sh = rd('web/js/os-shell.js');
  ok('desktop windows: an overlay that is still opening is not opened a second time',
    /const pending = new Set\(\)/.test(mt) && /if \(pending\.has\(id\)\) return;/.test(mt) && /pending\.add\(id\);\s*try \{ await ensurePanelReady\(id\); \} finally \{ pending\.delete\(id\); \}/.test(mt));
  ok('desktop windows: overlay layers are packed again before they reach the Start menu and the lock screen',
    /const raise = f =>/.test(mt) && /if \(zTop > 8000\)/.test(mt) && !/f\.z = \+\+zTop;\s*f\.el\.style\.zIndex/.test(mt.replace(/const raise = f => \{[\s\S]*?\n  \};/, '')));
  ok('desktop windows: the taskbar brings a hidden overlay to the front before it minimises one',
    /isTop: id =>/.test(mt) && /A\.apps\.isMinimized\(n\) \|\| \(A\.apps\.isTop && !A\.apps\.isTop\(n\)\)\) return A\.apps\.open\(n\)/.test(sh));
  ok('desktop windows: a window and an overlay stay below a taskbar at the top',
    /minT = tb\.barTop \? tb\.barH : 0/.test(sh) && /Math\.max\(barTopH\(\) \+ 8,/.test(mt));
};
