# Design

## Context

See proposal.md › Why. Current state:

- `src/core/api/` holds only `queryClient.ts` and an empty `generated/` folder. `generated/` is already excluded from ESLint, Prettier, coverage and Stryker.
- No `DataError`, HTTP client, env config, `src/vite-env.d.ts` or MSW. Features talk to injected data-access seams with their own error unions (`BoardsError`, `AuthFailure`, ...). Connect chunks will map `DataError` onto those.
- `vite.config.ts` proxies `/api` to `http://localhost:8080` for `server` and `preview`.
- Vitest has two projects: `node` (`src/**/*.test.ts`, `scripts/**/*.test.ts`) and `dom` (`*.test.tsx`, jsdom, `src/testSetup.ts`). Scripts in `scripts/` are TypeScript run directly by Node (≥ 26).
- The backend spec is OpenAPI 3.0.1. Response enums today: `LabelDto.color` (inline). `RefreshTokenTransportDto` is a component enum used only by requests. `CreateLabelRequest.color` and `UpdateLabelRequest.color` are inline request enums.

## Goals / Non-Goals

**Goals:**
- A public surface in `core/api` that connect chunks use unchanged: `requestJson`, `requestVoid`, `DataError`, `isDataError`, generated schemas and types.
- Every piece testable in the `node` Vitest project without a DOM.

**Non-Goals:**
- Auth header, refresh, 401 retry (`web-auth-connect` replaces the `fetch` call in `send`).
- Error messages and `useErrorMessage` (first feature that shows a `DataError`).
- A generated SDK or per-operation helpers.

## Decisions

### Public surface

```ts
// src/core/api/DataError.ts
export type DataErrorKind =
  | 'network' | 'timeout' | 'badRequest' | 'unauthorized' | 'forbidden' | 'notFound'
  | 'conflict' | 'payloadTooLarge' | 'tooManyRequests' | 'server' | 'serialization' | 'unknown'

export type ApiFieldError = { field: string; code: string; min?: number; max?: number }

export type DataErrorOptions = {
  status?: number
  code?: string
  fieldErrors?: ApiFieldError[]
  retryAfterSeconds?: number | null
  cause?: unknown
}

export class DataError extends Error {
  readonly kind: DataErrorKind
  readonly status: number | undefined          // undefined for network, timeout, serialization
  readonly code: string | undefined            // undefined when the body isn't problem details
  readonly fieldErrors: readonly ApiFieldError[] // [] when absent
  readonly retryAfterSeconds: number | null    // null unless a valid Retry-After header was sent
  constructor(kind: DataErrorKind, options?: DataErrorOptions)
  // name = 'DataError', message = kind or `${kind} (${code})`
}

export function isDataError(error: unknown): error is DataError
```

```ts
// src/core/api/dataErrorFromResponse.ts
/** Never throws. Reads the body at most once. */
export function dataErrorFromResponse(response: Response): Promise<DataError>
export function kindForStatus(status: number): DataErrorKind
/** Whole seconds from 1 to MAX_RETRY_AFTER_SECONDS from a Retry-After value, else null. Accepts only /^\d+$/. */
export const MAX_RETRY_AFTER_SECONDS = 86_400
export function parseRetryAfter(value: string | null): number | null
```

```ts
// src/core/api/config.ts
/** Throws an Error naming VITE_API_BASE_URL when it is missing or invalid. */
export function parseApiBaseUrl(env: Record<string, unknown>): string  // trailing '/' removed
export const apiBaseUrl: string  // parseApiBaseUrl(import.meta.env)
```

```ts
// src/core/api/httpClient.ts
export type QueryParams = Record<string, string | number | boolean | null | undefined>

export type RequestOptions = {
  query?: QueryParams
  body?: unknown              // JSON-serialized; FormData sent as is
  signal?: AbortSignal        // caller's cancel signal (TanStack Query's)
  timeoutMs?: number          // default DEFAULT_TIMEOUT_MS
}

export const DEFAULT_TIMEOUT_MS = 30_000

export function apiUrl(path: string, query?: QueryParams): string
export function requestJson<T>(method: string, path: string, schema: z.ZodType<T>, options?: RequestOptions): Promise<T>
export function requestVoid(method: string, path: string, options?: RequestOptions): Promise<void>
```

Errors: `requestJson` and `requestVoid` reject with `DataError` (`network`, `timeout`, status kinds, `serialization`) or, when `options.signal` aborts, with that signal's abort reason, the same object (`DOMException` named `AbortError` by default). `requestJson` treats a missing or empty body as `serialization`; `requestVoid` ignores the response body. `parseApiBaseUrl` throws a plain `Error`, which surfaces when the API client is first loaded (no request is sent).

Rationale: follows `react-data-layer` and `react-error-handling`, extended by decisions D7 and D8. The pure helpers (`kindForStatus`, `parseRetryAfter`, `parseApiBaseUrl`) are exported so unit tests can hit their edges directly; `apiBaseUrl` is the only module-level side effect.

### Error mapping (D7)

`dataErrorFromResponse` takes the kind and the status from `response.status`, never from the body's `status` field. It reads `response.text()`, tries `JSON.parse`, then `safeParse` with the generated `problemSchema` (all six fields required, each `FieldError` needs string `field` and `code`, `min`/`max` JS-number integers when present: `z.int()`, no coercion; see Code generation). When the body isn't JSON or fails that schema in any way, including one broken field error, it returns the status kind with no code and `fieldErrors: []`. Field error codes are trimmed and uppercased; the top-level `code` is kept exactly. `title` and `detail` are never copied onto the error. `Retry-After` is read for every status, so the rule lives in one place. This matches the mobile client (D18, D19). Alternative: keep the code from partial bodies (rejected: the clients would differ on odd bodies).

### Timeout and cancellation (D8)

`send` creates its own `AbortController`, starts `setTimeout(controller.abort(TIMEOUT), timeoutMs)`, and forwards the caller's signal into the same controller. On rejection: if the caller's signal is aborted, rethrow `signal.reason`; if the timer fired, throw `DataError('timeout')`; otherwise `DataError('network', { cause })`. The timer is cleared in `finally`, after the body is read, so a stalled body also times out. A plain `setTimeout` instead of `AbortSignal.timeout` keeps the behavior testable with Vitest fake timers. Alternative: `AbortSignal.any([signal, AbortSignal.timeout(ms)])` (rejected: fake timers don't drive it).

### Request bodies

A JSON body is sent as `JSON.stringify(body)` with `Content-Type: application/json`. A `FormData` body is passed to `fetch` as is, with no `Content-Type` header, so the browser adds the multipart boundary. Without a body, no `Content-Type` is sent.

### URL building

`apiUrl` joins `apiBaseUrl` and `path`. When the base is a path, it resolves against `globalThis.location.origin`; when absolute (tests), it is used as is, so `node` tests need no window. Query values go through `URLSearchParams`; `null` and `undefined` are skipped. Path segments are encoded by callers (`encodeURIComponent`), as the skill says.

### Config (base URL per environment)

`.env` (committed): `VITE_API_BASE_URL=/api/v1`. `.env.test` (committed): `VITE_API_BASE_URL=http://api.test/api/v1`. Validation: a path matching `z.string().regex(/^(\/[A-Za-z0-9._~!$&'()*+,;=:@%-]+)+\/?$/)` in every mode: one or more segments of URL path characters, so no whitespace, control characters, backslash, `?` or `#` (browsers resolve `/\host` like `//host`, and the URL parser strips tab, CR and LF, so `/\t/host` would too). `z.url({ protocol: /^https?$/ })` without `?` or `#` is accepted only when `env.MODE === 'test'`. `parseApiBaseUrl(env)` reads `MODE` from the same env object. `src/vite-env.d.ts` augments `ImportMetaEnv`. Production is the same origin, so the built app uses `/api/v1` and the reverse proxy routes it.

### Dev proxy (D9)

`vite.config.ts` uses `defineConfig(({ mode }) => ...)` and `loadEnv(mode, process.cwd(), '')` to read `API_PROXY_TARGET`, defaulting to `http://localhost:8080`, for `server.proxy` and `preview.proxy`. No `VITE_` prefix, so Vite never exposes it to client code. `.env.local` is already git-ignored (`*.local`).

### Code generation (D2, D5)

- Dev dependency `@hey-api/openapi-ts`, pinned exactly (its config surface changes between minors).
- `scripts/apiGenerate.ts` exports `generateApi(outputDir: string): Promise<void>` and calls it only when run as the entry module (`import.meta.main`). `generateApi` reads `api/openapi.json`, applies `looseResponseEnums(spec)`, and calls the library's `createClient` with `input` set to the patched object, `output` the target folder (argument, default `src/core/api/generated`), and plugins `@hey-api/typescript` and `zod` (component schemas only, named `{{name}}Schema` in camelCase, `z.object` non-strict). No SDK or client plugin.
- `scripts/api/looseResponseEnums.ts`: `export function looseResponseEnums(spec: OpenApiDocument): OpenApiDocument` — pure, returns a copy. It collects every schema reachable from any response (following `$ref`, `properties`, `items`, `allOf`/`oneOf`/`anyOf`, `additionalProperties`) and replaces each `enum` there with `{ type: 'string' }` (keeping `description`). A `$ref` to an enum component from a response-reachable place is replaced inline by `{ type: 'string' }`, so the component stays strict for requests. Schemas reachable only from request bodies stay untouched. A non-enum object component used by both a request and a response is loosened for both (response wins). Alternative: hey-api's own transforms (rejected: none turns enums into strings).
- `apiGenerate` also removes `format: int64` and `format: uint64` from every integer schema before generation (in the same in-memory pass), so hey-api emits `z.int()` and the TS type `number` for them. JS numbers can't hold values beyond 2^53 anyway. Without this, hey-api's Zod plugin emits `z.coerce.bigint()`, which accepts `"100"` and returns `100n` (`FieldError.min`/`max`).
- `npm run api:sync`: `cp /Users/philipplackner/IdeaProjects/cardigan/app/src/test/resources/openapi/openapi.json api/openapi.json` via a small script that fails with a clear message when the file is missing. `api/openapi.json` is in `.prettierignore`, so the copy stays byte-identical to the backend snapshot.
- `npm run api:generate`: `node scripts/apiGenerate.ts`.
- Generated output is post-formatted by nothing. `src/core/api/generated/` and `api/openapi.json` are excluded from Prettier (`.prettierignore`), and `generated/` stays excluded from ESLint.

### Drift check (D3, D4)

`npm run api:check` → `node scripts/apiCheck.ts`: generates into a fresh `os.tmpdir()` folder with `generateApi` imported from `scripts/apiGenerate.ts`, so both use one set of plugin options, compares file lists and contents with `src/core/api/generated/` (ignoring `.gitkeep`), prints every differing or missing path, exits 1 on a difference. It never reads the backend repo. `.prism/prism.yml` gets a commit-gate step `api check` with `files: api/openapi.json`, `src/core/api/generated/**`, `scripts/apiGenerate.ts`, `scripts/apiCheck.ts`, `scripts/api/**`, `package.json`, `package-lock.json`. `.gitattributes` gets `src/core/api/generated/** text eol=lf` and `api/openapi.json text eol=lf`, so a checkout with `core.autocrlf` doesn't fail the byte comparison.

### Generated module paths

Generated Zod schemas are imported from `@/core/api/generated/zod.gen` and types from `@/core/api/generated/types.gen` (hey-api defaults). Tests import `currentUserDtoSchema` and `labelDtoSchema` from there.

### Acceptance level (D13)

This change has no UI. Its acceptance tests call the `core/api` surface (`requestJson`, `requestVoid`, `apiUrl`, `DataError`, `isDataError`) in the `node` project against MSW. `.claude/tdd/project.md` gets the general rule: a change without UI uses its public module surface as the acceptance level, and those acceptance tests may call that surface. It also records that MSW is installed. This update is a setup task, so the test-writer reads the new rule before writing the acceptance tests.

### Task order

The `[plain]` setup tasks come before the first red task: add `msw` and `@hey-api/openapi-ts`, add `.env` and `.env.test` and `src/vite-env.d.ts`, run `api:sync` and `api:generate`, update `.claude/tdd/project.md` (D13). The red tests need the generated schemas, MSW and the test base URL to compile.

### MSW (D10)

Dev dependency `msw`. Tests use `setupServer` from `msw/node` per test file with `onUnhandledRequest: 'error'`; handlers live in `src/core/api/testing/` (`currentUserHandlers.ts` with fixtures shaped like `CurrentUserDto` and `Problem`). A shared global server setup is deferred to the first feature test that needs one. `src/core/api/testing/` is already excluded from coverage and mutation by the `**/testing/**` globs.

### Docs (D12)

AGENTS.md: API contract section names `@hey-api/openapi-ts` (replacing "The generator isn't chosen yet…"), enum loosening, `api:check` and `API_PROXY_TARGET`; the Commands table gets `npm run api:check` (regenerates into a temp folder and fails when `src/core/api/generated/` differs; runs in the commit gate); the Open Items lose the snapshot and generator entries. `react-data-layer`: enums are generated as strings for responses, mappers choose the fallback; `RequestOptions.timeoutMs` with a 30 s default. `react-error-handling`: `RATE_LIMITED`, `fieldErrors` and `retryAfterSeconds` on `DataError`, timeout via the client's own timer.

## Risks / Trade-offs

- [hey-api naming or Zod 4 output doesn't match the `xSchema` convention exactly] → the first `[plain]` generation task checks the output against `currentUserDtoSchema` / `CurrentUserDto` before anything else builds on it; adjust plugin options, not the convention.
- [hey-api output changes between versions and `api:check` fails after a dependency bump] → exact version pin; a bump regenerates in the same commit.
- [Loosening a shared object component also loosens its request use] → only affects compile-time literal types of that request; today no object component is shared. Revisit if one appears.
- [Timer-based timeout keeps running if the body is never consumed] → cleared in `finally` after the body is read in both `requestJson` and `requestVoid`.
- [`apiBaseUrl` parsed at import time makes a bad `.env` crash every test importing the client] → intended fail-fast; `.env.test` is committed.
- [`z.uuid()` rejects canonical hex strings without RFC 9562 version/variant bits] → today's backend IDs are random v4. If the backend ever sends such IDs, map `format: uuid` to `z.guid()` in the generator preprocessing.
- [The 24 h `Retry-After` cap (D16) differs from the old `web-auth` wording] → this change modifies `web-auth` › *Rate limited* so values above 86400 give the generic banner.

## Migration Plan

Additive. No feature uses the new client yet. Rollback: revert the commits; nothing else depends on them.
