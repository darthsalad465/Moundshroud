// Chess headlines for the Home page: reads public RSS/Atom feeds, keeps the last result in data\news.json so it still shows when offline.
// Change the feeds in FEEDS (or set CHESSAPP_FEEDS=url1,url2). Nothing is sent anywhere; the server only downloads the feeds.
'use strict';
const https = require('https'), http = require('http'), fs = require('fs'), path = require('path');
const FEEDS = (process.env.CHESSAPP_FEEDS ? process.env.CHESSAPP_FEEDS.split(',') : ['https://lichess.org/blog.atom', 'https://www.chess.com/rss/news']).map(s => s.trim()).filter(Boolean);
const FILE = path.join(process.env.CHESSAPP_DATA || path.join(__dirname, '..', 'data'), 'news.json'), TTL = 30 * 60 * 1000;
let mem = null;

const get = (url, depth = 0) => new Promise((ok, no) => {
  const lib = url.startsWith('https') ? https : http;
  const r = lib.get(url, { headers: { 'User-Agent': 'ChessApp/1.0 (personal)', Accept: 'application/atom+xml, application/rss+xml, text/xml' }, timeout: 8000 }, res => {
    if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && depth < 3) { res.resume(); return get(new URL(res.headers.location, url).href, depth + 1).then(ok, no); }
    if (res.statusCode !== 200) { res.resume(); return no(new Error('HTTP ' + res.statusCode)); }
    let t = ''; res.setEncoding('utf8'); res.on('data', c => { t += c; if (t.length > 2e6) r.destroy(); }); res.on('end', () => ok(t));
  });
  r.on('timeout', () => r.destroy(new Error('timeout'))); r.on('error', no);
});
const un = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const tag = (x, n) => { const m = new RegExp('<' + n + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + n + '>', 'i').exec(x); return m ? m[1] : ''; };
function parse(xml, src) {
  const out = [], items = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || [];
  for (const it of items.slice(0, 12)) {
    const title = un(tag(it, 'title')); let link = un(tag(it, 'link'));
    if (!link) { const m = /<link[^>]*href="([^"]+)"/i.exec(it); link = m ? m[1] : ''; }
    const m2 = /<link[^>]*rel="alternate"[^>]*href="([^"]+)"/i.exec(it); if (m2) link = m2[1];
    const date = un(tag(it, 'pubDate') || tag(it, 'published') || tag(it, 'updated')), d = Date.parse(date);
    if (title && /^https?:\/\//.test(link)) out.push({ title, link, src, ts: isNaN(d) ? 0 : d, blurb: un(tag(it, 'description') || tag(it, 'summary')).slice(0, 240) });
  }
  return out;
}
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };

async function news(force) {
  if (!force && mem && Date.now() - mem.at < TTL) return mem;
  const got = await Promise.all(FEEDS.map(u => get(u).then(x => parse(x, host(u))).catch(() => [])));
  const items = [].concat(...got).sort((a, b) => b.ts - a.ts).slice(0, 20);
  if (items.length) { mem = { at: Date.now(), items, cached: false }; try { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(mem)); } catch (e) { } return mem; }
  if (!mem) { try { mem = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { } }
  return mem ? Object.assign({}, mem, { cached: true }) : { at: 0, items: [], cached: true, failed: true };
}
module.exports = { news, parse };
