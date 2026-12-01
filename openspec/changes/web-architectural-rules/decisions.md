# Decisions: web-architectural-rules

Confirmed with Philipp Lackner (through the orchestrator session cardiganapp-ab) on 2026-12-01.

## Summary

The web client gets ESLint checks that stand in for the architectural rules the mobile app checks with Konsist. Each Kotlin rule was mapped to the role that plays it in this React codebase or dropped where there is no counterpart. The kept rules check the DataAccess contract, framework-free domain files, presentation without network or storage, the Root/Screen split, React state immutability and test file location. All are errors in `npm run lint`, implemented with built-in ESLint rules and a local plugin, and guarded by fixtures in the existing lint test.

## Decisions

### D1 — Workflow
- **Question**: Use the test-first workflow for this change?
- **Decision**: Plain (`careful-planning`). Rules and their lint-test fixtures are written together.
- **Alternatives**: Test-first (`careful-planning-tdd`).
- **Why**: Decided once for all three repos ("Plain everywhere").
- **Depends on**: —

### D2 — Existing violations
- **Question**: How do the new rules treat code that already breaks them?
- **Decision**: Every new rule is an error. Existing violations are fixed in this change. No `eslint-disable` exemptions.
- **Alternatives**: Error with exemption comments for existing lines; warnings first.
- **Why**: Decided once for all three repos.
- **Depends on**: —

### D3 — Implementation
- **Question**: How are the rules implemented?
- **Decision**: Built-in ESLint rules configured per folder, plus a local plugin in the repo for rules that need logic. No new dependency.
- **Alternatives**: `eslint-plugin-boundaries` (new dependency).
- **Depends on**: —

### D4 — DTO rules
- **Question**: What replaces "DTO package holds serializable DTO data classes" and "every DTO is named *Dto and lives in a DTO package"?
- **Decision**: Dropped on web.
- **Alternatives**: Restrict generated-code imports to `api/` and `core/api` and ban hand-written `*Dto` types; only the import rule; defer until the generator exists.
- **Why**: No DTOs exist yet, and generation from the OpenAPI spec will own their shape. Mobile defers its DTO rules too.
- **Depends on**: —

### D5 — Typed result
- **Question**: What replaces "every repository function returns a typed result"?
- **Decision**: Every method of a type named `*DataAccess` declares a `Promise<...>` return type. The rejection type is not checked.
- **Alternatives**: Drop.
- **Why**: `<Feature>DataAccess` plays the repository role. It rejects with a typed error class instead of returning a Result, and ESLint without type information can't check what a function throws.
- **Depends on**: D3

### D6 — Framework-free domain
- **Question**: What does "domain packages depend on no framework" check?
- **Decision**: Files in a feature's `types.ts` and `utils/` must not import `react`, `react-dom`, `@tanstack/*`, `i18next`, `react-i18next`, `radix-ui`/`@radix-ui/*`, `react-hook-form`, `@/core/ui`, `@/core/auth` or `@/core/api` at runtime. Type-only imports (`import type`) stay allowed. `src/features/auth/utils/testT.ts` moves to the feature's `testing/` folder.
- **Alternatives**: Also ban type imports; `types.ts` only; drop.
- **Why**: Type imports are erased at build time and create no runtime coupling. With them allowed, testT.ts is the only violation.
- **Depends on**: D2

### D16 — Domain rule and test files
- **Question**: Does the framework-free domain rule also apply to test files inside `utils/`?
- **Decision**: Production files only. `*.test.ts` and `*.test.tsx` files in `utils/` are exempt and may set up frameworks such as i18next.
- **Alternatives**: Tests too, with `boards/utils/sidebarAccount.test.ts` getting its translation function from a `testing/` helper.
- **Why**: Like Kotlin's separate test source set, which a domain rule doesn't cover. Asked in a follow-up round while writing the specs.
- **Depends on**: D6

### D7 — Presentation without network or storage
- **Question**: What does "presentation never reaches the network or the DB" check?
- **Decision**: Files in `components/` and `hooks/` must not use `fetch`, `XMLHttpRequest`, `WebSocket`, `localStorage`, `sessionStorage` or `indexedDB`, and must not import generated API code (`@/core/api/generated`) or the `@/core/api` HTTP client. Query hooks from the feature's `api/` folder stay allowed.
- **Alternatives**: Also ban components importing `api/`; drop.
- **Depends on**: D3

### D8 — ViewModel sibling State and Action
- **Question**: What does "every ViewModel has a sibling state and action" become?
- **Decision**: Dropped.
- **Alternatives**: Only for view-models behind a Screen; for every view-model.
- **Why**: The MVI skill allows view-models without a reducer or actions, and TypeScript already types what Screens receive. Mobile dropped it too.
- **Depends on**: —

### D9 — Immutable state
- **Question**: What does "state declarations in presentation are immutable data classes" become?
- **Decision**: Rely on the already active `react-hooks/immutability` rule. The lint test gets fixtures, so disabling or downgrading it fails `npm test`.
- **Alternatives**: Require `readonly` on State types; drop.
- **Depends on**: D12

### D10 — Screen takes no view-model
- **Question**: How is "Screen composables take no ViewModel" checked?
- **Decision**: A rule that works per function. Inside a component function whose name ends in `Screen`, calling a `use*ViewModel` hook, a TanStack Query hook or a `use*DataAccess` hook is an error, and its props may not reference a type whose name ends in `ViewModel`. UI hooks stay allowed.
- **Alternatives**: Drop.
- **Why**: Root and Screen often share one file, so a file-level import ban doesn't work.
- **Depends on**: D3

### D11 — Source sets
- **Question**: What happens to "every supported source set exists"?
- **Decision**: Dropped.
- **Alternatives**: App imports a feature only through `index.ts`; a test for the known feature list; both.
- **Why**: No web counterpart (one browser target, one source tree).
- **Depends on**: —

### D12 — Test location
- **Question**: What does "a test sits in the same package as the code it exercises" check?
- **Decision**: Test files (`*.test.ts`, `*.test.tsx`) may only live under `src/` or `scripts/` and never inside a `__tests__/` or `tests/` folder. `e2e/` is reserved for Playwright later.
- **Alternatives**: Sibling-name rule with variants allowed; drop.
- **Why**: Colocation is the web convention, and 21 existing scenario and app tests have no same-named source file.
- **Depends on**: D3

### D13 — Fixtures for every rule
- **Question**: (Settled by the existing requirement "Boundary rules are guarded by a test" in web-static-analysis.)
- **Decision**: Every new rule gets forbidden and allowed fixtures in `src/app/lintBoundaries.test.ts`.
- **Alternatives**: —
- **Depends on**: D5, D6, D7, D9, D10, D12

### D14 — Base change
- **Question**: How does this change relate to the unarchived change web-eslint-setup?
- **Decision**: web-eslint-setup is archived before this change is applied. This change adds requirements to the main `web-static-analysis` spec.
- **Alternatives**: Plan against the open change and archive in order.
- **Depends on**: —

### D15 — Documentation
- **Question**: Should the new rules be documented for developers and agents?
- **Decision**: No documentation changes. AGENTS.md and the skills stay as they are; rule messages explain each finding.
- **Alternatives**: AGENTS.md and matching skills; AGENTS.md only.
- **Depends on**: —

### D17 — DataAccess rule and test doubles
- **Question**: The in-memory test doubles in `features/*/testing/` are named `InMemory<Feature>DataAccess` and add sync test-control methods (`reset`, `failNext`, `holdNext`, ...). How does the DataAccess rule treat them?
- **Decision**: The rule skips files under `testing/`. The `<Feature>DataAccess` contract they extend is still checked in `types.ts`.
- **Alternatives**: Rename the test doubles so their names no longer end in `DataAccess`; check only type-literal bodies, not intersections.
- **Why**: Test doubles aren't the contract. Found while applying the change: the rule reported 23 methods in the four doubles. Asked during apply.
- **Depends on**: D2, D5

### D18 — Presentation import ban and test files
- **Question**: 12 test files in `components/` and `hooks/` import `createTestQueryClient` or `createQueryClient` from `@/core/api/queryClient` to set up providers. Does the `@/core/api` import ban apply to them?
- **Decision**: No. Test files (`*.test.ts`, `*.test.tsx`) in `components/` and `hooks/` are exempt from the `@/core/api` import ban. The network and storage globals ban still applies to them.
- **Alternatives**: Allow only `@/core/api/queryClient` in presentation, for production too; route the tests through feature `testing/` helpers.
- **Why**: Like D16. Test setup isn't presentation code. Found while applying the change. Asked during apply.
- **Depends on**: D7, D16

## Facts

- `npm run lint` runs `eslint .` with a flat config in `eslint.config.mjs`; only errors fail it. Core and feature import boundaries use `no-restricted-imports` per folder. — source: `eslint.config.mjs`, `package.json`
- `src/app/lintBoundaries.test.ts` lints fixture sources for forbidden and allowed cases and checks rule id and severity. — source: that file; requirement "Boundary rules are guarded by a test" in `openspec/changes/web-eslint-setup/specs/web-static-analysis/spec.md`
- web-eslint-setup has 12/12 tasks done but is not archived; `openspec/specs/` has no `web-static-analysis` yet. — source: `openspec list --json`
- `src/core/api/generated/` holds only `.gitkeep`; no HTTP client exists; each feature has a `<Feature>DataAccess` type in `types.ts` with only in-memory implementations under `testing/`. — source: `src/features/*/types.ts`, `src/features/*/testing/`
- Domain imports today: 3 `types.ts` import `type LabelColor` from `@/core/ui`; `auth/utils/retryAfterText.ts`, `auth/utils/fieldErrorText.ts`, `boards/utils/sidebarAccount.ts` import `type TFunction` from `i18next`; `boards/boardView/utils/isComposing.ts` imports `type KeyboardEvent` from `react`; `auth/utils/testT.ts` imports `i18next` at runtime. — source: grep over `src/features`
- No file under `src/` uses `fetch`, `XMLHttpRequest`, `WebSocket` or browser storage. — source: grep over `src`
- 7 Screens exist; none calls a view-model, query or DataAccess hook. Root and Screen share a file in auth and boards. — source: `src/features/**/components/*Screen.tsx`
- `eslint-plugin-react-hooks` 7 recommended config already enables `react-hooks/immutability`. — source: `node_modules/eslint-plugin-react-hooks` config
- All test files are under `src/` or `scripts/`; there are no `__tests__/` or `tests/` folders and no `e2e/` folder yet. — source: `find`

## Out of scope

- Type-aware linting (ESLint with the TypeScript type checker).
- DTO rules (D4).
- ViewModel sibling State/Action rule (D8).
- Feature-list or feature public-entry checks (D11).
- Same-name sibling rule for tests.
- CI, git hooks or any new gate.
- Documentation changes (D15).

## Deferred

None.
