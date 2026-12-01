# Spec Delta

## ADDED Requirements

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
