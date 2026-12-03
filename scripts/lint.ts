import { ESLint } from 'eslint'
import { unsuppress } from './eslint/unsuppress.ts'

const USAGE = 'Usage: npm run lint [-- --fix] [files or folders...]'

const args = process.argv.slice(2)
const fix = args.includes('--fix')
const options = args.filter((arg) => arg.startsWith('-'))
if (options.some((option) => option !== '--fix')) {
  console.error(USAGE)
  process.exit(2)
}
const patterns = args.filter((arg) => !arg.startsWith('-'))

const eslint = new ESLint({ fix })
const linted = await eslint.lintFiles(patterns.length > 0 ? patterns : ['.'])
if (fix) await ESLint.outputFixes(linted)

// ESLint applies disable comments before reporting, so a comment could hide the rule that checks it.
const results = unsuppress(linted)
const formatter = await eslint.loadFormatter('stylish')
const output = await formatter.format(results)
if (output) console.log(output)
if (results.some((result) => result.errorCount > 0)) process.exitCode = 1
