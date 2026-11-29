// OPSEC Bible posts (MkDocs Material markdown) to HTML for the Library reader.
// Every piece of text is escaped before any tag is added, so raw HTML in a post shows as text and can never run.
// Links: another post becomes data-op="<section>/<path>" (opened in the reader), a web address becomes data-ext="<url>"
// (opened in Moundshroud's Browser tab), an onion address is shown as text with a copy button (data-copy), and any other
// scheme (javascript:, data:, file:) keeps only its words. Pictures resolve against the post's folder under /opsec-bible/.
const P = require('path').posix;

const SECTIONS = ['opsec', 'productivity'];
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const unesc = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const slug = s => String(s).toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

/* YAML front matter: key: value lines and "key:" followed by "- item" lines */
function parse(text) {
  let s = String(text == null ? '' : text).replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const meta = { title: '', author: '', date: '', tags: [] };
  const m = /^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(s);
  if (m) {
    s = s.slice(m[0].length);
    let list = null;
    for (const ln of m[1].split('\n')) {
      const item = /^\s+-\s+(.*)$/.exec(ln), kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(ln);
      if (item && list) list.push(item[1].trim().replace(/^["']|["']$/g, ''));
      else if (kv) {
        const k = kv[1], v = kv[2].trim().replace(/^["']|["']$/g, '');
        list = null;
        if (k === 'tags') { if (v) meta.tags = v.replace(/^\[|\]$/g, '').split(',').map(x => x.trim()).filter(Boolean); else list = meta.tags; }
        else if (k === 'title' || k === 'author' || k === 'date') meta[k] = v;
      }
    }
  }
  if (!meta.title) { const h = /^#\s+(.+)$/m.exec(s); if (h) meta.title = h[1].replace(/[*_`]/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim(); }
  return { meta, body: s };
}

/* where a link or picture in a post points */
function target(raw, ctx) {
  const u = unesc(raw).trim();
  if (!u || u[0] === '#') return { kind: 'none' };
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) {
    let url; try { url = new URL(u); } catch (e) { return { kind: 'none' }; }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return { kind: 'none' };
    return /\.onion$/i.test(url.hostname) ? { kind: 'onion', url: u } : { kind: 'ext', url: u };
  }
  const clean = u.replace(/[?#].*$/, '');
  if (!clean) return { kind: 'none' };
  let full = clean[0] === '/' ? P.normalize(clean.slice(1)) : P.normalize(P.join(ctx.section, P.dirname(ctx.path || 'x'), clean));
  if (full.startsWith('..') || P.isAbsolute(full)) return { kind: 'none' };
  const sec = full.split('/')[0];
  if (!SECTIONS.includes(sec)) return { kind: 'none' };
  if (/\.(png|jpe?g|gif|webp|avif|svg|bmp)$/i.test(full)) return { kind: 'file', src: '/opsec-bible/' + full };
  if (/\.md$/i.test(full)) return { kind: 'post', path: full };
  if (/(^|\/)index\.html?$/i.test(full)) return { kind: 'post', path: full.replace(/index\.html?$/i, 'index.md') };
  if (/\.html?$/i.test(full)) return { kind: 'post', path: full.replace(/\.html?$/i, '/index.md') };
  if (!/\.[a-z0-9]{1,5}$/i.test(full)) return { kind: 'post', path: full.replace(/\/?$/, '/index.md') };
  return { kind: 'file', src: '/opsec-bible/' + full };
}

const onionHtml = (label, url) => '<span class="op-onion">' + esc(label) + '</span> <button class="op-copy" data-copy="' + esc(url) + '" title="Copy the address">Copy</button>';

function inline(src, ctx) {
  const toks = [], put = h => '\u0000' + (toks.push(h) - 1) + '\u0000';
  let s = String(src);
  s = s.replace(/`([^`]+)`/g, (m, c) => put('<code>' + esc(c) + '</code>'));
  s = s.replace(/<(https?:\/\/[^>\s]+)>/g, (m, u) => u);
  s = s.replace(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g, (m, alt, u) => {
    const t = target(u, ctx);
    if (t.kind === 'file') return put('<img src="' + esc(t.src) + '" alt="' + esc(alt) + '" loading="lazy">');
    return put(esc(alt));
  });
  s = s.replace(/\[([^\]]+)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g, (m, label, u) => {
    const t = target(u, ctx), text = emph(esc(label));
    if (t.kind === 'post') return put('<a href="#" data-op="' + esc(t.path) + '">' + text + '</a>');
    if (t.kind === 'ext') return put('<a href="#" data-ext="' + esc(t.url) + '">' + text + '</a>');
    if (t.kind === 'onion') return put(onionHtml(unesc(label), t.url));
    if (t.kind === 'file') return put('<a href="#" data-file="' + esc(t.src) + '">' + text + '</a>');
    return put(text);
  });
  s = s.replace(/\bhttps?:\/\/[^\s<>()"'\u0000]+/g, m => {
    const url = m.replace(/[.,;:!?]+$/, ''), rest = m.slice(url.length), t = target(url, ctx);
    if (t.kind === 'onion') return put(onionHtml(url, url)) + rest;
    if (t.kind === 'ext') return put('<a href="#" data-ext="' + esc(url) + '">' + esc(url) + '</a>') + rest;
    return m;
  });
  s = emph(esc(s));
  /* the few plain tags posts use inline; attributes are dropped, so nothing can carry a script */
  s = s.replace(/&lt;(\/?)(mark|b|strong|i|em|u|ins|del|sub|sup|kbd|small)(?:\s(?:(?!&gt;).)*)?&gt;/gi, (m, sl, t) => '<' + sl + t.toLowerCase() + '>').replace(/&lt;\/?br\s*\/?&gt;/gi, '<br>');
  /* render() strips every NUL from a post first, so only placeholders made here can be expanded; an unknown one becomes nothing */
  for (let i = 0; i < 4 && /\u0000\d+\u0000/.test(s); i++) s = s.replace(/\u0000(\d+)\u0000/g, (m, n) => toks[+n] != null ? toks[+n] : '');
  s = s.replace(/\u0000/g, '');
  return s;
}
function emph(s) {
  return s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>').replace(/__(?=\S)([\s\S]*?\S)__/g, '<strong>$1</strong>')
    .replace(/(^|[^\w*])\*(?=\S)([^*]*?\S)\*(?!\w)/g, '$1<em>$2</em>').replace(/(^|[^\w])_(?=\S)([^_]*?\S)_(?!\w)/g, '$1<em>$2</em>')
    .replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>');
}

const isTableSep = l => /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)+\|?\s*$/.test(l) || /^\s*\|\s*:?-{1,}:?\s*\|\s*$/.test(l);
const cells = l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
const LIST = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;

function blocks(lines, ctx) {
  let html = '', para = [], openDetails = 0;
  const flush = () => { if (para.length) { html += '<p>' + inline(para.join(' '), ctx) + '</p>'; para = []; } };
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    let m;
    if ((m = /^(\s*)(```+|~~~+)\s*([\w+#.-]*)/.exec(ln))) {
      flush(); const fence = m[2], ind = m[1].length, code = [];
      for (i++; i < lines.length && !lines[i].trim().startsWith(fence); i++) code.push(lines[i].slice(Math.min(ind, lines[i].length - lines[i].trimStart().length)));
      html += '<pre><code' + (m[3] ? ' class="language-' + esc(m[3]) + '"' : '') + '>' + esc(code.join('\n')) + '</code></pre>';
      continue;
    }
    if (!ln.trim()) { flush(); continue; }
    if (!para.length && /^( {4}|\t)/.test(ln)) {   /* lines indented four spaces are a code block */
      const code = [];
      for (; i < lines.length; i++) {
        const l = lines[i];
        if (/^( {4}|\t)/.test(l)) code.push(l.replace(/^( {4}|\t)/, ''));
        else if (!l.trim() && i + 1 < lines.length && /^( {4}|\t)/.test(lines[i + 1])) code.push('');
        else break;
      }
      i--;
      html += '<pre><code>' + esc(code.join('\n')) + '</code></pre>'; continue;
    }
    /* block HTML in posts: folding sections, wrapper divs and videos (shown as a link to the file) */
    if (/^\s*<details(\s[^>]*)?>\s*$/i.test(ln)) { flush(); html += '<details>'; openDetails++; continue; }
    if (/^\s*<\/details>\s*$/i.test(ln)) { flush(); if (openDetails) { html += '</details>'; openDetails--; } continue; }
    if ((m = /^\s*<summary(?:\s[^>]*)?>(.*?)<\/summary>\s*$/i.exec(ln))) { flush(); html += '<summary>' + inline(m[1], ctx) + '</summary>'; continue; }
    if (/^\s*<\/?div(\s[^>]*)?>\s*$/i.test(ln)) { flush(); continue; }
    if (/^\s*<video\b/i.test(ln)) {
      flush(); let tagText = '';
      for (let k = 0; i < lines.length && k < 12; i++, k++) { tagText += lines[i] + '\n'; if (/<\/video>/i.test(lines[i])) break; }
      for (const s of tagText.matchAll(/\bsrc\s*=\s*["']([^"']+)["']/gi)) {
        const t = target(s[1], ctx);
        if (t.kind === 'file') html += '<p><a href="#" data-file="' + esc(t.src) + '">▶ Video: ' + esc(s[1].split('/').pop()) + '</a></p>';
      }
      continue;
    }
    if ((m = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(ln)) || (m = /^\s*<h([1-6])(?:\s[^>]*)?>(.*?)<\/h\1>\s*$/i.exec(ln))) {
      flush(); const n = Math.min(/^\d$/.test(m[1]) ? +m[1] : m[1].length, 4), h = inline(m[2], ctx);
      html += '<h' + n + ' id="' + slug(h) + '">' + h + '</h' + n + '>'; continue;
    }
    if (/^\s{0,3}([*_-])(\s*\1){2,}\s*$/.test(ln)) { flush(); html += '<hr>'; continue; }
    if ((m = /^(!!!|\?\?\?\+?)\s*([\w-]+)?(?:\s+"([^"]*)")?\s*$/.exec(ln))) {
      flush(); const type = (m[2] || 'note').toLowerCase(), body = [];
      for (i++; i < lines.length; i++) {
        const l = lines[i];
        if (/^(\t| {4})/.test(l)) body.push(l.replace(/^(\t| {4})/, ''));
        else if (!l.trim() && i + 1 < lines.length && /^(\t| {4})/.test(lines[i + 1])) body.push('');
        else break;
      }
      i--;
      const title = m[3] != null ? m[3] : type[0].toUpperCase() + type.slice(1);
      html += '<div class="op-adm ' + esc(type.replace(/[^a-z0-9-]/g, '')) + '">' + (title ? '<div class="op-adm-t">' + inline(title, ctx) + '</div>' : '') + blocks(body, ctx) + '</div>';
      continue;
    }
    if (ln.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      flush(); const head = cells(ln); let rows = '';
      for (i += 2; i < lines.length && lines[i].includes('|') && lines[i].trim(); i++) rows += '<tr>' + cells(lines[i]).map(c => '<td>' + inline(c, ctx) + '</td>').join('') + '</tr>';
      i--;
      html += '<div class="op-tw"><table><thead><tr>' + head.map(c => '<th>' + inline(c, ctx) + '</th>').join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div>';
      continue;
    }
    if (/^\s{0,3}>/.test(ln)) {
      flush(); const q = [];
      for (; i < lines.length && /^\s{0,3}>/.test(lines[i]); i++) q.push(lines[i].replace(/^\s{0,3}>\s?/, ''));
      i--;
      html += '<blockquote>' + blocks(q, ctx) + '</blockquote>'; continue;
    }
    if ((m = LIST.exec(ln))) {
      flush(); const base = m[1].length, ordered = /\d/.test(m[2]), items = [];
      for (; i < lines.length; i++) {
        const l = lines[i], lm = LIST.exec(l);
        if (lm && lm[1].length <= base + 1) items.push({ text: [lm[3]], sub: [] });
        else if (lm && items.length) items[items.length - 1].sub.push(l.slice(Math.min(base + 2, lm[1].length)));
        else if (l.trim() && /^\s+/.test(l) && items.length) { const it = items[items.length - 1]; (it.sub.length ? it.sub : it.text).push(l.trim()); }
        else if (!l.trim() && i + 1 < lines.length && (LIST.exec(lines[i + 1]) || /^\s{2,}\S/.test(lines[i + 1])) && items.length) continue;
        else break;
      }
      i--;
      const tag = ordered ? 'ol' : 'ul';
      html += '<' + tag + '>' + items.map(it => '<li>' + inline(it.text.join(' '), ctx) + (it.sub.length ? blocks(it.sub, ctx) : '') + '</li>').join('') + '</' + tag + '>';
      continue;
    }
    para.push(ln.trim());
  }
  flush();
  return html + '</details>'.repeat(openDetails);
}

function render(text, ctx) {
  const c = { section: (ctx && ctx.section) || 'opsec', path: (ctx && ctx.path) || 'index.md' };
  /* NUL marks the renderer's own placeholders: one inside a post could move earlier markup into an attribute */
  const { meta, body } = parse(String(text == null ? '' : text).replace(/\u0000/g, ''));
  const html = blocks(body.split('\n'), c);
  const plain = unesc(html.replace(/<button[^>]*>[^<]*<\/button>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  return { meta, html, text: plain };
}

module.exports = { parse, render, target, SECTIONS };
