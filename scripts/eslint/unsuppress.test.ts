import type { ESLint, Linter } from 'eslint'
import { describe, expect, it } from 'vitest'
import { UNSUPPRESSIBLE_RULES, unsuppress } from './unsuppress.ts'

const REASON_RULE = 'architecture/disable-needs-reason'

function message(
  ruleId: string | null,
  line: number,
  extra: Partial<Linter.LintMessage> = {},
): Linter.LintMessage {
  return {
    ruleId,
    line,
    column: 1,
    severity: 2,
    message: ruleId ?? '',
    ...extra,
  }
}

function suppressed(
  ruleId: string,
  line: number,
): Linter.SuppressedLintMessage {
  return {
    ...message(ruleId, line),
    suppressions: [{ kind: 'directive', justification: '' }],
  }
}

function result(
  messages: Linter.LintMessage[],
  suppressedMessages: Linter.SuppressedLintMessage[] = [],
): ESLint.LintResult {
  return {
    filePath: '/repo/src/a.ts',
    messages,
    suppressedMessages,
    errorCount: messages.filter((each) => each.severity === 2).length,
    fatalErrorCount: 0,
    warningCount: messages.filter((each) => each.severity === 1).length,
    fixableErrorCount: 0,
    fixableWarningCount: 0,
    usedDeprecatedRules: [],
  }
}

describe('unsuppress', () => {
  it('covers the disable comment reason and long comment rules by default', () => {
    expect(UNSUPPRESSIBLE_RULES).toEqual([REASON_RULE, 'comments/long-comment'])
  })

  it('returns a result without suppressed messages of the rules unchanged', () => {
    const untouched = result(
      [message('no-console', 1)],
      [suppressed('no-alert', 2)],
    )

    expect(unsuppress([untouched])[0]).toBe(untouched)
  })

  it('moves a suppressed report of the rule back and counts it as an error', () => {
    const [restored] = unsuppress([result([], [suppressed(REASON_RULE, 1)])])

    expect(restored?.messages).toEqual([message(REASON_RULE, 1)])
    expect(restored?.suppressedMessages).toEqual([])
    expect(restored?.errorCount).toBe(1)
  })

  it('keeps suppressed reports of other rules suppressed', () => {
    const [restored] = unsuppress([
      result([], [suppressed('no-console', 3), suppressed(REASON_RULE, 1)]),
    ])

    expect(restored?.messages.map((each) => each.ruleId)).toEqual([REASON_RULE])
    expect(restored?.suppressedMessages.map((each) => each.ruleId)).toEqual([
      'no-console',
    ])
  })

  it('sorts restored reports among the others by line and column', () => {
    const [restored] = unsuppress([
      result(
        [message('a', 2, { column: 5 }), message('b', 5)],
        [suppressed(REASON_RULE, 2), suppressed(REASON_RULE, 9)],
      ),
    ])

    expect(
      restored?.messages.map((each) => [each.ruleId, each.line, each.column]),
    ).toEqual([
      [REASON_RULE, 2, 1],
      ['a', 2, 5],
      ['b', 5, 1],
      [REASON_RULE, 9, 1],
    ])
  })

  it('recounts errors, warnings, fatal errors and fixable problems', () => {
    const fix = { range: [0, 1] as [number, number], text: '' }
    const [restored] = unsuppress([
      result(
        [
          message('a', 1, { severity: 1, fix }),
          message(null, 2, { fatal: true }),
          message('b', 3, { fix }),
        ],
        [suppressed(REASON_RULE, 4)],
      ),
    ])

    expect(restored).toMatchObject({
      errorCount: 3,
      fatalErrorCount: 1,
      warningCount: 1,
      fixableErrorCount: 1,
      fixableWarningCount: 1,
    })
  })

  it('handles each result on its own', () => {
    const clean = result([])
    const [first, second] = unsuppress([
      clean,
      result([], [suppressed(REASON_RULE, 1)]),
    ])

    expect(first).toBe(clean)
    expect(second?.errorCount).toBe(1)
  })

  it('restores only the rules it is given', () => {
    const [restored] = unsuppress(
      [result([], [suppressed('no-console', 1), suppressed(REASON_RULE, 2)])],
      ['no-console'],
    )

    expect(restored?.messages.map((each) => each.ruleId)).toEqual([
      'no-console',
    ])
  })
})
