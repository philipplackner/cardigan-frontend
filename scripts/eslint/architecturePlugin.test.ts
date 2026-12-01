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

describe('architecturePlugin', () => {
  it('is named architecture', () => {
    expect(architecturePlugin.meta?.name).toBe('architecture')
  })
})

ruleTester.run(
  'smoke',
  { create: () => ({}) },
  { valid: ['type A = { a(): Promise<void> }'], invalid: [] },
)
