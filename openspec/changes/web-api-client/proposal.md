# Proposal

## Why

Every web connect chunk needs one way to call the backend: generated, validated DTOs, a shared HTTP client and one error type built from the shared error model. The backend's OpenAPI snapshot now exists, so the client can be built against the real contract instead of seams. This is breakdown chunk 18 (`web-api-client`) and it unlocks `web-auth-connect`.

## What Changes

- Add `@hey-api/openapi-ts` and generate Zod schemas and TS types from `api/openapi.json` into `src/core/api/generated/`. Response enums are generated as plain strings so new values don't break parsing.
- Add `npm run api:sync` (copy the backend snapshot), `npm run api:generate` and `npm run api:check` (fails when the generated code differs from what `api/openapi.json` produces). `api:check` runs in the prism commit gate.
- Add the HTTP client in `core/api`: plain `fetch`, JSON bodies, every response parsed with its schema, a 30 s default timeout that each call can override, and cancellation that passes through untouched.
- Add `DataError` with kind, status, code, field errors and `Retry-After` seconds, mapped from problem-details responses by status, tolerant of bodies that aren't problem details.
- Add the validated API base URL (`VITE_API_BASE_URL`) and make the dev proxy target overridable with `API_PROXY_TARGET`.
- Add MSW and tests that call `GET /api/v1/users/me` and check success and error mapping.
- Update AGENTS.md (resolved open items, generator, `api:check`), the `react-data-layer` and `react-error-handling` skills (enum handling, timeout, `RATE_LIMITED`), and `.claude/tdd/project.md` (acceptance level for changes without UI).
- Align `web-auth` › *Rate limited* with the 24 h `Retry-After` cap: values above 86400 give the generic banner.
- Not breaking: no screen or existing behavior changes.

## Capabilities

### New Capabilities
- `web-api-client`: how the web client reaches the backend API — contract generation and drift check, base URL and dev proxy, request timeout and cancellation, response validation, and how failures become the client's error type.

### Modified Capabilities
- `web-auth`: *Rate limited* treats a `Retry-After` above 86400 seconds as unusable.

## Shared-spec requirements

Implemented:
- `api-errors` › *Errors use problem details* (reading `code` and `fieldErrors`)
- `api-errors` › *Error text is for developers only* (`title` and `detail` are never surfaced)
- `api-errors` › *Clients handle unknown error codes by status*
- `api-errors` › *Field errors identify the field and rule*
- `api-errors` › *Limit errors carry the limit*
- `api-auth-tokens` › *Auth endpoints are rate limited* (`Retry-After` in whole seconds)
- `api-conventions` › *Generated OpenAPI is authoritative for wire shape*
- `api-conventions` › *All endpoints use a versioned base path*
- `api-conventions` › *Unknown fields are ignored*
- `api-conventions` › *Same-origin only*
- `api-conventions` › *Retries after a lost response* (the client never repeats a request on its own; the 401 refresh-and-retry comes with `web-auth-connect`)

Depended on, not implemented here:
- `api-conventions` › *Changes within a version are additive* (basis for tolerating new enum values and codes)
- `api-auth-tokens` › *Protected requests use a bearer access token* (added by `web-auth-connect`)

## Impact

- Code: new files in `src/core/api/` (`config.ts`, `DataError.ts`, `dataErrorFromResponse.ts`, `httpClient.ts`), generated files in `src/core/api/generated/`, `api/openapi.json`, scripts for generation and the drift check, `vite.config.ts`, `.env`, `.env.test`, `src/vite-env.d.ts`, `.prettierignore`, `.gitattributes`, test setup for MSW, `.claude/tdd/project.md`.
- Dependencies: `@hey-api/openapi-ts` and `msw` (dev). Both approved in the review (D2, D10).
- Tooling: `.prism/prism.yml` commit gate gets `api:check`.
- Other repos: none. The backend snapshot is only read.
