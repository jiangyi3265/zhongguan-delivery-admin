// One lock tree is authoritative; npm/yarn previously installed a different Quill.
const fs = require('node:fs')
const path = require('node:path')
function supportedManager() {
  const agent = process.env.npm_config_user_agent || process.env.NPM_CONFIG_USER_AGENT
  if (agent) return /^pnpm\/11\.2\.2(?:\s|$)/.test(agent)
  // Some pnpm lifecycle environments omit user_agent. Verify the actual
  // executing CLI package rather than rejecting an otherwise valid install.
  const cli = process.env.npm_execpath || process.env.NPM_EXECPATH || ''
  if (!/^pnpm\.(mjs|cjs|js)$/.test(path.basename(cli))) return false
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(path.dirname(cli), '..', 'package.json'), 'utf8'))
    return pkg.name === 'pnpm' && pkg.version === '11.2.2'
  } catch { return false }
}
if (!supportedManager()) {
  console.error('Use pnpm 11.2.2 install --frozen-lockfile for this project. npm/yarn installs are not supported.');
  process.exit(1);
}
