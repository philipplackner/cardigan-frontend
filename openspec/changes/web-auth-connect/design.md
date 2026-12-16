# Design

## Context

See proposal.md › Why. Current state:

- `core/api/httpClient.ts` calls `fetch` directly in `send`. `requestJson`, `requestVoid`, `apiUrl`, `RequestOptions`, `QueryParams` and `DEFAULT_TIMEOUT_MS` are its public surface.
- `core/auth` has only `useSession()`, `SessionProvider` and `createFakeSession`.
- `LoginRoot` and `RegisterRoot` take injected `logIn`/`register` functions that return `AuthResult`, plus `isSessionExpired`, `onLoggedIn`/`onRegistered` and link renderers. They aren't mounted on a route.
- `_authenticated` renders `AppShell` without a guard. `/` is a `BlankPage` until `web-boards-connect`, so it is the only protected page in this change.
- Tests run in jsdom, which has no `navigator.locks`. MSW fakes the network.

## Goals / Non-Goals

**Goals:**
- Connect chunks keep calling `requestJson` and `requestVoid` and get auth for free.
- The session logic runs without React, a DOM or a router, and several tabs can be tested in one process.

**Non-Goals:**
- A general cross-tab state sync. Only session events cross tabs.
- Handling unsaved changes or pending mutations when a session ends.

## Decisions

### Request code takes a fetch function (D12)

```ts
// src/core/api/requests.ts — moved from httpClient.ts, behavior unchanged
export type FetchFn = (url: string, init: RequestInit) => Promise<Response>
export type QueryParams = ...        // unchanged
export type RequestOptions = ...     // unchanged
export const DEFAULT_TIMEOUT_MS = 30_000
export function apiUrl(path: string, query?: QueryParams): string
export type Requests = {
  requestJson<T>(method: string, path: string, schema: z.ZodType<T>, options?: RequestOptions): Promise<T>
  requestVoid(method: string, path: string, options?: RequestOptions): Promise<void>
}
export function createRequests(fetchFn: FetchFn): Requests

// src/core/api/httpClient.ts — same exports as today
export const { requestJson, requestVoid } = createRequests(fetchWithAuth)
export { apiUrl, DEFAULT_TIMEOUT_MS, type QueryParams, type RequestOptions } from './requests'
```

`send` already passes a `DataError` thrown by the fetch function through and prefers the caller's abort reason and the timeout. So a failed refresh reaches the caller as its own `DataError`, and the 30 s timer covers refresh and retry (D17).

Import direction: `httpClient` → `core/auth/currentSession` → nothing at runtime. `createSession` → `authApi` → `requests`. No cycle.

### Auth calls

```ts
// src/core/auth/authApi.ts — plain requests, no token, never refreshes
export type Credentials = { email: string; password: string }
export type SessionUser = { id: string; email: string }
export type StartedSession = { accessToken: string; user: SessionUser }

export function logIn(credentials: Credentials): Promise<StartedSession>
export function register(credentials: Credentials): Promise<StartedSession>
/** Resolves with the new access token. */
export function refresh(): Promise<string>
export function logOut(): Promise<void>
```

Paths `/auth/login`, `/auth/register`, `/auth/refresh`, `/auth/logout`, all `POST`, all with `refreshTokenTransport: 'COOKIE'`. Parsed with `authSessionDtoSchema` and `authTokensDtoSchema`. They reject with `DataError`. The fetch function adds `keepalive: true`, so a closed tab doesn't drop the response and its cookie. `accessTokenExpiresAt` is not kept (D2). Credentials mode stays the default `same-origin`.

### Session

```ts
// src/core/auth/createSession.ts
export type SessionState =
  | { status: 'unknown' }
  /** `hasToken` is false only after a temporary failure on page load. `sessionId` changes with every new user session. */
  | { status: 'signedIn'; sessionId: number; hasToken: boolean; email: string | null }
  | { status: 'signedOut'; reason: 'none' | 'expired' }

export type Session = {
  getState(): SessionState
  /** Calls the listener after every state change. Returns the unsubscribe function. */
  subscribe(listener: () => void): () => void
  /** Restores the session once per page load. Never rejects and never resolves with 'unknown'. */
  ensureSession(): Promise<SessionState>
  logIn(credentials: Credentials): Promise<void>      // rejects with DataError
  register(credentials: Credentials): Promise<void>   // rejects with DataError
  /** Ends the session at once, then tells the backend. Never throws. */
  logOut(): void
  /** Turns reason 'expired' into 'none'. */
  forgetExpiry(): void
  fetchWithAuth: FetchFn
  /** Stops listening to other tabs. */
  dispose(): void
}

export function createSession(options: { tabs: AuthTabs }): Session
```

`Session` is the app-wide session object. Only `src/app` and `core/auth` use it. `createAuthActions` gets just its `logIn` and `register`. Signed-in screens keep using the existing `AuthSession` from `useSession()`, which holds only `email` and `logOut`. `SignedInShell` builds it from the `Session`.

`getState()` returns the same object until something changes, so `useSyncExternalStore` can read it. The access token is a closure variable and never part of the state.

```ts
// src/core/auth/currentSession.ts
export function installSession(session: Session): void
/** Looks up the installed session on every call. Without one it calls the global `fetch`, also looked up on every call, so `core/api` works on its own and MSW can replace it. */
export const fetchWithAuth: FetchFn
```

Alternative: module-level state as in the skill. Rejected, because two tabs couldn't be tested in one process and state would leak between tests.

**`fetchWithAuth`:**
1. Remember the current `sessionId` and token. When signed out or unknown, send without a header and return the response as it is.
2. Signed in without a token: refresh first. This counts as the one refresh of this request: if step 3 then answers 401, end the session as expired, post `ended` with reason `expired` and return the response, without sending again. No logout request is sent (D27).
3. Send with `Authorization: Bearer <token>`. Any status but 401 is returned. Any 401 counts, whatever its code.
4. Call the shared refresh with the token this request failed with. It sends nothing when that token has been replaced and no refresh is running in any tab. If the current token is still the failed one afterwards, because this request joined a pass for an older token, call it once more. Waiting for it rejects at once when `init.signal` aborts. The refresh itself ignores that signal.
5. If the `sessionId` changed while waiting, don't retry. Without a first response (step 2) throw `DataError('unauthorized', { status: 401 })`, otherwise return the first response.
6. Refresh failed temporarily: throw its `DataError`. Refresh rejected: the session has ended, continue as in step 5.
7. Retry once, with the same `init.signal`. If that answers 401 and the `sessionId` is unchanged, end the session as expired, post `ended` with reason `expired` and return the response. No logout request is sent (D27). In this step and in step 2, if the current token is no longer the one this request was sent with, only return the response and keep the session (D33).

**Shared refresh(failedToken)**, one promise per tab, run inside the tab lock. A call while it runs joins it, so a late 401 waits for a newer refresh (D25):
1. If the session ended while waiting for the lock, stop.
2. If the lock was taken when asked for (`waited`), wait up to `SHARED_RESULT_WAIT_MS` (1000) for the message of the tab that held it. A message that arrived while waiting for the lock counts. If the session ended or changed during the wait, stop, whatever message arrives. Otherwise adopt `refreshed`, pass on `refreshFailed`, stop on `ended`. With no message, go on. This step comes before the token check, so a late 401 also waits for a newer refresh in another tab.
3. If the current token is not `failedToken`, stop. It was replaced and no refresh is running.
4. Call `authApi.refresh()`.
5. If the session ended in the meantime, drop the result and send no message.
6. Success: store the token, post `refreshed`. Rejected (401 with code exactly `INVALID_REFRESH_TOKEN`): end as expired and post `ended`. Anything else: post `refreshFailed`.

Posting happens before the lock is released.

Whether a token "has been replaced" is never decided by comparing its text. The backend returns the same string for every token it issues to a user within one second. The session counts every token it stores, from its own refresh, a log in or a message, and compares that count with the one the request was sent with.

**`ensureSession`** runs the same refresh once. Success → signed in. Rejected → `signedOut`, reason `none`. Temporary failure → `signedIn`, `hasToken: false`, `email: null`. Later calls return the current state.

**`logIn` and `register`** run in the tab lock. On success they store token and user and post `signedIn`. They give a new `sessionId`, unless the tab is already signed in as the same user id. Then only the token is replaced, as for a `signedIn` message. On failure the state stays as it was.

**`logOut`** sets `signedOut`/`none`, posts `ended`, then calls `authApi.logOut()` in the tab lock and ignores its failure. The request isn't sent when a newer log in has replaced the session since the click, from a `signedIn` message or from this tab's own `logIn` or `register`. The cookie then belongs to the newer log in, which wins (D4). The lock can be granted before the message arrives, so when the lock was taken (`waited`), `logOut` waits up to `LOG_OUT_WAIT_MS` (250) for a `signedIn` message before it sends. This is shorter than the wait for a refresh result: the message was posted before the lock was released, so only its delivery is outstanding, and every log in queued behind the logout waits too. When `signedIn` arrives while the logout request still waits, the tab signs in and posts the same `signedIn` message once more. Its earlier `ended` message may have signed out the tab that logged in, and this brings every tab back (D32). Does nothing when already signed out.

**Email:** whenever the tab gets a new token while the email is `null`, from its own refresh or a `refreshed` message without a user, the session requests `GET /users/me` with `createRequests(this.fetchWithAuth)` and `currentUserDtoSchema`, one at a time. The result is dropped when the `sessionId` has changed. Failures are ignored.

### Tabs (D15, D16)

```ts
// src/core/auth/authTabs.ts
export type AuthMessage =
  | { type: 'signedIn'; accessToken: string; user: SessionUser }
  | { type: 'refreshed'; accessToken: string; user: SessionUser | null }
  | { type: 'refreshFailed'; kind: DataErrorKind; status?: number }
  | { type: 'ended'; reason: 'loggedOut' | 'expired' }

export type AuthTabs = {
  /** Runs tasks one at a time across all tabs, in the order they were asked for. `waited` is true when another task held the lock. */
  runExclusive<T>(task: (waited: boolean) => Promise<T>): Promise<T>
  /** Reaches all other tabs, not the sender. */
  post(message: AuthMessage): void
  subscribe(listener: (message: AuthMessage) => void): () => void
}

export function createBrowserAuthTabs(): AuthTabs

// src/core/auth/testing/createInMemoryAuthTabs.ts
/** `openTab()` returns one `AuthTabs` per simulated tab. They share one lock and one channel. */
export function createInMemoryAuthTabs(): { openTab(): AuthTabs }
```

The browser version uses the lock `cardigan-auth` and the channel `cardigan-auth`. It asks with `ifAvailable: true` first and then waits in the queue, which gives `waited`. Without `navigator.locks` (insecure LAN address, jsdom) it falls back to a queue inside the tab. The channel opens on the first `subscribe`. Messages are checked with a Zod schema, unknown ones are ignored, so an old tab survives a new deployment.

How a tab handles a message:

| Message | `unknown` | `signedIn` | `signedOut` |
|---|---|---|---|
| `signedIn` | sign in | same user id: replace the token. Other or unknown user: new `sessionId`, token and user | sign in |
| `refreshed` | sign in | replace the token, set `hasToken`. No user known yet: take over the user, keep the `sessionId`. A known user that differs: new `sessionId` | ignore |
| `refreshFailed` | only for a waiting refresh | only for a waiting refresh | ignore |
| `ended` | `signedOut`, `none` | `signedOut`, `expired` or `none` by reason | ignore |

Alternative: share through localStorage events. Rejected, tokens must not be in storage. A SharedWorker isn't available in all supported browsers.

### Routes and wiring in `src/app`

```ts
// src/app/router.ts
export type RouterContext = { queryClient: QueryClient; session: Session }
export function createAppRouter(queryClient: QueryClient, session: Session, history?: RouterHistory)

// src/app/auth/redirectTarget.ts — pure
/** The path, query string and hash if `value` is a valid target inside the app, otherwise '/'. */
export function safeRedirectPath(value: unknown): string
/** The `redirect` search value for a location, or undefined for '/' and for targets `safeRedirectPath` refuses. */
export function redirectParam(href: string): string | undefined

// src/app/auth/connectSession.ts
/** Reacts to session changes: clears the query cache and navigates. Returns the function that stops it. */
export function connectSession(options: { session: Session; router: AnyRouter; queryClient: QueryClient }): () => void

// src/app/auth/reloadOnCacheRestore.ts
/** Calls `reload` on `pageshow` with `persisted`. Returns the function that stops it. */
export function reloadOnCacheRestore(target: EventTarget, reload: () => void): () => void
```

`safeRedirectPath` needs a string that starts with `/`, resolves it with `new URL(value, 'http://app.invalid')`, and refuses it when it starts with `//`, the origin differs, the resolved path starts with `//`, or the path without trailing slashes is `/login` or `/register`. It returns `pathname + search + hash` of the resolved URL. A prefix check alone misses `/<tab>/evil.example` and `/.//evil.example`.

- `routes/_authenticated.tsx`: `beforeLoad` awaits `ensureSession()` and redirects a signed-out user to `/login` with `redirectParam(location.href)`. Its component is `SignedInShell` (`src/app/shell/SignedInShell.tsx`), which reads the session state, provides `useSession()` through `SessionProvider`, passes the account to `AppShell`, and renders nothing unless signed in. It renders `SessionProvider` and `AppShell` with `key={sessionId}`, so another user's session remounts the whole shell and page. Clearing the cache alone isn't enough: mounted queries keep their last result, and going to `/` from `/` remounts nothing. A refresh, a login of the same user, or taking over the email of an unknown user keeps the `sessionId`, so nothing remounts.
- `AppShell` gets an optional `account` prop (`{ email: string | null; onLogOut: () => void }`) and builds the footer with `sidebarAccount` from the boards feature. It is a prop, not `useSession()`, so the shell can still render without a session in route tests. `SignedInShell` fills the prop and the provider from the same `AuthSession`.
- **Toasts (D30):** `ToastApi` in `src/core/ui/ToastContext.ts` gets `dismiss: () => void`, which closes the toast that is showing and does nothing without one. The root route's component calls the hook `useCloseToastsOnSessionEnd(session)` (`src/app/auth/useCloseToastsOnSessionEnd.ts`) with the session from the router context. The hook subscribes to the session and calls `dismiss()` synchronously in the listener when a signed-in session becomes signed out or its `sessionId` changes, whatever page is open. It lives in React because the toast API is a context, so `connectSession` can't reach it.
- `routes/login.tsx` and `routes/register.tsx`: `validateSearch` with `redirect: z.string().optional().catch(undefined)`. `beforeLoad` awaits `ensureSession()` and redirects to `safeRedirectPath(search.redirect)` when signed in with a token. `hasToken: false` shows the form (D5). The links between them are router links that pass `redirect` on. `/login` gets `isSessionExpired` from `state.reason === 'expired'` and calls `forgetExpiry()` in `onLeave`.
- `onLoggedIn` and `onRegistered` do nothing in the routes. `connectSession` navigates, so a login that finishes after the user left the form, or in another tab, works the same way.
- Pending routes show `BlankPage` through the existing `defaultPendingComponent` (D7). Before the first match there is nothing to show either.

`connectSession` compares the previous and the new state. The table also applies to a signed-in tab on an unknown URL (D26):

| Change | Reaction |
|---|---|
| signed in → signed out, on `/login` or `/register` (D22) | clear the cache, call `forgetExpiry()`, stay |
| signed in → signed out, elsewhere | clear the cache, go to `/login`, with `redirectParam(current href)` only when expired |
| on `/login` or `/register`, now signed in with a token | clear the cache if the `sessionId` changed, go to `safeRedirectPath(redirect)` |
| signed in before and after, elsewhere, `sessionId` changed | clear the cache, go to `/` |
| anything else | nothing |

Clearing is `queryClient.cancelQueries()` followed by `queryClient.clear()`. Both run synchronously in the session listener, without awaiting `cancelQueries()`, so the cache is empty before the new shell renders and before the request that ended the session rejects. All these navigations use `replace: true` and `ignoreBlocker: true`, because the page's data is gone anyway.

`App.tsx` creates the session with `createBrowserAuthTabs()`, calls `installSession`, creates the router and calls `connectSession` and `reloadOnCacheRestore(window, () => window.location.reload())` once at module level.

### Mapping failures to the forms

```ts
// src/features/auth/api/authFailure.ts
export function authFailureFrom(error: unknown, request: 'logIn' | 'register'): AuthFailure

// src/features/auth/api/createAuthActions.ts — exported from the feature's index
export function createAuthActions(session: Pick<Session, 'logIn' | 'register'>): { logIn: LogIn; register: Register }
```

| `DataError` | `AuthFailure` |
|---|---|
| code `INVALID_CREDENTIALS`, status 401, `logIn` | `invalidCredentials` |
| kind `conflict` with `email`/`ALREADY_USED`, `register` | `emailUsed` |
| kind `tooManyRequests` | `rateLimited` with `retryAfterSeconds` |
| code `VALIDATION_FAILED` | `invalidFields` with the field errors |
| anything else, also errors that aren't a `DataError` | `other` |

`AuthResult` never rejects. The session only logs in with what the view-model passes: normalized email and password.

### Accessible names for tests

Forms are named by their titles "Log in to Cardigan" and "Create your account". Fields: "Email", "Password", "Repeat password". Buttons: "Log in", "Create account", and "Log out" in the sidebar. Links: "Create one", "Log in". The sidebar navigation is named "Main". The session expired banner has the role `status`, error banners have the role `alert`.

### Tests

- `renderAppAt(path, options?: { tabs?: AuthTabs })` creates a session with the given tabs or a fresh in-memory tab, installs it, connects it, and returns `session` next to `router` and `queryClient`. Two calls with tabs from one `createInMemoryAuthTabs()` are two browser tabs. `renderRouteTreeAt` passes a session in the context too, installs it and connects it. Both take an optional `children` node that renders next to the router inside the `ToastProvider`, so a test can show a toast with `useToast()`.
- Acceptance tests use `renderAppAt` with MSW handlers in `src/core/auth/testing/authHandlers.ts`. `/` is the only protected route, so they use `/?q=bug#top` where a target other than the board list is needed. Targets such as `/boards/1` are checked by URL only, because the page doesn't exist yet. After the session is restored, requests are made with `requestJson('GET', '/boards', z.unknown())`, so they can't be confused with the session's own email request. They go out from the tab rendered last, since `installSession` keeps one session. Requests from an earlier tab use the `fetchWithAuth` of the `session` that `renderAppAt` returned.
- Component tests of `createSession` use MSW and several in-memory tabs in the `node` project. Fake timers cover the 1 s wait and the 30 s timeout.
- `createBrowserAuthTabs` is tested in the `node` project, where Node 26 provides both `navigator.locks` and `BroadcastChannel`.
- Existing route tests that open `/` need a signed-in session from now on.

### Playwright (D10)

`@playwright/test`, Chromium only. `playwright.config.ts` starts `npm run build && npm run preview` on port 4173, which proxies `/api` to `API_PROXY_TARGET`. The config reads `API_PROXY_TARGET` the same way as `vite.config.ts` and throws before starting anything when its host isn't `localhost`, `127.0.0.1` or `[::1]`. `reuseExistingServer` is `false`, so a preview server started with another target is never used. Specs live in `e2e/*.spec.ts`, so Vitest doesn't pick them up. `npm run e2e` runs them and needs a backend that is already running. Each test registers its own user with a unique email. Level name in tests.md: `e2e`. The suite covers what MSW can't prove:

- register, reload and still be signed in, log out, log in
- the cookie is `HttpOnly`, `Secure` and `SameSite=Strict`, and browser storage is empty
- two tabs reloaded together both stay signed in
- log out and log in in one tab reach the other tab
- after a page load whose first `GET /users/me` is answered with 401 through request interception, the app refreshes and shows the email

`tsc -b` and ESLint cover `e2e/` and the config. No gate runs the suite.

### Docs and skills (D21)

- AGENTS.md: the Authentication section (shared refresh across tabs, backend dependency delivered), Open Items (cookie entry removed), `e2e` command, and the local limits: Safari, LAN addresses, and two local servers on different ports in one browser profile. Those share the refresh cookie but not the lock or the channel, so they can end each other's session. Use separate browser profiles.
- `react-security`: session factory, plain request variant instead of direct `fetch`, shared refresh with `BroadcastChannel`, `safeRedirectPath` by URL resolution.
- `react-data-layer`: `requestJson` sends the token. `react-routing`: the guard reads the session from the router context.

## Risks / Trade-offs

- [The tab is closed or reloaded during an auth request] → the lock is released at once while `keepalive` lets the request finish, so the next refresh can be sent with the old cookie. The backend counts that as reuse and the user logs in again. The same happens when the new cookie is lost. `keepalive` only helps when the response arrives before the next refresh is sent. Accepted (D28), because the shared spec has no grace period and D3 and the spec rule out flags in browser storage.
- [A failed logout signs the user back in on reload] → accepted in D3.
- [A session that ended because the retry answered 401 leaves a valid cookie, so a reload may sign the user back in] → accepted in D27.
- [A hanging refresh holds the lock, so login or logout waits] → limited to 30 s by the request timeout. Logout is immediate in the app.
- [A frozen background tab misses the 1 s wait] → it refreshes itself with the current cookie, which is valid, at the cost of one extra rotation.
- [A tab misses a `signedIn` message and later refreshes into another user's session] → `refreshed` carries the user when it is known, and a page restored from the cache reloads. A tab that misses the message completely isn't detected, so its requests then act on the other user's account. Checking the user with `GET /users/me` after every refresh would detect it. Accepted without the check (D29).
- [A log in finished just before the click on "Log out", the lock is free again, but its message hasn't arrived] → the logout request is sent at once and ends the new session. A wait before every logout would close this, but a tab closed during it would never tell the backend. The window is a few milliseconds.
- [A tab that logs in while another logs out is signed out for a moment] → the second `signedIn` message signs it in again, and it opens the board list.
- [A mutation of the ended session finishes late and writes to the new cache] → nothing in this change has mutations. The connect chunks must check this when they add cache updates.
- [Access tokens pass through a `BroadcastChannel`] → same origin only. A script that can read it could also call the API as the user.

## Migration Plan

Archive `web-api-client` first. No data migration. Rollback: revert the commits. The refresh cookie then stays unused in browsers until it expires.
