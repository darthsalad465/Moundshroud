/* Paint the seed and difficulty controls for the selected sandbox. */
const MoundShellSandboxControls = {
  render(bar, { available, seed, difficulty, rolled }) {
    function show(selector, visible, display = '') {
      const element = bar.querySelector(selector);
      if (element) {
        element.hidden = !visible;
        element.style.display = visible ? display : 'none';
      }
      return element;
    }
    const select = show('#aeshelldiff', available);
    if (select && available) select.value = difficulty || 'normal';
    const showRolled = available && difficulty === 'random' && !!rolled;
    const badge = show('#aeshelldiffbadge', showRolled, 'inline-flex');
    if (badge && showRolled) badge.textContent = '→ ' + rolled.icon + ' ' + rolled.name;
    const seedLabel = show('#aeshellseed', available);
    if (seedLabel) seedLabel.textContent = 'Seed #' + (seed || 0);
    show('#aeshellscramble', available);
    show('.aeshell-seed-entry', available, 'inline-flex');
  }
};
