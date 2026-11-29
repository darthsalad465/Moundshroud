// The shared offline coding mission interface used by the full app and the Cyber edition.
const CodeMissionPlayer = (() => {
  const M = CodeMissions;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const button = (action, text, primary = false) =>
    '<button class="' + (primary ? 'pri' : 'ib') + '" type="button" data-mission="' + action + '">' + esc(text) + '</button>';
  const modeNames = { mission: 'Coding mission', hard: 'Hard mode', review: 'Review round' };
  const results = { correct: 'Got it on your own', guided: 'Correct with a clue', missed: 'Try this one again in review', skipped: 'Saved for review' };
  const solutions = ex => ex.k === 'choice' ? ex.opts[ex.a] :
    ex.k === 'blank' ? ex.ans.map(alternatives => alternatives[0]).join(' · ') : ex.ans[0];

  function snippet(code, errorLine) {
    return '<pre class="cl-mission-code"><code>' + String(code).split('\n').map((line, i) =>
      '<span' + (errorLine === i + 1 ? ' class="cl-mission-error-line"' : '') + '>' + esc(line) + '</span>').join('\n') + '</code></pre>';
  }

  function exercise(ex) {
    const code = ex.code ? snippet(ex.code, ex.line) : '';
    if (ex.k === 'choice') {
      return '<p><strong>' + esc(ex.q) + '</strong></p>' + code + '<div class="cl-mission-choices">' +
        ex.opts.map((answer, i) => '<button class="ib" type="button" data-mission="pick" data-index="' + i + '">' + esc(answer) + '</button>').join('') + '</div>';
    }
    if (ex.k === 'blank') {
      const parts = String(ex.code).split('___').map(esc);
      const blanks = parts.map((part, i) => i ?
        '<input data-mission-blank aria-label="Blank ' + i + '" data-ownkeys spellcheck="false" autocomplete="off">' + part : part);
      return '<p><strong>Fill in the code.</strong></p><pre class="cl-mission-code"><code>' + blanks.join('') + '</code></pre>' + button('check', 'Check answer', true);
    }
    const fix = ex.k === 'fix';
    const prompt = fix ? 'Repair line ' + ex.line + '.' : ex.q || 'What does this print?';
    const initial = fix ? String(ex.code).split('\n')[ex.line - 1].trim() : '';
    return '<p><strong>' + esc(prompt) + '</strong></p>' + code +
      '<div class="row"><textarea class="cl-mission-text" data-mission-text aria-label="' + (fix ? 'Corrected line' : 'Predicted output') +
      '" rows="2" data-ownkeys spellcheck="false" autocomplete="off">' + esc(initial) + '</textarea>' + button('check', 'Check answer', true) + '</div>' +
      '<div class="small mute cl-mission-shortcut">Ctrl+Enter to check</div>';
  }

  function mount(host, options) {
    const { id, n } = options.course;
    const theme = M.details(id), cards = M.deck(options.catalog, id);
    const state = M.read(options.read(id), cards);
    if (!theme || !cards.length) return;
    host.classList.add('cl-mission-player');
    const write = () => options.write(id, state);
    const focus = selector => host.querySelector(selector)?.focus({ preventScroll: true });
    let item;

    function draw(nextFocus) {
      const r = state.run, active = r && r.index < r.ids.length;
      const mode = r ? modeNames[r.mode] : modeNames.mission;
      const intro = button('back', '← ' + options.backLabel) +
        '<section class="cl-card cl-mission"><div class="cl-mission-kicker">' + esc(n) + ' · ' + mode +
        '</div><h2 data-mission-title tabindex="-1">' + esc(theme.title) + '</h2>';
      if (!active) {
        item = null;
        const score = r ? M.score(r) : 0, medal = r && r.mode !== 'review' && M.medal(score);
        const result = r ? '<p><strong>' + score + ' of ' + r.ids.length + ' correct without a clue.</strong> ' +
          (medal ? '<span class="cl-mission-medal">' + medal + ' medal earned.</span>' : r.mode === 'review' ? 'Review complete.' : 'Mission complete.') + '</p>' : '';
        host.innerHTML = intro + '<p>' + esc(theme.goal) + '</p>' + result +
          '<p class="small mute">' + (r ? 'Personal bests · Standard ' + state.best + '/' + M.SIZE + ' · Hard ' + state.hardBest + '/' + M.SIZE :
            M.SIZE + ' challenges. No timer. Bronze at 3, silver at 4 and gold at 5 correct without clues.') + '</p>' +
          '<div class="row">' + (options.firstSteps ? button('first-steps', 'Learn with First steps', !r) : '') +
          (options.unitSteps ? button('unit-steps', 'First steps by unit') : '') +
          button('mission', r ? 'Play a new mission' : 'Start mission', !options.firstSteps || !!r) + button('hard', 'Hard mode') +
          (state.review.length ? button('review', 'Review missed challenges (' + state.review.length + ')') : '') + '</div></section>';
      } else {
        item = M.question(cards, r);
        const result = r.results[r.index], count = r.ids.length;
        const steps = r.ids.map((_, i) => '<span class="cl-mission-step ' + (r.results[i] || '') +
          (i === r.index ? ' current' : '') + '" aria-hidden="true"></span>').join('');
        const status = '<div class="small">Challenge ' + (r.index + 1) + ' of ' + count + ' · ' + M.score(r) + ' correct without clues</div>';
        const question = '<section class="cl-card cl-mission-question"><div class="cl-mission-kicker">' + M.KINDS[item.ex.k] +
          '</div><h3 data-mission-question tabindex="-1">' + esc(item.t) + '</h3>';
        const feedback = result ? '<div class="cl-mission-feedback' + (result === 'correct' ? ' correct' : '') + '" role="status"><strong>' +
          results[result] + '</strong><div class="cl-mission-answer">Answer: <code>' + esc(solutions(item.ex)) + '</code></div>' + esc(item.teach) + '</div>' +
          (item.ex.code ? snippet(item.ex.code, item.ex.line) : '') +
          '<div class="row cl-mission-actions">' + button('next', r.index + 1 === count ? 'See results →' : 'Next challenge →', true) +
          (options.lesson ? button('lesson', 'Read the full lesson') : '') + '</div>' :
          exercise(item.ex) + '<div class="row cl-mission-actions"><button class="ib" type="button" data-mission="hint"' +
          (r.hint ? ' disabled' : '') + '>Show a clue</button>' + button('skip', 'Skip for now') + '</div>' +
          '<div class="cl-mission-clue" role="status"' + (r.hint ? '' : ' hidden') + '>' +
          (r.hint ? esc(item.ex.hint || item.teach) : '') + '</div>';
        host.innerHTML = intro + status + '<div class="cl-mission-steps" role="progressbar" aria-label="Challenges answered" aria-valuemin="0" aria-valuemax="' +
          count + '" aria-valuenow="' + r.results.length + '">' + steps + '</div></section>' + question + feedback + '</section>';
      }
      if (nextFocus) focus(nextFocus);
    }

    function answer(outcome) {
      if (!M.answer(state, outcome)) return;
      write();
      draw('[data-mission="next"]');
    }

    const fields = () => [...host.querySelectorAll('[data-mission-blank]')];
    function check(pick) {
      const input = { pick, text: host.querySelector('[data-mission-text]')?.value, values: fields().map(field => field.value) };
      answer(M.grade(item.ex, input) ? 'correct' : 'missed');
    }

    host.onclick = event => {
      const selected = event.target.closest('[data-mission]');
      if (!selected || !host.contains(selected)) return;
      const action = selected.dataset.mission;
      if (action === 'back') return options.back();
      if (action === 'lesson') return options.lesson(item.id);
      if (action === 'first-steps') return options.firstSteps();
      if (action === 'unit-steps') return options.unitSteps();
      if (Object.hasOwn(modeNames, action)) {
        if (M.start(state, cards, action)) { write(); draw('[data-mission-question]'); }
      } else if (action === 'next' && M.advance(state)) {
        write();
        draw(state.run.index < state.run.ids.length ? '[data-mission-question]' : '[data-mission-title]');
      } else if (action === 'hint') {
        state.run.hint = true;
        write();
        const clue = host.querySelector('.cl-mission-clue');
        clue.hidden = false;
        clue.textContent = item.ex.hint || item.teach;
        selected.disabled = true;
        focus('[data-mission-text], [data-mission-blank], [data-mission="pick"]');
      } else if (action === 'skip') answer('skipped');
      else if (action === 'pick') check(+selected.dataset.index);
      else if (action === 'check') check();
    };
    host.onkeydown = event => {
      if (event.key !== 'Enter' || event.isComposing) return;
      const blanks = fields(), index = blanks.indexOf(event.target);
      if (index < 0 && !event.target.matches('[data-mission-text]')) return;
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        check();
      } else if (index >= 0) {
        event.preventDefault();
        (blanks[index + 1] || host.querySelector('[data-mission="check"]'))?.focus();
      }
    };
    draw();
    return { focus: () => focus('[data-mission-title]') };
  }

  return { mount };
})();
