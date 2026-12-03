// Only use the reasoning text a model endpoint returns as a visible response field.
function textOf(part) {
  return [part?.thinking, part?.reasoning_content, part?.reasoning].find(value => typeof value === 'string' && value) || '';
}

function claudeSummary(model) {
  if (/^claude-(?:(?:opus|sonnet)-(?:[5-9](?:-|$)|4-[6-9](?:-|$))|fable-[5-9](?:-|$)|mythos(?:-|$))/i.test(model)) {
    return { type: 'adaptive', display: 'summarized' };
  }
}

module.exports = { textOf, claudeSummary };
