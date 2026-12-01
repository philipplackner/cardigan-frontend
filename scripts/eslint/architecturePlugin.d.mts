import type { ESLint } from 'eslint'

export declare const architecturePlugin: ESLint.Plugin & {
  rules: NonNullable<ESLint.Plugin['rules']>
}
