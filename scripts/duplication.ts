import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const SEVERITY: 'error' | 'warning' = 'error'

// jscpd exits 1 for its own errors, so clones get a code of their own.
const CLONES_EXIT = 3

const CONFIG_FILE = '.jscpd.json'

const INSTALL_COMMAND = 'curl -fsSL https://jscpd.dev/install.sh | bash'

const GUIDANCE = `jscpd found duplicated code. Check each clone above and decide:
1. Real duplication: a code smell or architectural problem. A future change to this code would have to be made in every copy, and someone would have to remember all of them. Remove it: extract the shared code and use it from every place.
2. Intentional duplication: the copies only look alike and are expected to change independently. Only treat a clone as intentional once you and the user agree on it, or you are certain and say so in your summary. Then add the files of every copy to the "ignore" list in .jscpd.json so jscpd skips them from now on, and state why the duplication is intentional in your summary and in the commit message.

Before writing a new helper, look for existing utilities and shared files in the project that already cover this code, and use them instead. Look in src/core first (utils, ui, api, i18n). Features never import each other: code a second feature needs moves to core instead of being copied.`

const repoRoot = path.resolve(import.meta.dirname, '..')

function fail(message: string): never {
  console.error(`duplication: ${message}`)
  process.exit(1)
}

if (process.argv.length > 2) {
  console.error('Usage: npm run duplication (takes no arguments)')
  process.exit(1)
}

const version = spawnSync('jscpd', ['--version'], { stdio: 'ignore' })
if (version.error || version.status !== 0) {
  fail(
    `this task needs jscpd, which is not installed or not working. Install it with: ${INSTALL_COMMAND}`,
  )
}

if (!fs.existsSync(path.join(repoRoot, CONFIG_FILE))) {
  fail(`${CONFIG_FILE} is missing at the project root (${repoRoot}).`)
}

const scan = spawnSync(
  'jscpd',
  ['-c', CONFIG_FILE, `--exit-code=${CLONES_EXIT}`, '--no-tips'],
  { cwd: repoRoot, stdio: 'inherit' },
)
if (scan.error) fail(`could not start jscpd: ${scan.error.message}`)

if (scan.status === CLONES_EXIT) {
  console.log(`\n${GUIDANCE}`)
  process.exit(SEVERITY === 'error' ? 1 : 0)
}

process.exit(scan.status ?? 1)
