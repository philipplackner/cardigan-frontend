# Proposal

## Why

The web client has helpers for class names, icons, layout queries, translated text, time, the QueryClient and tests, but nothing stops code (often written by agents) from calling the raw library or platform API instead. The import boundaries are enforced; the use of the project's own helpers is not. This change adds the web counterpart of the mobile and backend utility rules.

## What Changes

- New lint errors in production code under `src/features` and `src/app` (tests, `testing/` folders and `src/preview` skipped):
  - `clsx` / `tailwind-merge` imported outside `src/core/ui/cn.ts` (this one also checks production code in `src/core`);
  - inline `<svg>` elements;
  - `matchMedia`, directly or through `window` / `globalThis`;
  - runtime (non-type) imports of `i18next` in features;
  - argument-less `new Date()` and `Date.now()`.
- Hardcoded UI text anywhere in production code under `src/` (core/ui included, same skipped files): JSX text with a letter, and literals with a letter in `aria-label`, `aria-description`, `placeholder`, `title`, `alt`, `label`.
- New lint errors that also check tests: `console` use in `src` outside `src/app/rootErrorHandlers.ts`; `alert`, `confirm`, `prompt`.
- Type-aware linting: floating promises and promises passed where a plain callback is expected are errors in production code and tests.
- New test rules: `new QueryClient` outside `src/core/api/queryClient.ts`; `vi.mock` / `vi.doMock` of project modules; importing `fireEvent` from `@testing-library/react`.
- Every `eslint-disable` comment must name the rule and give a `-- reason`. The existing "Targeted rule suppression" requirement is updated to match.
- The clock (`ClockContext`, `ClockProvider`, `useNow`) moves from the boards feature to `src/core/utils`, and the card detail reads its time through `useNow`, taken on mount and on every refetch of the card.
- Existing hits are fixed: the card detail clock call, one test's `QueryClient`, about 25 `fireEvent` calls, two reasonless disable comments, and whatever the floating-promise rules report.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-static-analysis`: adds requirements for the helper-use rules, the test rules, floating promises and disable comment reasons, and modifies "Targeted rule suppression" to require a reason.

Shared specs: this change implements and depends on no shared-spec requirement. It only adds web tooling rules.

## Impact

- `eslint.config.mjs` (new rule blocks, type-aware parser options), `scripts/eslint/architecturePlugin.mjs` and its test (two new custom rules), `src/app/lintBoundaries.test.ts` (new fixtures).
- `npm run lint` and `lint:fix` run `scripts/lint.ts`, which reports disable comments that hide the report about themselves.
- Clock files move from `src/features/boards/hooks/` to `src/core/utils/`; imports in boards, its tests, `src/preview` and the boards public index change.
- `src/features/cards` (card detail time), 9 test files that use `fireEvent`, `CardDetailRoot.test.tsx`, `useCardDetailViewModel.ts`.
- `npm run lint` becomes slower because of type-aware linting. No new dependencies.
