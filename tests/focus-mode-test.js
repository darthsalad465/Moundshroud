// Focus mode (web/js/focus.js): shows only the page's content and hides everything around it, with a control that cannot
// block the page's own buttons, Esc to leave, re-picking when the page changes, and no restore on reload.
const fs = require('fs'), path = require('path');

module.exports = async ok => {
  const rd = f => { try { return fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); } catch (e) { return ''; } };
  const f = rd('web/js/focus.js'), html = rd('web/index.html');
  ok('focus mode: hides siblings along the path, not every body child', /afx-hid/.test(f) && !/body \*\s*\{[^}]*visibility/.test(f));
  ok('focus mode: ancestors drop transform, filter, backdrop-filter, contain, perspective, will-change', ['transform', 'filter', 'backdrop-filter', 'contain', 'perspective', 'will-change'].every(k => new RegExp('afx-anc[^}]*' + k).test(f)));
  ok('focus mode: the control is not clickable while hidden', /#afx\{[^}]*pointer-events:none/.test(f) && /#afx\.show\{[^}]*pointer-events:auto/.test(f));
  ok('focus mode: not restored on reload', !/ls\.get\('app_focus'/.test(f));
  ok('focus mode: re-picks when the page changes', /MutationObserver/.test(f) && /refresh/.test(f));
  ok('focus mode: first-use tip', f.includes('Esc or move the mouse to the top right to leave') && /focus_told/.test(f));
  ok('focus mode: Esc waits for an open dialog', /DIALOG/.test(f));
  ok('focus mode: a page with its own full screen blocks it', /FocusPick\.blocked/.test(f));
  /* the key pages carry a mark, so focus mode always shows exactly their content */
  const marks = [['web/js/library.js', /<iframe id="lyframe" data-focus="full"/], ['web/js/library.js', /id="lybhost" data-focus="full"/], ['web/js/library.js', /id="lytline" data-focus="full"/],
    ['web/js/chessbooks.js', /id="cbb" data-focus="read"/], ['web/js/opsec-bible.js', /id="opbody" data-focus="read"/], ['web/js/lib.js', /id="lframes" data-focus="full"/],
    ['web/js/notes.js', /id="ne" data-focus="read"/], ['web/js/tv.js', /id="tvstage" data-focus="full"/], ['web/js/code-lessons.js', /id="clbody" data-focus="read"/],
    ['web/js/cybercourse.js', /class="scroll pad" data-focus="read"/], ['web/js/chess-mode.js', /class="cmstage" data-focus="full"/], ['web/js/chess-mode.js', /f\.dataset\.focus = 'full'/]];
  marks.push(['web/index.html', /<section class="chmain" id="chmain" data-focus="full">/]);   /* Chat: messages and the typing box together (the auto pick took only the messages) */
  const missing = marks.filter(([file, re]) => !re.test(rd(file))).map(([file, re]) => file + ' ' + re);
  ok('focus mode: the 12 key content areas are marked', !missing.length, missing.join(' | '));
  const os = rd('web/js/os-shell.js');
  ok('focus mode: ⤢ sits in the window title bar next to the window buttons', /data-afocus/.test(os) && /closest\('\[data-afocus\]'\)[^\n]*A\.focusMode\.toggle\(\)/.test(os));
  /* found in the preview 2026-11-29: the desktop's window switcher (#os-switcher, role=dialog, display:none) is always in
     the page, so Esc never left focus mode; and Today's constant updates kept postponing the re-pick (blank screen) */
  ok('focus mode: only a dialog that is on screen holds Esc back', /function dialogOpen\(\)[^\n]*getClientRects\(\)\.length/.test(f) && /e\.key === 'Escape' && on && !dialogOpen\(\)/.test(f));
  ok('focus mode: a busy page cannot postpone the re-pick forever', /if \(!refreshT\) refreshT = setTimeout\(\(\) => \{ refreshT = 0; refresh\(\); \}, 300\)/.test(f));
  ok('focus mode: a frame fills the screen too (width auto leaves an iframe at 300 by 150)', /\.afx-target\{[^}]*width:100%!important;height:100%!important/.test(f));
  ok('focus mode: leaving resets the re-pick timer for the next time', /clearTimeout\(refreshT\); refreshT = 0;/.test(f));
  /* final review 2026-11-29 */
  ok('focus mode: closed panels in <body> are left alone, so a dialog that opens later is not hidden', /getComputedStyle\(sib\)\.display === 'none'\) continue/.test(f));
  ok('focus mode: the app dialog, chat panel and right-click menu count as dialogs', ['#ov.on', '#cmpc.on', '#ctxm', '[role="menu"]'].every(s => f.includes(s)));
  ok('focus mode: container queries on an ancestor cannot trap the page in a box', /afx-anc\{[^}]*container-type:normal!important[^}]*content-visibility:visible!important/.test(f));
  ok('focus mode: frames are hooked again after they load a new page', /frames\.has\(d\)/.test(f) && /w\.document/.test(f));
  ok('focus mode: dialogs added to <body> stay above the page', /\.afx-target\{[^}]*z-index:1!important/.test(f));
  ok('focus mode: a floating window the user last clicked is the front page', /os-float/.test(f) && /lastPanel/.test(f));
  ok('focus mode: when a game or terminal takes its own full screen, focus mode steps aside', /function refresh\(\)[\s\S]{0,200}FocusPick\.blocked\(h\.classList\)\) return set\(false\)/.test(f));
  const flair = rd('web/flair.css'), shroud = rd('web/shroud.css');
  ok('focus mode: no leftover styles dim the control or animate the old layout', !/#afx\s*\{\s*animation/.test(flair) && !/html\.afocus :where\(body, #oswin\) > main/.test(flair) && !/html\.sh:is\(\.afocus, /.test(shroud));
  ok('focus mode: the chooser loads before focus mode', html.indexOf('/web/js/focus-pick.js') > 0 && html.indexOf('/web/js/focus-pick.js') < html.indexOf('/web/js/focus.js'));
};
