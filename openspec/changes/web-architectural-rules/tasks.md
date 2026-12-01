# Tasks

Prerequisite: the change `web-eslint-setup` is archived and `openspec/specs/web-static-analysis/spec.md` exists (D14). Each group ends with all five gates (`typecheck`, `lint`, `format:check`, `test`, `build`) green and its own commit.

## 1. Local plugin scaffold

- [x] 1.1 Create `scripts/eslint/architecturePlugin.mjs` (plugin with `meta.name`, empty `rules`) and `architecturePlugin.d.mts`. Register it as `architecture` in `eslint.config.mjs`. Verify `npm run lint` and `npm run typecheck` pass unchanged.
- [x] 1.2 Add `scripts/eslint/architecturePlugin.test.ts` with a `RuleTester` wired to Vitest's `describe`/`it`. Verify `npm test` runs it (one smoke case is enough until 2.1).

## 2. DataAccess methods are asynchronous

- [x] 2.1 Implement `architecture/data-access-returns-promise` as in design.md §4. Add RuleTester cases for: method signature, function-typed property, missing return type, intersection body, non-`*DataAccess` alias, non-function property. Verify the cases pass.
- [x] 2.2 Enable it as an error for `src/**`. Add `FORBIDDEN` and `ALLOWED` fixtures for every scenario of the requirement to `src/app/lintBoundaries.test.ts`. Verify `npm test` passes and `npm run lint` reports nothing on the current code.

## 3. Feature domain is framework-free

- [x] 3.1 Move `src/features/auth/utils/testT.ts` to `src/features/auth/testing/testT.ts`. Update the imports in `fieldErrorText.test.ts` and `retryAfterText.test.ts`. Verify `npm test` passes.
- [x] 3.2 Add the domain block of `@typescript-eslint/no-restricted-imports` (design.md §2: files, test-file ignores, patterns, `allowTypeImports: true`, message). Verify the feature boundary fixtures for utils files still pass.
- [x] 3.3 Add `FORBIDDEN`/`ALLOWED` fixtures for every scenario of the requirement, including the nested `boardView/utils` case, a `*.test.ts` in `utils/` and a `boards/utils` fixture importing `@/features/cards/a`. That last one keeps the boundary rule working next to the new one. Verify `npm test` passes and `npm run lint` is clean.

## 4. Presentation reaches no network or storage

- [x] 4.1 Add the presentation block: `@typescript-eslint/no-restricted-imports` for `@/core/api` and subpaths, `no-restricted-globals` for the six globals, `no-restricted-properties` for them on `window` and `globalThis` (design.md §2–3). Verify `npm run lint` is clean on the current code.
- [x] 4.2 Add `FORBIDDEN`/`ALLOWED` fixtures for every scenario of the requirement, including `globalThis.fetch` and the `api/` folder case. Verify `npm test` passes.

## 5. Screens receive data only through props

- [x] 5.1 Implement `architecture/screen-props-only` as in design.md §4. Add RuleTester cases for: function and arrow Screens, `use*ViewModel`, `use*DataAccess`, `useQuery`, `useQueryClient`, an aliased TanStack import, a Root and a Screen in one file, `useTranslation` allowed, an inline props type and a same-file props alias containing a `*ViewModel` type, and a non-Screen component calling a view-model. Verify the cases pass.
- [x] 5.2 Enable it as an error for `src/**/*.tsx`. Add `FORBIDDEN`/`ALLOWED` fixtures for every scenario of the requirement. Verify `npm test` passes and `npm run lint` is clean on the 7 existing Screens.

## 6. Presentation state is not mutated

- [x] 6.1 Add `react-hooks/immutability` to `RULES` in `src/app/lintBoundaries.test.ts`. Add `.tsx` fixtures for a component mutating a prop (whole props object and destructured), a component mutating `useState` state, and an allowed component that calls its setter with a new object. Verify `npm test` passes, and that it fails when the rule is temporarily set to `warn`.

## 7. Test file location

- [ ] 7.1 Implement `architecture/test-location` as in design.md §4. Add RuleTester cases for `src/a/__tests__/x.test.ts`, `tests/x.test.ts`, `foo.test.ts` at the root, `src/a/x.test.tsx`, `scripts/x.test.ts`, and a path with backslash separators. Verify the cases pass.
- [ ] 7.2 Enable it as an error for `**/*.test.ts` and `**/*.test.tsx`. Add `FORBIDDEN`/`ALLOWED` fixtures for every scenario of the requirement. Verify `npm test` passes and `npm run lint` is clean.

## 8. Integration check

- [ ] 8.1 Run all five gates on the whole repo and `openspec validate web-architectural-rules --strict`. Verify they pass with no new warnings in `npm run lint`.

## Workflow follow-up

- Archive the change after review. Its delta adds requirements to `web-static-analysis`.
