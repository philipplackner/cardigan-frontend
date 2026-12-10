# Tasks

## 1. Acceptance tests

- [x] 1.1 [acceptance-red] Write A01–A32 from tests.md as `src/core/api/httpClient.acceptance.test.ts` (node project, MSW), with the `CurrentUserDto` and `Problem` fixtures and handlers in `src/core/api/testing/currentUserHandlers.ts`.

## 2. Setup

- [x] 2.1 [plain] Add `msw` and `@hey-api/openapi-ts` (exact version) as dev dependencies. Verify with `npm ls msw @hey-api/openapi-ts`.
- [x] 2.2 [plain] Add `.env` (`VITE_API_BASE_URL=/api/v1`), `.env.test` (`VITE_API_BASE_URL=http://api.test/api/v1`) and `src/vite-env.d.ts` augmenting `ImportMetaEnv`. Verify with `npm run typecheck`.
- [x] 2.3 [plain] Add `scripts/apiSync.ts` and `npm run api:sync` (copies `/Users/philipplackner/IdeaProjects/cardigan/app/src/test/resources/openapi/openapi.json` to `api/openapi.json`, fails with a clear message when the source is missing). Run it. Add `api/openapi.json` to `.prettierignore` so the snapshot stays byte-identical to the backend's. Verify that `api/openapi.json` equals the backend snapshot and that `npm run format:check` passes.
- [x] 2.4 [plain] Add `scripts/apiGenerate.ts` and `npm run api:generate` as design.md › Code generation describes, with `scripts/api/looseResponseEnums.ts` as a pass-through stub (`return structuredClone(spec)`) until group 3. Run it. Verify that `src/core/api/generated/zod.gen.ts` exports `currentUserDtoSchema` and `labelDtoSchema`, `types.gen.ts` exports `CurrentUserDto`, objects are non-strict, and `npm run typecheck` passes. Also verify that `fieldErrorSchema` uses `z.int()` (not `z.coerce.bigint()`) for `min` and `max`: it parses `{ field: 'a', code: 'B', max: 100 }` with `max` as a `number` and rejects `max: '100'`. If the plugin options can't produce the `xSchema` naming, stop and report.
- [x] 2.5 [plain] Commit `api/openapi.json` and the generated code together (`build(api): ...`).
- [x] 2.6 [plain] Update `.claude/tdd/project.md`: MSW is installed; a change without UI uses its public module surface as the acceptance level (calls in the `node` project against MSW), and those acceptance tests may call that surface. Verify by reading the diff against D13.

## 3. Enum loosening

- [x] 3.1 [scaffold] Give `scripts/api/looseResponseEnums.ts` its final signature `looseResponseEnums(spec: OpenApiDocument): OpenApiDocument` with the `OpenApiDocument` type and a `throw new Error('not implemented')` body, and make `scripts/apiGenerate.ts` call it. Verify with `npm run typecheck`.
- [x] 3.2 [red] Write C31–C37 from tests.md as `scripts/api/looseResponseEnums.test.ts`, and C38 as `src/core/api/generatedEnums.test.ts` (it passes only once 3.3 regenerates the code).
- [x] 3.3 [green] Implement `looseResponseEnums` as design.md › Code generation describes. Run `npm run api:generate` and commit the regenerated code with it. Verify with the tests of 3.2 passing and `LabelDto.color` being `string` in `types.gen.ts` while `CreateLabelRequest.color` stays a literal union.

## 4. DataError and error mapping

- [x] 4.1 [scaffold] Add `src/core/api/DataError.ts` (`DataErrorKind`, `ApiFieldError`, `DataErrorOptions`, `DataError`, `isDataError`) and `src/core/api/dataErrorFromResponse.ts` (`dataErrorFromResponse`, `kindForStatus`, `parseRetryAfter`, `MAX_RETRY_AFTER_SECONDS`) as design.md › Public surface names them, with stub bodies. Verify with `npm run typecheck`.
- [x] 4.2 [red] Write C01–C12 from tests.md as `src/core/api/DataError.test.ts` and `src/core/api/dataErrorFromResponse.test.ts`.
- [x] 4.3 [green] Implement `DataError`, `isDataError` and the strict problem-details mapping with field-code normalization and `Retry-After` as design.md › Error mapping describes. Verify with the tests of 4.2 passing.

## 5. Config

- [x] 5.1 [scaffold] Add `src/core/api/config.ts` with `parseApiBaseUrl` (stub body) and `apiBaseUrl`. Verify with `npm run typecheck`.
- [x] 5.2 [red] Write C13, C14 and C39 from tests.md as `src/core/api/config.test.ts`.
- [x] 5.3 [green] Implement `parseApiBaseUrl` with the validation from design.md › Config. Verify with the tests of 5.2 passing.

## 6. HTTP client

- [x] 6.1 [scaffold] Add `src/core/api/httpClient.ts` with `QueryParams`, `RequestOptions`, `DEFAULT_TIMEOUT_MS`, `apiUrl`, `requestJson` and `requestVoid` as design.md › Public surface names them, with stub bodies. Verify with `npm run typecheck`.
- [x] 6.2 [red] Write C15–C30 from tests.md as `src/core/api/httpClient.test.ts`.
- [x] 6.3 [green] Implement URL building, request bodies, the timer-based timeout with caller-signal forwarding, response parsing and error conversion as design.md describes. Verify with the tests of 6.2 passing.
- [x] 6.4 [acceptance-green] Make the acceptance tests of 1.1 pass. Verify with `npx vitest run src/core/api` passing.

## 7. Drift check, dev proxy and docs

- [ ] 7.1 [plain] Add `scripts/apiCheck.ts` and `npm run api:check` as design.md › Drift check describes, the `api check` step to the commit gate in `.prism/prism.yml`, and `src/core/api/generated/** text eol=lf` and `api/openapi.json text eol=lf` to `.gitattributes`. Verify: it passes on the committed code, fails and names the file after a hand edit of a generated file (revert afterwards), and passes with the backend repo path renamed away.
- [ ] 7.2 [plain] Read `API_PROXY_TARGET` with `loadEnv` in `vite.config.ts` for `server.proxy` and `preview.proxy`, default `http://localhost:8080`. Verify: `npm run dev` proxies to the default; with `API_PROXY_TARGET=http://localhost:9090` in `.env.local` it proxies there; `npm run build` output contains no `9090`.
- [ ] 7.3 [plain] Update AGENTS.md (API contract section: generator, enum loosening, `api:check`, `API_PROXY_TARGET`; replace "The generator isn't chosen yet…" with the chosen generator; Commands table: add `npm run api:check` (regenerates into a temp folder and fails when `src/core/api/generated/` differs; runs in the commit gate); Open Items: drop the snapshot and generator entries), `.claude/skills/react-data-layer/SKILL.md` (response enums as strings, `timeoutMs` with 30 s default, `zod.gen`/`types.gen` imports), `.claude/skills/react-error-handling/SKILL.md` (`RATE_LIMITED`, strict problem details, `fieldErrors` with normalized codes, `retryAfterSeconds` capped at 24 h, timer-based timeout). Verify by reading the diffs against decisions.md D3, D5, D7, D8, D9, D12, D13, D16, D18, D19.

## 8. Integration

- [ ] 8.1 [plain] Run `openspec validate web-api-client --strict`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run api:check` and `npm run build`. Verify all pass.

## Workflow follow-up

- Archive the change after review.
