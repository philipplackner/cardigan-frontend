import type { ESLint, Rule } from 'eslint'

export declare const architecturePlugin: ESLint.Plugin & {
  rules: {
    'data-access-returns-promise': Rule.RuleModule
    'screen-props-only': Rule.RuleModule
    'test-location': Rule.RuleModule
    'no-hardcoded-text': Rule.RuleModule
    'disable-needs-reason': Rule.RuleModule
  }
}
