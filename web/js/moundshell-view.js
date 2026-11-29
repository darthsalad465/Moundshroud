/* Presentation for the terminal shared by its scopes. */
const MoundShellView = {
  transcript(out, lines, userColor, escape) {
    const text = lines.map(line => line.t).join('\n');
    // Replacing identical output would drop a selection the user was copying.
    if (out.dataset.text === text) return;
    out.innerHTML = lines.map(line => '<span style="color:' +
      (line.k === 'cmd' ? userColor : line.k === 'dim' ? '#8593a3' : '#cfe9d6') + '">' +
      escape(line.t) + '</span>').join('\n');
    out.dataset.text = text;
    out.scrollTop = out.scrollHeight;
  },

  shellSelect(select, shells, active, scope, escape) {
    const choices = shells.slice().sort((a, b) => a.id === 'all' ? -1 : b.id === 'all' ? 1 : 0);
    const current = choices.some(shell => shell.id === active) ? active : choices[0]?.id || 'bash';
    select.innerHTML = choices.map(shell => {
      const label = (shell.icon ? shell.icon + ' ' : '') + shell.name +
        (scope === 'pc' && shell.available === false ? ' (not installed)' : '');
      return '<option value="' + escape(shell.id) + '"' + (shell.id === current ? ' selected' : '') +
        '>' + escape(label) + '</option>';
    }).join('');
    select.value = current;
    return current;
  },

  theme(panel, selected) {
    for (const theme of ['amber', 'crimson', 'matrix', 'cyberpunk', 'void', 'solar', 'ice']) {
      const name = 'ms-theme-' + theme;
      panel.classList.toggle(name, name === selected);
    }
  }
};
