# Design

## Context

See proposal.md for the motivation and decisions.md for every settled choice. Relevant current state:

- `eslint.config.mjs` is a flat config: one base block, then file-scoped blocks for each architecture rule. Several blocks already set `no-restricted-imports`, `@typescript-eslint/no-restricted-imports`, `no-restricted-globals` and `no-restricted-properties` for overlapping globs.
- `scripts/eslint/architecturePlugin.mjs` holds the custom rules (`data-access-returns-promise`, `screen-props-only`, `test-location`), tested with `RuleTester` in `architecturePlugin.test.ts`.
- `src/app/lintBoundaries.test.ts` lints fixtures through the real config and checks rule id and error severity (web-static-analysis › Boundary rules are guarded by a test).
- Linting uses no type information today.

## Goals / Non-Goals

**Goals:**
- Every requirement in the spec delta is enforced at error level and guarded by fixtures in `lintBoundaries.test.ts`.
- `npm run lint` is clean at the end, with existing hits fixed rather than suppressed.

**Non-Goals:**
- No new dependencies. No rules for code that doesn't exist yet (HTTP client, DataError, logger).
- Type-aware rules beyond the two promise rules. Turning on `recommendedTypeChecked` is not part of this change.

## Decisions

### Flat config: restricted-* option arrays must be merged per glob

ESLint replaces, not merges, a rule's options when a later block for the same file sets the same rule. Files under `src/features/**/components/**` already get `no-restricted-globals` and `no-restricted-properties` for network and storage, and `src/features/**` gets `no-restricted-imports` for boundaries and Radix. Adding `matchMedia`, `clsx` or `i18next` in a separate block would silently drop the old entries for the overlapping files.

Approach: build the option arrays from named constants (`BOUNDARY_PATTERNS`, `RADIX_PATTERN`, `HELPER_IMPORT_PATTERNS`, ...) and give each glob that receives several of them one block with the combined list. The existing boundary fixtures in `lintBoundaries.test.ts` then prove nothing was lost.

Alternative considered: move everything into custom rules in the plugin, which would avoid option merging. Rejected: built-in rules already express these checks, and the existing config uses them.

Mapping of requirements to rules:

| Requirement | Rule |
| --- | --- |
| Class names through the core helper | `no-restricted-imports` paths `clsx`, `tailwind-merge`; `src/core/ui/cn.ts` gets its own block that sets `no-restricted-imports` to the core boundary patterns without the `clsx` / `tailwind-merge` paths, and a fixture checks that `cn.ts` importing `@/features/a` is still reported |
| Icons through the core components | `no-restricted-syntax` with `JSXOpeningElement[name.name='svg']` |
| Layout queries through the core hook | `no-restricted-globals` `matchMedia` + `no-restricted-properties` `window`/`globalThis` `.matchMedia` |
| No hardcoded UI text | new custom rule `architecture/no-hardcoded-text` |
| No runtime i18next in features | `@typescript-eslint/no-restricted-imports` with `allowTypeImports: true`, merged into the feature blocks that already use it (the domain block already lists `i18next`) |
| Current time through the clock | `no-restricted-syntax`: `NewExpression[callee.name='Date'][arguments.length=0]` and `CallExpression[callee.object.name='Date'][callee.property.name='now']` |
| No console output | `no-console` on `src/**`, off for `src/app/rootErrorHandlers.ts` |
| No browser dialogs | built-in `no-alert` on `src/**` (it already ignores shadowed local names) |
| No floating promises | `@typescript-eslint/no-floating-promises`, `@typescript-eslint/no-misused-promises` on `src/**/*.{ts,tsx}` |
| QueryClient through the core factories | `no-restricted-syntax` `NewExpression[callee.name='QueryClient']` on `src/**`, off for `src/core/api/queryClient.ts` |
| No module mocks of project code | `no-restricted-syntax` with `CallExpression[callee.object.name='vi'][callee.property.name=/^(mock|doMock)$/] > :first-child:matches(Literal[value=/^(@/|\.)/], ImportExpression[source.value=/^(@/|\.)/])` (`/` avoids a slash inside the esquery regex, which would end it) |
| User events in tests | `no-restricted-imports` path `@testing-library/react`, `importNames: ['fireEvent']` |
| Disable comments give a reason | new custom rule `architecture/disable-needs-reason` on all linted files |

`no-restricted-syntax` also replaces options per block, so its selectors are combined the same way as the restricted-import patterns.

The production-only scope (requirement "Production scope of the helper rules") is a shared `ignores: ['**/*.test.ts', '**/*.test.tsx', '**/testing/**', 'src/preview/**']` on the helper-rule blocks.

### Custom rule: no-hardcoded-text

Visits `JSXText` and reports when the trimmed value matches `/\p{L}/u`. Visits `JSXAttribute` whose name is one of the six props and whose value is a `Literal` string, or a `JSXExpressionContainer` holding a string `Literal` or a `TemplateLiteral` without expressions, and reports when the text matches `/\p{L}/u`. One message id, `hardcodedText`. Lives next to the existing rules and is tested with `RuleTester` in the same file.

### Custom rule: disable-needs-reason

Reads `sourceCode.getAllComments()` in `Program`. For comments whose text starts with `eslint-disable`, `eslint-disable-line` or `eslint-disable-next-line` (after trimming), it reports when no rule name follows the directive or when there is no non-empty text after ` -- `. Message ids `missingRule` and `missingReason`. It is enabled in the base block so it covers every linted file. `eslint-enable` comments are not checked. A reason counts only if it has non-whitespace text after ` -- `.

ESLint may apply a disable directive to a problem reported at the directive's own position, so `/* eslint-disable */` or `// eslint-disable-line architecture/disable-needs-reason` could hide the report about itself. The first implementation step is a fixture for each of these two comments, linted through the real config. If either is not reported, stop and ask the user: the remaining options are a linter patch like eslint-comments uses (D14 rejected the dependency, not the technique) or a separate check outside ESLint.

Outcome: the check confirmed it. Through the real config, both comments end up only in the results' `suppressedMessages`. The user chose an own lint runner: `npm run lint` and `npm run lint:fix` run `scripts/lint.ts` instead of `eslint .`. It lints with ESLint's public API, moves suppressed `architecture/disable-needs-reason` messages back into the messages (`scripts/eslint/unsuppress.ts`), prints them with the stylish formatter and exits with 1 on any error. `lintBoundaries.test.ts` applies the same `unsuppress` to its fixtures. Editors that run ESLint directly don't show these two cases; `npm run lint` does. RuleTester can't assert reports that the tested comment suppresses, so those cases are unit-tested through the `ESLint` class and its `suppressedMessages`.

Alternative considered: `@eslint-community/eslint-plugin-eslint-comments` `require-description`. Rejected in D14 (no new dependency).

### Type-aware linting

Add `parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname }` only to a block for `src/**/*.{ts,tsx}`, and enable the two promise rules there. `tsconfig.app.json` and `tsconfig.test.json` already cover these files, so the project service finds a program for each without `allowDefaultProject`. `.mjs` files and `scripts/**` stay without type information (D9, D11).

`no-misused-promises` keeps its default `checksVoidReturn` so `onClick={save}` is reported; the existing pattern `onSubmit={(event) => void submit(event)}` passes.

`lintBoundaries.test.ts` builds an `ESLint` instance with the real config and lints fixture text through `lintText(code, { filePath })`. `projectService` applies to every fixture under `src/`, not only the promise fixtures, and almost all existing fixtures are virtual paths there. Before enabling it, check that a virtual `lintText` path under `src/` lints without a parsing error. If it doesn't, either set `allowDefaultProject` for a dedicated fixture glob (for example `src/**/__lintFixtures__/*`; adjust the test-location rule if needed) or write every fixture to a temporary file. In both cases, `lintBoundaries.test.ts` fails when any fixture produces a message with `fatal: true` or `ruleId: null`, so an allowed fixture can't pass because parsing failed.

Outcome: virtual paths under `src/` failed with "not found by the project service". typescript-eslint rejects `**` in `allowDefaultProject`, so the config lists one single-level glob per folder depth (`src/__lintFixtures__/*.{ts,tsx}` up to `src/*/*/*/*/__lintFixtures__/*.{ts,tsx}`), uses `tsconfig.test.json` as the default project and raises `maximumDefaultProjectFileMatchCount_THIS_WILL_SLOW_DOWN_LINTING` to 1000, because every virtual fixture counts towards that limit. No real file matches these globs. `lintBoundaries.test.ts` moves a fixture path under `src/` that doesn't exist on disk into a `__lintFixtures__` folder next to it, which keeps every folder glob of the config matching. Fixtures at existing paths (for example `src/core/ui/cn.ts`) stay where they are. Enabling the project service also showed that `src/app/testEnvironment.test.tsx` was in no TypeScript program, because `testEnvironment.test.ts` exists next to it; it is renamed to `domTestEnvironment.test.tsx`. `npm run lint` went from about 3.8 s to about 8.4 s.

### Clock moves to core/utils

Move `ClockContext.ts`, `ClockProvider.tsx`, `useNow.ts` and `useNow.test.tsx` from `src/features/boards/hooks/` to `src/core/utils/` unchanged and update imports (boards view-model and test providers, `BoardListSync.test.tsx`, `src/preview`). `src/features/boards/index.ts` stops exporting `ClockProvider`; `src/preview` imports it from `@/core/utils/ClockProvider`. The app shell has no `ClockProvider` today, so the default `() => new Date()` inside `ClockContext.ts` (in core, outside the rule's scope) stays the production clock.

Card detail: `useCardDetailViewModel` doesn't use `useQuery`; it loads with `queryClient.fetchQuery` in an effect, on mount and again after "Try again" following a load error. When a load resolves, the view-model stores the query's `dataUpdatedAt` from the cache and passes it to `useNow` (moved to `src/core/utils` with the clock). It returns `now` next to `state`, the Root passes it to `CardDetailScreen` as a `now` prop, and the Screen uses it instead of `new Date()`. The time is taken on mount and on every load, the same rule the board list uses. Reading the clock on every render was not chosen: with the React Compiler on, a value computed from a stable `clock` can be cached across renders, so its timing isn't defined. A card detail test renders with clock A and a failing first load, switches the provided clock to B, clicks "Try again", and asserts the created/updated text is measured against B. The Screen keeps getting data only through props (web-static-analysis › Screens receive data only through props). Card tests that need a fixed time pass a `clock` to `renderCardDetail`, which wraps the Root in `ClockProvider`.

### Fixing existing hits

- `CardDetailRoot.test.tsx`: replace `new QueryClient(...)` with `createTestQueryClient()` and keep whatever option the test overrides via `setQueryDefaults` if it needs one.
- `fireEvent` (9 files): `keyDown` → `user.keyboard`, `submit` → `user.click` on the submit button or `user.keyboard('{Enter}')`, `change` → `user.type` / `user.upload`, `pointerDown` → `user.pointer`. Where a test checks an event that user-event can't produce (for example a raw `pointerDown` outside any element to test outside-click handling, if `user.pointer` can't target it), keep `fireEvent` behind a disable comment with a reason. Each rewritten test must still fail when the behavior it checks breaks.
- `useCardDetailViewModel.ts`: add a `-- reason` to the two `react-hooks/exhaustive-deps` disables, stating why the dependency is left out.
- Floating promises: fix each report with `await` where the caller is async, `void` for intentional fire-and-forget, or a wrapper arrow for misused promises.

## Risks / Trade-offs

- [Type-aware lint is slower] → Limited to `src/**/*.{ts,tsx}` and two rules. Measure `npm run lint` before and after and note the times in the commit message.
- [Option arrays silently overwritten in flat config] → Combined blocks per glob, plus the existing boundary fixtures fail if an old entry is lost.
- [Hardcoded-text rule false positives, e.g. a brand name or a code sample] → Suppress with a reason (now enforced). None exist today.
- [fireEvent rewrites change what a test checks] → Run each rewritten test against a deliberately broken implementation once, or check that the asserted behavior is still reached through the real event sequence.
- [`lintText` with type information for virtual fixtures] → Affects every fixture under `src/`. Handled as described in "Type-aware linting", and the boundary test fails on any fatal or `ruleId: null` message.
- [A disable comment hides the report about itself] → Checked first with fixtures; stop and ask if it happens (see "Custom rule: disable-needs-reason").

## Migration Plan

Lint-only change plus a file move. Rollback is reverting the commits. Order of commits (each passing all gates): helper-use rules with fixtures; clock move and card detail fix; test rules with the fireEvent and QueryClient fixes; disable-reason rule; type-aware promise rules with their fixes.
