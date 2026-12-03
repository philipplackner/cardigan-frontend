# web-static-analysis Specification

## Purpose
Defines the terminal commands that statically analyze the web client's source code and the rules they enforce, including the import boundaries between `app`, `core` and features.

## Requirements

### Requirement: Lint command
`npm run lint` SHALL statically analyze the web client's source files and print every finding with file, line and rule. It SHALL exit non-zero when at least one finding is an error, and exit with success when there are only warnings or no findings. It SHALL NOT change any file.

#### Scenario: Clean code
- **WHEN** a developer runs `npm run lint` on code with no findings
- **THEN** the command exits with success

#### Scenario: An error is found
- **WHEN** a source file breaks a rule configured as an error
- **THEN** the command prints the file, line and rule and exits non-zero

#### Scenario: Only warnings are found
- **WHEN** the only findings are warnings
- **THEN** the command prints them and exits with success

#### Scenario: Current code base
- **WHEN** `npm run lint` runs on the code base right after this change
- **THEN** it reports no errors

### Requirement: Lint fix command
`npm run lint:fix` SHALL run the same analysis as `npm run lint`, apply the automatic fixes the rules offer to the files, and report the findings that remain with the same exit code rules as `npm run lint`.

#### Scenario: Fixable finding
- **WHEN** a file has a finding whose rule offers an automatic fix and a developer runs `npm run lint:fix`
- **THEN** the file is rewritten without that finding and the finding is not reported

#### Scenario: Unfixable finding
- **WHEN** a file has an error without an automatic fix
- **THEN** `npm run lint:fix` leaves it, reports it and exits non-zero

### Requirement: Analyzed files
The lint commands SHALL analyze the repo's TypeScript and JavaScript files (`.ts`, `.tsx`, `.js`, `.mjs`), including tests and config files. They SHALL NOT analyze generated API code (`src/core/api/generated/**`), the generated route tree (`src/app/routeTree.gen.ts`), build output (`dist/**`), coverage and mutation reports (`coverage/**`, `reports/**`), Stryker's temp folder (`.stryker-tmp/**`), the `.claude/` folder (agent config and worktrees) or `node_modules`.

#### Scenario: Generated code is skipped
- **WHEN** a file under `src/core/api/generated/` or `src/app/routeTree.gen.ts` breaks a rule
- **THEN** `npm run lint` does not report it

#### Scenario: Worktrees under .claude are skipped
- **WHEN** a file under `.claude/worktrees/` breaks a rule
- **THEN** `npm run lint` does not report it

#### Scenario: Test and config files are checked
- **WHEN** a `*.test.tsx` file or a `*.config.ts` file breaks a rule
- **THEN** `npm run lint` reports it

### Requirement: Recommended rule baseline
The lint commands SHALL enforce the standard recommended JavaScript rules, the recommended TypeScript rules that need no type information, and the recommended React hooks rules. Unused variables, parameters and caught errors whose name starts with `_` SHALL NOT be reported.

#### Scenario: Unused variable
- **WHEN** a source file declares a local variable `value` that is never used
- **THEN** `npm run lint` reports an error

#### Scenario: Underscore-prefixed name
- **WHEN** a source file declares a variable `_unused`, a function parameter `_event` or a caught error `_error` that is never used
- **THEN** `npm run lint` does not report it

#### Scenario: Hook called conditionally
- **WHEN** a component calls a React hook inside an `if` block
- **THEN** `npm run lint` reports an error

### Requirement: Core import boundary
The lint commands SHALL report an error when a file under `src/core/` imports from `src/app/` or `src/features/`, through the `@/app` or `@/features` alias or through a relative path. The message SHALL say that core must not import from app or features.

#### Scenario: Core imports a feature
- **WHEN** `src/core/auth/x.ts` imports `@/features/auth/index` or `../../features/auth/a`
- **THEN** `npm run lint` reports an error saying core must not import from app or features

#### Scenario: Core imports the app
- **WHEN** a file under `src/core/` imports `@/app/App` or `../../app/App`
- **THEN** `npm run lint` reports an error

#### Scenario: Core imports core
- **WHEN** a file under `src/core/` imports `@/core/utils/a`
- **THEN** `npm run lint` does not report it

### Requirement: Feature import boundary
The lint commands SHALL report an error when a file under `src/features/` imports from `src/app/` (through the alias or a relative path) or from another feature through the `@/features` alias. Relative imports inside one feature and imports from `@/core` SHALL stay allowed.

#### Scenario: Feature imports another feature
- **WHEN** a file under `src/features/boards/` imports `@/features/cards/a`
- **THEN** `npm run lint` reports an error saying features must not import from app or other features

#### Scenario: Feature imports the app
- **WHEN** a file under `src/features/` imports from `@/app` or climbs into `src/app/` with a relative path
- **THEN** `npm run lint` reports an error

#### Scenario: Import inside a feature or from core
- **WHEN** a file under `src/features/boards/` imports `../api/boardQueries` from the same feature or `@/core/ui/Button`
- **THEN** `npm run lint` does not report it

### Requirement: No direct Radix imports in features
The lint commands SHALL report an error when a file under `src/features/` imports `radix-ui`, `radix-ui/*` or `@radix-ui/*`. The message SHALL say to use the components from `@/core/ui`.

#### Scenario: Feature imports Radix directly
- **WHEN** a file under `src/features/` imports `radix-ui`, `radix-ui/internal` or `@radix-ui/react-dialog`
- **THEN** `npm run lint` reports an error saying to use the components from `@/core/ui`

### Requirement: Boundary rules are guarded by a test
`npm test` SHALL include a test that lints a fixture for every boundary and convention case in this spec that must be reported, and a fixture for every case that must stay allowed. It SHALL fail when a forbidden fixture is no longer reported with the expected rule at error severity, or when an allowed fixture is reported by one of those rules at any severity.

#### Scenario: A boundary rule stops working
- **WHEN** the config no longer reports a feature importing another feature and `npm test` runs
- **THEN** the boundary test fails

#### Scenario: A boundary rule is downgraded to a warning
- **WHEN** the config reports a feature importing another feature as a warning instead of an error and `npm test` runs
- **THEN** the boundary test fails

#### Scenario: A convention rule stops working
- **WHEN** the config no longer reports a default export under `src/` and `npm test` runs
- **THEN** the boundary test fails

#### Scenario: An allowed import gets reported
- **WHEN** the config starts reporting an import from `@/core` inside a feature and `npm test` runs
- **THEN** the boundary test fails

### Requirement: Code conventions
The lint commands SHALL report an error for:
- a default export, except in files named `*.config.ts` or `*.config.mjs`;
- an `interface` declaration (object types use a `type` alias);
- an explicit `any` type.

#### Scenario: Default export in source
- **WHEN** a file under `src/` contains `export default`
- **THEN** `npm run lint` reports an error

#### Scenario: Default export in a config file
- **WHEN** `vite.config.ts` contains `export default`
- **THEN** `npm run lint` does not report it

#### Scenario: Interface declaration
- **WHEN** a source file declares `interface Props { ... }`
- **THEN** `npm run lint` reports an error

#### Scenario: Explicit any
- **WHEN** a source file uses `any` as a type
- **THEN** `npm run lint` reports an error

### Requirement: Fast refresh exports
The lint commands SHALL report a warning, not an error, when a `.tsx` file that exports at least one React component also exports something else, unless that extra export is a `const` initialized with a string, number, boolean or template literal.

#### Scenario: Component file exports a function
- **WHEN** a `.tsx` file exports a component and a helper function
- **THEN** `npm run lint` reports a warning and still exits with success

#### Scenario: Component file exports a constant
- **WHEN** a `.tsx` file exports a component and `export const PAGE_SIZE = 20`
- **THEN** `npm run lint` does not report it

#### Scenario: Component file exports an object constant
- **WHEN** a `.tsx` file exports a component and `export const OPTIONS = { size: 20 }`
- **THEN** `npm run lint` reports a warning and still exits with success

### Requirement: Targeted rule suppression
A finding SHALL be suppressible for a single line with a disable comment that names the rule and gives a reason after `--` (see "Disable comments give a reason"). Such a comment SHALL NOT turn the rule off for other lines.

#### Scenario: Suppressed line
- **WHEN** a line breaks a rule and the line before it has a disable-next-line comment naming that rule with a `-- reason`
- **THEN** `npm run lint` does not report that line

#### Scenario: Next line is not suppressed
- **WHEN** the line after the suppressed line breaks the same rule
- **THEN** `npm run lint` reports it

### Requirement: DataAccess methods are asynchronous
The lint commands SHALL report an error when a method or function-typed property of a type alias whose name ends in `DataAccess` under `src/`, outside `testing/` folders, has no return type annotation or a return type other than `Promise<...>`.

#### Scenario: Method returns a plain value
- **WHEN** a file declares `type LabelsDataAccess = { listLabels(): Label[] }`
- **THEN** `npm run lint` reports an error on `listLabels`

#### Scenario: Function-typed property returns a plain value
- **WHEN** a file declares `type LabelsDataAccess = { deleteLabel: (id: string) => void }`
- **THEN** `npm run lint` reports an error on `deleteLabel`

#### Scenario: Method returns a Promise
- **WHEN** a file declares `type LabelsDataAccess = { listLabels(): Promise<Label[]>; deleteLabel: (id: string) => Promise<void> }`
- **THEN** `npm run lint` does not report it

#### Scenario: Other types are not checked
- **WHEN** a file declares `type LabelPickerState = { selected(): string[] }`
- **THEN** `npm run lint` does not report it under this rule

#### Scenario: Test double in a testing folder
- **WHEN** `src/features/labels/testing/a.ts` declares `type InMemoryLabelsDataAccess = LabelsDataAccess & { reset(): void }`
- **THEN** `npm run lint` does not report it under this rule

### Requirement: Feature domain is framework-free
The lint commands SHALL report an error when a production file that is a feature's `types.ts` or lies in a feature's `utils/` folder (under `src/features/`, at any depth) imports `react`, `react-dom`, `@tanstack/*`, `i18next`, `react-i18next`, `radix-ui`, `@radix-ui/*`, `react-hook-form`, `@/core/ui`, `@/core/auth` or `@/core/api` (with subpaths). Imports declared with `import type` SHALL stay allowed. Test files (`*.test.ts`, `*.test.tsx`) SHALL NOT be checked by this rule.

#### Scenario: Util imports React at runtime
- **WHEN** `src/features/boards/utils/a.ts` contains `import { useState } from 'react'`
- **THEN** `npm run lint` reports an error saying the feature domain must not depend on frameworks

#### Scenario: Domain types import core UI at runtime
- **WHEN** `src/features/labels/types.ts` contains `import { LABEL_COLORS } from '@/core/ui'`
- **THEN** `npm run lint` reports an error

#### Scenario: Nested feature util imports i18next
- **WHEN** `src/features/boards/boardView/utils/a.ts` contains `import i18next from 'i18next'`
- **THEN** `npm run lint` reports an error

#### Scenario: Type-only import
- **WHEN** `src/features/labels/types.ts` contains `import type { LabelColor } from '@/core/ui'`
- **THEN** `npm run lint` does not report it

#### Scenario: Import from core utilities
- **WHEN** `src/features/cards/utils/a.ts` contains `import { checkText } from '@/core/utils/text'`
- **THEN** `npm run lint` does not report it

#### Scenario: Test file in utils
- **WHEN** `src/features/boards/utils/a.test.ts` contains `import i18next from 'i18next'`
- **THEN** `npm run lint` does not report it under this rule

#### Scenario: Current code base
- **WHEN** `npm run lint` runs on the code base after this change
- **THEN** it reports no error under this rule, because the test helper that builds a translation function with `i18next` lives in the auth feature's `testing/` folder instead of `utils/`

### Requirement: Presentation reaches no network or storage
The lint commands SHALL report an error when a file in a feature's `components/` or `hooks/` folder (at any depth) uses `fetch`, `XMLHttpRequest`, `WebSocket`, `localStorage`, `sessionStorage` or `indexedDB`, directly or through `window` or `globalThis`, or, unless it is a test file, imports `@/core/api` (with subpaths). Imports from the feature's own `api/` folder SHALL stay allowed.

#### Scenario: Component calls fetch
- **WHEN** `src/features/boards/components/A.tsx` calls `fetch('/api/v1/boards')`
- **THEN** `npm run lint` reports an error saying presentation code must not reach the network or storage

#### Scenario: View-model hook uses storage through window
- **WHEN** `src/features/labels/hooks/useA.ts` calls `window.localStorage.getItem('x')`
- **THEN** `npm run lint` reports an error

#### Scenario: Component imports generated API code
- **WHEN** a file under `src/features/cards/components/` imports `@/core/api/generated/a`
- **THEN** `npm run lint` reports an error

#### Scenario: Hook uses a query hook from the feature's api folder
- **WHEN** `src/features/labels/hooks/useA.ts` imports `useLabels` from `../api/labelsQueries`
- **THEN** `npm run lint` does not report it

#### Scenario: Test sets up a QueryClient
- **WHEN** `src/features/boards/components/A.test.tsx` imports `createTestQueryClient` from `@/core/api/queryClient`
- **THEN** `npm run lint` does not report it under this rule

#### Scenario: Test uses storage
- **WHEN** `src/features/boards/components/A.test.tsx` calls `localStorage.getItem('x')`
- **THEN** `npm run lint` reports an error

#### Scenario: Data layer may use the network
- **WHEN** a file under `src/features/labels/api/` calls `fetch`
- **THEN** `npm run lint` does not report it under this rule

### Requirement: Screens receive data only through props
The lint commands SHALL report an error when a function component under `src/` whose name ends in `Screen` calls a hook whose name starts with `use` and ends in `ViewModel` or `DataAccess`, or a TanStack Query hook, or when its props type refers to a type whose name ends in `ViewModel`. Other hooks SHALL stay allowed. The check applies per function, so a Root component in the same file may call these hooks.

#### Scenario: Screen calls a view-model hook
- **WHEN** `function LabelsPageScreen() { const vm = useLabelsPageViewModel() ... }` is declared
- **THEN** `npm run lint` reports an error saying a Screen must get its state through props

#### Scenario: Screen calls a query hook
- **WHEN** a component named `BoardListScreen` calls `useQuery(...)` or `useQueryClient()`
- **THEN** `npm run lint` reports an error

#### Scenario: Screen calls a DataAccess hook
- **WHEN** a component named `CardDetailScreen` calls `useCardsDataAccess()`
- **THEN** `npm run lint` reports an error

#### Scenario: Screen props take a view-model
- **WHEN** a component named `LoginScreen` declares its props as `{ viewModel: LoginViewModel }`
- **THEN** `npm run lint` reports an error

#### Scenario: Root and Screen in one file
- **WHEN** a file declares `LoginRoot`, which calls `useLoginViewModel()`, and `LoginScreen`, which takes `state` and callbacks as props and calls `useTranslation()`
- **THEN** `npm run lint` does not report it

#### Scenario: Screen declared as an arrow function
- **WHEN** `const ImportScreen = () => { useImportViewModel(); ... }` is declared
- **THEN** `npm run lint` reports an error

### Requirement: Presentation state is not mutated
The lint commands SHALL report an error when a component mutates its props or a value a hook returned, such as state from `useState`.

#### Scenario: Component mutates a prop
- **WHEN** a component that returns JSX assigns to a property of its props, for example `props.state.labels = []` or, with destructured props, `state.labels = []`
- **THEN** `npm run lint` reports an error

#### Scenario: Component mutates state
- **WHEN** a component gets `s` from `useState({ n: 1 })` and assigns `s.n = 2`
- **THEN** `npm run lint` reports an error

#### Scenario: Component replaces state
- **WHEN** a component calls its state setter with a new object
- **THEN** `npm run lint` does not report it

### Requirement: Test file location
The lint commands SHALL report an error for a test file (`*.test.ts`, `*.test.tsx`) that lies outside `src/` and `scripts/`, or inside a folder named `__tests__` or `tests` at any depth.

#### Scenario: Test in a __tests__ folder
- **WHEN** `src/features/labels/__tests__/labelName.test.ts` exists
- **THEN** `npm run lint` reports an error saying tests sit next to the code they test

#### Scenario: Test in a top-level tests folder
- **WHEN** `tests/labels.test.ts` exists
- **THEN** `npm run lint` reports an error

#### Scenario: Colocated test
- **WHEN** `src/features/labels/utils/labelName.test.ts` or `scripts/coverageArgs.test.ts` exists
- **THEN** `npm run lint` does not report it

#### Scenario: Current code base
- **WHEN** `npm run lint` runs on the code base after this change
- **THEN** it reports no error under this rule

### Requirement: Production scope of the helper rules
The requirements "Class names through the core helper", "Icons through the core components", "Layout queries through the core hook", "No hardcoded UI text", "No runtime i18next in features" and "Current time through the clock" SHALL NOT check test files (`*.test.ts`, `*.test.tsx`), files in `testing/` folders at any depth, or files under `src/preview/`.

#### Scenario: Test helper stubs matchMedia
- **WHEN** `src/features/cards/testing/matchMediaStub.ts` assigns `window.matchMedia`
- **THEN** `npm run lint` does not report it under these rules

#### Scenario: Preview page has literal text
- **WHEN** a file under `src/preview/` renders `<h2>Buttons</h2>`
- **THEN** `npm run lint` does not report it under these rules

#### Scenario: Test renders literal text
- **WHEN** a `*.test.tsx` file renders `<button>Open</button>`
- **THEN** `npm run lint` does not report it under these rules

### Requirement: Class names through the core helper
The lint commands SHALL report an error when a production file under `src/`, other than `src/core/ui/cn.ts`, imports `clsx` or `tailwind-merge`. The message SHALL say to use `cn` from `@/core/ui`.

#### Scenario: Feature imports clsx
- **WHEN** a file under `src/features/boards/components/` imports `clsx`
- **THEN** `npm run lint` reports an error saying to use `cn`

#### Scenario: Core component imports tailwind-merge
- **WHEN** `src/core/ui/Button.tsx` imports `twMerge` from `tailwind-merge`
- **THEN** `npm run lint` reports an error

#### Scenario: The helper itself
- **WHEN** `src/core/ui/cn.ts` imports `clsx` and `tailwind-merge`
- **THEN** `npm run lint` does not report it

### Requirement: Icons through the core components
The lint commands SHALL report an error for an `<svg>` JSX element in a production file under `src/features/` or `src/app/`. The message SHALL say to use `Icon` or `IconButton` with an icon from `@/core/ui`.

#### Scenario: Feature draws an inline icon
- **WHEN** a component under `src/features/labels/components/` returns `<svg viewBox="0 0 16 16">...</svg>`
- **THEN** `npm run lint` reports an error

#### Scenario: Core icon
- **WHEN** a file under `src/core/ui/icons/` returns an `<svg>` element
- **THEN** `npm run lint` does not report it

### Requirement: Layout queries through the core hook
The lint commands SHALL report an error when a production file under `src/features/` or `src/app/` uses `matchMedia`, directly or through `window` or `globalThis`. The message SHALL say to use `useIsPhoneLayout` from `@/core/ui`.

#### Scenario: View-model checks the screen width
- **WHEN** `src/features/boards/hooks/useA.ts` calls `window.matchMedia('(width < 640px)')`
- **THEN** `npm run lint` reports an error saying to use `useIsPhoneLayout`

#### Scenario: Bare global
- **WHEN** a production file under `src/app/` calls `matchMedia('(width < 640px)')`
- **THEN** `npm run lint` reports an error

#### Scenario: The core hook
- **WHEN** `src/core/ui/useIsPhoneLayout.ts` calls `window.matchMedia`
- **THEN** `npm run lint` does not report it

### Requirement: No hardcoded UI text
The lint commands SHALL report an error in a production file under `src/` for JSX text that contains a letter, and for a string literal or expression-free template literal that contains a letter in a JSX prop named `aria-label`, `aria-description`, `placeholder`, `title`, `alt` or `label`. Text without letters SHALL stay allowed. The message SHALL say to use a translation.

#### Scenario: Literal JSX text
- **WHEN** a component under `src/features/` renders `<p>No boards yet</p>`
- **THEN** `npm run lint` reports an error saying to use a translation

#### Scenario: Literal accessible name
- **WHEN** a component renders `<IconButton label="Close" ... />` or `<input aria-label="Search" />`
- **THEN** `npm run lint` reports an error

#### Scenario: Template literal in a prop
- **WHEN** a component renders `<input placeholder={`Search`} />`
- **THEN** `npm run lint` reports an error

#### Scenario: Text without letters
- **WHEN** a component renders `<span>·</span>` or `<span> — </span>`
- **THEN** `npm run lint` does not report it

#### Scenario: Translated text
- **WHEN** a component renders `<p>{t('empty.title')}</p>` and `<IconButton label={t('close')} ... />`
- **THEN** `npm run lint` does not report it

#### Scenario: Other string props
- **WHEN** a component renders `<Button variant="primary" type="submit">`
- **THEN** `npm run lint` does not report it under this rule

### Requirement: No runtime i18next in features
The lint commands SHALL report an error when a production file under `src/features/` imports `i18next` (with subpaths) with a value import. `import type` SHALL stay allowed. The message SHALL say to use `useTranslation` or a passed `TFunction`.

#### Scenario: Hook imports i18next
- **WHEN** `src/features/labels/hooks/useA.ts` contains `import i18next from 'i18next'`
- **THEN** `npm run lint` reports an error

#### Scenario: Type-only import
- **WHEN** `src/features/auth/utils/a.ts` contains `import type { TFunction } from 'i18next'`
- **THEN** `npm run lint` does not report it

### Requirement: Current time through the clock
The lint commands SHALL report an error when a production file under `src/features/` or `src/app/` calls `new Date()` without arguments or `Date.now()`. `new Date(value)` with an argument SHALL stay allowed. The message SHALL say to read the time through the clock from `@/core/utils`.

#### Scenario: Screen reads the current time
- **WHEN** a component under `src/features/cards/components/` contains `const now = new Date()`
- **THEN** `npm run lint` reports an error saying to use the clock

#### Scenario: Date.now
- **WHEN** a view-model hook calls `Date.now()`
- **THEN** `npm run lint` reports an error

#### Scenario: Date from a value
- **WHEN** a mapper under `src/features/` calls `new Date(dto.createdAt)` or `new Date(0)`
- **THEN** `npm run lint` does not report it

#### Scenario: Fake data access in a testing folder
- **WHEN** `src/features/boards/testing/createInMemoryBoardsDataAccess.ts` calls `new Date()`
- **THEN** `npm run lint` does not report it

#### Scenario: Current code base
- **WHEN** `npm run lint` runs on the code base after this change
- **THEN** it reports no error under this rule, because the card detail reads its time through the core clock

### Requirement: No console output
The lint commands SHALL report an error for any use of `console` in a file under `src/`, including tests, except in `src/app/rootErrorHandlers.ts`.

#### Scenario: Feature logs
- **WHEN** a file under `src/features/` calls `console.log('x')`
- **THEN** `npm run lint` reports an error

#### Scenario: Test logs
- **WHEN** a `*.test.ts` file under `src/` calls `console.debug(value)`
- **THEN** `npm run lint` reports an error

#### Scenario: The reporting point
- **WHEN** `src/app/rootErrorHandlers.ts` calls `console.error`
- **THEN** `npm run lint` does not report it

### Requirement: No browser dialogs
The lint commands SHALL report an error for a call to the browser's `alert`, `confirm` or `prompt`, directly or through `window`, in a file under `src/`, including tests. A local function with one of these names SHALL stay allowed.

#### Scenario: Confirm before delete
- **WHEN** a hook calls `window.confirm('Delete?')`
- **THEN** `npm run lint` reports an error

#### Scenario: Local function named confirm
- **WHEN** a hook declares `const confirm = () => ...` and calls `confirm()`
- **THEN** `npm run lint` does not report it

### Requirement: No floating promises
The lint commands SHALL report an error in `.ts` and `.tsx` files under `src/`, including tests, when a promise is neither awaited, returned, handled with `.catch` or a rejection handler, nor explicitly discarded with `void`, and when a function returning a promise is passed where a callback returning nothing is expected.

#### Scenario: Missing await in a test
- **WHEN** a test calls `user.click(button)` without `await`
- **THEN** `npm run lint` reports an error

#### Scenario: Unhandled call in production code
- **WHEN** a view-model calls `queryClient.invalidateQueries({ queryKey })` without `await` or `void`
- **THEN** `npm run lint` reports an error

#### Scenario: Async handler as an event callback
- **WHEN** a component passes `onClick={save}` where `save` returns a promise
- **THEN** `npm run lint` reports an error

#### Scenario: Explicit discard
- **WHEN** code writes `void queryClient.invalidateQueries({ queryKey })` or `onSubmit={(event) => void submit(event)}`
- **THEN** `npm run lint` does not report it

#### Scenario: Current code base
- **WHEN** `npm run lint` runs on the code base after this change
- **THEN** it reports no error under this rule

### Requirement: QueryClient through the core factories
The lint commands SHALL report an error for `new QueryClient(...)` in any file under `src/`, including tests, other than `src/core/api/queryClient.ts`. The message SHALL say to use `createQueryClient` or `createTestQueryClient`.

#### Scenario: Test builds its own client
- **WHEN** a `*.test.tsx` file contains `new QueryClient()`
- **THEN** `npm run lint` reports an error saying to use `createTestQueryClient`

#### Scenario: The factory
- **WHEN** `src/core/api/queryClient.ts` contains `new QueryClient({ defaultOptions })`
- **THEN** `npm run lint` does not report it

### Requirement: No module mocks of project code
The lint commands SHALL report an error for a call to `vi.mock` or `vi.doMock` in a file under `src/` whose first argument is a string, or an `import()` of a string, starting with `@/` or `.`. Mocks of other modules SHALL stay allowed.

#### Scenario: Mocking a project module
- **WHEN** a test calls `vi.mock('@/core/ui/useIsPhoneLayout')` or `vi.mock('../api/labelsQueries')`
- **THEN** `npm run lint` reports an error saying to use a fake instead

#### Scenario: Mocking a project module through import()
- **WHEN** a test calls `vi.mock(import('@/core/ui/useIsPhoneLayout'))`
- **THEN** `npm run lint` reports an error

#### Scenario: Mocking a third-party module
- **WHEN** a test calls `vi.mock('some-library')`
- **THEN** `npm run lint` does not report it

### Requirement: User events in tests
The lint commands SHALL report an error when a file under `src/` imports `fireEvent` from `@testing-library/react`. The message SHALL say to use `user-event`.

#### Scenario: Test imports fireEvent
- **WHEN** a `*.test.tsx` file contains `import { fireEvent, render } from '@testing-library/react'`
- **THEN** `npm run lint` reports an error

#### Scenario: Other Testing Library imports
- **WHEN** a `*.test.tsx` file imports `render` and `screen` from `@testing-library/react`
- **THEN** `npm run lint` does not report it

### Requirement: Disable comments give a reason
The lint commands SHALL report an error for an `eslint-disable`, `eslint-disable-line` or `eslint-disable-next-line` comment in a linted file that does not name at least one rule, or has no non-whitespace text after ` -- `. Generated files excluded from linting are not checked.

#### Scenario: Comment without a reason
- **WHEN** a file contains `// eslint-disable-next-line react-hooks/exhaustive-deps`
- **THEN** `npm run lint` reports an error saying to add `-- <reason>`

#### Scenario: Whitespace-only reason
- **WHEN** a file contains `// eslint-disable-next-line no-console --  `
- **THEN** `npm run lint` reports an error saying to add `-- <reason>`

#### Scenario: Comment disables the reason rule itself
- **WHEN** a file contains `// eslint-disable-line architecture/disable-needs-reason`
- **THEN** `npm run lint` reports an error

#### Scenario: Comment without a rule
- **WHEN** a file contains `/* eslint-disable */`
- **THEN** `npm run lint` reports an error

#### Scenario: Comment with rule and reason
- **WHEN** a file contains `// eslint-disable-next-line no-control-regex -- matching control characters is the rule`
- **THEN** `npm run lint` does not report it

#### Scenario: Current code base
- **WHEN** `npm run lint` runs on the code base after this change
- **THEN** it reports no error under this rule
