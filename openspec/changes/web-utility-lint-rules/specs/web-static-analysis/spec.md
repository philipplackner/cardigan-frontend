# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Targeted rule suppression
A finding SHALL be suppressible for a single line with a disable comment that names the rule and gives a reason after `--` (see "Disable comments give a reason"). Such a comment SHALL NOT turn the rule off for other lines.

#### Scenario: Suppressed line
- **WHEN** a line breaks a rule and the line before it has a disable-next-line comment naming that rule with a `-- reason`
- **THEN** `npm run lint` does not report that line

#### Scenario: Next line is not suppressed
- **WHEN** the line after the suppressed line breaks the same rule
- **THEN** `npm run lint` reports it
