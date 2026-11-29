(() => {
  const key = 'moundshroud-coding-missions';
  const catalog = { byLang: id => EditionCodingCatalog.find(course => course.id === id)?.cards || [] };
  const directory = document.querySelector('#coding-catalog'), player = document.querySelector('#coding-player');
  const search = document.querySelector('#coding-search'), list = document.querySelector('#coding-courses');
  let progress = {};
  try { progress = JSON.parse(localStorage.getItem(key)) || {}; } catch {}
  if (typeof progress !== 'object' || Array.isArray(progress)) progress = {};

  function showCatalog() {
    player.hidden = true;
    directory.hidden = false;
    renderCatalog();
    search.focus();
  }

  function showFirstSteps(course) {
    CodeFirstSteps.mount(player, {
      course, catalog,
      read: () => progress[course.id]?.firstStep,
      write: firstStep => writeProgress(course.id, { firstStep }),
      back: () => openCourse(course), backLabel: 'Missions',
      done: () => openCourse(course), nextLabel: 'Open coding missions'
    })?.focus();
  }

  function writeProgress(id, data) {
    progress[id] = { ...progress[id], ...data };
    try { localStorage.setItem(key, JSON.stringify(progress)); } catch {}
  }

  function showUnit(course, unit) {
    CodeFirstSteps.mount(player, {
      course, examples: unit.examples, unitLabel: 'Unit ' + unit.n + ' · ' + unit.title,
      read: () => progress[course.id]?.unitSteps?.[unit.id],
      write: index => writeProgress(course.id, { unitSteps: { ...progress[course.id]?.unitSteps, [unit.id]: index } }),
      back: () => showUnits(course), backLabel: 'All units',
      done: () => showUnits(course), nextLabel: 'Return to all units'
    })?.focus();
  }

  function showUnits(course) {
    player.classList.remove('cl-mission-player');
    player.onclick = null;
    player.onkeydown = null;
    const back = document.createElement('button');
    back.type = 'button';
    back.textContent = '← ' + course.n;
    back.onclick = () => openCourse(course);
    const heading = document.createElement('h2');
    heading.tabIndex = -1;
    heading.textContent = 'First steps by unit';
    const choices = document.createElement('div');
    choices.className = 'coding-unit-list';
    for (const unit of course.units) {
      const button = document.createElement('button');
      button.type = 'button';
      const index = progress[course.id]?.unitSteps?.[unit.id] || 0;
      const status = index >= unit.examples.length ? ' · Review' : index > 0 ? ' · Continue' : '';
      button.textContent = 'Unit ' + unit.n + ' · ' + unit.title + status;
      button.onclick = () => showUnit(course, unit);
      choices.append(button);
    }
    player.replaceChildren(back, heading, choices);
    heading.focus();
  }

  function openCourse(course) {
    directory.hidden = true;
    player.hidden = false;
    const mounted = CodeMissionPlayer.mount(player, {
      course, catalog,
      read: id => progress[id],
      write: writeProgress,
      back: showCatalog, backLabel: 'All languages',
      firstSteps: () => showFirstSteps(course),
      unitSteps: course.units?.length ? () => showUnits(course) : null
    });
    mounted.focus();
  }

  function renderCatalog() {
    const query = search.value.trim().toLowerCase();
    const fragment = document.createDocumentFragment();
    for (const course of EditionCodingCatalog) {
      if (!course.n.toLowerCase().includes(query) && !course.id.includes(query)) continue;
      const button = document.createElement('button');
      const saved = progress[course.id];
      const active = saved?.run?.index < saved?.run?.ids?.length;
      const medal = CodeMissions.medal(Math.max(saved?.best || 0, saved?.hardBest || 0));
      button.type = 'button';
      button.textContent = course.ic + ' ' + course.n + (active ? ' · Resume' : medal ? ' · ' + medal : '');
      button.addEventListener('click', () => openCourse(course));
      fragment.append(button);
    }
    list.replaceChildren(fragment);
    if (!list.children.length) list.textContent = 'No matching languages.';
  }

  search.addEventListener('input', renderCatalog);
  renderCatalog();
})();
