// Personal chess opponents use the selected model to choose from the board's legal moves.
((root) => {
  const moveCode = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
  function messages(pos, retry = false) {
    const choices = pos.legal().map(move => pos.uci(move));
    return [
      { role: 'system', content: 'You are playing standard chess. Pick the strongest move from the supplied legal moves. Reply with exactly one UCI move, for example e2e4, with no other text.' },
      { role: 'user', content: 'You play ' + (pos.side > 0 ? 'White' : 'Black') + '. Position (FEN): ' + pos.fen() +
        '\nLegal moves: ' + choices.join(' ') + (retry ? '\nYour previous answer was invalid. Copy exactly one move from this list.' : '') },
    ];
  }
  function parse(pos, reply) {
    const value = String(reply || '').trim().replace(/^```(?:uci|text|json)?\s*([\s\S]*?)\s*```$/i, '$1');
    let code = value;
    if (value.startsWith('{')) {
      try { code = JSON.parse(value)?.move; } catch { return null; }
    }
    if (typeof code !== 'string' || !moveCode.test(code.toLowerCase())) return null;
    return pos.legal().find(move => pos.uci(move) === code.toLowerCase()) ?? null;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { messages, parse };
    return;
  }

  async function select(host, ctx) {
    host.onclick = null;
    host.textContent = 'Loading your agents and models…';
    const request = {};
    host._chessAgents = request;
    const load = url => fetch(url, { signal: AbortSignal.timeout(15_000) })
      .then(response => response.ok ? response.json() : null).catch(() => null);
    const [inventory, team] = await Promise.all([
      load('/api/models'),
      load('/api/mcode-team/settings'),
    ]);
    if (!host.isConnected || host._chessAgents !== request) return;
    const local = (inventory?.models || []).filter(model => model.name && !model.cloud && !/embed|rerank/i.test(model.name));
    const agentChoice = ls.get('agentmodel', '');
    const localMatch = name => local.find(model => model.name === name || model.name === name + ':latest');
    const fallback = localMatch(agentChoice) || localMatch(inventory?.defaultModel) || local[0];
    const configured = new Set((team?.providers || []).filter(provider => provider.configured).map(provider => provider.id));
    const roles = (team?.roles || []).flatMap(role => {
      const model = role.model ? localMatch(role.model) : fallback;
      if (model) return [{ name: role.name, model: model.name }];
      if (!team.offline && role.model?.includes('/') && configured.has(role.model.split('/')[0].toLowerCase())) {
        return [{ name: role.name, model: role.model, hosted: true }];
      }
      return [];
    });
    host.replaceChildren();
    const intro = document.createElement('p');
    intro.className = 'small mute';
    intro.textContent = 'Choose a saved Team agent or an installed model. The selected model chooses the moves for an unrated game.';
    host.append(intro);
    function group(title, choices) {
      if (!choices.length) return;
      const heading = document.createElement('h3');
      heading.textContent = title;
      const grid = document.createElement('div');
      grid.className = 'chess-agent-grid';
      for (const choice of choices) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ib chess-agent-choice';
        const name = document.createElement('strong');
        name.textContent = choice.name;
        const info = document.createElement('span');
        info.className = 'small mute';
        info.textContent = choice.hosted ? 'Online · ' + choice.model + ' · shares the board position' :
          choice.name === choice.model ? 'Runs on this PC' : choice.model + ' · runs on this PC';
        button.append(name, info);
        button.onclick = () => ctx.selectAgent(choice);
        const row = document.createElement('div');
        row.className = 'chess-agent-entry';
        const effort = document.createElement('button');
        effort.type = 'button';
        effort.className = 'ib';
        effort.textContent = 'Effort';
        effort.setAttribute('aria-label', 'Reasoning effort for ' + choice.name);
        effort.onclick = () => { if (typeof A !== 'undefined') A.modelEffort?.open(choice.model); };
        row.append(button, effort);
        grid.append(row);
      }
      host.append(heading, grid);
    }
    group('Team agents', roles);
    group('Installed models', local.map(model => ({ name: model.name, model: model.name })));
    if (!roles.length && !local.length) {
      intro.textContent = !team && !inventory ? 'Could not load your AI opponents. Reopen the picker to retry.' :
        'No AI opponents available. Install a chat model or save a Team agent with a connected model.';
    }
  }
  async function choose(opponent, pos, signal) {
    if (opponent.hosted) {
      const response = await fetch('/api/chess/agent-move', { method: 'POST', signal,
        body: JSON.stringify({ name: opponent.name, model: opponent.model, fen: pos.fen() }) });
      const result = await response.json();
      if (!result.ok) throw new Error(result.error);
      return parse(pos, result.move);
    }
    for (let attempt = 0; attempt < 2; attempt++) {
      const reply = await A.ai.stream(messages(pos, attempt > 0), null, signal, {
        model: opponent.model, localOnly: true, surface: 'chess', reportErrors: true, maxTokens: 40, temp: .1,
      });
      const move = parse(pos, reply);
      if (move !== null) return move;
    }
    return null;
  }
  root.ChessAgents = { select, choose };
})(typeof window === 'undefined' ? globalThis : window);
