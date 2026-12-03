import { ESLint, RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import { describe, expect, it } from 'vitest'
import { commentsPlugin } from './commentsPlugin.mjs'
import { unsuppress } from './unsuppress.ts'

RuleTester.describe = describe
RuleTester.it = it
RuleTester.itOnly = it.only

const ruleTester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
})

const { rules } = commentsPlugin

describe('commentsPlugin', () => {
  it('is named comments', () => {
    expect(commentsPlugin.meta?.name).toBe('comments')
  })
})

const PRIVATE_DOC = [{ messageId: 'privateDoc' }]

ruleTester.run('no-private-doc', rules['no-private-doc'], {
  valid: [
    '/** Doc. */\nexport function f() {}',
    '/** Doc. */\nexport const a = 1',
    '/** Doc. */\nexport type A = { /** Field. */ a: string }',
    'export type A =\n  /** Variant. */\n  | { kind: "a" }\n  | { kind: "b" }',
    '/** Doc. */\nconst a = 1\nexport { a }',
    '/** Doc. */\nconst config = {}\nexport default config',
    '/** Doc. */\nexport default function f() {}',
    'export class A {\n  /** Doc. */\n  run() {}\n  /** Doc. */\n  public stop() {}\n}',
    'type Props = { /** Field. */ a: string }\nexport function C({ a }: Props) { return a }',
    'type Inner = { /** Field. */ a: string }\ntype Props = { inner: Inner }\nexport function C(props: Props) { return props }',
    '/** Doc. */\ninterface Options { a: string }\nexport const options: Options = { a: "" }',
    '/** Doc. */\ntype B = string\ntype A = { b: B }\nexport type { A }',
    'declare module "x" {\n  /** Doc. */\n  interface Y { a: string }\n}',
    'export const a = 1\n/** Trailing doc at the end of the file. */',
    'export const plugin = { rules: { /** Doc. */ a: 1 } }',
    'export function render() {\n  return {\n    /** Doc. */\n    loaded: () => 1,\n    /** Doc. */\n    run() {},\n    nested: { /** Doc. */ a: 1 },\n  }\n}',
    'export const useX = () => ({ /** Doc. */ a: 1 })',
    '// A line comment.\nfunction f() {}',
    '/* A block comment. */\nfunction f() {}',
  ],
  invalid: [
    { code: '/** Doc. */\nfunction f() {}', errors: PRIVATE_DOC },
    { code: '/** Doc. */\nconst a = 1', errors: PRIVATE_DOC },
    { code: '/** Doc. */\nclass A {}', errors: PRIVATE_DOC },
    {
      code: 'type Props = { /** Field. */ a: string }\nfunction C({ a }: Props) { return a }',
      errors: PRIVATE_DOC,
    },
    {
      code: 'type A = { b: B }\n/** Doc. */\ntype B = string',
      errors: PRIVATE_DOC,
    },
    {
      code: '/** Doc. */\ntype Self = { next: Self }',
      errors: PRIVATE_DOC,
    },
    {
      code: 'export function useX() {\n  /** Doc. */\n  const run = () => {}\n  return run\n}',
      errors: PRIVATE_DOC,
    },
    {
      code: 'function render() {\n  return { /** Doc. */ a: 1 }\n}',
      errors: PRIVATE_DOC,
    },
    {
      code: 'export function f() {\n  const options = { /** Doc. */ a: 1 }\n  return options\n}',
      errors: PRIVATE_DOC,
    },
    {
      code: 'export function f() {\n  return () => {\n    return { /** Doc. */ a: 1 }\n  }\n}',
      errors: PRIVATE_DOC,
    },
    {
      code: 'export class A {\n  /** Doc. */\n  private run() {}\n}',
      errors: PRIVATE_DOC,
    },
    {
      code: 'export class A {\n  /** Doc. */\n  #count = 0\n}',
      errors: PRIVATE_DOC,
    },
    {
      code: 'export class A {\n  /** Doc. */\n  private readonly count = 0\n}',
      errors: PRIVATE_DOC,
    },
    {
      code: '/** One. */\nfunction f() {}\n/** Two. */\nexport function g() {}\n/** Three. */\nconst h = 1',
      errors: [
        { messageId: 'privateDoc', line: 1 },
        { messageId: 'privateDoc', line: 5 },
      ],
    },
  ],
})

const LONG = [{ messageId: 'longComment' }]
const text = (length: number) => 'x'.repeat(length)

ruleTester.run('long-comment', rules['long-comment'], {
  valid: [
    '// One line.\nconst a = 1',
    '// Line one.\n// Line two.\nconst a = 1',
    `// ${text(149)}\nconst a = 1`,
    `// ${text(70)}\n// ${text(78)}\nconst a = 1`,
    '// Line one.\n\n// Line two.\n\n// Line three.\nconst a = 1',
    `// why: ${text(200)}\n// more\n// and more\nconst a = 1`,
    `// Break vectors: ${text(200)}\n// - empty\n// - huge\nconst a = 1`,
    `/** ${text(200)} */\nexport const a = 1`,
    '/**\n * Line one.\n * Line two.\n * Line three.\n */\nexport const a = 1',
    `// eslint-disable-next-line no-console -- ${text(200)}\nconsole.log(1)`,
    `// @ts-expect-error ${text(200)}\nconst a: number = ''`,
    `const a = 1 // ${text(100)}`,
    '// Line one.\n// Line two.\n// eslint-disable-next-line no-console -- reason\n// Line three.\nconsole.log(1)',
  ],
  invalid: [
    {
      code: '// Line one.\n// Line two.\n// Line three.\nconst a = 1',
      errors: [
        {
          messageId: 'longComment',
          line: 1,
          column: 1,
          endLine: 3,
          endColumn: 15,
        },
      ],
    },
    { code: `// ${text(150)}\nconst a = 1`, errors: LONG },
    { code: `// ${text(75)}\n// ${text(74)}\nconst a = 1`, errors: LONG },
    { code: `const a = 1 // ${text(150)}`, errors: LONG },
    { code: `/* ${text(150)} */\nconst a = 1`, errors: LONG },
    { code: '/*\n Line one.\n*/\nconst a = 1', errors: LONG },
    {
      code: `// Why: ${text(200)}\nconst a = 1`,
      errors: LONG,
    },
    {
      code: `// Note: why: ${text(200)}\nconst a = 1`,
      errors: LONG,
    },
    {
      code: `// ${text(150)}\nconst a = 1\n// ${text(150)}\nconst b = 2`,
      errors: [
        { messageId: 'longComment', line: 1 },
        { messageId: 'longComment', line: 3 },
      ],
    },
  ],
})

describe('long-comment under a disable comment', () => {
  const eslint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: {
      files: ['**/*.ts'],
      languageOptions: { parser: tseslint.parser },
      plugins: { comments: commentsPlugin },
      rules: { 'comments/long-comment': 'warn' },
    },
  })

  it('still reports after scripts/lint.ts restores suppressed messages', async () => {
    const code = `// eslint-disable-next-line comments/long-comment -- keep it\n// ${text(200)}\nconst a = 1`
    const [result] = unsuppress(
      await eslint.lintText(code, { filePath: 'a.ts' }),
    )

    expect(result?.messages.map((each) => each.ruleId)).toEqual([
      'comments/long-comment',
    ])
    expect(result?.warningCount).toBe(1)
  })
})
