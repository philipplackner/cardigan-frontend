import { fileURLToPath } from 'node:url'
import { ESLint, type Linter } from 'eslint'
import { describe, expect, it } from 'vitest'

const RULES = {
  restrictedImports: 'no-restricted-imports',
  noDefaultExport: 'import-x/no-default-export',
  typeDefinitions: '@typescript-eslint/consistent-type-definitions',
  noExplicitAny: '@typescript-eslint/no-explicit-any',
  dataAccessReturnsPromise: 'architecture/data-access-returns-promise',
  frameworkFreeDomain: '@typescript-eslint/no-restricted-imports',
  presentationImports: '@typescript-eslint/no-restricted-imports',
  restrictedGlobals: 'no-restricted-globals',
  restrictedProperties: 'no-restricted-properties',
  screenPropsOnly: 'architecture/screen-props-only',
  immutability: 'react-hooks/immutability',
  testLocation: 'architecture/test-location',
}

const RULES_UNDER_TEST = Object.values(RULES)

const FORBIDDEN: { file: string; source: string; rule: string }[] = [
  {
    file: 'src/core/coreImportsFeature.ts',
    source: "export { a } from '@/features/boards/api/a'",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/core/auth/coreAuthImportsFeature.ts',
    source: "export { LoginRoot } from '@/features/auth/index'",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/core/auth/coreAuthClimbsIntoFeatures.ts',
    source: "export { a } from '../../features/auth/a'",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/core/coreImportsApp.ts',
    source: "export { App } from '@/app/App'",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/core/utils/coreClimbsIntoApp.ts',
    source: "export { App } from '../../app/App'",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/core/utils/coreClimbsIntoFeatures.ts',
    source: "export { a } from '../../features/boards/a'",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/features/boards/featureImportsFeature.ts',
    source: "export { a } from '@/features/cards/a'",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/features/boards/featureImportsApp.ts',
    source: "export { App } from '@/app/App'",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/features/boards/api/featureClimbsIntoApp.ts',
    source: "export { App } from '../../../app/App'",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/features/boards/featureImportsRadix.ts',
    source: "export { Root } from '@radix-ui/react-dialog'",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/features/boards/featureImportsUnifiedRadix.ts',
    source: "export { Dialog } from 'radix-ui'",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/features/boards/featureImportsUnifiedRadixSubpath.ts',
    source: "export { Root } from 'radix-ui/internal'",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/core/utils/defaultExport.ts',
    source: 'export default 1',
    rule: RULES.noDefaultExport,
  },
  {
    file: 'src/core/utils/interfaceDefinition.ts',
    source: 'export interface Point { x: number }',
    rule: RULES.typeDefinitions,
  },
  {
    file: 'src/core/utils/explicitAny.ts',
    source: 'export const value: any = 1',
    rule: RULES.noExplicitAny,
  },
  {
    file: 'src/features/labels/dataAccessMethodReturnsValue.ts',
    source: 'export type LabelsDataAccess = { listLabels(): string[] }',
    rule: RULES.dataAccessReturnsPromise,
  },
  {
    file: 'src/features/labels/dataAccessPropertyReturnsValue.ts',
    source:
      'export type LabelsDataAccess = { deleteLabel: (id: string) => void }',
    rule: RULES.dataAccessReturnsPromise,
  },
  {
    file: 'src/features/boards/utils/domainImportsReact.ts',
    source: "export { useState } from 'react'",
    rule: RULES.frameworkFreeDomain,
  },
  {
    file: 'src/features/labels/types.ts',
    source: "export { LABEL_COLORS } from '@/core/ui'",
    rule: RULES.frameworkFreeDomain,
  },
  {
    file: 'src/features/boards/boardView/utils/nestedDomainImportsI18next.ts',
    source: "import i18next from 'i18next'\nexport const t = i18next.t",
    rule: RULES.frameworkFreeDomain,
  },
  {
    file: 'src/features/boards/utils/domainImportsCoreApiSubpath.ts',
    source: "export { a } from '@/core/api/generated/a'",
    rule: RULES.frameworkFreeDomain,
  },
  {
    file: 'src/features/boards/utils/domainImportsOtherFeature.ts',
    source: "export { a } from '@/features/cards/a'",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/features/boards/components/A.tsx',
    source: "export const load = () => fetch('/api/v1/boards')",
    rule: RULES.restrictedGlobals,
  },
  {
    file: 'src/features/labels/hooks/useA.ts',
    source: "export const read = () => window.localStorage.getItem('x')",
    rule: RULES.restrictedProperties,
  },
  {
    file: 'src/features/labels/hooks/useGlobalThisFetch.ts',
    source: "export const load = () => globalThis.fetch('/api/v1/labels')",
    rule: RULES.restrictedProperties,
  },
  {
    file: 'src/features/boards/boardView/components/NestedUsesStorage.tsx',
    source: "export const read = () => sessionStorage.getItem('x')",
    rule: RULES.restrictedGlobals,
  },
  {
    file: 'src/features/cards/components/ImportsGeneratedApi.tsx',
    source: "export { a } from '@/core/api/generated/a'",
    rule: RULES.presentationImports,
  },
  {
    file: 'src/features/cards/hooks/useImportsHttpClient.ts',
    source: "export { a } from '@/core/api'",
    rule: RULES.presentationImports,
  },
  {
    file: 'src/features/boards/components/StorageInTest.test.tsx',
    source: "export const read = () => localStorage.getItem('x')",
    rule: RULES.restrictedGlobals,
  },
  {
    file: 'src/features/labels/components/ScreenCallsViewModel.tsx',
    source:
      'export function LabelsPageScreen() {\n  const vm = useLabelsPageViewModel()\n  return <div>{vm.title}</div>\n}',
    rule: RULES.screenPropsOnly,
  },
  {
    file: 'src/features/boards/components/ScreenCallsQuery.tsx',
    source:
      "import { useQuery, useQueryClient } from '@tanstack/react-query'\nexport function BoardListScreen() {\n  const query = useQuery({ queryKey: ['a'] })\n  const client = useQueryClient()\n  return <div>{String(query.data)}{String(client)}</div>\n}",
    rule: RULES.screenPropsOnly,
  },
  {
    file: 'src/features/cards/components/ScreenCallsDataAccess.tsx',
    source:
      'export function CardDetailScreen() {\n  const dataAccess = useCardsDataAccess()\n  return <div>{String(dataAccess)}</div>\n}',
    rule: RULES.screenPropsOnly,
  },
  {
    file: 'src/features/auth/components/ScreenTakesViewModel.tsx',
    source:
      "import type { LoginViewModel } from '../hooks/useLoginViewModel'\nexport function LoginScreen({ viewModel }: { viewModel: LoginViewModel }) {\n  return <div>{String(viewModel)}</div>\n}",
    rule: RULES.screenPropsOnly,
  },
  {
    file: 'src/features/transfer/components/ArrowScreen.tsx',
    source:
      'export const ImportScreen = () => {\n  useImportViewModel()\n  return null\n}',
    rule: RULES.screenPropsOnly,
  },
  {
    file: 'src/features/labels/components/MutatesProps.tsx',
    source:
      'export function LabelList(props: { state: { labels: string[] } }) {\n  props.state.labels = []\n  return <ul>{props.state.labels.length}</ul>\n}',
    rule: RULES.immutability,
  },
  {
    file: 'src/features/labels/components/MutatesDestructuredProps.tsx',
    source:
      'export function LabelList({ state }: { state: { labels: string[] } }) {\n  state.labels = []\n  return <ul>{state.labels.length}</ul>\n}',
    rule: RULES.immutability,
  },
  {
    file: 'src/features/labels/components/MutatesState.tsx',
    source:
      "import { useState } from 'react'\nexport function Counter() {\n  const [s] = useState({ n: 1 })\n  s.n = 2\n  return <p>{s.n}</p>\n}",
    rule: RULES.immutability,
  },
  {
    file: 'src/features/labels/__tests__/labelName.test.ts',
    source: "it('works', () => {})",
    rule: RULES.testLocation,
  },
  {
    file: 'tests/labels.test.ts',
    source: "it('works', () => {})",
    rule: RULES.testLocation,
  },
]

const ALLOWED: { file: string; source: string }[] = [
  {
    file: 'src/core/coreImportsCore.ts',
    source: "export { a } from '@/core/utils/a'",
  },
  {
    file: 'src/features/boards/components/featureImportsOwnAndCore.ts',
    source: "export { a } from '../api/a'\nexport { b } from '@/core/ui/a'",
  },
  {
    file: 'src/features/boards/components/featureImportsCoreAuth.ts',
    source: "export { useSession } from '@/core/auth/SessionContext'",
  },
  {
    file: 'src/app/appImportsFeature.ts',
    source: "export { a } from '@/features/boards/a'",
  },
  {
    file: 'foo.config.ts',
    source: 'export default 1',
  },
  {
    file: 'src/features/labels/dataAccessReturnsPromise.ts',
    source:
      'export type LabelsDataAccess = { listLabels(): Promise<string[]>; deleteLabel: (id: string) => Promise<void> }',
  },
  {
    file: 'src/features/labels/otherTypeReturnsValue.ts',
    source: 'export type LabelPickerState = { selected(): string[] }',
  },
  {
    file: 'src/features/labels/testing/testDoubleReturnsValue.ts',
    source:
      "import type { LabelsDataAccess } from '../types'\nexport type InMemoryLabelsDataAccess = LabelsDataAccess & { reset(): void }",
  },
  {
    file: 'src/features/labels/types.ts',
    source:
      "import type { LabelColor } from '@/core/ui'\nexport type Label = { color: LabelColor }",
  },
  {
    file: 'src/features/cards/utils/domainImportsCoreUtils.ts',
    source: "export { checkText } from '@/core/utils/text'",
  },
  {
    file: 'src/features/boards/utils/domainTest.test.ts',
    source: "import i18next from 'i18next'\nexport const t = i18next.t",
  },
  {
    file: 'src/features/labels/hooks/useA.ts',
    source: "export { useLabels } from '../api/labelsQueries'",
  },
  {
    file: 'src/features/labels/api/dataLayerFetch.ts',
    source: "export const load = () => fetch('/api/v1/labels')",
  },
  {
    file: 'src/features/boards/components/QueryClientInTest.test.tsx',
    source: "export { createTestQueryClient } from '@/core/api/queryClient'",
  },
  {
    file: 'src/features/auth/components/RootAndScreen.tsx',
    source:
      "import { useTranslation } from 'react-i18next'\nexport function LoginRoot() {\n  const vm = useLoginViewModel()\n  return <LoginScreen state={vm.state} onSubmit={vm.submit} />\n}\nexport function LoginScreen({ state, onSubmit }: { state: { email: string }; onSubmit: () => void }) {\n  const { t } = useTranslation('auth')\n  return <form onSubmit={onSubmit}>{t('title')}{state.email}</form>\n}",
  },
  {
    file: 'src/features/labels/components/ReplacesState.tsx',
    source:
      "import { useState } from 'react'\nexport function Counter() {\n  const [s, setS] = useState({ n: 1 })\n  return <button onClick={() => setS({ n: s.n + 1 })}>{s.n}</button>\n}",
  },
  {
    file: 'src/features/labels/utils/labelName.test.ts',
    source: "it('works', () => {})",
  },
  {
    file: 'scripts/coverageArgs.test.ts',
    source: "it('works', () => {})",
  },
]

const eslint = new ESLint({
  cwd: fileURLToPath(new URL('../..', import.meta.url)),
  overrideConfigFile: 'eslint.config.mjs',
})

async function messagesFor(
  file: string,
  source: string,
): Promise<Linter.LintMessage[]> {
  const results = await eslint.lintText(`${source}\n`, { filePath: file })
  return results.flatMap((result) => result.messages)
}

describe('lint boundaries', () => {
  it.each(FORBIDDEN)('$file reports $rule', async ({ file, source, rule }) => {
    expect(await messagesFor(file, source)).toContainEqual(
      expect.objectContaining({ ruleId: rule, severity: 2 }),
    )
  })

  it.each(ALLOWED)(
    '$file reports none of the rules under test',
    async ({ file, source }) => {
      const ruleIds = (await messagesFor(file, source)).map((m) => m.ruleId)
      expect(
        ruleIds.filter((id) => id !== null && RULES_UNDER_TEST.includes(id)),
      ).toEqual([])
    },
  )
})
