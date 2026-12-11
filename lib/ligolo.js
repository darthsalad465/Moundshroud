// Ligolo-ng network tunnel proxy launcher (nicocha30/ligolo-ng v0.9.3).
// Manages the proxy process on a chosen port. The agent binary is separate and runs on the target.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const net = require('net');

function create(dataDir) {
  const proxyExe = path.join(__dirname, '..', 'engines', 'ligolo-ng', 'proxy', 'proxy.exe');
  const agentExe = path.join(__dirname, '..', 'engines', 'ligolo-ng', 'agent', 'agent.exe');
  let child = null;
  let proxyPort = 11601;

  function status() {
    return {
      ready: fs.existsSync(proxyExe),
      agentReady: fs.existsSync(agentExe),
      running: !!child && !child.killed,
      port: proxyPort,
      proxyPath: proxyExe,
      agentPath: agentExe
    };
  }

  function start(opts) {
    if (child && !child.killed) return Promise.resolve({ ok: true, already: true, port: proxyPort });
    if (!fs.existsSync(proxyExe)) return Promise.resolve({ ok: false, error: 'proxy.exe not found at ' + proxyExe });
    opts = opts || {};
    proxyPort = opts.port || 11601;
    const args = ['-selfcert', '-laddr', '0.0.0.0:' + proxyPort];
    if (opts.args) args.push(...opts.args);
    return new Promise(resolve => {
      child = spawn(proxyExe, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
      let started = false;
      const onData = chunk => {
        if (!started && chunk.toString().includes('Listening')) {
          started = true;
          resolve({ ok: true, port: proxyPort, pid: child.pid });
        }
      };
      child.stdout.on('data', onData);
      child.stderr.on('data', onData);
      child.on('error', e => { if (!started) resolve({ ok: false, error: e.message }); });
      child.on('exit', code => { child = null; if (!started) resolve({ ok: false, error: 'proxy exited with code ' + code }); });
      setTimeout(() => { if (!started) { started = true; resolve({ ok: true, port: proxyPort, pid: child && child.pid, warning: 'started but no Listening message after 5s' }); } }, 5000);
    });
  }

  function stop() {
    if (!child || child.killed) return { ok: true, already: true };
    child.kill();
    child = null;
    return { ok: true };
  }

  function agentCommand(connectTo) {
    const host = connectTo || 'YOUR_IP:' + proxyPort;
    const exe = fs.existsSync(agentExe) ? agentExe : 'agent.exe';
    return exe + ' -connect ' + host + ' -ignore-cert';
  }

  process.on('exit', stop);

  return { status, start, stop, agentCommand };
}

module.exports = { create };
