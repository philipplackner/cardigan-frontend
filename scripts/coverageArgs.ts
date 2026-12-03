import path from 'node:path'

export type CoverageOptions = {
  dirs: string[]
  lines?: number
  branches?: number
  /** Set in diff mode (`--diff`): the ref diff-cover compares against. */
  compareBranch?: string
}

export type ParseResult =
  { ok: true; options: CoverageOptions } | { ok: false; error: string }

const THRESHOLD_OPTIONS = ['--lines', '--branches'] as const
type ThresholdOption = (typeof THRESHOLD_OPTIONS)[number]

const PERCENT = /^\d+(\.\d+)?$/

export const DEFAULT_COMPARE_BRANCH = 'origin/master'

// Update both together: the date pins diff-cover's own dependencies.
export const DIFF_COVER_VERSION = '11.0.4'
export const DIFF_COVER_EXCLUDE_NEWER = '2026-11-23'

export const COBERTURA_REPORT = 'coverage/cobertura-coverage.xml'
export const DIFF_COVER_HTML_REPORT = 'coverage/diff-cover.html'

/**
 * Turns a directory argument into a path relative to `repoRoot`, using `/` as
 * the separator and without leading `./` or trailing slashes. Returns
 * `undefined` for the repository root itself and for paths outside it.
 */
export function normalizeDir(
  input: string,
  repoRoot: string,
): string | undefined {
  const relative = path.relative(repoRoot, path.resolve(repoRoot, input))
  if (
    relative === '' ||
    relative === '..' ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    return undefined
  }
  return relative.split(path.sep).join('/')
}

function parsePercent(
  option: string,
  value: string | undefined,
): { value: number } | { error: string } {
  if (value === undefined || value === '') {
    return { error: `${option} needs a value from 0 to 100.` }
  }
  const number = Number(value)
  if (!PERCENT.test(value) || number > 100) {
    return {
      error: `${option} must be a number from 0 to 100, got "${value}".`,
    }
  }
  return { value: number }
}

type ParseState = {
  dirs: string[]
  thresholds: Partial<Record<ThresholdOption, number>>
  diff: boolean
  compareBranch?: { arg: string; ref: string }
}

type ArgIterator = ArrayIterator<string>

/**
 * Parses the arguments of `npm run coverage` and `npm run coverage:diff`. Doesn't touch the file system:
 * the caller checks that the directories exist.
 */
export function parseCoverageArgs(
  argv: readonly string[],
  repoRoot: string,
): ParseResult {
  const state: ParseState = { dirs: [], thresholds: {}, diff: false }

  const args = argv[Symbol.iterator]()
  for (const arg of args) {
    const error = parseArg(arg, args, state, repoRoot)
    if (error !== undefined) return { ok: false, error }
  }

  const { dirs, thresholds, diff, compareBranch } = state
  if (!diff && compareBranch !== undefined) {
    return { ok: false, error: `Unknown option "${compareBranch.arg}".` }
  }

  const options: CoverageOptions = {
    dirs,
    lines: thresholds['--lines'],
    branches: thresholds['--branches'],
  }
  if (diff) options.compareBranch = compareBranch?.ref ?? DEFAULT_COMPARE_BRANCH
  return { ok: true, options }
}

function parseArg(
  arg: string,
  args: ArgIterator,
  state: ParseState,
  repoRoot: string,
): string | undefined {
  if (arg === '--diff') {
    if (state.diff) return '--diff is given more than once.'
    state.diff = true
    return undefined
  }
  if (arg.startsWith('-')) return parseOption(arg, args, state)

  const dir = normalizeDir(arg, repoRoot)
  if (dir === undefined) {
    return `"${arg}" is not a directory inside the repository.`
  }
  if (!state.dirs.includes(dir)) state.dirs.push(dir)
  return undefined
}

function parseOption(
  arg: string,
  args: ArgIterator,
  state: ParseState,
): string | undefined {
  const [name, inlineValue] = splitOption(arg)
  if (name === '--compare-branch') {
    if (state.compareBranch !== undefined) {
      return `${name} is given more than once.`
    }
    const ref = inlineValue ?? args.next().value
    if (ref === undefined || ref === '') return `${name} needs a git ref.`
    if (ref.startsWith('-')) return `${name} must be a git ref, got "${ref}".`
    state.compareBranch = { arg, ref }
    return undefined
  }
  if (!isThresholdOption(name)) return `Unknown option "${arg}".`
  if (state.thresholds[name] !== undefined) {
    return `${name} is given more than once.`
  }
  const parsed = parsePercent(name, inlineValue ?? args.next().value)
  if ('error' in parsed) return parsed.error
  state.thresholds[name] = parsed.value
  return undefined
}

function splitOption(arg: string): [string, string | undefined] {
  const equals = arg.indexOf('=')
  return equals === -1
    ? [arg, undefined]
    : [arg.slice(0, equals), arg.slice(equals + 1)]
}

function isThresholdOption(name: string): name is ThresholdOption {
  return (THRESHOLD_OPTIONS as readonly string[]).includes(name)
}

/** The arguments for `vitest` that produce the requested coverage run. */
export function toVitestArgs(options: CoverageOptions): string[] {
  const args = ['run', '--coverage.enabled', '--passWithNoTests']
  // The trailing slash keeps src/features/board from matching src/features/boards.
  for (const dir of options.dirs) args.push(`${dir}/`)
  // A CLI include replaces the config's, so it repeats the file types.
  for (const dir of options.dirs) {
    args.push(`--coverage.include=${dir}/**/*.{ts,tsx}`)
  }
  if (options.lines !== undefined) {
    args.push(`--coverage.thresholds.lines=${options.lines}`)
  }
  if (options.branches !== undefined) {
    args.push(`--coverage.thresholds.branches=${options.branches}`)
  }
  return args
}

/** The arguments for `uvx` that run diff-cover on the Cobertura report. */
export function toDiffCoverArgs(compareBranch: string): string[] {
  return [
    '--exclude-newer',
    DIFF_COVER_EXCLUDE_NEWER,
    `diff-cover==${DIFF_COVER_VERSION}`,
    COBERTURA_REPORT,
    `--compare-branch=${compareBranch}`,
    '--include-untracked',
    '--format',
    `html:${DIFF_COVER_HTML_REPORT}`,
  ]
}
