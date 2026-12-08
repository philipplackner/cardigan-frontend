import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ESLint, type Linter } from 'eslint'
import { beforeAll, describe, expect, it } from 'vitest'
import { unsuppress } from '../../scripts/eslint/unsuppress.ts'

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
  restrictedSyntax: 'no-restricted-syntax',
  runtimeI18next: '@typescript-eslint/no-restricted-imports',
  hardcodedText: 'architecture/no-hardcoded-text',
  noConsole: 'no-console',
  noAlert: 'no-alert',
  disableNeedsReason: 'architecture/disable-needs-reason',
  floatingPromises: '@typescript-eslint/no-floating-promises',
  misusedPromises: '@typescript-eslint/no-misused-promises',
  paramNames: 'jsdoc/check-param-names',
  lineLength: 'max-len',
  nestingDepth: 'max-depth',
  cognitiveComplexity: 'sonarjs/cognitive-complexity',
}

const commentOfLength = (length: number) => `// ${'x'.repeat(length - 3)}`

const nestedIfs = (depth: number) =>
  `${'if (a) {\n'.repeat(depth)}return 1\n${'}\n'.repeat(depth)}`

const sequentialIfs = (count: number) =>
  Array.from(
    { length: count },
    (_, index) => `  if (a === ${index}) return ${index}`,
  ).join('\n')

const RULES_UNDER_TEST = Object.values(RULES)

const FORBIDDEN: { file: string; source: string; rule: string }[] = [
  {
    file: 'src/core/utils/longComment.ts',
    source: `${commentOfLength(121)}\nexport const a = 1`,
    rule: RULES.lineLength,
  },
  {
    file: 'src/core/utils/deepBlocks.ts',
    source: `export function deep(a: boolean) {\n${nestedIfs(4)}\n}`,
    rule: RULES.nestingDepth,
  },
  {
    file: 'scripts/deepBlocks.mjs',
    source: `export function deep(a) {\n${nestedIfs(4)}\n}`,
    rule: RULES.nestingDepth,
  },
  {
    file: 'src/core/utils/complex.ts',
    source: `export function complex(a: number) {\n${sequentialIfs(13)}\n  return -1\n}`,
    rule: RULES.cognitiveComplexity,
  },
  {
    file: 'src/core/utils/outdatedParam.ts',
    source:
      '/**\n * Formats a count.\n * @param amount The count.\n */\nexport const format = (count: number) => String(count)',
    rule: RULES.paramNames,
  },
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
  {
    file: 'src/features/boards/components/UsesClsx.tsx',
    source: "import { clsx } from 'clsx'\nexport const a = clsx('a')",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/core/ui/Button.tsx',
    source:
      "import { twMerge } from 'tailwind-merge'\nexport const a = twMerge('a')",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/app/shell/UsesClsx.tsx',
    source: "export { clsx } from 'clsx'",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/core/ui/cn.ts',
    source: "export { a } from '@/features/a'",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/features/labels/components/InlineIcon.tsx',
    source:
      'export const InlineIcon = () => <svg viewBox="0 0 16 16"><path d="M0 0" /></svg>',
    rule: RULES.restrictedSyntax,
  },
  {
    file: 'src/app/shell/InlineIcon.tsx',
    source: 'export const InlineIcon = () => <svg viewBox="0 0 16 16" />',
    rule: RULES.restrictedSyntax,
  },
  {
    file: 'src/features/boards/hooks/useMatchMedia.ts',
    source:
      "export const isPhone = () => window.matchMedia('(width < 640px)').matches",
    rule: RULES.restrictedProperties,
  },
  {
    file: 'src/app/shell/isPhone.ts',
    source:
      "export const isPhone = () => matchMedia('(width < 640px)').matches",
    rule: RULES.restrictedGlobals,
  },
  {
    file: 'src/features/boards/api/globalThisMatchMedia.ts',
    source:
      "export const isPhone = () => globalThis.matchMedia('(width < 640px)').matches",
    rule: RULES.restrictedProperties,
  },
  {
    file: 'src/features/boards/components/BareMatchMedia.tsx',
    source:
      "export const isPhone = () => matchMedia('(width < 640px)').matches",
    rule: RULES.restrictedGlobals,
  },
  {
    file: 'src/features/boards/components/StillReachesStorage.tsx',
    source: "export const read = () => window.localStorage.getItem('x')",
    rule: RULES.restrictedProperties,
  },
  {
    file: 'src/features/labels/hooks/useImportsI18next.ts',
    source: "import i18next from 'i18next'\nexport const t = i18next.t",
    rule: RULES.runtimeI18next,
  },
  {
    file: 'src/features/labels/api/importsI18next.ts',
    source: "import i18next from 'i18next'\nexport const t = i18next.t",
    rule: RULES.runtimeI18next,
  },
  {
    file: 'src/features/labels/components/ImportsI18nextSubpath.tsx',
    source: "export { a } from 'i18next/a'",
    rule: RULES.runtimeI18next,
  },
  {
    file: 'src/features/cards/components/StillImportsCoreApi.tsx',
    source: "export { a } from '@/core/api'",
    rule: RULES.presentationImports,
  },
  {
    file: 'src/features/boards/components/EmptyBoards.tsx',
    source: 'export const EmptyBoards = () => <p>No boards yet</p>',
    rule: RULES.hardcodedText,
  },
  {
    file: 'src/features/boards/components/CloseButton.tsx',
    source:
      'export const CloseButton = () => <IconButton label="Close" icon={CloseIcon} />',
    rule: RULES.hardcodedText,
  },
  {
    file: 'src/features/boards/components/SearchField.tsx',
    source: 'export const SearchField = () => <input aria-label="Search" />',
    rule: RULES.hardcodedText,
  },
  {
    file: 'src/features/boards/components/SearchTemplate.tsx',
    source: 'export const SearchField = () => <input placeholder={`Search`} />',
    rule: RULES.hardcodedText,
  },
  {
    file: 'src/core/ui/Hint.tsx',
    source: 'export const Hint = () => <span title="Hint">Hint</span>',
    rule: RULES.hardcodedText,
  },
  {
    file: 'src/app/shell/Title.tsx',
    source: 'export const Title = () => <h1>Cardigan</h1>',
    rule: RULES.hardcodedText,
  },
  {
    file: 'src/features/boards/utils/logs.ts',
    source: "console.log('x')",
    rule: RULES.noConsole,
  },
  {
    file: 'src/features/boards/utils/logs.test.ts',
    source: 'export const debug = (value: unknown) => console.debug(value)',
    rule: RULES.noConsole,
  },
  {
    file: 'src/features/boards/hooks/useConfirmDelete.ts',
    source: "export const ask = () => window.confirm('Delete?')",
    rule: RULES.noAlert,
  },
  {
    file: 'src/features/boards/hooks/useAlert.ts',
    source: "export const tell = () => alert('Done')",
    rule: RULES.noAlert,
  },
  {
    file: 'src/features/boards/components/Prompt.test.tsx',
    source: "export const ask = () => prompt('Name?')",
    rule: RULES.noAlert,
  },
  {
    file: 'src/features/cards/components/ReadsTime.tsx',
    source:
      'export const ReadsTime = () => {\n  const now = new Date()\n  return now.getTime()\n}',
    rule: RULES.restrictedSyntax,
  },
  {
    file: 'src/features/boards/hooks/useBoardViewModel.ts',
    source: 'export const useBoardViewModel = () => Date.now()',
    rule: RULES.restrictedSyntax,
  },
  {
    file: 'src/app/shell/startedAt.ts',
    source: 'export const startedAt = () => new Date()',
    rule: RULES.restrictedSyntax,
  },
  {
    file: 'src/features/cards/components/OwnQueryClient.test.tsx',
    source:
      "import { QueryClient } from '@tanstack/react-query'\nexport const client = new QueryClient()",
    rule: RULES.restrictedSyntax,
  },
  {
    file: 'src/features/cards/api/ownQueryClient.ts',
    source:
      "import { QueryClient } from '@tanstack/react-query'\nexport const client = new QueryClient()",
    rule: RULES.restrictedSyntax,
  },
  {
    file: 'src/core/api/otherQueryClient.ts',
    source:
      "import { QueryClient } from '@tanstack/react-query'\nexport const client = new QueryClient()",
    rule: RULES.restrictedSyntax,
  },
  {
    file: 'src/features/boards/components/MocksAlias.test.tsx',
    source: "vi.mock('@/core/ui/useIsPhoneLayout')",
    rule: RULES.restrictedSyntax,
  },
  {
    file: 'src/features/labels/components/MocksRelative.test.tsx',
    source: "vi.mock('../api/labelsQueries')",
    rule: RULES.restrictedSyntax,
  },
  {
    file: 'src/features/labels/components/MocksSibling.test.tsx',
    source: "vi.doMock('./LabelRow', () => ({}))",
    rule: RULES.restrictedSyntax,
  },
  {
    file: 'src/features/boards/components/MocksImport.test.tsx',
    source: "vi.mock(import('@/core/ui/useIsPhoneLayout'))",
    rule: RULES.restrictedSyntax,
  },
  {
    file: 'src/core/api/queryClient.ts',
    source: "vi.mock('./http')",
    rule: RULES.restrictedSyntax,
  },
  {
    file: 'src/features/boards/components/UsesFireEvent.test.tsx',
    source:
      "import { fireEvent, render } from '@testing-library/react'\nexport { fireEvent, render }",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/core/ui/UsesFireEvent.test.tsx',
    source:
      "import { fireEvent, render } from '@testing-library/react'\nexport { fireEvent, render }",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/app/UsesFireEvent.test.tsx',
    source:
      "import { fireEvent, render } from '@testing-library/react'\nexport { fireEvent, render }",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/core/ui/cn.ts',
    source:
      "import { fireEvent, render } from '@testing-library/react'\nexport { fireEvent, render }",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/features/boards/components/ProductionFireEvent.tsx',
    source:
      "import { fireEvent, render } from '@testing-library/react'\nexport { fireEvent, render }",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/testSetup.ts',
    source:
      "import { fireEvent, render } from '@testing-library/react'\nexport { fireEvent, render }",
    rule: RULES.restrictedImports,
  },
  {
    file: 'src/features/cards/hooks/useNoReason.ts',
    source:
      "import { useEffect } from 'react'\nexport function useNoReason(id: string) {\n  // eslint-disable-next-line react-hooks/exhaustive-deps\n  useEffect(() => console.info(id), [])\n}",
    rule: RULES.disableNeedsReason,
  },
  {
    file: 'src/features/cards/hooks/useBlankReason.ts',
    source: "// eslint-disable-next-line no-console --  \nconsole.log('x')",
    rule: RULES.disableNeedsReason,
  },
  {
    file: 'src/core/utils/disablesReasonRule.ts',
    source:
      'export const a = 1 // eslint-disable-line architecture/disable-needs-reason',
    rule: RULES.disableNeedsReason,
  },
  {
    file: 'src/core/utils/disablesEverything.ts',
    source: '/* eslint-disable */\nexport const a = 1',
    rule: RULES.disableNeedsReason,
  },
  {
    file: 'scripts/noReason.ts',
    source: '// eslint-disable-next-line no-debugger\ndebugger',
    rule: RULES.disableNeedsReason,
  },
  {
    file: 'src/features/boards/components/MissingAwait.test.tsx',
    source:
      "import userEvent from '@testing-library/user-event'\nexport async function clickIt(button: HTMLElement) {\n  const user = userEvent.setup()\n  user.click(button)\n}",
    rule: RULES.floatingPromises,
  },
  {
    file: 'src/features/boards/hooks/useRefreshBoards.ts',
    source:
      "import type { QueryClient } from '@tanstack/react-query'\nexport function useRefreshBoards(queryClient: QueryClient) {\n  return () => {\n    queryClient.invalidateQueries({ queryKey: ['boards'] })\n  }\n}",
    rule: RULES.floatingPromises,
  },
  {
    file: 'src/features/boards/components/SaveButton.tsx',
    source:
      'export const SaveButton = ({ save }: { save: () => Promise<void> }) => <button type="button" onClick={save} />',
    rule: RULES.misusedPromises,
  },
]

const ALLOWED: { file: string; source: string }[] = [
  {
    file: 'src/core/utils/commentAtLimit.ts',
    source: `${commentOfLength(120)}\nexport const a = 1`,
  },
  {
    file: 'src/core/utils/longString.ts',
    source: `export const a = '${'x'.repeat(130)}'\nexport const b = \`${'x'.repeat(130)}\``,
  },
  {
    file: 'src/core/utils/blocksAtLimit.ts',
    source: `export function deep(a: boolean) {\n${nestedIfs(3)}return 0\n}`,
  },
  {
    file: 'src/core/utils/complexityAtLimit.ts',
    source: `export function complex(a: number) {\n${sequentialIfs(12)}\n  return -1\n}`,
  },
  {
    file: 'src/core/utils/matchingParam.ts',
    source:
      '/**\n * Formats a count.\n * @param count The count.\n */\nexport const format = (count: number) => String(count)',
  },
  {
    file: 'src/features/boards/hooks/useDiscardedPromises.tsx',
    source:
      "import type { QueryClient } from '@tanstack/react-query'\nimport type { FormEvent } from 'react'\nexport function useDiscardedPromises(queryClient: QueryClient, submit: (event: FormEvent) => Promise<void>) {\n  void queryClient.invalidateQueries({ queryKey: ['boards'] })\n  return <form onSubmit={(event) => void submit(event)} />\n}",
  },
  {
    file: 'src/features/boards/components/AwaitsUser.test.tsx',
    source:
      "import userEvent from '@testing-library/user-event'\nexport async function clickIt(button: HTMLElement) {\n  const user = userEvent.setup()\n  await user.click(button)\n}",
  },
  {
    file: 'src/core/utils/controlCharacters.ts',
    source:
      '// eslint-disable-next-line no-control-regex -- matching control characters is the rule\nexport const CONTROL = /\\x00/',
  },
  {
    file: 'src/features/boards/components/RendersScreen.test.tsx',
    source:
      "import { render, screen } from '@testing-library/react'\nexport { render, screen }",
  },
  {
    file: 'src/features/boards/components/MocksLibrary.test.tsx',
    source:
      "vi.mock('some-library')\nvi.mock(import('some-library'))\nvi.mock('@tanstack/react-query')",
  },
  {
    file: 'src/core/api/queryClient.ts',
    source:
      "import { QueryClient } from '@tanstack/react-query'\nconst defaultOptions = {}\nexport const createQueryClient = () => new QueryClient({ defaultOptions })",
  },
  {
    file: 'src/features/boards/api/boardMapper.ts',
    source:
      'export const toBoard = (dto: { createdAt: string }) => [new Date(dto.createdAt), new Date(0)]',
  },
  {
    file: 'src/features/boards/testing/createInMemoryBoardsDataAccess.ts',
    source: 'export const createdAt = () => new Date()',
  },
  {
    file: 'src/features/boards/components/Times.test.tsx',
    source: 'export const times = [new Date(), Date.now()]',
  },
  {
    file: 'src/core/utils/ClockContext.ts',
    source: 'export const clock = () => new Date()',
  },
  {
    file: 'src/app/rootErrorHandlers.ts',
    source: 'export const report = (error: unknown) => console.error(error)',
  },
  {
    file: 'src/features/boards/hooks/useLocalConfirm.ts',
    source:
      'export function useLocalConfirm() {\n  const confirm = () => true\n  return confirm()\n}',
  },
  {
    file: 'src/preview/sections/Buttons.tsx',
    source: 'export const Buttons = () => <h2>Buttons</h2>',
  },
  {
    file: 'src/features/boards/components/OpenButton.test.tsx',
    source: 'export const a = <button aria-label="Open">Open</button>',
  },
  {
    file: 'src/features/boards/testing/renderBoard.tsx',
    source: 'export const a = <p>Board</p>',
  },
  {
    file: 'src/features/boards/components/Translated.tsx',
    source:
      'export const Translated = ({ t }: { t: (key: string) => string }) => <p title={t("a")}>{t("empty.title")}<IconButton label={t("close")} /></p>',
  },
  {
    file: 'src/features/boards/components/Separators.tsx',
    source:
      'export const Separators = () => <p><span>·</span><span> — </span></p>',
  },
  {
    file: 'src/features/boards/components/SubmitButton.tsx',
    source:
      'export const SubmitButton = () => <Button variant="primary" type="submit" />',
  },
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
  {
    file: 'src/core/ui/cn.ts',
    source:
      "import { clsx } from 'clsx'\nimport { twMerge } from 'tailwind-merge'\nexport const cn = (a: string) => twMerge(clsx(a))",
  },
  {
    file: 'src/core/ui/icons/AIcon.tsx',
    source: 'export const AIcon = () => <svg viewBox="0 0 16 16" />',
  },
  {
    file: 'src/core/ui/useIsPhoneLayout.ts',
    source:
      "export const isPhone = () => window.matchMedia('(width < 640px)').matches",
  },
  {
    file: 'src/features/cards/testing/matchMediaStub.ts',
    source: 'window.matchMedia = () => ({}) as MediaQueryList',
  },
  {
    file: 'src/features/boards/components/UsesMatchMedia.test.tsx',
    source:
      "import { clsx } from 'clsx'\nimport i18next from 'i18next'\nexport const a = [clsx('a'), i18next.t, matchMedia('(width < 640px)'), <svg />]",
  },
  {
    file: 'src/preview/sections/Icons.tsx',
    source:
      "import { clsx } from 'clsx'\nexport const Icons = () => <svg className={clsx('a')} />",
  },
  {
    file: 'src/features/auth/utils/a.ts',
    source:
      "import type { TFunction } from 'i18next'\nexport const title = (t: TFunction) => t('title')",
  },
  {
    file: 'src/features/auth/components/TypeImportsI18next.tsx',
    source:
      "import type { TFunction } from 'i18next'\nexport const title = (t: TFunction) => t('title')",
  },
  {
    file: 'src/features/auth/testing/testT.ts',
    source: "import i18next from 'i18next'\nexport const t = i18next.t",
  },
]

const repoRoot = fileURLToPath(new URL('../..', import.meta.url))

const eslint = new ESLint({
  cwd: repoRoot,
  overrideConfigFile: 'eslint.config.mjs',
})

// Type-aware linting only parses files a tsconfig includes, so missing fixtures move to `__lintFixtures__`.
function lintedPath(file: string) {
  const isTypeChecked = /^src\/.*\.tsx?$/.test(file)
  if (!isTypeChecked || existsSync(path.join(repoRoot, file))) return file
  return path.posix.join(
    path.posix.dirname(file),
    '__lintFixtures__',
    path.posix.basename(file),
  )
}

async function messagesFor(
  file: string,
  source: string,
): Promise<Linter.LintMessage[]> {
  const results = await eslint.lintText(`${source}\n`, {
    filePath: lintedPath(file),
  })
  const messages = unsuppress(results).flatMap((result) => result.messages)
  const withoutRule = messages.filter(
    (message) => message.fatal === true || message.ruleId === null,
  )
  if (withoutRule.length > 0) {
    throw new Error(
      `${file} produced messages without a rule: ${withoutRule.map((message) => message.message).join('; ')}`,
    )
  }
  return messages
}

describe('lint boundaries', () => {
  // The first type-aware lint builds the TypeScript program, which can take longer than one test's timeout.
  beforeAll(async () => {
    await messagesFor('src/core/utils/warmUp.ts', 'export const warmUp = 1')
  }, 60_000)

  it.each(FORBIDDEN)('$file reports $rule', async ({ file, source, rule }) => {
    expect(await messagesFor(file, source)).toContainEqual(
      expect.objectContaining({ ruleId: rule, severity: 2 }),
    )
  })

  it('suppresses a rule only on the line after a disable comment with a reason', async () => {
    const messages = await messagesFor(
      'src/features/boards/utils/suppressed.ts',
      "// eslint-disable-next-line no-console -- dev-only output\nconsole.log('a')\nconsole.log('b')",
    )

    expect(messages.map((message) => [message.ruleId, message.line])).toEqual([
      [RULES.noConsole, 3],
    ])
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
