// Small shared helpers for features that talk to the local AI model: streaming a reply, and pulling JSON out of a reply.
(() => {
  const model = () => { const m = document.getElementById('model'); return m ? m.value : ''; };
  async function stream(messages, onText, signal, opts) {
    opts = opts || {};
    const r = await fetch('/api/chat', { method: 'POST', signal, body: JSON.stringify({ model: opts.model || model(), stream: true, think: false, keep_alive: '5m', options: { temperature: opts.temp == null ? .7 : opts.temp }, messages }) });
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', all = '';
    for (; ;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { const ln = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!ln) continue; try { const j = JSON.parse(ln); if (j.message && j.message.content) { all += j.message.content; if (onText) onText(all); } } catch (e) { } } }
    return all;
  }
  /* the first JSON object or array found in a model reply, or null */
  function json(text) {
    if (!text) return null; const t = String(text).replace(/```(?:json)?/gi, ''); const a = t.search(/[\[{]/); if (a < 0) return null; const open = t[a], close = open === '{' ? '}' : ']'; let depth = 0, inStr = false, esc = false;
    for (let i = a; i < t.length; i++) { const c = t[i]; if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; } if (c === '"') inStr = true; else if (c === open) depth++; else if (c === close) { depth--; if (depth === 0) { try { return JSON.parse(t.slice(a, i + 1)); } catch (e) { return null; } } } }
    return null;
  }
  const once = async (messages, opts) => stream(messages, null, null, opts);
  A.ai = { stream, json, once, model };
})();
