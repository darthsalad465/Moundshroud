/* Guided review uses the catalog's existing examples and explanations. New
   case studies supply small programs and trace models to apply independently. */
const CodeCoursePractice = (() => {
  const cases = typeof CodePracticeCases === 'undefined' ? require('./code-practice-cases.js') : CodePracticeCases;
  const reviewSkip = new Set(['s7', 's32', 's33', 'ps27', 'as27', 'bat27', 'vbs25', 'vbs26', 'jsc27']);

  function completedCode(ex) {
    if (ex.sol) return ex.sol;
    const code = ex.code || '';
    if (ex.k === 'blank') {
      let i = 0;
      return code.replace(/___/g, () => ex.ans[i++][0]);
    }
    if (ex.k === 'fix') {
      const lines = code.split('\n');
      const line = ex.line - 1;
      lines[line] = lines[line].match(/^\s*/)[0] + ex.ans[0].trimStart();
      return lines.join('\n');
    }
    return code;
  }

  function choice(correct, distractors, offset) {
    const opts = distractors.filter((value, i) => value && value !== correct && distractors.indexOf(value) === i).slice(0, 3);
    const a = offset % (opts.length + 1);
    opts.splice(a, 0, correct);
    return { k: 'choice', opts, a };
  }

  function explain(source, peers, offset) {
    const { ex } = source;
    const code = completedCode(ex);
    const outcome = ex.k === 'predict' ? ex.ans[0] : ex.expect;
    const reason = source.teach + (outcome != null && ex.hint && !ex.sol ? '\n' + ex.hint : '');
    if (code) {
      const explanation = {
        ...choice(source.teach, peers.map(item => item.teach), offset),
        q: outcome == null ? 'Which rule is demonstrated by the completed example?' : 'Which rule helps explain the recorded result?',
        code, result: outcome,
        explain: reason,
      };
      return {
        id: 'practice-explain-' + source.id, t: 'Explain an example · ' + source.t,
        teach: 'Read the completed example and pick the rule that accounts for what it does.',
        ex: explanation,
      };
    }
    return {
      id: 'practice-explain-' + source.id, t: 'Recognize the rule · ' + source.t,
      teach: 'Recall the rule behind this topic. Look for the choice that would help you reason through a concrete example.',
      ex: { ...choice(source.teach, peers.map(item => item.teach), offset), q: 'Which rule belongs to “' + source.t + '”?', explain: reason },
    };
  }

  function locate(source, peers, offset, unit) {
    return {
      id: 'practice-locate-' + source.id, t: 'Identify the concept · ' + unit.t,
      teach: source.teach,
      ex: {
        ...choice(source.t, peers.map(item => item.t), offset),
        q: 'Which concept names the rule described above?',
        explain: source.ex.k === 'choice' ? source.ex.q + '\n' + source.ex.opts[source.ex.a] : source.ex.hint || source.teach,
      },
    };
  }

  function caseStudy(lang) {
    const [title, rule, template, fixtures] = cases[lang];
    const format = input => template.replace('{n}', () => String(input));
    const [[exampleInput, exampleResult], [traceInput, traceResult], ...checks] = fixtures;
    const worked = { title, rule, code: format(exampleInput), result: String(exampleResult) };
    const trace = {
      id: 'practice-case-' + lang, t: title, lang, lv: 2, worked,
      teach: rule,
      ex: {
        k: 'predict', q: 'Use the example above to trace this case. What result do you get?',
        code: format(traceInput), ans: [String(traceResult)],
        hint: 'Compare the input with the worked example and trace the steps again.',
        explain: rule,
      },
    };
    const project = {
      id: 'practice-check-' + lang, t: 'Project: Verify an example · ' + title, lang, lv: 3, proj: 1, worked,
      teach: 'Make a two-case test record. Predict both results, then check your predictions. When you can run the example, compare each prediction with the actual result. For a trace model, check the state after each step by hand.',
      ex: {
        k: 'blank', sp: true,
        code: checks.map(([input], index) => 'Case ' + (index + 1) + '\n' + format(input) + '\nExpected result: ___').join('\n\n'),
        ans: checks.map(([, result]) => [String(result)]),
        hint: rule,
        explain: rule,
      },
    };
    return { trace, project, worked };
  }

  const reviewUnits = [
    ['Read worked examples', 'Read the completed snippets and connect each result to a rule before opening the source lesson for a second pass.'],
    ['Compare language rules', 'Practice telling apart similar-looking rules. Use the source lesson to check what conditions make each rule apply.'],
    ['Recall and explain', 'Read each description and name the concept it uses. Then explain the rule back in your own words.'],
    ['Apply and verify', 'Work through a new case and record predicted results for two different inputs. A test gives you a repeatable way to check your reasoning.'],
  ];

  function expand(catalog) {
    const reference = catalog.byLang('python').length;
    const unitCount = catalog.unitsOf('python').length;
    const pack = { units: {}, lessons: [] };
    for (const { id } of catalog.LANGS) {
      if (!Object.hasOwn(cases, id) || catalog.byLang(id).length >= reference) continue;
      const original = catalog.unitsOf(id);
      const lessons = catalog.byLang(id);
      const sources = lessons.filter(item => !item.proj && !reviewSkip.has(item.id));
      if (original.length >= unitCount) {
        const positionInUnit = item => catalog.unitOf(item.id).ls.indexOf(item.id);
        sources.sort((a, b) => positionInUnit(a) - positionInUnit(b));
      }
      const { trace, project, worked } = caseStudy(id);
      const required = reference - lessons.length - 2;
      const review = [];
      for (let i = 0; i < required; i++) {
        const source = sources[i % sources.length];
        const peers = sources.filter(item => item.lv === source.lv && item.id !== source.id);
        const candidates = peers.length >= 4 ? peers : sources.filter(item => item.id !== source.id);
        const start = (i * 7) % candidates.length;
        const rotated = candidates.slice(start).concat(candidates.slice(0, start));
        const item = i < sources.length ? explain(source, rotated, i) : locate(source, rotated, i, catalog.unitOf(source.id));
        review.push({ ...item, lang: id, lv: source.lv, source: source.id });
      }

      const unitRows = original.map(unit => [unit.t, unit.topics, unit.ls]);
      const places = Math.max(1, unitCount - original.length);
      for (let i = 0; i < places; i++) {
        const last = i === places - 1;
        const [title, overview] = reviewUnits[last ? reviewUnits.length - 1 : i];
        const group = review.slice(Math.floor(i * review.length / places), Math.floor((i + 1) * review.length / places));
        if (last) group.push(trace, project);
        const keys = group.map(item => item.id);
        if (original.length < unitCount) {
          const topics = last ? [worked.title, 'Testing two cases'] : [...new Set(group.map(item => catalog.unitOf(item.source).t))];
          unitRows.push([title, topics, keys, last ? { overview, syntax: worked.code } : { overview }]);
        } else {
          // The course already has a full unit map. Spread retrieval practice
          // back to the units that teach the concepts, and put the case at the end.
          for (const item of group) {
            const index = item.source ? catalog.unitOf(item.source).n - 1 : original.length - 1;
            unitRows[index][2] = [...unitRows[index][2], item.id];
          }
        }
        pack.lessons.push(...group);
      }
      pack.units[id] = unitRows;
    }
    catalog.registerPack(pack);
  }

  return { expand, completedCode };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = CodeCoursePractice;
else CodeCoursePractice.expand(CodeLessons);
