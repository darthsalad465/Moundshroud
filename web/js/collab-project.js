'use strict';

// Validates, compares, and serializes the shared workspace's files.
const CollabProject = (() => {
  const encoder = new TextEncoder();
  const size = value => encoder.encode(JSON.stringify(value)).length;
  const validName = name => typeof name === 'string' && name.length <= 120 &&
    name.split('/').every(part => /^[A-Za-z0-9_.-]+$/.test(part) && part !== '.' && part !== '..');
  const validText = text => typeof text === 'string' && text.length <= 60_000 && !text.includes('\0') && size(text) <= 60_000;
  const textLimit = 'Each file can hold up to 60 KB of encoded text.';

  function read(files) {
    if (!Array.isArray(files) || !files.length || files.length > 24) throw new Error('A workspace needs between one and 24 text files.');
    const names = new Set();
    const normalized = files.map(file => {
      if (!validName(file?.name) || !validText(file.text) || names.has(file.name.toLowerCase())) {
        throw new Error('The workspace contains an invalid or duplicate text file.');
      }
      names.add(file.name.toLowerCase());
      return { name: file.name, text: file.text };
    });
    if (size(normalized) > 300_000) throw new Error('The workspace can hold up to 300 KB of encoded text.');
    return normalized;
  }

  function change(base, target) {
    let start = 0, end = base.length, tail = target.length;
    while (start < end && start < tail && base[start] === target[start]) start++;
    while (end > start && tail > start && base[end - 1] === target[tail - 1]) { end--; tail--; }
    return { start, end, text: target.slice(start, tail) };
  }

  function merge(base, current, draft) {
    if (current === base || current === draft) return draft;
    if (draft === base) return current;
    const [first, second] = [change(base, current), change(base, draft)].sort((a, b) => a.start - b.start);
    if (first.end > second.start || first.start === second.start) return null;
    return base.slice(0, first.start) + first.text + base.slice(first.end, second.start) + second.text + base.slice(second.end);
  }

  function update(files, name, draft, base) {
    if (!validName(name) || !validText(draft) || !validText(base)) throw new Error(textLimit);
    const file = files.find(item => item.name === name);
    if (!file) throw new Error('That file is no longer in the workspace.');
    const text = merge(base, file.text, draft);
    if (text === null) return { conflict: true, text: file.text };
    const updated = read(files.map(item => item === file ? { name, text } : item));
    return { files: updated, text };
  }

  return { read, merge, update, validName, validText, textLimit };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = CollabProject;
