# Decisions: web-utility-lint-rules

Confirmed with Philipp Lackner (through the orchestrator session cardiganapp-04) on 2026-12-03.

**Workflow**: Plain (careful-planning) — decided once for the web, backend and mobile utility-rule changes.

## Summary

Add ESLint rules that make code use the web client's own helpers instead of raw library or platform calls: `cn()`, the core icons, `useIsPhoneLayout`, translated text, a core clock, the core `QueryClient` factories and user-event. Add `no-console`, `no-alert` and type-aware floating-promise checks, and require a reason on every disable comment. Existing hits are fixed in the same change. This is the web counterpart of the mobile and backend utility rules, with web-specific choices.

## Decisions

### D1 — Workflow
- **Question**: Use the test-first workflow for this change?
- **Decision**: Plain (careful-planning).
- **Alternatives**: Test-first (careful-planning-tdd).
- **Why**: Decided once for all three utility-rule changes.
- **Depends on**: —

### D2 — Class names only through cn()
- **Question**: Which "use the core helper" rules should the web client get?
- **Decision**: Forbid importing `clsx` and `tailwind-merge` outside `src/core/ui/cn.ts`.
- **Alternatives**: none chosen besides D3, D4; "design-system controls" was rejected (see Out of scope).
- **Why**: `cn` knows the project's custom Tailwind tokens; a plain twMerge would merge them wrongly.
- **Depends on**: —

### D3 — Icons only through core/ui
- **Question**: (as D2)
- **Decision**: Forbid inline `<svg>` JSX in `src/features` and `src/app`. Icons come from `core/ui/icons` through `Icon` and `IconButton`.
- **Alternatives**: —
- **Why**: AGENTS.md already says features render icons only through `Icon` and `IconButton`.
- **Depends on**: —

### D4 — useIsPhoneLayout instead of matchMedia
- **Question**: (as D2)
- **Decision**: Forbid `matchMedia` (directly or through `window`/`globalThis`) in `src/features` and `src/app`.
- **Alternatives**: —
- **Why**: The hook's media query is kept equal to theme.css by a test; ad-hoc queries drift.
- **Depends on**: —

### D5 — No hardcoded UI text
- **Question**: Which text, time and i18n rules? What counts as user-facing text?
- **Decision**: A custom rule in `scripts/eslint/architecturePlugin.mjs` reports JSX text that contains a letter, and string literals (also template literals without expressions) containing a letter in the props `aria-label`, `aria-description`, `placeholder`, `title`, `alt` and `label`.
- **Alternatives**: text and ARIA props only (without `label`); JSX text only; an i18n ESLint plugin (new dependency).
- **Why**: All text goes through react-i18next; `label` is how core/ui components take visible text. Text without letters (separators, numbers) stays allowed, as on mobile.
- **Depends on**: D13

### D6 — No runtime i18next import in features
- **Question**: (as D5)
- **Decision**: Forbid non-type imports of `i18next` in `src/features`. `import type` stays allowed. Use `useTranslation` or a passed `TFunction`.
- **Alternatives**: —
- **Why**: Extends the existing domain-only rule to all feature code.
- **Depends on**: D13

### D7 — Clock instead of new Date()
- **Question**: Forbid reading the current time directly? Where does the clock live?
- **Decision**: Move `ClockContext`, `ClockProvider` and `useNow` from `src/features/boards/hooks/` to `src/core/utils/`. Forbid argument-less `new Date()` and `Date.now()` in `src/features` and `src/app`. `CardDetailScreen` gets its current time from the clock.
- **Alternatives**: a new `src/core/time` folder; a plain `now()` function with fake timers in tests.
- **Why**: Keeps time testable and lets the preview page use a fixed time; avoids a new core folder.
- **Depends on**: D13

### D8 — No console, no alert
- **Question**: Which logging, dialog and async rules?
- **Decision**: `no-console` as an error in `src`, with `src/app/rootErrorHandlers.ts` as the one allowed file. `no-alert` in `src`. Both rules also check tests.
- **Alternatives**: —
- **Why**: rootErrorHandlers is the dev-only reporting point AGENTS.md requires; dialogs and toasts come from core/ui.
- **Depends on**: —

### D9 — No floating promises
- **Question**: Forbid floating promises? On which files?
- **Decision**: Enable type-aware linting and `@typescript-eslint/no-floating-promises` and `@typescript-eslint/no-misused-promises` on production code and tests. `.mjs` files are not checked by these rules.
- **Alternatives**: don't forbid; decide later; production only; also the TypeScript scripts.
- **Why**: Makes the existing `void` convention enforced and catches missing `await` on user-event calls in tests. The user accepted the slower lint run.
- **Depends on**: —

### D10 — QueryClient only through core
- **Question**: Which server-state and test helper rules?
- **Decision**: Forbid `new QueryClient` outside `src/core/api/queryClient.ts`. Fix `src/features/cards/components/CardDetailRoot.test.tsx` to use `createTestQueryClient`.
- **Alternatives**: —
- **Why**: Direct construction gets library defaults (retries, refetch on focus), so tests behave unlike the app.
- **Depends on**: —

### D11 — No vi.mock of project modules
- **Question**: (as D10)
- **Decision**: Report `vi.mock` and `vi.doMock` whose module path starts with `@/` or `.`. Third-party modules may still be mocked.
- **Alternatives**: —
- **Why**: Enforces the existing AGENTS.md rule; the project uses fakes and MSW.
- **Depends on**: —

### D12 — No fireEvent
- **Question**: (as D10)
- **Decision**: Forbid importing `fireEvent` from `@testing-library/react`. Rewrite the existing calls to user-event; suppress only calls that user-event genuinely can't express, with a reason.
- **Alternatives**: —
- **Why**: The react-integration-testing skill says never use fireEvent.
- **Depends on**: D14

### D13 — Scope of the utility rules
- **Question**: Which code do the chosen rules check besides production code?
- **Decision**: D2–D7 check production code only: they skip `*.test.ts(x)`, `testing/` folders and `src/preview`. D8 and D9 also check tests. D10–D12 are test rules and check tests.
- **Alternatives**: tests too with exceptions; everything in `src`.
- **Why**: Test helpers legitimately stub matchMedia, build an i18next instance and create timestamps; src/preview is a dev-only playground.
- **Depends on**: —

### D14 — Existing hits and suppressions
- **Question**: What happens to existing code a new rule reports? Should a suppression need a reason?
- **Decision**: Fix the code. Suppress only where the raw call is genuinely right. A new custom rule in the architecture plugin reports every `eslint-disable` comment that doesn't name a rule and give a `-- reason`. The 2 reasonless comments in `src/features/cards/hooks/useCardDetailViewModel.ts` get a reason.
- **Alternatives**: suppress all hits; add rules as warnings first; the eslint-comments plugin (new dependency); convention only.
- **Why**: Decided once for web and mobile; mobile also requires a why comment.
- **Depends on**: —

## Facts

- Rules that already exist and are not duplicated: Radix only via `@/core/ui`, no fetch/storage in components/hooks, import boundaries, domain framework-free, no default export, no explicit any — source: `eslint.config.mjs`, `openspec/specs/web-static-analysis/spec.md`
- Every lint rule case is guarded by a fixture test that requires error severity — source: web-static-analysis › Boundary rules are guarded by a test, `scripts/eslint/architecturePlugin.test.ts`
- Lint today uses only rules without type information — source: web-static-analysis › Recommended rule baseline
- `core` has no HTTP client, DataError or logger yet — source: `find src/core`
- Current hits: `new Date()` in `src/features/cards/components/CardDetailScreen.tsx:139`; `new QueryClient` in `CardDetailRoot.test.tsx`; `fireEvent` in 9 test files (~25 calls); no hits for clsx, tailwind-merge, inline svg in features/app, matchMedia in production, hardcoded text, runtime i18next, console outside rootErrorHandlers, alert, vi.mock — source: grep over `src`
- The clock lives in `src/features/boards/hooks/ClockContext.ts`, `ClockProvider.tsx`, `useNow.ts` — source: repo
- `src/core/ui/Spinner.tsx` has an inline `<svg>`; core/ui is outside D3's scope — source: grep
- tsconfig.app.json covers `src`, tsconfig.test.json the test files, tsconfig.node.json `scripts/**/*.ts` and the Vite/Vitest configs; `.mjs` files are in no tsconfig — source: tsconfig files
- About 40 intentional fire-and-forget calls already use `void` — source: grep

## Out of scope

- A rule forcing core/ui Button/Input/TextArea instead of raw `<button>`/`<input>`.
- A rule against raw `.trim()`, case conversion and `localeCompare`.
- Rules for DataError, the HTTP client or a logger (that code doesn't exist yet).
- Any change to the backend or mobile repos.

## Deferred

- None.
