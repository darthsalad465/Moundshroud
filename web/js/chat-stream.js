/* Reads Moundshroud chat replies from local engines and hosted providers. */
((root) => {
  function errorText(error, fallback) {
    if (typeof error === 'string' && error.trim()) return error;
    return typeof error?.message === 'string' && error.message.trim() ? error.message : fallback;
  }

  function asChatFrame(frame) {
    const choice = frame.choices?.[0];
    if (!choice) return frame;
    return {
      ...frame,
      message: frame.message || choice.delta || choice.message,
      done: Boolean(choice.finish_reason),
      done_reason: choice.finish_reason || undefined,
    };
  }

  async function read(response, onFrame, { requireDone } = {}) {
    if (!response.ok) {
      const failure = await response.json().catch(() => null);
      throw new Error(errorText(failure?.error, 'The model request failed (HTTP ' + response.status + ').'));
    }
    if (!response.body) throw new Error('The model returned no response stream.');
    const type = response.headers.get('content-type') || '';
    const expectsEnd = requireDone ?? /^(?:application\/(?:x-)?ndjson|text\/event-stream)(?:;|$)/i.test(type);

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '', data = [], received = false, complete = false;
    function frame(raw) {
      if (!raw) return;
      if (raw === '[DONE]') {
        received = complete = true;
        return;
      }
      let event;
      try { event = JSON.parse(raw); } catch {
        throw new Error('The model sent an invalid response.');
      }
      if (!event || typeof event !== 'object' || Array.isArray(event)) throw new Error('The model sent an invalid response.');
      if (event.error) throw new Error(errorText(event.error, 'The model could not finish the request.'));
      const chunk = asChatFrame(event);
      received = true;
      complete ||= chunk.done === true;
      onFrame(chunk);
    }
    function flushEvent() {
      if (data.length === 0) return;
      frame(data.join('\n').trim());
      data = [];
    }
    function line(raw) {
      const text = raw.trim();
      if (!text) flushEvent();
      else if (text.startsWith('data:')) data.push(text.slice(5).trimStart());
      else if (!/^(?:[:]|event:|id:|retry:)/.test(text)) {
        flushEvent();
        frame(text);
      }
    }
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = (buffer + decoder.decode(value, { stream: true })).split('\n');
        buffer = lines.pop();
        lines.forEach(line);
      }
      line(buffer + decoder.decode());
      flushEvent();
      if (!received) throw new Error('The model returned no response.');
      if (expectsEnd && !complete) throw new Error('The model connection closed before the answer finished.');
    } catch (error) {
      await reader.cancel().catch(() => {});
      throw error;
    } finally {
      reader.releaseLock();
    }
  }

  async function text(response, onText, options) {
    let result = '';
    await read(response, chunk => {
      const content = chunk.message?.content;
      if (typeof content === 'string' && content) {
        result += content;
        onText?.(result);
      }
    }, options);
    return result;
  }

  if (typeof module === 'object' && module.exports) module.exports = { read, text };
  else root.MoundChatStream = { read, text };
})(globalThis);
