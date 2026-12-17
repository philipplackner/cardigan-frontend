# Test plan: web-api-client

<!-- Written by the tdd-test-designer agent from the change's planning
     artifacts only. Every test states where its expected result comes from.
     A test that asserts something no artifact states is a bug in this plan. -->

Notes for the test-writer:

- Scope follows the `Workflow` line in `decisions.md`. Test-first: error mapping, the HTTP client, config parsing and the enum loosening of `api:generate` (D14). `[plain]`: the rest of the generator scripts, `api:check`, the dev proxy and the docs. Their scenarios are in the Coverage table without tests.
- Acceptance level (design.md > Acceptance level, D13): `A` tests call the `core/api` surface (`requestJson`, `requestVoid`, `apiUrl`, `DataError`, `isDataError`, and the `config` module at import) against MSW in the `node` Vitest project. They are not route tests.
- Generated code (design.md > Generated module paths): import `currentUserDtoSchema` and `labelDtoSchema` from `@/core/api/generated/zod.gen`, types from `@/core/api/generated/types.gen`. The `[plain]` setup tasks (msw, `@hey-api/openapi-ts`, `.env`, `.env.test`, `src/vite-env.d.ts`, `api:sync`, `api:generate`) run before the first red task (design.md > Task order).
- Network is faked with MSW `setupServer` from `msw/node`, one server per test file, `onUnhandledRequest: 'error'` (design.md > MSW). Handlers and `CurrentUserDto` / `Problem` fixtures go in `src/core/api/testing/currentUserHandlers.ts`. Tests may add per-test handlers with `server.use(...)`.
- **Problem bodies are strict (D18).** Every "problem body" in this plan means a complete `Problem`: `type`, `title`, `status`, `detail`, `code` and `fieldErrors` all present with their documented types, `content-type: application/problem+json`. Build them with one fixture helper and override single fields. Only the tests about incomplete bodies leave fields out.
- In tests, `apiBaseUrl` is `http://api.test/api/v1` from `.env.test` (design.md > Config), so handlers listen on `http://api.test/api/v1/...`.
- Clock tests use `vi.useFakeTimers()` and `vi.advanceTimersByTimeAsync`. MSW `delay(ms)` and `delay('infinite')` are driven by fake timers.
- Tests that need another base URL use `vi.stubEnv('VITE_API_BASE_URL', ...)`, `vi.stubGlobal('location', { origin: ... })` where needed, `vi.resetModules()` and a dynamic `import()` of the module. Undo with `vi.unstubAllEnvs()` / `vi.unstubAllGlobals()`. No `vi.mock`.
- "Fails with kind X" always means: the promise rejects, `isDataError(error)` is `true` and `error.kind === X`. "No code" means `error.code === undefined`; "no field errors" means `error.fieldErrors` equals `[]`.
- Fixture UUIDs must be RFC 9562 UUIDs (version digit 1–8, variant 8/9/a/b), for example `3f2b8c1e-9a4d-4e2f-8b1a-0c9d7e6f5a43`. The generated schema uses `z.uuid()`, which rejects values like `00000000-0000-0000-0000-000000000001`.
- `looseResponseEnums` tests live in `scripts/api/looseResponseEnums.test.ts` and build small OpenAPI 3.0 documents inline. They never read `api/openapi.json`.

## Coverage

| Spec > Requirement > Scenario | Tests |
|---|---|
| `web-api-client` > Requests go to the same-origin API base path > Request URL | A24, C15 |
| `web-api-client` > Requests go to the same-origin API base path > Protocol-relative base rejected | A25, C14 |
| `web-api-client` > Requests go to the same-origin API base path > Host tricks rejected | A26, C14 |
| `web-api-client` > Requests go to the same-origin API base path > Absolute base outside tests | C14 |
| `web-api-client` > Requests go to the same-origin API base path > Missing base path | A27, C14 |
| `web-api-client` > Requests go to the same-origin API base path (valid bases, trailing `/`) | C13 |
| `web-api-client` > Requests go to the same-origin API base path (`/api/v1` outside tests) | C39 |
| `web-api-client` > Request body encoding > JSON body | A29, C18 |
| `web-api-client` > Request body encoding > Form data | A30 |
| `web-api-client` > Request body encoding > No body | A31 |
| `web-api-client` > Query parameters > Absent parameter | A28, C16 |
| `web-api-client` > Query parameters (encoding of any value) | C17 |
| `web-api-client` > Dev proxy target > Default target | not test-first (Workflow line) |
| `web-api-client` > Dev proxy target > Local override | not test-first (Workflow line) |
| `web-api-client` > Responses are validated against the generated contract > Valid response | A01, C22, C23 |
| `web-api-client` > Responses are validated against the generated contract > Extra field | A02 |
| `web-api-client` > Responses are validated against the generated contract > Missing required field | A03 |
| `web-api-client` > Responses are validated against the generated contract > Not JSON | A04, C24 |
| `web-api-client` > Responses are validated against the generated contract > Empty body | C24 |
| `web-api-client` > Unknown enum values are tolerated > New label color | A32, C31, C34, C35, C36 |
| `web-api-client` > Unknown enum values are tolerated (request enums stay strict at compile time) | C32, C33, C37, C38 |
| `web-api-client` > Failures become one error type > Network failure | A05 |
| `web-api-client` > Failures become one error type > Cancelled request | A06, C21 |
| `web-api-client` > Failures become one error type (every failure of both request functions) | C19, C20 |
| `web-api-client` > Error kind follows the HTTP status > Unauthenticated | A07 |
| `web-api-client` > Error kind follows the HTTP status > Internal error | A08 |
| `web-api-client` > Error kind follows the HTTP status > Unknown code | A09 |
| `web-api-client` > Error kind follows the HTTP status > Unsupported media type | A10 |
| `web-api-client` > Error kind follows the HTTP status > Body status differs | C02 |
| `web-api-client` > Error kind follows the HTTP status (full table, kind ignores code) | C01, C02 |
| `web-api-client` > Problem details are read strictly > Field errors | A11, C03 |
| `web-api-client` > Problem details are read strictly > Proxy error page | A12, C05 |
| `web-api-client` > Problem details are read strictly > Incomplete problem details | A13, C05 |
| `web-api-client` > Problem details are read strictly > Broken field error | A14, C04 |
| `web-api-client` > Problem details are read strictly > Developer text not exposed | A15 |
| `web-api-client` > Problem details are read strictly (unknown extra fields, unreadable body) | C06, C07 |
| `web-api-client` > Field error codes are normalized > Lower-case field code | A16, C08 |
| `web-api-client` > Field error codes are normalized > Top-level code kept as sent | A17, C08 |
| `web-api-client` > Retry-After on rate-limited responses > Valid header | A18, C09 |
| `web-api-client` > Retry-After on rate-limited responses > Unusable header | A19, C09 |
| `web-api-client` > Retry-After on rate-limited responses (any status, any body) | C10 |
| `web-api-client` > Request timeout > Default timeout | A20, C25 |
| `web-api-client` > Request timeout > Body stalls | C27 |
| `web-api-client` > Request timeout > Longer timeout for one call | A21 |
| `web-api-client` > Request timeout > Abort before timeout | A22 |
| `web-api-client` > Request timeout (works with an abort signal, covers a stalled body, timer cleanup) | C26, C27, C28, C29 |
| `web-api-client` > No automatic repeats > POST after network failure | A23, C30 |
| `web-api-client` > Generated code matches the committed contract > Forgotten regeneration | not test-first (Workflow line) |
| `web-api-client` > Generated code matches the committed contract > Hand edit | not test-first (Workflow line) |
| `web-api-client` > Generated code matches the committed contract > In step | not test-first (Workflow line) |
| `web-auth` > Rate limited > No usable Retry-After (above 86400) | C09 (the client gives no wait above 86400; the banner for a missing wait is covered by the existing `web-auth` tests) |
| `web-auth` > Rate limited > other scenarios | unchanged by this change; covered by the existing `web-auth` tests |
| design.md > Public surface > `DataError` (defaults, name, message) | C11 |
| design.md > Public surface > `isDataError` | C12 |
| design.md > Public surface > `requestVoid` | C19, C20 |

## Acceptance tests

### A01: GET /users/me returns the documented values
- Source: specs/web-api-client/spec.md > Responses are validated against the generated contract > Valid response; decisions.md > D10
- Level: acceptance via the `core/api` surface, `node` project, MSW (D13)
- Arrange: handler for `GET http://api.test/api/v1/users/me` answers 200 `application/json` with `{ id: <valid UUID>, email: "ada@example.com", createdAt: "2026-12-10T08:15:30Z" }`
- Act: `requestJson('GET', '/users/me', currentUserDtoSchema)`
- Expect: resolves to an object equal to the three sent values
- Must fail when: the client returns `undefined`, the raw `Response`, or hits a different URL (MSW `onUnhandledRequest: 'error'` fails the call)

### A02: An undocumented response field is dropped
- Source: spec.md > Responses are validated against the generated contract > Extra field; shared `api-conventions` > Unknown fields are ignored
- Level: acceptance via `core/api`, MSW
- Arrange: as A01, body also contains `"nickname": "ada"`
- Act: `requestJson('GET', '/users/me', currentUserDtoSchema)`
- Expect: resolves; the result has exactly the keys `id`, `email`, `createdAt` (no `nickname`)
- Must fail when: the client returns the raw JSON instead of the schema's output (`nickname` present), or the schema is strict and rejects the body

### A03: A missing required field fails as serialization
- Source: spec.md > Responses are validated against the generated contract > Missing required field; design.md > Public surface (`status` undefined for serialization)
- Level: acceptance via `core/api`, MSW
- Arrange: 200 body `{ id, createdAt }` without `email`
- Act: `requestJson('GET', '/users/me', currentUserDtoSchema)`
- Expect: fails with kind `serialization`; `error.status` is `undefined`
- Must fail when: the client skips validation (resolves), lets the `ZodError` escape (not a `DataError`), or sets `status: 200`

### A04: A 200 HTML body fails as serialization
- Source: spec.md > Responses are validated against the generated contract > Not JSON
- Level: acceptance via `core/api`, MSW
- Arrange: 200 with body `<html>` and content type `text/html`
- Act: `requestJson('GET', '/users/me', currentUserDtoSchema)`
- Expect: fails with kind `serialization`
- Must fail when: the `SyntaxError` from `JSON.parse`/`response.json()` escapes, or it is mapped to `network` or `unknown`

### A05: A request that cannot reach the server fails as network
- Source: spec.md > Failures become one error type > Network failure; design.md > Timeout and cancellation
- Level: acceptance via `core/api`, MSW
- Arrange: handler returns `HttpResponse.error()`
- Act: `requestJson('GET', '/users/me', currentUserDtoSchema)`
- Expect: fails with kind `network`; `error.status` is `undefined`
- Must fail when: the fetch `TypeError` escapes unwrapped, or it is mapped to `timeout` or `unknown`

### A06: A cancelled request rejects with the abort error itself
- Source: spec.md > Failures become one error type > Cancelled request ("that signal's abort reason, the same object"); design.md > Public surface > Errors
- Level: acceptance via `core/api`, MSW
- Arrange: handler waits with `delay('infinite')`; an `AbortController`
- Act: call `requestJson('GET', '/users/me', currentUserDtoSchema, { signal })`, then `controller.abort()`
- Expect: rejects with exactly `controller.signal.reason` (`toBe`), whose `name` is `AbortError`; `isDataError(error)` is `false`
- Must fail when: the client wraps the abort in `DataError('network')` or `DataError('timeout')`

### A07: 401 UNAUTHENTICATED maps to unauthorized
- Source: spec.md > Error kind follows the HTTP status > Unauthenticated; decisions.md > D10
- Level: acceptance via `core/api`, MSW
- Arrange: 401 problem body, `code: "UNAUTHENTICATED"`, `fieldErrors: []`
- Act: `requestJson('GET', '/users/me', currentUserDtoSchema)`
- Expect: fails with kind `unauthorized`, `status` 401, `code` `UNAUTHENTICATED`, no field errors
- Must fail when: the client parses the error body with the success schema (`serialization`), or drops the code

### A08: 500 INTERNAL_ERROR maps to server
- Source: spec.md > Error kind follows the HTTP status > Internal error
- Level: acceptance via `core/api`, MSW
- Arrange: 500 problem body with `code: "INTERNAL_ERROR"`
- Act: `requestJson('GET', '/users/me', currentUserDtoSchema)`
- Expect: fails with kind `server`, `status` 500, `code` `INTERNAL_ERROR`
- Must fail when: 500 is unmapped (`unknown`), or the code is lost

### A09: A 409 with an unknown code keeps kind conflict and the code
- Source: spec.md > Error kind follows the HTTP status > Unknown code; shared `api-errors` > Clients handle unknown error codes by status
- Level: acceptance via `core/api`, MSW
- Arrange: 409 problem body with `code: "BOARD_ARCHIVED"` (not in the shared catalog)
- Act: `requestJson('GET', '/users/me', currentUserDtoSchema)`
- Expect: fails with kind `conflict`, `status` 409, `code` `BOARD_ARCHIVED`
- Must fail when: codes are validated against a known list (code dropped), or kind becomes `unknown`

### A10: 415 maps to unknown with its status
- Source: spec.md > Error kind follows the HTTP status > Unsupported media type
- Level: acceptance via `core/api`, MSW
- Arrange: 415 problem body with `code: "UNSUPPORTED_MEDIA_TYPE"`
- Act: `requestJson('GET', '/users/me', currentUserDtoSchema)`
- Expect: fails with kind `unknown`, `status` 415
- Must fail when: 415 is mapped to `badRequest` (all 4xx lumped) or `status` is not set for `unknown`

### A11: Field errors are carried with exactly their fields, codes and limits
- Source: spec.md > Problem details are read strictly > Field errors; shared `api-errors` > Limit errors carry the limit
- Level: acceptance via `core/api`, MSW
- Arrange: `POST http://api.test/api/v1/boards` answers 400 problem body `code: "VALIDATION_FAILED"`, `fieldErrors: [{ field: "name", code: "TOO_LONG", max: 100 }, { field: "key", code: "INVALID_FORMAT" }]`
- Act: `requestVoid('POST', '/boards', { body: { name: "x", key: "C1" } })`
- Expect: fails with kind `badRequest`, `code` `VALIDATION_FAILED`, `fieldErrors` strictly equal (`toStrictEqual`) to `[{ field: "name", code: "TOO_LONG", max: 100 }, { field: "key", code: "INVALID_FORMAT" }]`, in that order
- Must fail when: field errors are dropped, reordered, lose `max`, or gain keys (`min: undefined`, `message`)

### A12: A 502 HTML proxy page maps to server with no code
- Source: spec.md > Problem details are read strictly > Proxy error page
- Level: acceptance via `core/api`, MSW
- Arrange: 502 with `text/html` body `<html><body>Bad Gateway</body></html>`
- Act: `requestJson('GET', '/users/me', currentUserDtoSchema)`
- Expect: fails with kind `server`, `status` 502, no code, no field errors
- Must fail when: the non-JSON error body yields `serialization`, or the `SyntaxError` escapes

### A13: An incomplete problem body gives the status kind only
- Source: spec.md > Problem details are read strictly > Incomplete problem details; decisions.md > D18
- Level: acceptance via `core/api`, MSW
- Arrange: 409 `application/problem+json` with body `{ "code": "CONFLICT" }` and nothing else
- Act: `requestJson('GET', '/users/me', currentUserDtoSchema)`
- Expect: fails with kind `conflict`, `status` 409, no code, no field errors
- Must fail when: the code is read leniently from a partial body (`code` is `CONFLICT`)

### A14: One broken field error discards code and all field errors
- Source: spec.md > Problem details are read strictly > Broken field error; design.md > Error mapping ("including one broken field error")
- Level: acceptance via `core/api`, MSW
- Arrange: 400 problem body, `code: "VALIDATION_FAILED"`, `fieldErrors: [{ field: "name", code: "REQUIRED" }, { code: "TOO_LONG", max: 100 }]` (second entry has no `field`)
- Act: `requestVoid('POST', '/boards', { body: { name: "" } })` against a matching handler
- Expect: fails with kind `badRequest`, `status` 400, no code, no field errors
- Must fail when: invalid entries are filtered out and the rest kept (one field error left), or the code is kept when only the field errors fail

### A15: title and detail never reach the error
- Source: spec.md > Problem details are read strictly > Developer text not exposed; shared `api-errors` > Error text is for developers only; design.md > Public surface (message format)
- Level: acceptance via `core/api`, MSW
- Arrange: 400 problem body `code: "VALIDATION_FAILED"`, `title: "TITLE-MARKER"`, `detail: "DETAIL-MARKER"`, `fieldErrors: []`
- Act: `requestJson('GET', '/users/me', currentUserDtoSchema)`
- Expect: `error.message` is `badRequest (VALIDATION_FAILED)`; neither marker appears in `String(error)`, `error.message`, or `JSON.stringify` of the error's own properties (`Object.getOwnPropertyNames`)
- Must fail when: the client uses `detail` or `title` as the message, or keeps the parsed body on the error

### A16: A lower-case field code is trimmed and upper-cased, the top-level code is not touched
- Source: spec.md > Field error codes are normalized > Lower-case field code; decisions.md > D19
- Level: acceptance via `core/api`, MSW
- Arrange: 400 problem body `code: "VALIDATION_FAILED"`, `fieldErrors: [{ field: "name", code: " too_long ", max: 100 }]`
- Act: `requestVoid('POST', '/boards', { body: { name: "x" } })` against a matching handler
- Expect: fails with `code` `VALIDATION_FAILED` and `fieldErrors` strictly equal to `[{ field: "name", code: "TOO_LONG", max: 100 }]`
- Must fail when: field codes are passed on raw (` too_long `), only upper-cased (` TOO_LONG `) or only trimmed (`too_long`)

### A17: A lower-case top-level code is kept exactly as sent
- Source: spec.md > Field error codes are normalized > Top-level code kept as sent
- Level: acceptance via `core/api`, MSW
- Arrange: 409 problem body with `code: "conflict"`
- Act: `requestJson('GET', '/users/me', currentUserDtoSchema)`
- Expect: fails with kind `conflict` and `code` `conflict`
- Must fail when: the normalization of field codes is also applied to the top-level code (`CONFLICT`)

### A18: 429 RATE_LIMITED with Retry-After 42 carries a 42 s wait
- Source: spec.md > Retry-After on rate-limited responses > Valid header
- Level: acceptance via `core/api`, MSW
- Arrange: 429 problem body `code: "RATE_LIMITED"`, header `Retry-After: 42`
- Act: `requestJson('GET', '/users/me', currentUserDtoSchema)`
- Expect: fails with kind `tooManyRequests`, `retryAfterSeconds` `42` (a number)
- Must fail when: the header is not read (`null`) or kept as the string `"42"`

### A19: An unusable Retry-After gives no wait
- Source: spec.md > Retry-After on rate-limited responses > Unusable header; decisions.md > D16
- Level: acceptance via `core/api`, MSW
- Arrange: parameterized 429 `RATE_LIMITED` responses: no header, `0`, `-5`, `1.5`, `86401`, `99999999999999999999`, `Wed, 21 Oct 2026 07:28:00 GMT`
- Act: `requestJson('GET', '/users/me', currentUserDtoSchema)`
- Expect: each fails with kind `tooManyRequests` and `retryAfterSeconds` `null`
- Must fail when: the client uses `parseInt` (`1.5` gives 1), `Number` without checks (`-5`, `0`), has no upper cap (`86401`, `1e20`), or parses the date

### A20: No answer for 30 s fails as timeout
- Source: spec.md > Request timeout > Default timeout; decisions.md > D8
- Level: acceptance via `core/api`, MSW, fake timers
- Arrange: fake timers; handler `await delay('infinite')`
- Act: start `requestJson('GET', '/users/me', currentUserDtoSchema)`; `advanceTimersByTimeAsync(30_000)`
- Expect: fails with kind `timeout`, `status` `undefined`
- Must fail when: there is no default timeout (promise never settles), or the timer abort is reported as `network` or as the `AbortError`

### A21: A per-call 120 s timeout lets a 60 s answer through
- Source: spec.md > Request timeout > Longer timeout for one call
- Level: acceptance via `core/api`, MSW, fake timers
- Arrange: fake timers; handler `await delay(60_000)` then answers 200 with a valid `CurrentUserDto`
- Act: `requestJson('GET', '/users/me', currentUserDtoSchema, { timeoutMs: 120_000 })`; `advanceTimersByTimeAsync(60_000)`
- Expect: resolves with the user
- Must fail when: `timeoutMs` is ignored and the 30 s default fires (kind `timeout`)

### A22: Abort after 5 s rejects with the abort error, not timeout
- Source: spec.md > Request timeout > Abort before timeout
- Level: acceptance via `core/api`, MSW, fake timers
- Arrange: fake timers; handler `delay('infinite')`; an `AbortController`
- Act: start the call with `{ signal }`; advance 5_000; `controller.abort()`; then advance another 30_000
- Expect: rejects with exactly `controller.signal.reason` (`toBe`), an `AbortError` (not a `DataError`)
- Must fail when: the caller's signal is not forwarded (the call later fails as `timeout`) or the abort is wrapped as `network`

### A23: A POST that fails with network is sent exactly once
- Source: spec.md > No automatic repeats > POST after network failure; shared `api-conventions` > Retries after a lost response
- Level: acceptance via `core/api`, MSW
- Arrange: `POST http://api.test/api/v1/boards` handler counts calls and returns `HttpResponse.error()`
- Act: `requestVoid('POST', '/boards', { body: { name: "B" } })`
- Expect: fails with kind `network`; call count is 1 after the promise settles
- Must fail when: the client retries network failures (count 2 or more)

### A24: Base path /api/v1 resolves against the page origin
- Source: spec.md > Requests go to the same-origin API base path > Request URL; design.md > URL building
- Level: acceptance via `core/api`, `node` project, env stub
- Arrange: `vi.stubEnv('VITE_API_BASE_URL', '/api/v1')`, `vi.stubGlobal('location', { origin: 'https://cardigan.example' })`, `vi.resetModules()`, dynamic import of `src/core/api/httpClient`
- Act: `apiUrl('/users/me')`
- Expect: `https://cardigan.example/api/v1/users/me`
- Must fail when: a relative base is returned unresolved (`/api/v1/users/me`), or the origin is hard-coded

### A25: A protocol-relative base fails loading the API client
- Source: spec.md > Requests go to the same-origin API base path > Protocol-relative base rejected
- Level: acceptance via `core/api`, env stub
- Arrange: `vi.stubEnv('VITE_API_BASE_URL', '//evil.example/api')`, `vi.resetModules()`
- Act: dynamic `import()` of `src/core/api/config`
- Expect: the import rejects with an `Error` whose message contains `VITE_API_BASE_URL`, and no request reaches MSW
- Must fail when: the validation is a plain "starts with `/`" check, so `//evil.example/api` is accepted

### A26: Host tricks and the bare root fail loading the API client
- Source: spec.md > Requests go to the same-origin API base path > Host tricks rejected; decisions.md > D15
- Level: acceptance via `core/api`, env stub
- Arrange: parameterized: `vi.stubEnv('VITE_API_BASE_URL', '/\\evil.example/api')` (the string `/\evil.example/api`), `'/'`, `'/\t/evil.example/api'`, `'/\r/evil.example/api'` and `'/\n/evil.example/api'` (real tab, CR and LF characters); `vi.resetModules()`
- Act: dynamic `import()` of `src/core/api/config`
- Expect: each import rejects with an `Error`
- Must fail when: the check only rejects a second `/` (`/\evil...` or `/` + LF + `/evil...` passes), or accepts `/` as a path

### A27: A missing base fails loading the API client and names the setting
- Source: spec.md > Requests go to the same-origin API base path > Missing base path; design.md > Public surface (`parseApiBaseUrl` doc)
- Level: acceptance via `core/api`, env stub
- Arrange: `vi.stubEnv('VITE_API_BASE_URL', undefined)` (removes it), `vi.resetModules()`
- Act: dynamic `import()` of `src/core/api/config`
- Expect: the import rejects with an `Error` whose message contains `VITE_API_BASE_URL`
- Must fail when: a default base is used when the value is missing, or the error is Zod's generic message without the setting name

### A28: An absent query parameter is left out, a present one encoded
- Source: spec.md > Query parameters > Absent parameter
- Level: acceptance via `core/api`, MSW
- Arrange: handler for `GET http://api.test/api/v1/boards` records `request.url` and answers 204
- Act: `requestVoid('GET', '/boards', { query: { search: 'a b', label: undefined } })`
- Expect: the recorded URL's raw search contains `search=a+b` or `search=a%20b`; `new URL(url).searchParams.has('label')` is `false`
- Must fail when: `undefined` is written as `label=undefined`, or the value is not encoded (`search=a b`)

### A29: A JSON body arrives as JSON with application/json
- Source: spec.md > Request body encoding > JSON body; design.md > Request bodies; decisions.md > D17
- Level: acceptance via `core/api`, MSW
- Arrange: `POST http://api.test/api/v1/boards` handler records the method, `request.headers.get('content-type')` and `await request.json()`; answers 204
- Act: `requestVoid('POST', '/boards', { body: { name: 'Work' } })`
- Expect: method `POST`; content type `application/json`; received body equals `{ name: 'Work' }`
- Must fail when: the object is passed to `fetch` unserialized (`[object Object]`), or no content type is set (fetch sends `text/plain;charset=UTF-8`)

### A30: Form data is sent as multipart with a boundary
- Source: spec.md > Request body encoding > Form data; design.md > Request bodies
- Level: acceptance via `core/api`, MSW
- Arrange: `POST http://api.test/api/v1/boards/import` handler records the content type and `await request.formData()`; answers 204; a `FormData` with `file` = `new File(['{"a":1}'], 'board.json', { type: 'application/json' })`
- Act: `requestVoid('POST', '/boards/import', { body: formData })`
- Expect: content type starts with `multipart/form-data` and contains `boundary=`; the received `file` entry has the name `board.json` and the text `{"a":1}`
- Must fail when: FormData is JSON-stringified (`{}` arrives with `application/json`), or the client sets `Content-Type: multipart/form-data` itself without a boundary (the server cannot parse the parts)

### A31: A GET without a body sends no body and no content type
- Source: spec.md > Request body encoding > No body; design.md > Request bodies
- Level: acceptance via `core/api`, MSW
- Arrange: `GET http://api.test/api/v1/users/me` handler records `request.headers.get('content-type')` and `await request.text()`; answers 200 with a valid `CurrentUserDto`
- Act: `requestJson('GET', '/users/me', currentUserDtoSchema)`
- Expect: content type is `null`; body text is `''`
- Must fail when: `Content-Type: application/json` is always set, or an absent body is serialized (`"undefined"`, `null`)

### A32: A label color the contract doesn't list parses as a string
- Source: spec.md > Unknown enum values are tolerated > New label color; decisions.md > D14, D5; design.md > Generated module paths
- Level: acceptance via `core/api`, MSW
- Arrange: handler for `GET http://api.test/api/v1/labels/l1` answers 200 with a `LabelDto` that is valid for the committed contract except `color: "ultraviolet"`
- Act: `requestJson('GET', '/labels/l1', labelDtoSchema)`
- Expect: resolves; `result.color` is `"ultraviolet"`
- Must fail when: the generator keeps the response enum strict (call fails as `serialization`)

## Component tests

### C01: kindForStatus maps every status class
- Source: spec.md > Error kind follows the HTTP status
- Level: unit
- Unit under test: `kindForStatus(status)` in `src/core/api/dataErrorFromResponse.ts`
- Technique: equivalence classes and boundaries
- Arrange: `it.each` table: 400 and 422 `badRequest`; 401 `unauthorized`; 403 `forbidden`; 404 `notFound`; 408 `timeout`; 409 `conflict`; 413 `payloadTooLarge`; 429 `tooManyRequests`; 500, 502, 503, 599 `server`; 302, 402, 405, 410, 415, 418, 421, 499, 600 `unknown`
- Act: `kindForStatus(status)`
- Expect: the listed kind for each
- Must fail when: a range check like `status >= 500` (600 becomes `server`), `4xx → badRequest` (415 becomes `badRequest`), or 422 is forgotten

### C02: The kind ignores the error code
- Source: spec.md > Error kind follows the HTTP status ("The kind SHALL NOT depend on the error code"; "never from the `status` field of the body") > Body status differs
- Level: unit
- Unit under test: `dataErrorFromResponse(response)`
- Technique: decision table (status x code that belongs to another status)
- Arrange: `new Response(JSON.stringify(problem), { status, headers: { 'content-type': 'application/problem+json' } })` with complete problem bodies for: 401 + `RATE_LIMITED`; 400 + `NOT_FOUND`; 429 + `INTERNAL_ERROR`; 500 + `CONFLICT`; and HTTP 503 with a body whose `status` is 409 and code `CONFLICT`
- Act: `await dataErrorFromResponse(response)`
- Expect: kinds `unauthorized`, `badRequest`, `tooManyRequests`, `server`, `server`; each keeps its code; the last has `status` 503
- Must fail when: the kind is derived from a code lookup first (`RATE_LIMITED` gives `tooManyRequests`), or kind or status is read from the body's `status` (gives `conflict`/409)

### C03: Field error limits survive, including min 0
- Source: spec.md > Problem details are read strictly; shared `api-errors` > Limit errors carry the limit (`OUT_OF_RANGE` with `min` 0 and `max` 2)
- Level: unit
- Unit under test: `dataErrorFromResponse(response)`
- Technique: boundary / break vector: falsy `0`
- Arrange: complete 400 problem body with `fieldErrors: [{ field: "position", code: "OUT_OF_RANGE", min: 0, max: 2 }, { field: "labelIds[2]", code: "INVALID_FORMAT" }]`
- Act: `await dataErrorFromResponse(response)`
- Expect: `fieldErrors` strictly equal to the two entries as sent (`min` is `0`, the second entry has no `min`/`max` keys)
- Must fail when: limits are copied with truthiness (`min && { min }` drops 0), or the field path with brackets is altered

### C04: Any broken field error invalidates the whole body
- Source: spec.md > Problem details are read strictly ("every field error is valid"); design.md > Error mapping (string `field` and `code`, integer `min`/`max` when present); decisions.md > D18
- Level: unit
- Unit under test: `dataErrorFromResponse(response)`
- Technique: equivalence classes / break vector: malformed API data
- Arrange: complete 400 problem bodies, `code: "VALIDATION_FAILED"`, with `fieldErrors` set to: `"oops"`; `null`; `[{ field: "name" }]` (no code); `[{ field: "name", code: 5 }]`; `[{ field: null, code: "REQUIRED" }]`; `[{ field: "name", code: "TOO_LONG", max: "100" }]`; `[{ field: "name", code: "TOO_LONG", max: 1.5 }]`; `[{ field: "key", code: "TOO_SHORT", min: null }]`
- Act: `await dataErrorFromResponse(response)`
- Expect: each gives kind `badRequest`, `status` 400, no code, no field errors
- Must fail when: limits are coerced (`"100"` → 100, `1.5` accepted), `null` is accepted for an optional limit, or the code survives a bad `fieldErrors` value

### C05: Incomplete or non-problem bodies give the status kind only
- Source: spec.md > Problem details are read strictly ("all present with their documented types"; "Any other body"); decisions.md > D18
- Level: unit
- Unit under test: `dataErrorFromResponse(response)`
- Technique: equivalence classes (one missing field at a time, wrong types) / break vector: malformed API data
- Arrange: 409 responses with body: empty; `<html>`; `{"code":` (truncated); `null`; `[]`; `"CONFLICT"`; `42`; `{}`; a complete problem with exactly one of `type`, `title`, `status`, `detail`, `code`, `fieldErrors` removed (six rows); a complete problem with `code: 409`; with `status: "409"`; with `title: null`; with `detail: 5`
- Act: `await dataErrorFromResponse(response)`
- Expect: each resolves to kind `conflict`, `status` 409, no code, no field errors
- Must fail when: any one of the six fields is treated as optional, `JSON.parse` errors escape, `body.code` is read on `null` (TypeError), or a numeric code is stringified

### C06: Unknown extra fields do not invalidate problem details
- Source: decisions.md > D2 ("Object schemas are non-strict"); shared `api-conventions` > Unknown fields are ignored; spec.md > Problem details are read strictly (carry `field`, `code`, `min`, `max`)
- Level: unit
- Unit under test: `dataErrorFromResponse(response)`
- Technique: break vector: newer backend fields
- Arrange: complete 409 problem body `code: "CONFLICT"` plus `instance: "/api/v1/boards"` and `traceId: "abc"`; `fieldErrors: [{ field: "key", code: "ALREADY_USED", rejectedValue: "C1" }]`
- Act: `await dataErrorFromResponse(response)`
- Expect: `code` `CONFLICT`; `fieldErrors` strictly equal to `[{ field: "key", code: "ALREADY_USED" }]`
- Must fail when: the problem schema is strict (extra keys make it invalid, code lost), or field errors are copied with unknown keys (`rejectedValue` present)

### C07: dataErrorFromResponse never throws when the body cannot be read
- Source: design.md > Public surface ("Never throws. Reads the body at most once.")
- Level: unit
- Unit under test: `dataErrorFromResponse(response)`
- Technique: break vector: collaborator failure
- Arrange: (a) a 500 response whose body was already consumed (`await response.text()` before the call); (b) a 500 response whose body is a `ReadableStream` that errors on first pull
- Act: `await dataErrorFromResponse(response)`
- Expect: both resolve to kind `server`, `status` 500, no code, no field errors
- Must fail when: the read error from `text()` propagates (the promise rejects), or the body is read twice (`clone()`/`json()` after `text()` throws in case a)

### C08: Field codes are trimmed and upper-cased; fields and the top-level code are not
- Source: spec.md > Field error codes are normalized; decisions.md > D19; design.md > Error mapping ("the top-level `code` is kept exactly")
- Level: unit
- Unit under test: `dataErrorFromResponse(response)`
- Technique: equivalence classes / break vectors: whitespace kinds, mixed case
- Arrange: complete 400 problem body with `code: " Validation_Failed "` and `fieldErrors: [{ field: "displayName", code: "\tinvalid_format\n" }, { field: "labelIds[2]", code: "Too_Long", max: 5 }, { field: "key", code: "REQUIRED" }]`
- Act: `await dataErrorFromResponse(response)`
- Expect: `code` is `" Validation_Failed "` exactly; `fieldErrors` strictly equal to `[{ field: "displayName", code: "INVALID_FORMAT" }, { field: "labelIds[2]", code: "TOO_LONG", max: 5 }, { field: "key", code: "REQUIRED" }]`
- Must fail when: trimming only removes spaces (tab/newline left), the field name is also upper-cased (`DISPLAYNAME`), or the top-level code is trimmed or upper-cased

### C09: parseRetryAfter accepts only whole seconds from 1 to 86400
- Source: design.md > Public surface (`parseRetryAfter`, `MAX_RETRY_AFTER_SECONDS = 86_400`, "Accepts only /^\d+$/"); decisions.md > D7, D16
- Level: unit
- Unit under test: `parseRetryAfter(value)`, `MAX_RETRY_AFTER_SECONDS`
- Technique: boundaries (0/1, 86400/86401) and break vectors: number parsing, unsafe integers
- Arrange: `it.each`: `'42'` → 42; `'1'` → 1; `'0042'` → 42; `'86400'` → 86400; `'86401'` → null; `'99999999999999999999'` → null; `'0'` → null; `null` → null; `''` → null; `' '` → null; `' 42'` → null; `'42 '` → null; `'-5'` → null; `'+5'` → null; `'1.5'` → null; `'1e3'` → null; `'0x10'` → null; `'42abc'` → null; `'٤٢'` (Arabic-Indic digits) → null; `'Wed, 21 Oct 2026 07:28:00 GMT'` → null
- Act: `parseRetryAfter(value)`
- Expect: the listed result, numbers of type `number`; `MAX_RETRY_AFTER_SECONDS` is `86_400`
- Must fail when: `parseInt` (`'42abc'` → 42, `'1.5'` → 1), `Number` without the regex (`'1e3'` → 1000, `'0x10'` → 16, `' 42'` → 42), `trim()` before matching, `>= 0` instead of `>= 1`, `<` instead of `<=` at 86400, or no cap

### C10: Retry-After is read for any error status and any body
- Source: design.md > Error mapping ("`Retry-After` is read for every status"); spec.md > Retry-After on rate-limited responses
- Level: unit
- Unit under test: `dataErrorFromResponse(response)`
- Technique: decision table (status x body kind)
- Arrange: (a) 503 with `<html>` body and `Retry-After: 10`; (b) 429 with an empty body and `Retry-After: 7`
- Act: `await dataErrorFromResponse(response)`
- Expect: (a) kind `server`, `retryAfterSeconds` 10; (b) kind `tooManyRequests`, `retryAfterSeconds` 7, no code
- Must fail when: the header is read only for 429, or only after the body parsed as problem details

### C11: DataError defaults, name and message
- Source: design.md > Public surface (`DataError` field comments, "name = 'DataError', message = kind or `${kind} (${code})`")
- Level: unit
- Unit under test: `new DataError(kind, options?)`
- Technique: equivalence classes (no options, full options)
- Arrange: (a) `new DataError('network')`; (b) `new DataError('conflict', { status: 409, code: 'CONFLICT', fieldErrors: [{ field: 'key', code: 'ALREADY_USED' }], retryAfterSeconds: 3 })`
- Act: read the properties
- Expect: (a) `instanceof Error`, `name` `DataError`, `message` `network`, `kind` `network`, `status` `undefined`, `code` `undefined`, `fieldErrors` `[]`, `retryAfterSeconds` `null`; (b) `message` `conflict (CONFLICT)` and `kind`, `status`, `code`, `fieldErrors`, `retryAfterSeconds` equal to the options
- Must fail when: `fieldErrors` defaults to `undefined`, `retryAfterSeconds` defaults to `undefined`, `name` stays `Error`, or the message ignores the code

### C12: isDataError recognizes only DataError
- Source: design.md > Public surface (`isDataError(error): error is DataError`)
- Level: unit
- Unit under test: `isDataError(error)`
- Technique: equivalence classes
- Arrange: `new DataError('server', { status: 500 })` → true; `new Error('x')`, `new DOMException('Aborted', 'AbortError')`, `new TypeError('Failed to fetch')`, `null`, `undefined`, `'DataError'` → false
- Act: `isDataError(value)`
- Expect: the listed booleans
- Must fail when: it returns `true` for every `Error`, or throws on `null`

### C13: parseApiBaseUrl accepts a path or an absolute URL and drops a trailing slash
- Source: design.md > Public surface (`parseApiBaseUrl`, "trailing '/' removed"); design.md > Config (validation regex; absolute `http(s)` URLs only when `MODE` is `test`)
- Level: unit
- Unit under test: `parseApiBaseUrl(env)`
- Technique: equivalence classes and boundary (shortest valid path)
- Arrange: `{ VITE_API_BASE_URL: v }` for: `/a` → `/a`; `/api/v1` → `/api/v1`; `/api/v1/` → `/api/v1`; `{ MODE: 'test', VITE_API_BASE_URL: 'http://api.test/api/v1' }` → same; `{ MODE: 'test', VITE_API_BASE_URL: 'https://cardigan.example/api/v1/' }` → `https://cardigan.example/api/v1`; paths are accepted with `MODE` `production` too
- Act: `parseApiBaseUrl(env)`
- Expect: the listed strings
- Must fail when: the trailing slash is kept (later joins give `/api/v1//users/me`), single-segment paths are rejected, or absolute URLs are rejected

### C14: parseApiBaseUrl rejects missing and invalid values, naming the setting
- Source: spec.md > Requests go to the same-origin API base path > Host tricks rejected, Absolute base outside tests; design.md > Public surface ("Throws an Error naming VITE_API_BASE_URL when it is missing or invalid"); design.md > Config; decisions.md > D15
- Level: unit
- Unit under test: `parseApiBaseUrl(env)`
- Technique: equivalence classes / break vectors: whitespace, control characters, wrong type, protocol-relative, backslash, scheme, build mode
- Arrange: `{}`; `{ VITE_API_BASE_URL: undefined }`; `''`; `'   '`; `' /api/v1'`; `'api/v1'`; `'/'`; `'//evil.example/api'`; `'///api'`; `'/\\evil.example/api'`; `'/api\\v1'` (backslash later in the path); `'/\t/evil.example/api'`, `'/\n/evil.example/api'`, `'/\r/evil.example/api'` (real control characters); `'/api v1'`; `'/api#x'`; `'not a url'`; `42`; `null`; `{ MODE: 'production', VITE_API_BASE_URL: 'https://evil.example/api/v1' }`; `{ MODE: 'development', VITE_API_BASE_URL: 'http://api.test/api/v1' }`; `{ MODE: 'test', VITE_API_BASE_URL: 'javascript:alert(1)' }`; `{ MODE: 'test', VITE_API_BASE_URL: 'http://api.test/api?x=1' }`
- Act: `parseApiBaseUrl(env)`
- Expect: each throws an `Error` whose message contains `VITE_API_BASE_URL`
- Must fail when: the check is `startsWith('/')` (`//evil...` passes), only the second character is checked for a backslash (`/api\v1` passes), control characters pass (the URL parser strips them, so `/` + LF + `/evil...` resolves to evil.example), absolute URLs are accepted outside test mode or with a scheme other than `http`/`https` or with a query, `/` is accepted, the value is trimmed first, a non-string is coerced with `String()`, or the Zod error is rethrown without the name

### C15: apiUrl joins base and path without re-encoding
- Source: design.md > URL building ("absolute base used as is", "Path segments are encoded by callers")
- Level: unit
- Unit under test: `apiUrl(path, query?)` with `apiBaseUrl` from `.env.test`
- Technique: break vector: strings in a URL
- Arrange: paths `/users/me` and `/boards/a%2Fb%20c` (already encoded by the caller)
- Act: `apiUrl(path)`
- Expect: `http://api.test/api/v1/users/me` and `http://api.test/api/v1/boards/a%2Fb%20c`
- Must fail when: the path is encoded again (`%252F`), or `new URL(path, base)` drops `/api/v1` (gives `http://api.test/users/me`)

### C16: apiUrl leaves out only null and undefined query values
- Source: spec.md > Query parameters; design.md > URL building ("`null` and `undefined` are skipped")
- Level: unit
- Unit under test: `apiUrl(path, query)`
- Technique: break vector: falsy `0`, `false`, `''`
- Arrange: `{ a: 0, b: false, c: '', d: null, e: undefined, f: 7, g: true }`
- Act: `new URL(apiUrl('/boards', query)).searchParams`
- Expect: `a` = `'0'`, `b` = `'false'`, `c` = `''`, `f` = `'7'`, `g` = `'true'`; `has('d')` and `has('e')` are `false`
- Must fail when: values are filtered by truthiness (`0`, `false`, `''` disappear), or `null` is written as `'null'`

### C17: Query values round-trip through encoding
- Source: spec.md > Query parameters ("encode query parameters into the URL"); design.md > URL building (`URLSearchParams`)
- Level: unit
- Unit under test: `apiUrl(path, query)`
- Technique: break vectors: reserved characters, unicode
- Arrange: `search` values: `'a&b=c#d?e+f%g'`; `'👍🏽 ok'`; `'é'` written as `e` + U+0301; `'שלום'` (right-to-left)
- Act: `new URL(apiUrl('/boards', { search })).searchParams.get('search')`
- Expect: equals the input exactly, and `searchParams` has no keys besides `search`
- Must fail when: values are concatenated raw (`&` splits into a new key, `#` cuts the URL, `+` decodes to a space), or the value is NFC-normalized

### C18: JSON bodies round-trip exactly, including unicode and an empty object
- Source: spec.md > Request body encoding > JSON body; design.md > Request bodies (`JSON.stringify(body)` with `Content-Type: application/json`)
- Level: feature (API test: HTTP client against MSW, `node` project)
- Unit under test: `requestJson` with `options.body`
- Technique: break vectors: unicode, nested data, falsy values, empty object
- Arrange: `POST http://api.test/api/v1/boards` handler records the content type and `await request.text()`, answers 200 with a valid `CurrentUserDto`; bodies: `{ name: 'Bö ard 👍🏽 שלום', nested: { n: 0, f: false, s: '' }, list: [] }` and `{}`
- Act: `requestJson('POST', '/boards', currentUserDtoSchema, { body })`
- Expect: for each body, the content type is `application/json` and `JSON.parse(text)` deep-equals the sent body
- Must fail when: the body is only sent when it has keys (`{}` dropped, no content type), `requestJson` and `requestVoid` handle bodies differently, or the body is not UTF-8 (unicode garbled)

### C19: requestVoid resolves with nothing on 204
- Source: design.md > Public surface (`requestVoid(...): Promise<void>`)
- Level: feature (API test, MSW)
- Unit under test: `requestVoid(method, path, options?)`
- Technique: equivalence class: success without body
- Arrange: `DELETE http://api.test/api/v1/boards/b1` answers 204 with no body; handler records the method
- Act: `requestVoid('DELETE', '/boards/b1')`
- Expect: resolves to `undefined`; recorded method `DELETE`
- Must fail when: `requestVoid` parses the empty body as JSON (fails as `serialization`), or always sends `GET`

### C20: requestVoid maps error responses like requestJson
- Source: spec.md > Failures become one error type; design.md > Public surface > Errors
- Level: feature (API test, MSW)
- Unit under test: `requestVoid(method, path, options?)`
- Technique: equivalence class: error status
- Arrange: `DELETE http://api.test/api/v1/boards/b1` answers 404 problem body `code: "NOT_FOUND"`
- Act: `requestVoid('DELETE', '/boards/b1')`
- Expect: fails with kind `notFound`, `status` 404, `code` `NOT_FOUND`
- Must fail when: `requestVoid` does not check `response.ok` and resolves on 404

### C21: The caller's abort reason passes through by identity
- Source: spec.md > Failures become one error type ("that signal's abort reason, the same object"); design.md > Public surface > Errors; design.md > Timeout and cancellation ("rethrow `signal.reason`")
- Level: feature (API test, MSW)
- Unit under test: `requestJson` with `options.signal`
- Technique: state transitions: aborted before the call, aborted while waiting
- Arrange: handler `delay('infinite')`; `const reason = new Error('user left')`
- Act: (a) `controller.abort(reason)` before calling `requestJson(..., { signal })`; (b) call first, then `controller.abort(reason)`
- Expect: both reject with exactly `reason` (`toBe`)
- Must fail when: the client creates its own `DOMException('AbortError')` instead of rethrowing `signal.reason`, or ignores an already-aborted signal and sends the request

### C22: A 2xx other than 200 is a success
- Source: spec.md > Responses are validated against the generated contract ("Every successful response the caller reads a value from")
- Level: feature (API test, MSW)
- Unit under test: `requestJson`
- Technique: boundary within the 2xx class
- Arrange: `POST http://api.test/api/v1/users/me` answers 201 with a valid `CurrentUserDto`
- Act: `requestJson('POST', '/users/me', currentUserDtoSchema)`
- Expect: resolves with the parsed user
- Must fail when: success is checked as `status === 200` (201 maps to `unknown`)

### C23: requestJson returns the schema's output, not the wire JSON
- Source: spec.md > Responses are validated against the generated contract ("parsed with the schema ... before the app uses it")
- Level: feature (API test, MSW)
- Unit under test: `requestJson(method, path, schema)`
- Technique: equivalence class: schema with a transform
- Arrange: 200 body `{ "n": "5" }`; schema `z.object({ n: z.string().transform(Number) })`
- Act: `requestJson('GET', '/users/me', schema)`
- Expect: resolves to `{ n: 5 }` (number)
- Must fail when: the client validates with `safeParse` but returns the raw JSON (`'5'`)

### C24: Empty and truncated 2xx bodies fail as serialization
- Source: spec.md > Responses are validated against the generated contract ("A missing or empty body, a body that is not JSON ... SHALL fail as a serialization error") > Not JSON, Empty body
- Level: feature (API test, MSW)
- Unit under test: `requestJson`
- Technique: break vector: malformed API data
- Arrange: 200 bodies: empty; `{"id":`; `null`; and a 204 with no body
- Act: `requestJson('GET', '/users/me', currentUserDtoSchema)`
- Expect: each fails with kind `serialization`, `status` `undefined`
- Must fail when: an empty body is treated as `{}` or `undefined` and passed to the caller, or a 204 resolves with `undefined`

### C25: The timeout fires exactly at its limit
- Source: spec.md > Request timeout; decisions.md > D8; design.md > Public surface (`DEFAULT_TIMEOUT_MS = 30_000`)
- Level: feature (API test, MSW, fake timers)
- Unit under test: `requestJson` with and without `timeoutMs`
- Technique: boundary (one below, at)
- Arrange: fake timers; handler `delay('infinite')`; cases: no `timeoutMs` with limit 30_000; `timeoutMs: 1_000` with limit 1_000
- Act: start the call; advance `limit - 1` ms; check the promise is still pending; advance 1 ms more
- Expect: pending at `limit - 1`; fails with kind `timeout` at `limit`; `DEFAULT_TIMEOUT_MS` is `30_000`
- Must fail when: the timer is off by one, the override only raises (`Math.max(timeoutMs, 30_000)`), or seconds are confused with milliseconds

### C26: A caller signal that never aborts does not hide the timeout
- Source: spec.md > Request timeout ("When the timeout fires first, it SHALL fail with `timeout` even if a caller's signal was given"); decisions.md > D8 ("combines with the caller's abort signal"); design.md > Timeout and cancellation ("if the caller's signal is aborted, rethrow `signal.reason`; if the timer fired, throw `DataError('timeout')`")
- Level: feature (API test, MSW, fake timers)
- Unit under test: `requestJson` with `options.signal`
- Technique: decision table (signal given x signal aborted x timer fired)
- Arrange: fake timers; handler `delay('infinite')`; a fresh `AbortController` that is never aborted
- Act: start the call with `{ signal }`; advance 30_000
- Expect: fails with kind `timeout` (not `undefined`, not an `AbortError`)
- Must fail when: the client checks "signal was passed" instead of "signal is aborted" and rethrows `signal.reason` (`undefined`)

### C27: A body that stalls after the headers still times out
- Source: spec.md > Request timeout > Body stalls; design.md > Timeout and cancellation ("The timer is cleared in `finally`, after the body is read, so a stalled body also times out")
- Level: feature (API test, MSW, fake timers)
- Unit under test: `requestJson`
- Technique: state transition: headers received, body pending
- Arrange: fake timers; handler answers 200 with a `ReadableStream` body that enqueues `{"id":` and never closes
- Act: start the call; advance 30_000
- Expect: fails with kind `timeout`
- Must fail when: the timer is cleared as soon as `fetch` resolves, so the body read hangs forever

### C28: Aborting while the body stalls rejects with the abort reason
- Source: design.md > Timeout and cancellation; spec.md > Failures become one error type > Cancelled request
- Level: feature (API test, MSW, fake timers)
- Unit under test: `requestJson` with `options.signal`
- Technique: state transition: abort during body read
- Arrange: as C27, plus an `AbortController`
- Act: start the call with `{ signal }`; advance 1_000; `controller.abort()`
- Expect: rejects with an `AbortError` (not a `DataError`)
- Must fail when: the body-read error is mapped to `serialization` or `network` instead of checking the caller's signal

### C29: The client leaves no timer running once a call settles
- Source: design.md > Timeout and cancellation ("The timer is cleared in `finally`"); design.md > Risks
- Level: feature (API test, MSW, fake timers)
- Unit under test: `requestJson`, `requestVoid`
- Technique: state transitions: success, HTTP error, serialization error, network error, abort
- Arrange: fake timers; one handler per outcome (200 valid user; 404 problem body; 200 `<html>`; `HttpResponse.error()`; `delay('infinite')` with an abort)
- Act: await each call to settle
- Expect: `vi.getTimerCount()` is 0 after each
- Must fail when: `clearTimeout` runs only on the success path, or not at all

### C30: No failure is repeated
- Source: spec.md > No automatic repeats ("after a network failure, a timeout, a serialization failure or an error response"; the 401 refresh-and-retry belongs to `web-auth-connect`)
- Level: feature (API test, MSW, fake timers for the timeout row)
- Unit under test: `requestJson`, `requestVoid`
- Technique: equivalence classes over failure kinds
- Arrange: handlers that count calls and answer: 500; 503; 429 with `Retry-After: 1`; 200 `<html>` (serialization); `delay('infinite')` (timeout: advance 30_000, then another 30_000)
- Act: one call per case, for `GET` and `POST`
- Expect: each fails with its kind, and the count is 1 after the extra time has passed
- Must fail when: the client retries 5xx, honors `Retry-After` by waiting and repeating, or repeats after a timeout

### C31: An inline response enum becomes a plain string and keeps its description
- Source: design.md > Code generation (`looseResponseEnums`: "replaces each `enum` there with `{ type: 'string' }` (keeping `description`)"); decisions.md > D5, D14
- Level: unit (`scripts/api/looseResponseEnums.test.ts`)
- Unit under test: `looseResponseEnums(spec)`
- Technique: equivalence class: inline enum in a response schema
- Arrange: a document whose `GET /labels/{id}` 200 response schema is an object with `color: { type: 'string', enum: ['RED', 'BLUE'], description: 'Label color' }` and `name: { type: 'string' }`
- Act: `looseResponseEnums(spec)`
- Expect: the result's `color` schema strictly equals `{ type: 'string', description: 'Label color' }`; `name` is unchanged
- Must fail when: the `enum` key is left in place, or `description` is dropped

### C32: A referenced enum component is inlined as string in responses but stays strict for requests
- Source: design.md > Code generation ("A `$ref` to an enum component from a response-reachable place is replaced inline by `{ type: 'string' }`, so the component stays strict for requests"); spec.md > Unknown enum values are tolerated
- Level: unit
- Unit under test: `looseResponseEnums(spec)`
- Technique: decision table (enum component referenced from response x from request body)
- Arrange: component `Color` = `{ type: 'string', enum: ['RED', 'BLUE'] }`; response schema `LabelDto` with `color: { $ref: '#/components/schemas/Color' }`; request body schema `CreateLabelRequest` with `color: { $ref: '#/components/schemas/Color' }`
- Act: `looseResponseEnums(spec)`
- Expect: in the result, `LabelDto.properties.color` is `{ type: 'string' }`; `components.schemas.Color` still has `enum: ['RED', 'BLUE']`; `CreateLabelRequest.properties.color` is still the `$ref`
- Must fail when: the enum component itself is loosened (request type loses its literals), or the response `$ref` is left pointing at the strict component

### C33: Schemas reachable only from request bodies stay untouched
- Source: design.md > Code generation ("Schemas reachable only from request bodies stay untouched"); spec.md > Unknown enum values are tolerated ("Enum fields in request bodies SHALL stay limited")
- Level: unit
- Unit under test: `looseResponseEnums(spec)`
- Technique: equivalence class: request-only schemas
- Arrange: a document with request-only component `RefreshTokenTransportDto` = `{ type: 'string', enum: ['COOKIE', 'BODY'] }` used in a request body, and an inline request enum `UpdateLabelRequest.properties.color` with `enum`; no response reaches either
- Act: `looseResponseEnums(spec)`
- Expect: `components.schemas.RefreshTokenTransportDto` and `UpdateLabelRequest` deep-equal their input
- Must fail when: every `enum` in the document is loosened regardless of where it is used

### C34: Enums nested in any composition are found
- Source: design.md > Code generation (follows "`$ref`, `properties`, `items`, `allOf`/`oneOf`/`anyOf`, `additionalProperties`")
- Level: unit
- Unit under test: `looseResponseEnums(spec)`
- Technique: equivalence classes, one row per traversal path
- Arrange: `it.each` documents where a response schema reaches `{ type: 'string', enum: ['A'] }` only through: `items` of an array; an `allOf` member; a `oneOf` member; an `anyOf` member; `additionalProperties`; `properties` of an object component reached by `$ref` that itself sits in `items` (two hops)
- Act: `looseResponseEnums(spec)`
- Expect: in each, that enum schema is `{ type: 'string' }`
- Must fail when: the walk skips one of the listed keywords, or does not follow a `$ref` into components

### C35: A $ref cycle terminates and is still loosened
- Source: design.md > Code generation (follows `$ref`); decisions.md > D14 ("$ref cycles")
- Level: unit
- Unit under test: `looseResponseEnums(spec)`
- Technique: break vector: recursive data
- Arrange: component `Node` = `{ type: 'object', properties: { kind: { type: 'string', enum: ['A', 'B'] }, children: { type: 'array', items: { $ref: '#/components/schemas/Node' } } } }`, referenced from a 200 response
- Act: `looseResponseEnums(spec)`
- Expect: returns (no stack overflow); `Node.properties.kind` is `{ type: 'string' }`; `children.items` is still the `$ref`
- Must fail when: the walk has no visited set (infinite recursion), or stops at the first visit before loosening

### C36: An object component shared by a request and a response is loosened for both
- Source: design.md > Code generation ("A non-enum object component used by both a request and a response is loosened for both (response wins)")
- Level: unit
- Unit under test: `looseResponseEnums(spec)`
- Technique: decision table (component used by request and response)
- Arrange: object component `Shared` with `state: { type: 'string', enum: ['ON', 'OFF'] }`, referenced by a request body and by a 200 response
- Act: `looseResponseEnums(spec)`
- Expect: `components.schemas.Shared.properties.state` is `{ type: 'string' }`
- Must fail when: request use wins and the component is left strict, or the component is duplicated under a new name

### C37: The input document is not mutated
- Source: design.md > Code generation (`looseResponseEnums`: "pure, returns a copy"); decisions.md > D14 ("input mutation")
- Level: unit
- Unit under test: `looseResponseEnums(spec)`
- Technique: break vector: mutation of an argument
- Arrange: the document from C32; `const before = structuredClone(spec)`
- Act: `const result = looseResponseEnums(spec)`
- Expect: `spec` deep-equals `before`; `result` is not the same object as `spec`, and `result.components.schemas` is not the same object as `spec.components.schemas`
- Must fail when: the function edits schemas in place (the shared component loses its `enum` in the caller's copy), or makes only a shallow copy

### C38: Generated types: response enum is string, request enum stays literal
- Source: spec.md > Unknown enum values are tolerated ("Enum fields in request bodies SHALL stay limited to the documented values at compile time"); decisions.md > D5
- Level: unit (type-level, `src/core/api/generatedEnums.test.ts`, checked by `npm run typecheck` via `tsconfig.test.json`)
- Unit under test: the generated `types.gen.ts`
- Technique: type-level assertions on real generator output
- Arrange: import `LabelDto` and `CreateLabelRequest` from `@/core/api/generated/types.gen`
- Act: compile the test file
- Expect: `expectTypeOf<LabelDto['color']>().toEqualTypeOf<string>()`; `// @ts-expect-error` on `const c: CreateLabelRequest['color'] = 'ultraviolet'`
- Must fail when: request enums are loosened too (the `@ts-expect-error` becomes unused), or the response enum stays a union

### C39: The committed production env gives /api/v1
- Source: spec.md > Requests go to the same-origin API base path ("which is `/api/v1` on the app's own origin outside tests")
- Level: unit (`node`)
- Unit under test: `parseApiBaseUrl(env)` with the committed `.env`
- Technique: configuration check
- Arrange: `const env = { ...loadEnv('production', process.cwd(), ''), MODE: 'production' }` with `loadEnv` from `vite`
- Act: `parseApiBaseUrl(env)`
- Expect: `/api/v1`
- Must fail when: `.env` holds any other value (for example `/api`), or `.env.test` leaks into the production mode
