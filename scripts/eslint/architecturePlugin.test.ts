import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import { describe, expect, it } from 'vitest'
import { architecturePlugin } from './architecturePlugin.mjs'

RuleTester.describe = describe
RuleTester.it = it
RuleTester.itOnly = it.only

const ruleTester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
})

const { rules } = architecturePlugin

describe('architecturePlugin', () => {
  it('is named architecture', () => {
    expect(architecturePlugin.meta?.name).toBe('architecture')
  })
})

ruleTester.run(
  'data-access-returns-promise',
  rules['data-access-returns-promise'],
  {
    valid: [
      'type LabelsDataAccess = { listLabels(): Promise<Label[]>; deleteLabel: (id: string) => Promise<void> }',
      'type LabelsDataAccess = Base & { listLabels(): Promise<Label[]> }',
      'type LabelPickerState = { selected(): string[] }',
      'type LabelsDataAccess = { name: string; count: number }',
      'type LabelsDataAccess = Base',
    ],
    invalid: [
      {
        code: 'type LabelsDataAccess = { listLabels(): Label[] }',
        errors: [{ messageId: 'notPromise', line: 1, column: 27 }],
      },
      {
        code: 'type LabelsDataAccess = { deleteLabel: (id: string) => void }',
        errors: [{ messageId: 'notPromise', column: 27 }],
      },
      {
        code: 'type LabelsDataAccess = { listLabels() }',
        errors: [{ messageId: 'notPromise' }],
      },
      {
        code: 'type LabelsDataAccess = Base & { a(): Promise<void> } & { b(): void; c: () => number }',
        errors: [{ messageId: 'notPromise' }, { messageId: 'notPromise' }],
      },
      {
        code: 'type LabelsDataAccess = { listLabels(): PromiseLike<Label[]> }',
        errors: [{ messageId: 'notPromise' }],
      },
    ],
  },
)
