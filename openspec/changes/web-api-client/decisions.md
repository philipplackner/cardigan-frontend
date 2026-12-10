# Decisions: web-api-client

Confirmed with Philipp Lackner (questions through the orchestrator session "API Client Foundation OpenSpec proposals", final confirmation directly) on 2026-12-10.

**Workflow**: Test-first (careful-planning-tdd) — error mapping, the HTTP client and config parsing have behavior a test can observe. Decided once for the web and mobile API client changes. Test-first also for the enum loosening of `api:generate` (D14). The rest of the generator scripts, `api:check`, the dev proxy and the docs are `[plain]` tasks.

## Summary

Add the web client's API foundation in `core/api`: Zod schemas and TS types generated from the committed OpenAPI spec with `@hey-api/openapi-ts`, a small fetch-based HTTP client with a 30 s default timeout, `DataError` built from the shared problem-details error model, the validated API base URL, and an overridable dev proxy target. A drift check keeps the generated code in step with `api/openapi.json`. Tests with MSW prove that a call to `GET /api/v1/users/me` maps success and error responses. No tokens, no feature API functions.

## Decisions

### D1 — Workflow
- **Question**: Plan this change test-first or plain?
- **Decision**: Test-first (careful-planning-tdd).
- **Alternatives**: Plain (careful-planning).
- **Why**: Error mapping and HTTP client behavior are observable. Decided once for web and mobile.
- **Depends on**: —

### D2 — Code generator
- **Question**: Which generator produces Zod schemas and TS types from `api/openapi.json`?
- **Decision**: `@hey-api/openapi-ts` with only its Zod and TypeScript plugins, no generated SDK. Output goes to `src/core/api/generated/`. Every component schema `X` becomes `xSchema` and type `X`. Object schemas are non-strict.
- **Alternatives**: orval (Zod output per operation, not per component); kubb (more packages and config); openapi-typescript (types only, no runtime validation).
- **Why**: Supports Zod 4 and OpenAPI 3.0, naming is configurable, one dev dependency, and the app keeps its own fetch client.
- **Depends on**: —

### D3 — Regeneration and drift check
- **Question**: How is regeneration triggered, and is drift checked?
- **Decision**: Manual. `npm run api:sync` copies the backend snapshot to `api/openapi.json`, `npm run api:generate` regenerates, both are committed together. A new `npm run api:check` regenerates into a temporary folder and fails when the result differs from `src/core/api/generated/`. It runs in the prism commit gate.
- **Alternatives**: Manual only, without a check.
- **Why**: Catches a forgotten `api:generate` and hand edits of generated files without needing the backend.
- **Depends on**: D2

### D4 — Drift check scope
- **Question**: Should `api:check` also compare `api/openapi.json` with the backend's committed snapshot?
- **Decision**: No. It compares the generated code with `api/openapi.json` only.
- **Alternatives**: Also compare with the backend snapshot, skipped when the checkout is missing.
- **Why**: Commits never depend on the state of the backend checkout. Syncing stays a deliberate `api:sync` step.
- **Depends on**: D3

### D5 — Unknown enum values
- **Question**: How does the web client tolerate enum values it doesn't know?
- **Decision**: `api:generate` preprocesses the spec in memory so every enum reachable from a response schema becomes a plain string, in the Zod schema and the TS type. Enums used only in requests stay strict literal types. Feature mappers map known values to their domain union and choose the fallback for unknown ones. The `react-data-layer` skill text is updated to match.
- **Alternatives**: Keep strict generated enums and loosen per field with `.catch(...)` in feature API functions.
- **Why**: Cross-repo decision: enums are strings and new values are tolerated. One new value (for example a label color) must not break a whole response.
- **Depends on**: D2

### D6 — Auth seam
- **Question**: How does the HTTP client get the access token before `web-auth-connect` exists?
- **Decision**: No seam yet. The HTTP client calls `fetch` directly. `web-auth-connect` adds `fetchWithAuth` and changes the client.
- **Alternatives**: A pass-through `fetchWithAuth` placeholder in `core/auth`; a token getter injected into `core/api`.
- **Why**: Nothing half-built ships; the auth chunk owns the whole change.
- **Depends on**: —

### D7 — What DataError carries
- **Question**: What does `DataError` carry besides kind and status?
- **Decision**: `code`, `fieldErrors` (`{ field, code, min?, max? }`) and `retryAfterSeconds`. `retryAfterSeconds` is the `Retry-After` header when it is a whole number of seconds of at least 1, otherwise `null`. A body that isn't valid problem details is handled by status only: no code, no field errors (made strict by D18).
- **Alternatives**: `code` only, as in the skill.
- **Why**: Every connect chunk maps field errors, and auth needs `Retry-After`, from one place. Decided once for web and mobile.
- **Depends on**: —

### D8 — Request timeout
- **Question**: Does the HTTP client apply a default timeout?
- **Decision**: Yes, 30 s per request by default, overridable per call. A timeout fails as `DataError` kind `timeout`. It combines with the caller's abort signal: a cancel still rethrows the original `AbortError`.
- **Alternatives**: No default, connect chunks decide.
- **Why**: The user's answer. Mobile uses the same 30 s request timeout.
- **Depends on**: —

### D9 — Dev proxy target
- **Question**: Is the dev proxy target overridable?
- **Decision**: Yes. `API_PROXY_TARGET` in `.env.local` (not `VITE_`-prefixed, so it is never bundled) sets the target for `vite` and `vite preview`. The default stays `http://localhost:8080`.
- **Alternatives**: Keep it fixed.
- **Why**: The user's choice.
- **Depends on**: —

### D10 — Proving the sample protected call
- **Question**: How is "a call to the sample protected endpoint maps success and error responses" proven?
- **Decision**: Tests only, with MSW (added in this change). They call the HTTP client for `GET /api/v1/users/me` with the generated `currentUserDtoSchema` and check success, 401 `UNAUTHENTICATED`, 500 `INTERNAL_ERROR` and an error body that isn't problem details. No production `getCurrentUser`.
- **Alternatives**: Add `getCurrentUser` to `core/auth` now.
- **Why**: Feature data access and auth are other chunks. Decided once for web and mobile.
- **Depends on**: D2, D7

### D11 — HTTP logging
- **Question**: Should the web client log HTTP traffic to the console in development?
- **Decision**: No extra logging.
- **Alternatives**: Method, URL, status and duration in development only.
- **Why**: DevTools shows the traffic; nothing can leak a token or password into the console.
- **Depends on**: —

### D12 — Docs and skill fixes
- **Question**: Fix the stale AGENTS.md open items and the skill's rate limit code?
- **Decision**: Yes. AGENTS.md: the snapshot and generator open items are resolved, the API contract section names the generator and `api:check`. `react-error-handling`: `RATE_LIMIT_EXCEEDED` becomes `RATE_LIMITED`. `react-data-layer`: enum handling per D5, timeout per D8.
- **Alternatives**: —
- **Why**: AGENTS.md wins over skills, and conflicts should be fixed where found.
- **Depends on**: D2, D3, D5, D8

### D13 — Acceptance level without UI
- **Question**: What counts as acceptance tests for a change with no UI?
- **Decision**: The acceptance tests call the `core/api` surface against MSW in the `node` project. `.claude/tdd/project.md` gets the general rule: changes without UI use their public module surface as the acceptance level.
- **Alternatives**: This change only; no acceptance tests.
- **Why**: Route tests can't reach a client no route uses yet. Decided the same way for mobile.
- **Depends on**: D10

### D14 — Enum loosening is test-first
- **Question**: Should the enum loosening run by `api:generate` be test-first?
- **Decision**: Yes. Unit tests for the loosening function, plus one acceptance test that parses a `LabelDto` with the color `"ultraviolet"` through the generated schema.
- **Alternatives**: Keep it `[plain]`.
- **Why**: Pure function with easy-to-break cases ($ref cycles, nested enums, request-only enum components, input mutation).
- **Depends on**: D1, D5

### D15 — Rejected base paths
- **Question**: Which base paths are rejected at startup beyond missing values and `//host`?
- **Decision**: Also `/` alone and any path containing a backslash.
- **Alternatives**: —
- **Why**: A path needs a segment; browsers resolve `/\host` like `//host`.
- **Depends on**: —

### D16 — Retry-After cap
- **Question**: What do very large `Retry-After` values give?
- **Decision**: No wait (`null`) above 86400 seconds (24 h) — and therefore above the safe integer range.
- **Alternatives**: Clamp to a maximum.
- **Why**: Same cap as mobile.
- **Depends on**: D7

### D17 — Request content type
- **Question**: Should the content type of request bodies be specified?
- **Decision**: Yes. JSON bodies go with `application/json`, form data with the browser's multipart type and boundary, requests without a body with no content type.
- **Alternatives**: Leave it to the implementation.
- **Why**: The backend answers 415 for other content types (shared `api-errors`).
- **Depends on**: —

### D18 — Incomplete problem details
- **Question**: Keep the code from an incomplete problem-details body, or fall back to status only?
- **Decision**: Strict. All six fields and valid field errors are required; otherwise status kind only, no code, no field errors.
- **Alternatives**: Keep web lenient.
- **Why**: Both clients behave the same. Decided once for web and mobile.
- **Depends on**: D7

### D19 — Field error code normalization
- **Question**: Normalize field error codes when reading them?
- **Decision**: Yes. Field error codes are trimmed and uppercased once, when the error is built from a response (`dataErrorFromResponse`); the `DataError` constructor stores what it is given. The top-level code is kept exactly as sent.
- **Alternatives**: Keep raw codes.
- **Why**: Matches mobile's case-insensitive field code matching. Decided once for web and mobile.
- **Depends on**: D7

## Facts

- The backend snapshot exists, OpenAPI 3.0.1, with auth, boards, columns, labels and `GET /api/v1/users/me` — source: `/Users/philipplackner/IdeaProjects/cardigan/app/src/test/resources/openapi/openapi.json`
- Error responses use schema `Problem` `{type, title, status, detail, code, fieldErrors}` (all required) and `FieldError` `{field, code, min?, max?}` with content type `application/problem+json`. Codes per operation are listed only in response descriptions ("Error codes: ..."), not as enums — source: same file
- `getCurrentUser` returns `CurrentUserDto {id (uuid), email, createdAt (date-time)}`, errors 401 `UNAUTHENTICATED` and 500 `INTERNAL_ERROR`, security `bearerAuth` — source: same file
- Response enums today: `LabelDto.color`; `RefreshTokenTransportDto` is used in requests — source: same file
- Top-level error codes and statuses, unknown codes and non-problem bodies handled by status, 5xx temporary — source: shared `api-errors` › *Top-level error codes*, *Clients handle unknown error codes by status*
- `Retry-After` gives the wait in whole seconds, at least 1 — source: shared `api-auth-tokens` (rate limiting requirement)
- Clients ignore unknown response fields; no response field is nullable in v1 — source: shared `api-conventions` › *Unknown fields are ignored*, *Null values*
- No automatic repeat of a POST after a network failure — source: shared `api-conventions` › *Retries after a lost response*
- Vite already proxies `/api` to `http://localhost:8080` for dev and preview — source: `vite.config.ts`
- `src/core/api/generated/` exists (empty) and is excluded from ESLint, Prettier, coverage and mutation — source: `eslint.config.mjs`, `.prettierignore`, `vitest.config.ts`
- No `DataError`, HTTP client, env config or MSW exist yet; features use their own error unions behind data-access seams — source: `src/core/api/`, `src/features/*/types.ts`, `package.json`
- The prism commit gate is configured in `.prism/prism.yml` — source: that file

## Out of scope

- Access token, refresh, `fetchWithAuth`, 401 retry (`web-auth-connect`)
- Feature API functions, mappers, and migrating feature error unions to `DataError` (connect chunks)
- Production `getCurrentUser`
- E2E tests against the backend
- Error messages and translations for `DataError` kinds (features own them when they connect)
- HTTP console logging

## Deferred

None.
