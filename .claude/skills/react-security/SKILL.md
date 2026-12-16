---
name: react-security
description: |
  Client-side security for React SPAs that use token-based auth against their own API - access tokens kept in memory only, session state in core/auth, the fetchWithAuth wrapper with one shared in-flight refresh and a single retry on 401, a rotating refresh token in an httpOnly SameSite=Strict cookie that JavaScript never sees, restoring a session on startup through the refresh endpoint, ending a session (clearing the token, the Query cache and user-scoped storage, notifying other tabs), coordinating refreshes across tabs, route guards as UX only, safe post-login redirects, XSS rules (dangerouslySetInnerHTML, user-provided URLs, target=_blank), public VITE_ variables, CSP compatibility, logging, password-manager-friendly forms, and dependency hygiene. Use this skill whenever touching login, logout, registration, tokens, the session, the auth header, 401 handling, protected routes, redirects after login, rendering user-provided HTML or URLs, environment variables, browser storage, third-party scripts, or security headers. Trigger on phrases like "security", "auth", "cookie", "httpOnly", "SameSite", "CSRF", "login", "logout", "sign in", "session", "access token", "refresh token", "Authorization header", "401", "protected route", "redirect after login", "localStorage", "sessionStorage", "XSS", "dangerouslySetInnerHTML", "sanitize", "DOMPurify", "javascript: URL", "target=_blank", "CSP", "Content Security Policy", "secret", "API key", "VITE_", "password field", or "autocomplete".
---

# React Security (Client Side)

## Principles

- **The backend is the security boundary.** Route guards, hidden buttons and disabled fields are UX. Every authorization decision is enforced by the API. Never treat "the UI doesn't offer it" as protection.
- **XSS is the main threat to an SPA.** Any script that runs on the page can do everything the user can, including reading anything JavaScript can reach. Keep tokens out of JavaScript-readable storage and keep untrusted content from becoming script.
- **The access token lives in memory only.** Never in `localStorage`, `sessionStorage`, IndexedDB or a JavaScript-readable cookie.
- **The refresh token never reaches JavaScript.** The backend sets it as an httpOnly cookie, and the browser sends it with refresh and logout requests.
- **Auth code is security-critical.** Changes to `core/auth` and the HTTP client's auth handling go into their own PR with focused review.

---

## Where Things Live

| Piece | Location |
|---|---|
| `createSession`: state, access token, `ensureSession`, log in, log out, shared refresh, `fetchWithAuth` | `src/core/auth/createSession.ts` |
| `installSession` and the `fetchWithAuth` the HTTP client uses | `src/core/auth/currentSession.ts` |
| Auth calls: log in, register, refresh, log out | `src/core/auth/authApi.ts` |
| Lock and messages between tabs | `src/core/auth/authTabs.ts` |
| Reacting to session changes (clear the cache, navigate) | `src/app/auth/connectSession.ts` |
| Redirect targets | `src/app/auth/redirectTarget.ts` |
| Route guard | `src/app/routes/_authenticated.tsx` (see **react-routing**) |
| Login and registration screens | a feature, for example `src/features/auth/` |

`core/auth` must not import `core/api/httpClient`, which uses it. The auth calls build their own request functions with `createRequests` from `core/api/requests` and plain `fetch`. They have the same timeout, parsing and errors as every other request, but carry no token and never start a refresh. They use `keepalive`, so a closed tab doesn't drop the response and its cookie.

---

## Tokens and the Refresh Cookie

| | Access token | Refresh token |
|---|---|---|
| Form | short-lived JWT | opaque random string, rotated on every refresh |
| Arrives in | the JSON body of login and refresh | a `Set-Cookie` header: `HttpOnly`, `Secure`, `SameSite=Strict`, path limited to the auth endpoints |
| Kept in | a closure variable in `createSession` | the browser's cookie jar. JavaScript can't read it |
| Sent as | `Authorization: Bearer <token>` | the cookie, automatically, on refresh and logout |

- The app and the API share one origin (see **react-routing**), so `fetch` sends the cookie with its default `credentials: 'same-origin'`. Don't set `credentials: 'include'`, and don't add CORS handling.
- `SameSite=Strict` on a same-origin API means another site can't make the browser send the cookie, which covers CSRF for the refresh and logout endpoints. Never move these endpoints to another origin.
- Never try to read, set or delete the refresh cookie from JavaScript. Logout clears it on the backend.
- Endpoint paths and response shapes come from the OpenAPI spec (see **react-data-layer**). Don't guess them.

---

## Session State

`createSession({ tabs })` returns one `Session` object. `App.tsx` creates it once, calls `installSession`, and passes it to the router context and `connectSession`. Tests create as many as they need, so several tabs run in one process.

```ts
// src/core/auth/createSession.ts
export type SessionState =
  | { status: 'unknown' }
  | { status: 'signedIn'; sessionId: number; hasToken: boolean; email: string | null }
  | { status: 'signedOut'; reason: 'none' | 'expired' }
```

- The token is a closure variable. It is never part of the state, so it can't reach React, storage or a log.
- `sessionId` changes with every new user session, not with a refresh or a log in of the user who is already signed in, in this tab or another.
- `getState()` returns the same object until something changes, so `useSyncExternalStore` can read it.
- Signed-in screens use `useSession()`, which only has `email` and `logOut`. Only `src/app` and `core/auth` use the `Session` object.

### Restoring on startup

A reload loses the token. That is intended. `ensureSession()` restores the session with one refresh per page load. Route guards await it, so protected pages never render before the answer is known.

| Refresh answers | State |
|---|---|
| 200 | signed in |
| 401 `INVALID_REFRESH_TOKEN` | signed out, reason `none` |
| anything else (network, 5xx, another 401) | signed in with `hasToken: false`. The next request refreshes before it is sent |

---

## fetchWithAuth

1. Signed out: send without a header and return the response.
2. Signed in without a token: refresh first. That is the one refresh of this request.
3. Send with the token. Return anything but a `401`.
4. Run the shared refresh, then retry once with the new token. A second `401` ends the session as expired, without a logout request. If another tab has replaced the token meanwhile, only this request fails and the session stays.

- **One shared in-flight refresh.** Requests that fail together wait for the same refresh. A late `401` for a token that was already replaced is retried without a new refresh, unless a refresh is running. Then it waits for that one.
- **Only 401 `INVALID_REFRESH_TOKEN` ends the session.** Any other failed refresh rejects the waiting requests with its own `DataError`, and the user stays signed in.
- **A request never crosses sessions.** If the `sessionId` changed while it waited, it isn't retried.
- **Cancelling** a request rejects it at once. The refresh goes on for the others.
- **No early refresh** because of the expiry time.
- The request must be re-sendable. Bodies are strings or `FormData`, never streams.

### Several tabs

All tabs share one cookie, and the backend rotates the refresh token on every use. Reusing an old one revokes the session.

- Log in, register, refresh and logout requests run in one Web Lock (`cardigan-auth`), so they never overlap.
- The tab that refreshed posts the new token, or the failure, through a `BroadcastChannel`. A tab that waited for the lock uses that result instead of sending its own refresh. After 1 s without a message it refreshes itself.
- Log in, logout and an expired session are posted too, and every tab follows. When a log in and a log out cross, the log in wins: the tab that logged out signs in and posts `signedIn` once more.
- Messages are checked with a Zod schema. Unknown ones are ignored, so an old tab survives a new deployment.
- Tokens pass through the channel, never through `localStorage` events.

---

## Ending a Session

On logout, on a rejected refresh, on a second `401` with the current token, and on an `ended` message from another tab:

1. The session drops the token and the user and changes to `signedOut`, at once and without waiting for the backend.
2. `connectSession` clears the Query cache in the same tick, so the next user doesn't see cached data (see **react-server-state**). It does the same when another user's session replaces the current one.
3. User-scoped data in browser storage (drafts) is removed.
4. `connectSession` opens the login page. Only an expired session adds the current location as `redirect` and shows the "session expired" state from Figma.
5. An open toast closes, because it can name data of the last user.
6. On explicit logout, the backend is told. A failure of that request is ignored, and it isn't sent when a newer log in has replaced the cookie. After waiting for the lock, the log out waits up to 250 ms more for the message of such a log in.

When the browser restores the page from its back/forward cache, the app reloads it (`reloadOnCacheRestore`).

---

## Redirects After Login

The `redirect` search param is user-controlled. Only follow it through `safeRedirectPath` from `src/app/auth/redirectTarget.ts`:

```ts
export function safeRedirectPath(value: unknown): string {
  if (typeof value !== 'string') return '/'
  if (!value.startsWith('/') || value.startsWith('//')) return '/'
  const url = URL.parse(value, 'http://app.invalid')
  if (url?.origin !== 'http://app.invalid') return '/'
  const { pathname, search, hash } = url
  if (pathname.startsWith('//')) return '/'
  if (['/login', '/register'].includes(pathname.replace(/\/+$/, ''))) return '/'
  return `${pathname}${search}${hash}`
}
```

A value like `//evil.example` would otherwise send the freshly signed-in user to another site (open redirect). Check the resolved URL, not only the prefix: the browser drops tabs and dots, so `/<tab>/evil.example` and `/.//evil.example` also leave the app.

---

## XSS

- **React escapes text.** `{note.title}` is safe whatever it contains.
- **No `dangerouslySetInnerHTML`** with content from the API or the user. If rich HTML must be shown, one component in `core/ui` sanitizes it with DOMPurify and is the only place that uses `dangerouslySetInnerHTML`. Translations with markup use the `Trans` component.
- **URLs from data are checked.** An `href` or `src` built from user content only accepts `https:`, `http:` and `mailto:`. A `javascript:` URL in an `href` runs script on click. Use a `safeUrl(value)` helper in `core` that returns `undefined` for anything else. Don't rely on React to block it.
- **`target="_blank"`** gets `rel="noopener noreferrer"`.
- **No `eval`, `new Function`, or `setTimeout` with a string.**
- **No third-party scripts** (analytics, chat widgets, tag managers) without review. They run with the same rights as the app.

---

## Configuration and Secrets

- Every `VITE_` variable is compiled into the bundle and readable by anyone. **No secrets in the frontend.** API keys that must be in the client are public by design (restricted by domain or scope on the provider's side).
- A value that must stay secret belongs in the backend, behind an endpoint.

---

## Browser Storage

| Data | Allowed in `localStorage`/`sessionStorage`? |
|---|---|
| Tokens of any kind | no |
| Personal data, API responses | no |
| UI preferences (a collapsed sidebar) | yes |
| Drafts the user expects to keep | yes, removed on logout |

---

## Hosting Headers

The hosting config (not the app code) sets the security headers. Keep the app compatible with them:

- **Content Security Policy** with `script-src 'self'`: no inline scripts and no `eval` in the app.
- `frame-ancestors 'none'` (or `X-Frame-Options: DENY`) against clickjacking.
- `Referrer-Policy: strict-origin-when-cross-origin`.
- HTTPS only, with HSTS.

---

## Forms and Passwords

- Login and registration forms use the right `autocomplete` values (`username`, `email`, `current-password`, `new-password`), so password managers work and suggest strong passwords.
- Password fields are `type="password"`. Never put a password into the URL or search params.
- Don't block pasting into password fields.
- Login errors say "email or password is wrong", whatever the backend's details are.

---

## Logging and Errors

- Never log tokens, `Authorization` headers, passwords or request bodies of auth calls, also not in development.
- Error reports strip headers and bodies (see **react-error-handling**).

---

## Dependencies

- Commit `package-lock.json`. Install in CI with `npm ci`.
- Run `npm audit` regularly. Check a new package's maintenance and download history before adding it (see **react-project-structure**).
- Prefer fewer dependencies. Every package runs with full access to the page.

---

## Testing

- `fetchWithAuth` against MSW (see **react-integration-testing**):
  - several requests that get a `401` at the same time cause exactly one refresh call
  - a request that still gets a `401` after a refresh is not retried again, and ends the session only if its token is still the current one
  - a rejected refresh ends the session, any other failed refresh keeps it
  - requests while signed out never trigger a refresh
- Several tabs: `createInMemoryAuthTabs()` from `src/core/auth/testing/` gives each `createSession` its own tab, with one shared lock and channel.
- `ensureSession` against MSW: a `200` starts the session, a rejection signs out without an error, and a `503` stays signed in without a token.
- The route guard: an anonymous user opening a protected URL lands on login, and is sent back to that URL after signing in.
- Logout clears the Query cache. A test signs in as user A, logs out, signs in as user B, and doesn't see A's data.
- `safeRedirectPath` and `safeUrl` get unit tests with every malicious form you can think of (see **react-unit-testing**).

---

## Checklist: Changing Auth or Rendering Untrusted Content

- [ ] Access token only in memory, refresh token only in the httpOnly cookie, never in browser storage or logs
- [ ] 401 handling goes through `fetchWithAuth`, with one shared refresh across tabs and one retry
- [ ] Ending a session clears the token, the Query cache and user-scoped storage, and notifies other tabs
- [ ] Protected pages are under the guard. The backend enforces access on its own
- [ ] Post-login redirects go through `safeRedirectPath`
- [ ] No `dangerouslySetInnerHTML` outside the sanitizing component, URLs from data go through `safeUrl`
- [ ] No secrets in `VITE_` variables
- [ ] Auth changes are in their own PR, with the tests listed above
