# Design

## Context

See proposal.md for the motivation and decisions.md for the rule mapping. This change starts from the state after `web-eslint-setup`, which must be archived first (D14):

- `eslint.config.mjs` is a flat config. `src/core/**` and `src/features/**` each set `no-restricted-imports` for the import boundaries.
- `src/app/lintBoundaries.test.ts` lints source strings with `ESLint.lintText` against virtual file paths. It asserts a rule id at severity 2 for each `FORBIDDEN` case and none of `RULES_UNDER_TEST` for each `ALLOWED` case.
- The repo already keeps a hand-written tool plugin as plain `.mjs` next to its test: `scripts/stryker/classNameIgnorer.mjs`, `.d.mts`, `.test.ts`.
- `tsconfig.app.json` uses `verbatimModuleSyntax`. That keeps an `import { type X } from 'm'` as a side-effect import of `m` at runtime. Only `import type` is fully erased.

## Goals / Non-Goals

**Goals:**
- Every rule in the `web-static-analysis` delta is an error and has fixtures in the lint test.
- No new dependency. Built-in ESLint and typescript-eslint rules where they fit. A small local plugin for the three checks that need logic.
- Existing boundary options stay untouched.

**Non-Goals:**
- Type-aware linting. Checks that need the TypeScript type checker are approximated by syntax, with the limits listed under Risks.
- Checking `src/core/ui` or `src/app` as presentation. D7 scopes the rule to features' `components/` and `hooks/`.

## Decisions

### 1. Rule-to-mechanism mapping

| Spec requirement | Mechanism | Rule id |
| --- | --- | --- |
| DataAccess methods are asynchronous | local rule | `architecture/data-access-returns-promise` |
| Feature domain is framework-free | built-in, `allowTypeImports: true` | `@typescript-eslint/no-restricted-imports` |
| Presentation reaches no network or storage (imports) | built-in | `@typescript-eslint/no-restricted-imports` |
| Presentation reaches no network or storage (globals) | built-in | `no-restricted-globals`, `no-restricted-properties` |
| Screens receive data only through props | local rule | `architecture/screen-props-only` |
| Presentation state is not mutated | existing, unchanged | `react-hooks/immutability` |
| Test file location | local rule | `architecture/test-location` |

### 2. `@typescript-eslint/no-restricted-imports` instead of a second `no-restricted-imports`

In a flat config, a later block that sets the same rule replaces its options entirely. Adding framework bans to `no-restricted-imports` for `src/features/**/utils/**` would silently drop the feature boundary options for those files. The typescript-eslint version is a different rule id, so both apply side by side. It also supports `allowTypeImports`, which allows `import type` (D6). The plugin is already loaded through `tseslint.configs.recommended`.

Domain and presentation folders don't overlap, so each gets its own block of this rule:
- Domain: `files: ['src/features/**/types.ts', 'src/features/**/utils/**']`, `ignores: ['**/*.test.ts', '**/*.test.tsx']` (D16), patterns for `react`, `react-dom`, `@tanstack/*`, `i18next`, `react-i18next`, `radix-ui`, `radix-ui/*`, `@radix-ui/*`, `react-hook-form`, `@/core/ui`, `@/core/auth`, `@/core/api` and their subpaths, `allowTypeImports: true`.
- Presentation: `files: ['src/features/**/components/**', 'src/features/**/hooks/**']`, patterns for `@/core/api` and `@/core/api/**`. There's no HTTP client or generated code yet, so this guards the future. Test files in these folders are ignored for this import ban (D18), because they build their QueryClient with `@/core/api/queryClient`. The globals in §3 still apply to them, in a separate config block.

Alternative: one combined `no-restricted-imports` block per folder that repeats the boundary patterns. That duplicates config and breaks silently when the boundary list changes.

### 3. Network and storage globals

`no-restricted-globals` reports `fetch`, `XMLHttpRequest`, `WebSocket`, `localStorage`, `sessionStorage` and `indexedDB` used as globals. `no-restricted-properties` reports the same names read from `window` or `globalThis`. Both are unused in the config today, so there's nothing to override.

### 4. Local plugin

One file `scripts/eslint/architecturePlugin.mjs` exports a plugin with `meta.name` and the three rules. It sits next to the existing Stryker plugin and gets the Node globals of `scripts/**`. It's plain JavaScript like the Stryker plugin, because `eslint.config.mjs` imports it without a build step. A `.d.mts` gives the RuleTester test types. `eslint.config.mjs` registers it as `architecture`.

**`data-access-returns-promise`.** Visits `TSTypeAliasDeclaration` nodes whose name ends in `DataAccess`. It walks the alias body through type literals and intersections. For each `TSMethodSignature`, and each `TSPropertySignature` whose annotation is a `TSFunctionType`, it reports when the return type is missing or isn't a `TSTypeReference` named `Promise`. Other properties are ignored. Applies to `src/**`, except `**/testing/**` (D17).

**`screen-props-only`.** Finds component functions named `*Screen`: function declarations, and variable declarators whose initializer is a function or arrow expression. It reports two kinds of finding inside such a function:
- A call whose callee identifier matches `^use\w*(ViewModel|DataAccess)$`, or is any `use*` name imported from `@tanstack/react-query`. The rule tracks the import, so `import { useQuery as q }` is caught too. Calls are matched to the closest enclosing function. A Root in the same file is not affected.
- A reference to a type named `*ViewModel` in the first parameter's type annotation. If the annotation names a type alias declared in the same file, that alias is followed, recursively.

Applies to `src/**/*.tsx`.

**`test-location`.** Runs once per file on `Program`. It takes the file path relative to `context.cwd`. It reports when the path doesn't start with `src/` or `scripts/`, or when any folder segment is `__tests__` or `tests`. It's configured with `files: ['**/*.test.ts', '**/*.test.tsx']`, so non-test files never reach it. `e2e/` Playwright files (`*.spec.ts`) are not matched.

Each local rule has a clear message that states the intended structure:
- "Screens get their data through props; call view-model, query and DataAccess hooks in the Root."
- "DataAccess methods return a Promise."
- "Tests sit next to the code they test, under src/ or scripts/."

The domain and presentation patterns carry messages in the style of the existing boundary messages.

### 5. Tests

- `src/app/lintBoundaries.test.ts` gets the new rule ids in `RULES`, and a `FORBIDDEN` and `ALLOWED` fixture for each spec scenario that a single file can show. This includes the `react-hooks/immutability` scenarios, so downgrading or disabling it fails `npm test`. This file is the contract, as the existing requirement "Boundary rules are guarded by a test" demands.
- `scripts/eslint/architecturePlugin.test.ts` uses ESLint's `RuleTester` (from the installed `eslint` package, run by Vitest) for the edge cases of the three local rules: aliases, intersections, arrow Screens, aliased TanStack imports, same-file props aliases, Windows-style relative paths. It runs in the existing `scripts/**/*.test.ts` Vitest project.

### 6. Fixing the one existing violation

`src/features/auth/utils/testT.ts` moves to `src/features/auth/testing/testT.ts`. Its two importers, `fieldErrorText.test.ts` and `retryAfterText.test.ts`, change their import path. `testing/**` is already excluded from coverage and mutation testing, so the move also takes a test helper out of those reports. No other code changes. The current code has no other violations (see decisions.md › Facts).

## Risks / Trade-offs

- **[Props types from another file aren't followed]**: `screen-props-only` only resolves `*ViewModel` references inline or through same-file aliases. A Screen whose props type is imported and embeds a view-model type passes. → Today every Screen declares its props in its own file. The MVI skill keeps it that way.
- **[`import { type X } from 'react'` passes]**: `allowTypeImports` also allows imports whose specifiers are all inline `type`. Under `verbatimModuleSyntax` such an import stays as a side-effect import of the module. → Accepted. The message points to `import type`, and the current code uses `import type` throughout.
- **[Hooks mutating their arguments aren't caught]**: `react-hooks/immutability` only reports mutation inside components and of hook return values. → Accepted. The spec states what is enforced.
- **[Screen detection by name]**: a Screen named differently escapes the rule. → The MVI skill's naming convention is fixed (`<Page>Screen`). All 7 current Screens follow it.
- **[Lint time]**: three extra rules and a few patterns. → Expected to be well under a second for the repo. The rules are syntax-only.

## Migration Plan

1. Archive `web-eslint-setup` (D14).
2. Apply this change. Rollback means reverting its commits. No runtime code changes apart from moving the test helper.
