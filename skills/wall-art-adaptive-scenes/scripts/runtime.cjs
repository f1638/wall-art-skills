const path = require('path');
const os = require('os');
const candidates = [
  process.env.CODEX_NODE_MODULES,
  path.resolve(path.dirname(process.execPath), '../node_modules'),
  path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'),
].filter(Boolean);
let sharp;
for (const root of candidates) {
  try { sharp = require(path.join(root, 'sharp')); break; } catch {}
}
if (!sharp) {
  try { sharp = require('sharp'); } catch {
    throw new Error('Sharp is unavailable. Load the Codex workspace dependencies and set CODEX_NODE_MODULES to the returned Node modules directory.');
  }
}
module.exports = { sharp };
