// Tracks requests for one Electron backend process and settles them on completion, failure, or cancellation.
const NO_BODY = new Set([204, 205, 304]);
const abortError = () => new DOMException('The request was cancelled.', 'AbortError');

function createWorkerRequests(post) {
  const pending = new Map();
  let sequence = 0, stopped = false;

  function finish(id, { response, error, cancelled = false } = {}) {
    const entry = pending.get(id);
    if (!entry) return;
    pending.delete(id);
    entry.signal.removeEventListener('abort', entry.onAbort);
    entry.upload?.cancel(error).catch(() => {});
    if (!entry.settled) {
      entry.resolve(response || Response.json({ error: error?.message || 'The desktop backend did not respond.' }, { status: 502 }));
    } else if (!cancelled) {
      if (error) entry.controller.error(error);
      else entry.controller.close();
    }
    return entry;
  }

  function cancel(id, consumed = false) {
    const error = abortError();
    const entry = finish(id, { response: new Response(null, { status: 499 }), error, cancelled: consumed });
    if (entry?.posted) {
      try { post({ type: 'abort', id }); } catch { /* The worker has already exited. */ }
    }
  }

  async function send(id, target, request, entry) {
    try {
      let body;
      if (request.body) {
        const reader = request.body.getReader(), chunks = [];
        entry.upload = reader;
        let size = 0;
        try {
          for (;;) {
            const { value, done } = await reader.read();
            if (done || !pending.has(id)) break;
            chunks.push(value);
            size += value.byteLength;
          }
        } finally {
          entry.upload = null;
          reader.releaseLock();
        }
        if (size && pending.has(id)) {
          body = new Uint8Array(size);
          let offset = 0;
          for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
        }
      }
      if (!pending.has(id)) return;
      const headers = Object.fromEntries(request.headers);
      delete headers['accept-encoding'];
      entry.posted = true;
      post({ type: 'req', id, target, method: request.method, url: request.url, headers, body });
    } catch (error) {
      finish(id, { response: Response.json({ error: error.message }, { status: entry.posted ? 503 : 400 }) });
    }
  }

  function forward(target, request) {
    if (request.signal.aborted) return Promise.resolve(new Response(null, { status: 499 }));
    if (stopped) return Promise.resolve(Response.json({ error: 'The desktop backend stopped.' }, { status: 503 }));
    const id = ++sequence;
    return new Promise(resolve => {
      const onAbort = () => cancel(id);
      const entry = { resolve, signal: request.signal, onAbort, method: request.method };
      pending.set(id, entry);
      entry.signal.addEventListener('abort', onAbort, { once: true });
      send(id, target, request, entry);
    });
  }

  function receive(message) {
    const id = message?.id;
    const entry = pending.get(id);
    if (!entry) return;
    if (message.type === 'error') {
      const error = new Error(message.error || 'The desktop backend failed.');
      finish(id, { response: Response.json({ error: error.message }, { status: 500 }), error });
      return;
    }
    try {
      if (message.type === 'head' && !entry.settled) {
        const status = message.status, headers = new Headers(message.headers);
        if (NO_BODY.has(status) || entry.method === 'HEAD') {
          finish(id, { response: new Response(null, { status, headers }) });
        } else {
          const stream = new ReadableStream({
            start(controller) { entry.controller = controller; },
            cancel() { cancel(id, true); },
          });
          const response = new Response(stream, { status, headers });
          entry.settled = true;
          entry.resolve(response);
        }
      } else if (message.type === 'chunk' && entry.settled) {
        entry.controller.enqueue(message.chunk instanceof Uint8Array ? message.chunk : new Uint8Array(message.chunk));
      } else if (message.type === 'end' && entry.settled) {
        finish(id);
      } else {
        finish(id, { error: new Error('The desktop backend sent an incomplete response.') });
      }
    } catch (error) {
      finish(id, { error });
    }
  }

  function stop() {
    stopped = true;
    const message = 'The desktop backend stopped.';
    for (const id of pending.keys()) finish(id, { error: new Error(message), response: Response.json({ error: message }, { status: 503 }) });
  }

  return { forward, receive, stop };
}

module.exports = { createWorkerRequests };
