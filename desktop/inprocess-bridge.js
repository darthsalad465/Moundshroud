// Adapts Electron's Web requests and responses to the Node handlers without opening a socket.
const { Readable, Writable } = require('node:stream');

const NO_BODY_STATUS = new Set([204, 205, 304]);
const HOP_BY_HOP = new Set(['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailer', 'transfer-encoding', 'upgrade']);

function makeReq(webRequest) {
  const url = new URL(webRequest.url);
  const headers = Object.create(null);
  for (const [name, value] of webRequest.headers) {
    if (name !== 'accept-encoding') headers[name] = value;
  }
  headers.host = url.host.toLowerCase();

  const body = webRequest.body;
  let reader, consumed = false;
  const req = new Readable({
    read() {
      if (!body) return this.push(null);
      try { reader ||= body.getReader(); } catch (error) { return this.destroy(error); }
      reader.read().then(({ done, value }) => {
        if (this.destroyed) return;
        if (done) {
          consumed = true;
          reader.releaseLock();
          reader = undefined;
          this.push(null);
        } else this.push(Buffer.from(value));
      }, error => this.destroy(error));
    },
    destroy(error, callback) {
      if (reader) {
        const upload = reader;
        reader = undefined;
        upload.cancel(error).catch(() => {}).finally(() => upload.releaseLock());
      } else if (body && !consumed && !body.locked) {
        body.cancel(error).catch(() => {});
      }
      callback(error);
    },
  });

  req.method = webRequest.method.toUpperCase();
  req.url = url.pathname + url.search;
  req.headers = headers;
  req.httpVersion = '1.1';
  req.socket = { remoteAddress: '127.0.0.1', encrypted: true };
  req.connection = req.socket;
  // A handler that ignores the upload must not turn cancellation into a process error.
  req.on('error', () => {});
  return req;
}

function dispatchToHandler(handler, webRequest) {
  return new Promise(resolve => {
    const req = makeReq(webRequest);
    const signal = webRequest.signal;
    const headers = new Map();
    let controller, responded = false, streamEnded = false;
    const stream = new ReadableStream({
      start(target) { controller = target; },
      cancel(reason) {
        streamEnded = true;
        cancelRequest(reason);
      },
    });

    function endStream(error) {
      if (streamEnded) return;
      streamEnded = true;
      if (error) controller.error(error);
      else controller.close();
    }

    function respond(response) {
      responded = true;
      resolve(response);
    }

    function flushHeaders() {
      if (responded) return;
      const status = res.statusCode;
      const noBody = NO_BODY_STATUS.has(status) || req.method === 'HEAD';
      const output = new Headers();
      for (const [name, value] of headers) {
        if (HOP_BY_HOP.has(name) || value == null) continue;
        if (Array.isArray(value)) value.forEach(item => output.append(name, String(item)));
        else output.set(name, String(value));
      }
      const response = new Response(noBody ? null : stream, { status, headers: output });
      res.headersSent = true;
      if (noBody) endStream();
      respond(response);
    }

    function cancelRequest(reason) {
      const error = reason instanceof Error ? reason : new DOMException('The request was cancelled.', 'AbortError');
      if (!responded) {
        endStream();
        respond(new Response(null, { status: 499 }));
      } else endStream(error);
      if (!req.destroyed) req.destroy(error);
      if (!res.destroyed) res.destroy(error);
    }

    const onAbort = () => cancelRequest(signal.reason);
    const res = new Writable({
      write(chunk, _encoding, callback) {
        try {
          flushHeaders();
          if (!streamEnded && chunk.length) controller.enqueue(new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength));
          callback();
        } catch (error) { callback(error); }
      },
      final(callback) {
        try {
          flushHeaders();
          endStream();
          callback();
        } catch (error) { callback(error); }
      },
      destroy(error, callback) {
        signal.removeEventListener('abort', onAbort);
        if (!req.destroyed) req.destroy(error || undefined);
        const failure = error || new Error('The backend closed the response early.');
        if (!responded) {
          endStream();
          respond(Response.json({ error: failure.message }, { status: 500 }));
        } else if (!streamEnded) endStream(failure);
        callback(error);
      },
    });
    res.on('error', () => {});
    res.statusCode = 200;
    res.headersSent = false;
    res.setHeader = (name, value) => { headers.set(String(name).toLowerCase(), value); return res; };
    res.getHeader = name => headers.get(String(name).toLowerCase());
    res.hasHeader = name => headers.has(String(name).toLowerCase());
    res.removeHeader = name => { headers.delete(String(name).toLowerCase()); };
    res.getHeaders = () => Object.fromEntries(headers);
    res.writeHead = (status, messageOrHeaders, maybeHeaders) => {
      res.statusCode = Number(status) || 200;
      const extra = messageOrHeaders && typeof messageOrHeaders === 'object' ? messageOrHeaders : maybeHeaders;
      if (extra) for (const [name, value] of Object.entries(extra)) res.setHeader(name, value);
      flushHeaders();
      return res;
    };
    res.flushHeaders = flushHeaders;

    function fail(reason) {
      res.destroy(reason instanceof Error ? reason : new Error(String(reason)));
    }

    if (signal.aborted) return onAbort();
    signal.addEventListener('abort', onAbort, { once: true });
    try {
      Promise.resolve(handler(req, res)).catch(fail);
    } catch (error) {
      fail(error);
    }
  });
}

module.exports = { dispatchToHandler };
