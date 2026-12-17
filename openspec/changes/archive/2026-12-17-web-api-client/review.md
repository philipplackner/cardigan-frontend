# Artifact review: web-api-client

**Verdict:** Ready
**Reviewed:** 2026-12-10, schema `careful-planning-tdd`, repo kind `code`

No blocker was found. All 7 majors and 11 minors (after merging duplicates) were applied on 2026-12-10. The new wording has not been reviewed itself; a re-run in a fresh session is recommended.

| Reviewer | Blocker | Major | Minor |
|---|---|---|---|
| Testability | 0 | 1 | 6 |
| Security | 0 | 2 | 0 |
| Hidden assumptions | 0 | 2 | 4 |
| Design contract | 0 | 4 | 4 |

Counts are per reviewer, before merging. Merged duplicates: S1 + A3, S2 (alone), A1 + D2, A2 + D1, T1 + D5, T5 + A4.

## Conflicts between reviewers

### T1 + D5: how to make "the app fails at startup" true
Both reviewers agree that nothing imports `core/api/config` at startup in this change, so the spec's "the app fails at startup" isn't true as built.
- **T1 recommends** rewording the spec: "Loading the API client SHALL fail with an error naming `VITE_API_BASE_URL` …", and changing the three THEN lines to "loading the API client fails before any request is sent". Alternative: import config in `main.tsx`.
- **D5 recommends** keeping the wording and adding to task 5.3 and design.md › Config: "`src/main.tsx` imports `@/core/api/config` for its side effect, so a bad base URL fails at startup." Alternative: reword the spec.
- They can't both be the chosen approach: one changes the requirement, the other changes the code to meet it. T1 notes that the `main.tsx` import can only be checked by E2E, since route tests don't run `main.tsx`.
- **User's decision:** T1's fix. The spec now says loading the API client fails; no import was added to `src/main.tsx`.

## Findings

### S1 + A3: Absolute base URLs of any scheme are accepted in production builds
**Status:** applied
- Severity: major. It contradicts the requirement's own "outside tests" promise and the shared *Same-origin only* and *HTTPS only* rules. All tests stay green, and from `web-auth-connect` on, credentials and bearer tokens go wherever the value points. (A3 rated it minor; the higher severity is kept.)
- Location: specs/web-api-client/spec.md > Requests go to the same-origin API base path; design.md > Config
- Current text: spec: "The app SHALL fail at startup with a clear error when the base path is missing, or is neither an absolute URL nor a path that starts with exactly one `/`, has at least one segment and contains no backslash." Design: "Validation: `z.union([z.string().regex(/^\/[^/\\][^\\]*$/), z.url()])`"
- Problem: the absolute-URL branch exists only so tests can use `http://api.test`, but it is active in every mode. In the installed Zod, `z.url()` accepts `http:`, `javascript:`, `data:`, `file:` and URLs with a query or hash. The proposal lists `api-conventions` › *Same-origin only* as implemented, but nothing enforces it.
- Failure scenario: a CI variable or a committed `.env.production` sets `VITE_API_BASE_URL=https://evil.example/api/v1` (process env overrides `.env` in Vite). The app starts without error and posts login passwords, and later bearer tokens, to that host. A base like `https://x/api?v=1` gives `https://x/api?v=1/users/me`.
- Proposed fix:
  - spec.md, replace the requirement's second sentence with: "The app SHALL fail at startup with a clear error when the base path is missing or is not a path that starts with exactly one `/`, has at least one segment and contains only URL path characters. Only in test mode MAY the base be an absolute `http` or `https` URL without query or fragment."
  - spec.md, add: "#### Scenario: Absolute base outside tests\n- **WHEN** an app built outside test mode is configured with `https://evil.example/api/v1`\n- **THEN** the app fails at startup instead of sending requests"
  - design.md › Config: "Validation: a path matching the path rule in every mode. `z.url({ protocol: /^https?$/ })` without `?` or `#` is accepted only when `env.MODE === 'test'`. `parseApiBaseUrl(env)` reads `MODE` from the same env object."
  - tests.md C14: add rows `{ MODE: 'production', VITE_API_BASE_URL: 'https://evil.example/api/v1' }`, `{ MODE: 'development', VITE_API_BASE_URL: 'http://api.test/api/v1' }`, `{ MODE: 'test', VITE_API_BASE_URL: 'javascript:alert(1)' }`, `{ MODE: 'test', VITE_API_BASE_URL: 'http://api.test/api?x=1' }`, each expected to throw naming `VITE_API_BASE_URL`. The absolute-URL rows of C13 get `MODE: 'test'`.
  - Alternative (both reviewers): allow absolute `https` URLs in every mode, and `http` only in test.
- Upstream: no

### S2: Tab, CR or LF in the base path bypasses the protocol-relative check
**Status:** applied
- Severity: major. A one-character bypass of the D15 protection the spec promises. C14 has no row for it, so the tests pass while the bypass works.
- Location: specs/web-api-client/spec.md > Requests go to the same-origin API base path; design.md > Config; tests.md > C14
- Current text: design: "`z.string().regex(/^\/[^/\\][^\\]*$/)`: a path needs at least one segment after a single `/` and no backslash anywhere (browsers resolve `/\host` like `//host`)."
- Problem: the WHATWG URL parser removes ASCII tab, CR and LF before parsing. `/\t/evil.example/api` and `/\n/evil.example/api` pass the regex. The reviewer confirmed in Node that `new URL('/\t/evil.example/api/users/me', 'https://cardigan.example')` gives `https://evil.example/api/users/me`.
- Failure scenario: `.env.production` or CI sets `VITE_API_BASE_URL="/\n/evil.example/api"` (dotenv expands `\n` in double quotes). The startup check passes and every request leaves the origin.
- Proposed fix:
  - design.md › Config, replace the regex with an allow-list: "`z.string().regex(/^(\/[A-Za-z0-9._~!$&'()*+,;=:@%-]+)+\/?$/)`: one or more segments of URL path characters. No whitespace, control characters, backslash, `?` or `#`."
  - spec.md: rename *Backslash host trick rejected* to *Host tricks rejected*, WHEN: "the configured base path is `/\evil.example/api`, `/` or `/` followed by a tab, carriage return or line feed and `/evil.example/api`".
  - tests.md C14: add rows `'/\t/evil.example/api'`, `'/\n/evil.example/api'`, `'/\r/evil.example/api'`, `'/api v1'`, `'/api#x'`, each expected to throw naming `VITE_API_BASE_URL`. Extend A26 with the `\n` row.
- Upstream: no

### A1 + D2: Generated `FieldError.min`/`max` become `bigint`, so the strict problem schema doesn't behave as designed
**Status:** applied
- Severity: major. Error mapping uses the generated `problemSchema`, but the generator's real output gives different behavior and types. C03, C04 and A11 would fail, and implementers could fix it in incompatible ways. It would surface during the first green task.
- Location: design.md > Error mapping (D7); design.md > Code generation (D2); tasks.md > 2.4
- Current text: "then `safeParse` with the generated `problemSchema` (all six fields required, each `FieldError` needs string `field` and `code`, `min`/`max` integers when present)"
- Problem: the snapshot declares `FieldError.min`/`max` as `type: integer, format: int64`. A1 checked the `@hey-api/openapi-ts` 0.99.0 source: for `int64` the Zod plugin always emits `z.coerce.bigint()`, with no option to turn it off, while the TS plugin types the fields as `number`. So `max: 100` parses to `100n`, `toStrictEqual({ max: 100 })` fails, `JSON.stringify` throws, and `max: "100"` is coerced and accepted, against C04 and D18. (D2 couldn't check the installed package and flagged it as probable.)
- Failure scenario: a 400 `TOO_LONG` with `max: 100` reaches a feature as `100n`. A body with `max: "100"` keeps its code although D18 says it must be dropped.
- Proposed fix (A1, recommended): design.md › Code generation, after the `looseResponseEnums` bullet: "`apiGenerate` also removes `format: int64` and `format: uint64` from every integer schema before generation (in the same in-memory pass), so hey-api emits `z.int()` and the TS type `number`. JS numbers can't hold values beyond 2^53 anyway. Without this, the Zod plugin emits `z.coerce.bigint()`, which accepts `"100"` and returns `100n`." design.md › Error mapping: change "`min`/`max` integers when present" to "`min`/`max` JS-number integers when present (`z.int()`, no coercion; see Code generation)". tasks.md 2.4, append: "Verify that `fieldErrorSchema` parses `{ field: 'a', code: 'B', max: 100 }` with `max` as a `number` and rejects `max: '100'`." Alternative (both): hand-write `problemSchema` in `core/api` and leave the generated one unused (D2 notes that needs the user's approval).
- Upstream: no

### A2 + D1: `api/openapi.json` fails the Prettier commit gate
**Status:** applied
- Severity: major. The commit in task 2.5 fails the gate. The obvious workaround, running Prettier on the file, breaks task 2.3's "equals the backend snapshot" check and turns every later `api:sync` into a whole-file diff.
- Location: design.md > Code generation; tasks.md > 2.3, 2.5
- Current text: "Generated output is post-formatted by nothing; `generated/` stays excluded from Prettier and ESLint." / "`npm run api:sync`: `cp /Users/philipplackner/IdeaProjects/cardigan/app/src/test/resources/openapi/openapi.json api/openapi.json` via a small script"
- Problem: the snapshot is Jackson-formatted (`"components" : {`). Both reviewers ran the repo's Prettier on it and it reports differences. `.prettierignore` lists `src/core/api/generated` but not `api/`, and the prism commit gate runs `format:check` on `*.json`.
- Failure scenario: task 2.5 commits `api/openapi.json` and the `format` step fails.
- Proposed fix: design.md › Code generation, replace the bullet with: "Generated output is post-formatted by nothing. `src/core/api/generated/` and `api/openapi.json` are excluded from Prettier (`.prettierignore`), so the copy stays byte-identical to the backend snapshot." tasks.md 2.3, append: "Add `api/openapi.json` to `.prettierignore`. Verify with `npm run format:check`." proposal.md › Impact > Code: add `.prettierignore`.
- Upstream: no

### D3: "No automatic repeats after any failure" conflicts with the shared 401 refresh-and-retry
**Status:** applied
- Severity: major. The next chunk (`web-auth-connect`) has to rewrite this requirement and delete tests this change adds. The proposal and the spec also disagree about whether the shared requirement is implemented here.
- Location: specs/web-api-client/spec.md > No automatic repeats; proposal.md > Shared-spec requirements; tests.md > C30
- Current text: "The client SHALL NOT repeat a request on its own after any failure." (spec) / "Depended on, not implemented here: `api-conventions` › *Retries after a lost response*" (proposal)
- Problem: shared `api-conventions` › *Retries after a lost response* allows a repeat after 401 `UNAUTHENTICATED`, and `api-auth-tokens` › *Clients refresh once on an unauthenticated response* requires it. decisions.md › Out of scope puts the 401 retry in `web-auth-connect`. This spec forbids it outright, and C30 asserts "must fail when the client … retries on 401".
- Failure scenario: `web-auth-connect` implements the shared refresh-and-retry, which breaks this requirement and C30.
- Proposed fix: spec.md, replace the requirement text with: "The client SHALL NOT repeat a request on its own after a network failure, a timeout, a serialization failure or an error response. The one repeat after a 401 and a successful refresh that the shared `api-auth-tokens` › *Clients refresh once on an unauthenticated response* allows is specified by `web-auth-connect`, not here." proposal.md: move `api-conventions` › *Retries after a lost response* from "Depended on" to "Implemented". tests.md C30: drop the 401 row and its "retries on 401" must-fail clause.
- Upstream: no

### D4: `project.md` gets the new acceptance level only after the test-writer has run
**Status:** applied
- Severity: major. The test-writer gets contradictory rules for every A test and may write route tests or refuse to call `requestJson`.
- Location: tasks.md > 7.3; design.md > Acceptance level (D13)
- Current text: "7.3 [plain] Update … `.claude/tdd/project.md` (MSW installed; changes without UI use their public module surface as acceptance level)."
- Problem: task 1.1 (acceptance-red) is the first task and 7.3 is near the end. `.claude/tdd/project.md` today says acceptance tests are route-level and "MSW is not installed yet". `tdd-test-writer.md` says acceptance tests use nothing from production code. A01–A32 call `requestJson`, which this change adds.
- Failure scenario: the test-writer follows `project.md` and writes route tests that can't reach the client, or stops on the contradiction with tests.md.
- Proposed fix: tasks.md: add "2.6 [plain] Update `.claude/tdd/project.md`: MSW is installed; a change without UI uses its public module surface as the acceptance level (calls in the `node` project against MSW), and those acceptance tests may call that surface. Verify by reading the diff against D13." and remove `project.md` from 7.3. proposal.md › What Changes: add "and `.claude/tdd/project.md` (acceptance level for changes without UI)". Note: the reviewer's proposal puts the update in setup group 2, which runs after task 1.1; whether the `[plain]` setup tasks run before the acceptance tests depends on `openspec-apply-tdd` batching, which the reviewer says puts `[plain]` tasks before the first `[red]` into setup.
- Upstream: no

### T1 + D5: "The app fails at startup" isn't true as built
**Status:** applied (T1's fix) · **Conflict:** see above
- Severity: major (T1). The spec promises an app-level behavior the planned code doesn't deliver, and A25–A27 only prove that a module import throws. (D5 rated it minor.)
- Location: specs/web-api-client/spec.md > Requests go to the same-origin API base path > Protocol-relative base rejected, Backslash host trick rejected, Missing base path; design.md > Public surface
- Current text: "The app SHALL fail at startup with a clear error when the base path is missing …" / "**THEN** the app fails at startup instead of sending requests" / design: "`parseApiBaseUrl` throws a plain `Error`, which surfaces at app startup."
- Problem: `apiBaseUrl` is parsed when `config.ts` is first imported. `src/main.tsx` imports only fonts, CSS, i18n and `App`, and no route imports `core/api` yet.
- Failure scenario: a deploy ships with `VITE_API_BASE_URL=//evil.example/api` or with the value missing. The app boots and renders. The first connect chunk that imports the client crashes on its route, not at startup, while every test passes.
- Proposed fix: see the conflict section. T1: reword spec to "Loading the API client SHALL fail …". D5: add the side-effect import of `@/core/api/config` in `src/main.tsx` (task 5.3 and design.md › Config).
- Upstream: no
- Test sketch (T1): integration (`node`), `vi.stubEnv('VITE_API_BASE_URL', '//evil.example/api')`, `vi.resetModules()`, dynamic import of `httpClient`; passes when the import rejects with an Error naming `VITE_API_BASE_URL` and MSW saw no request.

### T2: "From the status" doesn't say whether it's the HTTP status or the body's `status`
**Status:** applied
- Severity: minor. Backend bodies normally match, but two valid builds would differ and no planned test tells them apart.
- Location: specs/web-api-client/spec.md > Error kind follows the HTTP status
- Current text: "An error response SHALL get its kind from the status"
- Problem: problem details carry a `status` field too. An implementation reading kind and status from the body passes every planned test, since each fixture's body `status` equals the HTTP status.
- Failure scenario: a gateway returns 503 with the backend's body `status: 409`. One build reports `conflict`, the other `server`.
- Proposed fix: spec.md: "An error response SHALL get its kind and its status from the HTTP status code of the response, never from the `status` field of the body: …" and add "#### Scenario: Body status differs\n- **WHEN** a response is 503 with complete problem details whose `status` is 409 and code `CONFLICT`\n- **THEN** the call fails with the kind `server`, status 503 and code `CONFLICT`". Add a matching row to C02 in tests.md.
- Upstream: no

### T3: Request enums staying strict at compile time is only checked by hand
**Status:** applied
- Severity: minor. A regression that loosens request enums would pass every automated check.
- Location: specs/web-api-client/spec.md > Unknown enum values are tolerated; tests.md > Coverage (C32, C33, C37); tasks.md > 3.3
- Current text: "Enum fields in request bodies SHALL stay limited to the documented values at compile time."
- Problem: C32/C33 test `looseResponseEnums` on hand-built documents. Nothing checks the generated `types.gen.ts` except the manual step in 3.3. A hey-api bump could merge identical inline enums.
- Failure scenario: after an upgrade, `CreateLabelRequest['color']` becomes `string`, and a feature compiles while sending `"ultraviolet"`.
- Proposed fix: tests.md, new test "### C38: Generated types: response enum is string, request enum stays literal — Source: spec.md > Unknown enum values are tolerated; decisions.md > D5. Level: unit (type-level, `src/core/api/generatedEnums.test.ts`, checked by `npm run typecheck`). Arrange: import `LabelDto` and `CreateLabelRequest` from `@/core/api/generated/types.gen`. Expect: `expectTypeOf<LabelDto['color']>().toEqualTypeOf<string>()`; `// @ts-expect-error` on `const c: CreateLabelRequest['color'] = 'ultraviolet'`. Must fail when: request enums are loosened too, or the response enum stays a union." Add it to the Coverage row and to task 3.2.
- Upstream: no

### T4: "Every successful response with a body SHALL be parsed" can't hold for calls without a schema
**Status:** applied
- Severity: minor. The requirement promises more than can be tested, and C24 asserts a 204 rule no spec text states.
- Location: specs/web-api-client/spec.md > Responses are validated against the generated contract; tests.md > C24
- Current text: "Every successful response with a body SHALL be parsed with the schema generated from the committed OpenAPI document before the app uses it."
- Problem: `requestVoid` has no schema. Conversely, C24 expects a 204 with no body on `requestJson` to fail as `serialization`, but the spec only covers responses "with a body".
- Failure scenario: the implementer makes `requestJson` resolve `undefined` on 204, citing the spec. C24 fails and the test-writer and implementer dispute it.
- Proposed fix: spec.md: "Every successful response the caller reads a value from SHALL be parsed with the schema generated from the committed OpenAPI document before the app uses it. A missing or empty body, a body that is not JSON, or a body that does not match the schema SHALL fail as a serialization error. A call that reads no value SHALL ignore the response body." Add "#### Scenario: Empty body\n- **WHEN** a call that reads a value gets 204 with no body\n- **THEN** the call fails with the kind `serialization`".
- Upstream: no

### T5 + A4: Timeout wording describes time to first response, but the design uses a total deadline
**Status:** applied
- Severity: minor. C25–C28 pin the design's behavior, but the spec allows clearing the timer on headers, and connect chunks (for example import uploads) may misread it.
- Location: specs/web-api-client/spec.md > Request timeout
- Current text: "Each request SHALL fail with the kind `timeout` when no response arrives within 30 seconds. … The timeout SHALL work together with a caller's abort signal."
- Problem: design.md says the timer is cleared "after the body is read, so a stalled body also times out", which is a total deadline including upload. "No response arrives" reads as time to headers, and "work together" isn't observable.
- Failure scenario: an implementation clears the timer when `fetch` resolves and hangs on a stalled body; or an import chunk keeps the default and a slow but progressing upload fails as `timeout`.
- Proposed fix: spec.md: "Each request SHALL fail with the kind `timeout` when it has not finished within 30 seconds, counted from the start of the request until the response body has been read, including the time to send the request body. A caller SHALL be able to set a different timeout for one request. When the caller's signal aborts before the timeout, the call SHALL reject with the abort reason. When the timeout fires first, it SHALL fail with `timeout` even if a caller's signal was given." Add "#### Scenario: Body stalls\n- **WHEN** the server sends headers and part of the body, then nothing for 30 seconds\n- **THEN** the call fails with the kind `timeout`".
- Upstream: no

### T6: "The original abort error" doesn't say which object to compare against
**Status:** applied
- Severity: minor. A06 and C21 assert different things (name only vs identity with `signal.reason`); the spec supports only the weaker one.
- Location: specs/web-api-client/spec.md > Failures become one error type
- Current text: "The only exception is a cancelled request, which SHALL reject with the original abort error." / "**THEN** the call rejects with the abort error itself, not the client's error type"
- Problem: with an internal `AbortController`, `fetch` rejects with that controller's reason. Code that throws a new `DOMException('AbortError')` passes A06 but breaks callers that check `signal.reason` identity (TanStack Query).
- Failure scenario: with `abort(customReason)`, callers get a different object, and C21 has no spec basis.
- Proposed fix: spec.md: "The only exception is a request the caller cancels through its abort signal, which SHALL reject with that signal's abort reason, the same object." Scenario THEN: "the call rejects with the signal's abort reason itself, not the client's error type".
- Upstream: no

### T7: The production base path `/api/v1` is never checked
**Status:** applied
- Severity: minor. A wrong committed `.env` value passes the whole suite.
- Location: specs/web-api-client/spec.md > Requests go to the same-origin API base path; tests.md > A24
- Current text: "which is `/api/v1` on the app's own origin outside tests"
- Problem: every test uses `.env.test` or stubs the env. Nothing reads the committed `.env`.
- Failure scenario: `.env` is changed to `/api` and committed. Every production request 404s, all tests pass.
- Proposed fix: tests.md, new test C39: "Level: unit (`node`). Arrange: `loadEnv('production', process.cwd(), 'VITE_')` from `vite`. Act: `parseApiBaseUrl(env)`. Expect: `/api/v1`. Must fail when: `.env` holds any other value, or `.env.test` leaks into production mode." Add it to the Coverage row "Request URL".
- Upstream: no

### A5: Generated `z.uuid()` is stricter than "valid UUID" in test fixtures
**Status:** applied
- Severity: minor. Shows up as confusing red tests. Today's backend IDs (random v4) pass.
- Location: tests.md > A01 (Arrange), A32; design.md > Code generation
- Current text: "answers 200 `application/json` with `{ id: <valid UUID>, …`"
- Problem: hey-api emits `z.uuid()` for `format: uuid`. Zod 4's `z.uuid()` requires RFC 9562 version and variant digits, so fixtures like `00000000-0000-0000-0000-000000000001` are rejected. Shared `api-conventions` only promises canonical hex.
- Failure scenario: the test writer uses `…-000000000001`, and A01, A02, A21, A31 and C18–C22 fail as `serialization` for an unrelated reason.
- Proposed fix: tests.md › Notes for the test-writer: "Fixture UUIDs must be RFC 9562 UUIDs (version digit 1–8, variant 8/9/a/b), for example `3f2b8c1e-9a4d-4e2f-8b1a-0c9d7e6f5a43`. The generated schema uses `z.uuid()`." Optionally design.md › Risks: "`z.uuid()` rejects canonical hex strings without RFC version/variant bits; if the backend ever sends such IDs, map `format: uuid` to `z.guid()` in the generator preprocessing."
- Upstream: no

### A6: `api:check` compares bytes, which assumes LF line endings in the working tree
**Status:** applied
- Severity: minor. Only affects a checkout with `core.autocrlf=true`.
- Location: design.md > Drift check (D3, D4)
- Current text: "compares file lists and contents with `src/core/api/generated/` (ignoring `.gitkeep`)"
- Problem: `.gitattributes` has no rule for `src/core/api/generated/**`, and its comments expect Windows contributors with `autocrlf`. Fresh output is LF.
- Failure scenario: a Windows contributor edits `api/openapi.json`, and `api:check` reports every generated file as different.
- Proposed fix: design.md › Drift check: "Add `src/core/api/generated/** text eol=lf` and `api/openapi.json text eol=lf` to `.gitattributes`." Alternative: `apiCheck.ts` normalizes `\r\n` to `\n` before comparing.
- Upstream: no

### D6: The 24 h Retry-After cap disagrees with the main `web-auth` spec
**Status:** applied
- Severity: minor. Only matters for implausible header values, but two main specs would contradict each other after archive.
- Location: specs/web-api-client/spec.md > Retry-After on rate-limited responses; `openspec/specs/web-auth/spec.md` > Rate limited
- Current text: "Otherwise the wait SHALL be absent." vs web-auth: "**WHEN** register fails with 429 and `Retry-After` is missing or not a positive whole number"
- Problem: under `web-auth`, `Retry-After: 90000` should show "Try again in 1500 minutes". With D16 the client gives `null`, so `web-auth-connect` would show the connection banner.
- Failure scenario: `web-auth-connect` writes a test from `web-auth` for a large value that can't pass against this client.
- Proposed fix: add a `specs/web-auth/spec.md` delta with `## MODIFIED Requirements` containing the full "Rate limited" requirement, with its last scenario changed to "**WHEN** register fails with 429 and `Retry-After` is missing, not a positive whole number, or above 86400 **THEN** the banner reads "Couldn't reach Cardigan. Check your connection and try again."" Alternative: record it as a `web-auth-connect` item in design.md › Risks.
- Upstream: no

### D7: AGENTS.md Commands table doesn't get `api:check`
**Status:** applied
- Severity: minor. A docs gap, but AGENTS.md is where agents look up commands.
- Location: tasks.md > 7.3; design.md > Docs (D12)
- Current text: "Update AGENTS.md (API contract section: generator, enum loosening, `api:check`, `API_PROXY_TARGET`; Open Items: drop the snapshot and generator entries)"
- Problem: AGENTS.md's Commands table lists `api:sync` and `api:generate` and says new scripts get added there. `api:check` isn't. The API contract section still says "The generator isn't chosen yet."
- Failure scenario: an agent never learns about `api:check` and hits an unexplained commit-gate failure.
- Proposed fix: tasks.md 7.3, after "`API_PROXY_TARGET`;", insert "replace "The generator isn't chosen yet…" with the chosen generator; Commands table: add `npm run api:check` (regenerates into a temp folder and fails when `src/core/api/generated/` differs; runs in the commit gate);". Mirror in design.md › Docs.
- Upstream: no

### D8: The generate function shared by `api:generate` and `api:check` isn't defined
**Status:** applied
- Severity: minor. Without a defined entry point, `api:check` may duplicate the generator options and drift from them.
- Location: design.md > Drift check; design.md > Code generation
- Current text: "generates into a fresh `os.tmpdir()` folder with the same script function"
- Problem: no exported function is named, and `scripts/apiGenerate.ts` is a CLI entry, so importing it would run the CLI unless guarded.
- Failure scenario: the implementer copies the `createClient` options into `apiCheck.ts`; a later option change in one file makes `api:check` fail on correct code or pass on drifted code.
- Proposed fix: design.md › Code generation: "`scripts/apiGenerate.ts` exports `generateApi(outputDir: string): Promise<void>` (read spec, `looseResponseEnums`, `createClient`) and calls it only when run as the entry module (`import.meta.main`). `scripts/apiCheck.ts` imports `generateApi`, so both use one set of plugin options."
- Upstream: no

## Security analysis

### Trust boundaries
- **Build-time environment → bundled API base URL (`VITE_API_BASE_URL`).** Anyone who can set the build env (CI variable, process env, a committed `.env.production`) can point every request at another host, via the absolute-URL branch (any scheme) or a tab/CR/LF in a path. Nothing stops it today. → S1, S2.
- **Local dev environment → dev/preview proxy target (`API_PROXY_TARGET`).** Nothing to gain: only Vite's config reads it, the name isn't `VITE_`-prefixed, and task 7.2 checks the build output.
- **2xx response bodies → app data.** Every body is parsed with the generated schema; unknown keys are dropped (A02), non-JSON fails as `serialization`. The reviewer checked that a `serialization` error's `cause` can't realistically leak token content (Zod 4 issues carry no `input`; V8 `JSON.parse` messages quote only a short prefix).
- **Error responses → `DataError` → features, UI, error reports.** Strict problem details, `title`/`detail` never carried (A15 checks every own property), "never throws" (C05, C07), `Retry-After` capped at 1–86400 with a `^\d+$` regex (C09).
- **Caller path and query → request URL.** A `..` segment could move up one level, but with today's paths that reaches nothing harmful, and IDs are validated as UUIDs. No finding.
- **Backend OpenAPI snapshot → generator → generated code.** Hand edits or a forgotten regeneration are caught by `api:check` in the prism commit gate.
- **Caller abort signal → request lifecycle.** Rethrowing `signal.reason` only when the signal is actually aborted (C21, C26, C28).

### Test versus production
- **Same-origin base path:** tests run in mode `test` with an absolute `.env.test` URL; production runs in mode `production` where the same absolute-URL branch is still active, and dotenv expands `\n`. Every test passes while a production build can send requests off-origin. Closed by S1 and S2.
- **Developer text not exposed:** same code path in production. No gap.
- **Dev proxy target not bundled:** Vite only exposes `envPrefix` variables. No gap.
- **Retry-After cap and parsing:** same origin, so the header is readable. No gap.
- **No automatic repeats:** browser-level keep-alive retries are below `fetch`. No app-level gap.
- **Cancellation vs timeout:** plain `setTimeout` in both. Background-tab throttling only delays the timeout. No gap.

## Assumptions safe to leave implicit

| Assumption | Where it is implied | Why it is safe |
|---|---|---|
| `fetch` follows redirects and the API never redirects | design.md > Timeout and cancellation, C01 (3xx → `unknown`) | Shared specs define every response status; same-origin proxy; a stray redirect to HTML fails loudly as `serialization`. |
| Default `credentials: 'same-origin'` and no explicit `cache` mode | design.md > Public surface (`send`) | Same origin is a project decision; Spring Security sends `Cache-Control: no-store`; cookies and auth headers belong to `web-auth-connect`. |
| `response.text()` decodes as UTF-8 | design.md > Error mapping | Shared `api-conventions` requires UTF-8. |
| `toUpperCase()` on field codes is locale-independent | spec.md > Field error codes are normalized | `String.prototype.toUpperCase` doesn't depend on locale; codes are ASCII. |
| Timestamps parse with `z.iso.datetime()` (Z only) | generated `currentUserDtoSchema` | Shared spec forbids other offsets. |
| No `VITE_API_BASE_URL` in the shell env during tests | tests.md (base `http://api.test`) | A stray value fails every MSW test loudly. |
| `.env.test` beats `.env.local` in tests | design.md > Config | Vite gives `.env.[mode]` priority over `.env.local`. |
| Background-tab throttling delays the 30 s timer | design.md > Timeout | A late timer only times out later. |
| hey-api output is deterministic | design.md > Drift check | Version pinned; any non-determinism fails `api:check` at once. |
| hey-api's `output.clean` deletes `generated/.gitkeep` | design.md > Drift check | The check ignores `.gitkeep`. |
| `apiBaseUrl` is read once at import | design.md > Config | Intended fail-fast; `.env` and `.env.test` are committed. |
| MSW `delay(ms)` is driven by Vitest fake timers | tests.md notes | MSW uses `setTimeout`; a mismatch shows as a hanging test. |

## New abstractions

- `DataError`, `DataErrorKind`, `ApiFieldError`, `DataErrorOptions`, `isDataError` (`src/core/api/DataError.ts`): fine as is. Follow `react-error-handling`; extensions justified by D7.
- `dataErrorFromResponse`, `kindForStatus`, `parseRetryAfter`, `MAX_RETRY_AFTER_SECONDS`: fine as is; see A1 + D2 about which schema it parses with.
- `parseApiBaseUrl`, `apiBaseUrl` (`config.ts`): fine as is; see S1 + A3, S2, T1 + D5.
- `requestJson`, `requestVoid`, `apiUrl`, `RequestOptions` (`timeoutMs`), `QueryParams`, `DEFAULT_TIMEOUT_MS`: fine as is (skill surface plus D8).
- Internal `send` with its own `AbortController` and timer: fine as is; the design explains why not `AbortSignal.any`/`timeout`.
- `looseResponseEnums` and `OpenApiDocument` (`scripts/api/`): keep and document. Justified by D5 and D14.
- The generate entry function shared by `api:generate` and `api:check`: keep and document (D8).
- `scripts/apiSync.ts`: fine as is.
- Per-file MSW `setupServer` plus `src/core/api/testing/currentUserHandlers.ts`: fine as is. The `react-integration-testing` skill shows a global server, but the design defers that explicitly.
- `api check` prism commit-gate step: fine as is.

## Coverage
- Artifacts reviewed: decisions.md, proposal.md, specs/web-api-client/spec.md, design.md, tasks.md, tests.md (non-standard for this review; schema artifact)
- Missing artifacts: none
- Testability: 14 requirements and 33 scenarios checked against 69 planned tests (A01–A32, C01–C37); 6 requirements flagged. Manual-only checks for the dev proxy and drift check not flagged (settled as `[plain]` in decisions.md).
- Security: 7 trust boundaries and 6 invariants examined; Node used read-only to confirm URL parsing, `z.url()` schemes, Zod issue contents and `JSON.parse` messages. Hosting config (CSP `connect-src`) not in this repo.
- Hidden assumptions: not applicable: process lifetime, quotas, multi-user concurrency, rollout ordering. A1 is based on the `@hey-api/openapi-ts` 0.99.0 source downloaded to a scratchpad.
- Design contract: code mode. Checked project config, main specs (`web-auth`, `web-static-analysis`, `web-test-coverage`, `web-mutation-testing`), shared specs (`api-errors`, `api-conventions`, `api-auth-tokens`), repo config and the backend snapshot. No other active changes.
- Reviewers that did not complete: none
- Findings dropped because their evidence did not exist: 0
- Findings dropped because they challenged decisions.md: 0
- Open question noted by T: whether MSW's node interceptor errors a response body stream when the signal aborts after headers. If not, C27 and C28 need the client to race the body read against its own signal. Check when task 2.1 installs msw.

## Applied changes
- Files changed:
  - `specs/web-api-client/spec.md`: base path rule (loading the client fails, path-only outside test mode, URL path characters only), new scenarios *Host tricks rejected* (renamed), *Absolute base outside tests*, *Empty body*, *Body status differs*, *Body stalls*; abort reason by identity; kind and status from the HTTP status; total-deadline timeout; no-repeats rule scoped, 401 retry left to `web-auth-connect`.
  - `specs/web-auth/spec.md` (new delta): *Rate limited* MODIFIED, a `Retry-After` above 86400 gives the generic banner.
  - `design.md`: Public surface errors, Error mapping (HTTP status only, `z.int()` limits), Config validation, Code generation (`generateApi`, int64 removal, `.prettierignore`), Drift check (`generateApi`, `.gitattributes`), Acceptance level and Task order (`project.md` in setup), Docs (AGENTS.md Commands table), Risks (`z.uuid()`, Retry-After cap vs `web-auth`).
  - `tasks.md`: 2.3 (`.prettierignore`), 2.4 (`z.int()` check), new 2.6 (`project.md`), 3.2 (C38), 5.2 (C39), 7.1 (`.gitattributes`), 7.3 (AGENTS.md Commands table and generator text, `project.md` removed).
  - `proposal.md`: What Changes, Modified Capabilities (`web-auth`), *Retries after a lost response* moved to Implemented, Impact.
  - `tests.md` (non-standard, updated with the user's confirmation): Coverage rows for the new scenarios and the `web-auth` delta, RFC 9562 UUID note, A06, A22, A25–A27, C02, C13, C14, C21, C22, C24, C26, C27, C30 updated, new C38 and C39.
- Stale non-standard artifacts the user chose not to update: none
- Contradictions with decisions.md: none
- Accepted risks: none
- `openspec validate web-api-client --strict` passes after the edits (it also passed before).
