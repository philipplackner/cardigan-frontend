# Tasks

## 1. Helper-use rules

- [x] 1.1 Refactor `eslint.config.mjs` so `no-restricted-imports`, `@typescript-eslint/no-restricted-imports`, `no-restricted-globals`, `no-restricted-properties` and `no-restricted-syntax` options are built from named constants and combined per glob; verify `npm test -- src/app/lintBoundaries.test.ts` still passes unchanged
- [x] 1.2 Add the `clsx` / `tailwind-merge` restriction (for `src/core/ui/cn.ts` keep the core boundary patterns without the `clsx` / `tailwind-merge` paths, with a fixture that `cn.ts` importing `@/features/a` is still reported), the inline `<svg>` restriction, the `matchMedia` restriction and the runtime `i18next` restriction with the production-only ignores; add forbidden and allowed fixtures for every scenario of the matching requirements in `lintBoundaries.test.ts` and verify they pass
- [x] 1.3 Add `architecture/no-hardcoded-text` to `scripts/eslint/architecturePlugin.mjs` with `RuleTester` cases for each scenario of "No hardcoded UI text", enable it with the production-only ignores, add config fixtures, and verify `npm test` passes
- [x] 1.4 Add `no-console` (off for `src/app/rootErrorHandlers.ts`) and `no-alert` on `src/**` with fixtures for their scenarios; verify `npm run lint` and `npm test` pass

## 2. Clock in core

- [x] 2.1 Move `ClockContext.ts`, `ClockProvider.tsx`, `useNow.ts` and `useNow.test.tsx` to `src/core/utils/`, update every import, drop `ClockProvider` from `src/features/boards/index.ts`, and verify `npm run typecheck` and `npm test` pass
- [x] 2.2 Make the card detail view-model pass the cached `dataUpdatedAt` of each load to `useNow`, hand `now` to `CardDetailScreen` as a prop and remove `new Date()` from `CardDetailScreen.tsx`; add a test that switches the provided clock, retries a failed load and asserts the created/updated text uses the new time; verify the card detail tests pass with a fixed clock
- [x] 2.3 Add the argument-less `new Date()` / `Date.now()` restriction with the production-only ignores and fixtures for each scenario of "Current time through the clock"; verify `npm run lint` reports nothing and `npm test` passes

## 3. Test rules

- [x] 3.1 Add the `new QueryClient` restriction (off for `src/core/api/queryClient.ts`), switch `CardDetailRoot.test.tsx` to `createTestQueryClient`, add fixtures; verify `npm test` passes
- [x] 3.2 Add the `vi.mock` / `vi.doMock` project-module restriction (string and `import()` arguments) with fixtures for every scenario; verify `npm test` passes
- [x] 3.3 Rewrite the `fireEvent` calls in the 9 test files to user-event, keeping `fireEvent` only behind a disable comment with a reason where user-event can't produce the event; check each rewritten test still fails when its behavior breaks; verify `npm test` passes
- [x] 3.4 Add the `fireEvent` import restriction with fixtures; verify `npm run lint` reports nothing and `npm test` passes

## 4. Disable comment reasons

- [x] 4.1 First check through the real config that `/* eslint-disable */` and `// eslint-disable-line architecture/disable-needs-reason` are reported; if either is suppressed, stop and ask. Then add `architecture/disable-needs-reason` with `RuleTester` cases for each scenario, enable it for all linted files, add config fixtures; verify `npm test` passes
- [x] 4.2 Add a `-- reason` to the two disables in `src/features/cards/hooks/useCardDetailViewModel.ts`; verify `npm run lint` reports nothing

## 5. Floating promises

- [ ] 5.1 Measure `npm run lint` time, check that a virtual `lintText` path under `src/` lints without a parsing error once `projectService` is on (otherwise use `allowDefaultProject` for a fixture glob or temporary files, as in design.md), then enable `projectService` and `@typescript-eslint/no-floating-promises` and `no-misused-promises` for `src/**/*.{ts,tsx}`; record the new lint time
- [ ] 5.2 Fix every reported floating or misused promise in production code and tests (`await`, `void` or a wrapper); verify `npm run lint` reports nothing and `npm test` passes
- [ ] 5.3 Add fixtures for each scenario of "No floating promises" (linted at paths inside `src/` the tsconfigs include) to `lintBoundaries.test.ts`; make `lintBoundaries.test.ts` fail on any fatal or `ruleId: null` message; verify they pass and fail when either rule is turned off

## 6. Integration

- [ ] 6.1 Run all five gates (`typecheck`, `lint`, `format:check`, `test`, `build`) and verify they pass
