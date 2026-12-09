// Rank query fragments in local search results and build short excerpts around the match.
const normalize = value => String(value || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

function matcher(query) {
  const phrase = normalize(query).trim().replace(/\s+/g, ' ');
  const terms = [...new Set(phrase.match(/[\p{L}\p{N}]+/gu) || [])].slice(0, 10);
  return value => {
    const text = normalize(value).replace(/\s+/g, ' ');
    if (!terms.length || !terms.every(term => text.includes(term))) return 0;
    if (text === phrase) return 9;
    if (text.startsWith(phrase)) return 7;
    return text.includes(phrase) ? 5 : 3;
  };
}

function excerpt(value, query) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  const folded = text.toLowerCase();
  const phrase = String(query || '').toLowerCase().trim().replace(/\s+/g, ' ');
  const term = (phrase.match(/[\p{L}\p{N}]+/gu) || []).find(word => folded.includes(word));
  const exact = folded.indexOf(phrase);
  const at = exact >= 0 ? exact : term ? folded.indexOf(term) : 0;
  const start = Math.max(0, at - 34), end = Math.min(text.length, start + 165);
  return (start ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
}

module.exports = { matcher, excerpt };
