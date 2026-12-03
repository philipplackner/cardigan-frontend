import type { ESLint, Rule } from 'eslint'

export declare const commentsPlugin: ESLint.Plugin & {
  rules: {
    'no-private-doc': Rule.RuleModule
    'long-comment': Rule.RuleModule
  }
}
