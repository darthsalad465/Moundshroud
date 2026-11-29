// OPSEC Bible renderer (lib/opsec-render.js): front matter, pictures resolved against the post's folder, links to other
// posts opened in the reader, web links sent to the Browser tab, onion addresses shown with a copy button, and nothing
// in a post (raw HTML, script links) able to run in the page.
const path = require('path');

module.exports = async ok => {
  const R = require(path.join(__dirname, '..', 'lib', 'opsec-render.js'));
  const post = '---\nauthor: Nihilist\ndate: 2024-06-08\ntags:\n    - OPSEC Concepts\n---\n# Audit your OPSEC\n\nSome **bold** text.\n\n![](0.1.png)\n\n![](../logos/co0.png)\n\n' +
    '[Tor](../tor/index.md) [site](https://example.org) [bad](javascript:alert(1))\n\nhttp://abc.onion\n\n<script>alert(1)</script>\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n' +
    '!!! note "Remember"\n    Indented body.\n\n```\ncode <b>\n```\n';
  const r = R.render(post, { section: 'opsec', path: '4-levels-of-opsec/index.md' });
  ok('opsec render: front matter', r.meta.author === 'Nihilist' && r.meta.date === '2024-06-08' && r.meta.tags[0] === 'OPSEC Concepts' && r.meta.title === 'Audit your OPSEC', JSON.stringify(r.meta));
  ok('opsec render: pictures resolve against the post folder', r.html.includes('src="/opsec-bible/opsec/4-levels-of-opsec/0.1.png"') && r.html.includes('src="/opsec-bible/opsec/logos/co0.png"'));
  ok('opsec render: a link to another post opens it in the reader', r.html.includes('data-op="opsec/tor/index.md"'));
  ok('opsec render: web links open in the Browser tab', r.html.includes('data-ext="https://example.org"'));
  ok('opsec render: no live script, no javascript link', !/<script/i.test(r.html) && !/javascript:/i.test(r.html) && r.html.includes('&lt;script&gt;'));
  ok('opsec render: onion addresses are shown with a copy button', /data-copy="http:\/\/abc\.onion"/.test(r.html));
  ok('opsec render: tables, admonitions, code', r.html.includes('<table') && /class="op-adm note"/.test(r.html) && r.html.includes('Remember') && r.html.includes('code &lt;b&gt;'));
  ok('opsec render: search text has no markup', r.text.includes('Some bold text') && !r.text.includes('**'));

  /* what the real posts use (checked over all 273 on 2026-11-28) */
  const real = R.render('- <mark>**DNS poisoning.**</mark> text<br>more <b onclick="x()">bold</b>\n\n<details>\n<summary>Firewall Setup (click to expand)</summary>\n\nInside.\n\n</details>\n\n' +
    'Run this:\n\n    [user ~]% cat a.xml\n\n      <memory unit="GiB">1</memory>\n\nAfter.\n\n<video controls>\n  <source src="7.webm" type="video/webm">\n</video>\n\n<div class="x">\nInside div.\n</div>\n', { section: 'opsec', path: 'alphabay-downfall/index.md' });
  ok('opsec render: simple tags from posts work, with their attributes dropped', real.html.includes('<mark><strong>DNS poisoning.</strong></mark>') && real.html.includes('<br>') && real.html.includes('<b>bold</b>') && !/onclick/.test(real.html), real.html.slice(0, 300));
  ok('opsec render: details and summary fold a section', /<details><summary>Firewall Setup \(click to expand\)<\/summary><p>Inside\.<\/p><\/details>/.test(real.html), real.html);
  ok('opsec render: indented lines are a code block', /<pre><code>\[user ~\]% cat a\.xml\n\n  &lt;memory unit="GiB"&gt;1&lt;\/memory&gt;<\/code><\/pre>/.test(real.html.replace(/&quot;/g, '"')) && real.html.includes('<p>After.</p>'), real.html);
  ok('opsec render: a video becomes a link to its file', /data-file="\/opsec-bible\/opsec\/alphabay-downfall\/7\.webm"/.test(real.html) && !/&lt;video/.test(real.html));
  /* review 2026-11-28: a NUL pair in a link address pulled an earlier picture's markup into the attribute (script on hover) */
  const nul = R.render('![a](onmouseover=window.onerror=alert;throw+1;"/x.png) [l](https://a.com/\u00000\u0000) and \u00007\u0000 text', { section: 'opsec', path: 'p/index.md' }).html;
  ok('opsec render: hidden NUL characters cannot move markup into an attribute', !/data-ext="[^"]*</.test(nul) && !nul.includes('\u0000') && !nul.includes('undefined'), nul);
  const more = R.render('<h4>Step two</h4>\n\nA</br>B and <ip> stays text.\n', { section: 'opsec', path: 'x/index.md' }).html;
  ok('opsec render: an HTML heading line is a heading, </br> is a line break', /<h4 id="step-two">Step two<\/h4>/.test(more) && more.includes('A<br>B') && more.includes('&lt;ip&gt;'), more);
  ok('opsec render: div wrappers are dropped and their text kept', real.html.includes('<p>Inside div.</p>') && !/&lt;\/?div/.test(real.html));
};
