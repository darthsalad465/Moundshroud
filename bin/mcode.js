#!/usr/bin/env node
const os = require('node:os');
const path = require('node:path');

if (Number(process.versions.node.split('.')[0]) < 22) {
  console.error('mcode requires Node.js 22 or later. Install an LTS release from https://nodejs.org/.');
  process.exitCode = 1;
} else {
  // A global package can be read-only. Keep the standalone CLI's settings in the user's data directory.
  const home = os.homedir();
  const dataHome = process.platform === 'win32' ? process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local') :
    process.platform === 'darwin' ? path.join(home, 'Library', 'Application Support') :
      process.env.XDG_DATA_HOME || path.join(home, '.local', 'share');
  process.env.MOUNDSHROUD_CODE_DATA_DIR ||= path.join(dataHome, 'Moundshroud Code');
  require('../lib/moundshroud-code');
}
