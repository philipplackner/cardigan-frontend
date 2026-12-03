import type { ESLint, Linter } from 'eslint'

/** Rules whose reports a disable comment must not hide. */
export const UNSUPPRESSIBLE_RULES = [
  'architecture/disable-needs-reason',
  'comments/long-comment',
]

function byPosition(a: Linter.LintMessage, b: Linter.LintMessage) {
  return a.line - b.line || a.column - b.column
}

/**
 * Moves the suppressed messages of `ruleIds` back into each result's messages and recounts the
 * result. A disable comment can hide the report about itself, for example `/* eslint-disable *\/`.
 */
export function unsuppress(
  results: ESLint.LintResult[],
  ruleIds: readonly string[] = UNSUPPRESSIBLE_RULES,
): ESLint.LintResult[] {
  return results.map((result) => {
    const restored = result.suppressedMessages.filter(
      (message) => message.ruleId !== null && ruleIds.includes(message.ruleId),
    )
    if (restored.length === 0) return result
    const messages = [
      ...result.messages,
      ...restored.map(({ suppressions: _suppressions, ...message }) => message),
    ].sort(byPosition)
    const count = (matches: (message: Linter.LintMessage) => boolean) =>
      messages.filter(matches).length
    return {
      ...result,
      messages,
      suppressedMessages: result.suppressedMessages.filter(
        (message) => !restored.includes(message),
      ),
      errorCount: count((message) => message.severity === 2),
      fatalErrorCount: count((message) => message.fatal === true),
      warningCount: count((message) => message.severity === 1),
      fixableErrorCount: count(
        (message) => message.severity === 2 && message.fix !== undefined,
      ),
      fixableWarningCount: count(
        (message) => message.severity === 1 && message.fix !== undefined,
      ),
    }
  })
}
