# Proposal

## Why

The web client's architecture (DataAccess contracts, framework-free domain files, Root/Screen split, colocated tests) is only enforced by review and the project skills. Lint already guards the import boundaries between `app`, `core` and features. This change adds the architectural checks the mobile app gets from Konsist, translated to what plays each role in this React codebase, so violations fail `npm run lint` instead of slipping through review. The backend and mobile repos get the same rule categories in parallel.

## What Changes

- **DataAccess contract**: every method of a `*DataAccess` type must declare a `Promise<...>` return type (stands in for "every repository function returns a typed result").
- **Framework-free domain**: a feature's `types.ts` and `utils/` must not import React, TanStack, i18next, Radix, React Hook Form or the UI, auth and API parts of `core` at runtime. Type-only imports stay allowed.
- **Presentation without network or storage**: `components/` and `hooks/` must not use `fetch`, `XMLHttpRequest`, `WebSocket`, `localStorage`, `sessionStorage` or `indexedDB`, and must not import generated API code or the `@/core/api` HTTP client.
- **Screen takes no view-model**: inside a component named `*Screen`, calling a view-model, TanStack Query or DataAccess hook is an error, and its props may not reference a `*ViewModel` type.
- **Immutable state**: the already active `react-hooks/immutability` rule gets lint-test fixtures, so turning it off or downgrading it fails `npm test`.
- **Test location**: test files may only live under `src/` or `scripts/`, never inside a `__tests__/` or `tests/` folder.
- All new rules are errors. The one existing violation is fixed: `src/features/auth/utils/testT.ts` moves to `src/features/auth/testing/`.
- Each new rule gets forbidden and allowed fixtures in the existing lint test (`src/app/lintBoundaries.test.ts`).

Dropped Kotlin rules without a web counterpart: the two DTO rules (no DTOs exist yet; generation will own them), "every ViewModel has a sibling state and action", and "every supported source set exists".

No new dependency, gate, git hook, CI step or documentation change. Not breaking: app behavior does not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-static-analysis`: adds requirements for the architectural rules above. This capability is introduced by the change `web-eslint-setup`, which must be archived before this change is applied.

## Impact

- **Shared specs**: none. This is web-only tooling and implements or depends on no requirement in `cardigan-shared-specs`.
- **Depends on**: the change `web-eslint-setup` (ESLint setup, import boundaries, lint test), archived first.
- **Files**: `eslint.config.mjs`, a new local ESLint plugin in the repo, `src/app/lintBoundaries.test.ts`, `src/features/auth/utils/testT.ts` (moved to `src/features/auth/testing/`) and the tests that import it.
- **Dependencies**: none added.
- **Workflow**: `npm run lint` reports the new findings as errors. Lint time grows slightly.
