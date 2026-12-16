# Decisions: web-auth-connect

Confirmed with Philipp Lackner on 2026-12-16, through the orchestrator session "OpenSpec Wave 4 cross-session proposals" (rounds 1 and 2, including the final confirmation; D22–D25 in round 3, D26 in round 4).

**Workflow**: Test-first (careful-planning-tdd) — refresh, retry, session end, guard and redirects can be observed in tests, and mistakes are expensive. Decided once for all five parallel proposals. Includes the optional adversary pass. Docs, dependencies and configuration are `[plain]` tasks.

## Summary

Connect the existing log in and register screens to the backend and give the app a real session: the access token in memory, the refresh token in the httpOnly cookie, one shared refresh after a 401 across all tabs, logout, and pages that need a session. Adds `/login` and `/register`, the redirect back after login, the sidebar account footer, and a small Playwright suite against the local backend. Boards, labels and cards stay unconnected.

## Decisions

### D1 — Workflow
- **Question**: Test-first or plain?
- **Decision**: Test-first, with the adversary pass.
- **Alternatives**: Plain.
- **Why**: Security-critical behavior that tests can observe.
- **Depends on**: —

### D2 — When to refresh
- **Question**: Refresh only after a 401, or also shortly before the access token expires?
- **Decision**: Only after a 401. A signed-in tab without a token (D14) refreshes before it sends a request.
- **Alternatives**: Also before `accessTokenExpiresAt`.
- **Why**: One code path, no dependence on the device clock. Decided once for web and mobile.
- **Depends on**: —

### D3 — Logout that doesn't reach the backend
- **Question**: What happens when the logout request fails?
- **Decision**: Accept it. The session ends in the app, the error is ignored, nothing is kept in browser storage. A reload may sign the user back in, because the cookie is still valid.
- **Alternatives**: Keep a "logged out" flag in localStorage, don't restore while it is set, and retry the logout on page load.
- **Why**: The user's choice.
- **Depends on**: —

### D4 — Login in another tab
- **Question**: What do other open tabs do when the user logs in or registers in one tab?
- **Decision**: Tabs on log in or register sign in too and go to their own target page. A tab signed in as a different user clears its data and opens the board list.
- **Alternatives**: Tabs on log in stay there until a reload.
- **Why**: All tabs share one refresh cookie, so the newest login always wins.
- **Depends on**: —

### D5 — Log in and register while signed in
- **Question**: What happens when a signed-in user opens `/login` or `/register`?
- **Decision**: They go to the page in the `redirect` parameter if it is valid, otherwise to the board list. If the session can't be checked for a temporary reason, the form shows.
- **Alternatives**: Show the form.
- **Why**: The user's choice.
- **Depends on**: D18

### D6 — Login after an explicit logout
- **Question**: Does the next login return to the page the user logged out from?
- **Decision**: No. Logout opens `/login` without a redirect, and the next login opens the board list.
- **Alternatives**: Keep the page in the URL.
- **Why**: Fits when someone else logs in next.
- **Depends on**: —

### D7 — Page load while the session is checked
- **Question**: What shows on a reload until the session is known?
- **Decision**: A blank page without the app shell.
- **Alternatives**: Empty app shell; wait for a design.
- **Why**: Signed-out users never see the app flash up. Same as the existing loading states.
- **Depends on**: —

### D8 — Email can't be loaded
- **Question**: What happens when `GET /users/me` fails after a reload?
- **Decision**: The email stays empty without an error. It is loaded again after the next successful refresh, or on a reload.
- **Alternatives**: Only on a reload; block the page until it is loaded.
- **Why**: The user's choice.
- **Depends on**: —

### D9 — Account footer
- **Question**: Does this change put the email and "Log out" into the sidebar?
- **Decision**: Yes, the sidebar account footer only. The phone menu stays with `web-boards-connect`.
- **Alternatives**: Leave all wiring to `web-boards-connect`.
- **Why**: Logout can be used now. Moves one piece from `web-boards-connect` (foundation D4) into this change.
- **Depends on**: —

### D10 — Browser tests
- **Question**: How are the flows verified against the local backend?
- **Decision**: Set up Playwright now: `@playwright/test` (approved), `npm run e2e`, a small Chromium suite for auth including two tabs. It runs only when the user asks.
- **Alternatives**: A manual checklist.
- **Why**: Real cookies and real tabs can't be proven with MSW.
- **Depends on**: D11

### D11 — Local HTTPS
- **Question**: Does the dev server stay on `http://localhost`?
- **Decision**: Yes. The docs mention that Safari may reject the `Secure` cookie there and that a LAN address doesn't work.
- **Alternatives**: An optional HTTPS mode.
- **Why**: No certificates, no extra dependency.
- **Depends on**: —

### D12 — HTTP client
- **Question**: How does the HTTP client get the token, the refresh and the retry?
- **Decision**: The shared request code takes the fetch function to use. `requestJson` and `requestVoid` keep their signatures and use `fetchWithAuth`. The auth calls use a plain variant with the same timeout, parsing and errors.
- **Alternatives**: `core/auth` calls `fetch` directly, as the `react-security` skill says; an `auth` option per call.
- **Why**: No duplicated error handling, no import cycle.
- **Depends on**: —

### D13 — Rejected refresh
- **Question**: What happens when a refresh is rejected?
- **Decision**: The session ends in all tabs, and log in shows the "session expired" banner. A rejected refresh on page load shows plain log in.
- **Alternatives**: —
- **Why**: add-auth-ui D9 (in-memory flag, a reload shows plain log in) and shared `api-auth-tokens`.
- **Depends on**: —

### D14 — Temporary failure on page load
- **Question**: What happens when the refresh on page load fails with a network error or a 5xx?
- **Decision**: Protected pages open as signed in, and the next request tries again.
- **Alternatives**: —
- **Why**: add-auth-ui D17.
- **Depends on**: D2

### D15 — Sharing a refresh across tabs
- **Question**: How do tabs share one refresh?
- **Decision**: A Web Lock coordinates them, and the tab that refreshed passes the new access token to the others through a `BroadcastChannel`. The token stays in memory only.
- **Alternatives**: Tabs refresh one after another (the skill today).
- **Why**: Shared `api-auth-tokens` requires one refresh request and a valid token for each tab.
- **Depends on**: D2

### D16 — Auth requests don't overlap
- **Question**: Can login, register, refresh and logout requests run at the same time?
- **Decision**: No, never, across all tabs. A login may wait for a hanging refresh, up to 30 s.
- **Alternatives**: —
- **Why**: A late response can't overwrite or clear a newer cookie.
- **Depends on**: D15

### D17 — Timeout and cancellation
- **Question**: What do the 30 s timeout and cancellation cover?
- **Decision**: The timeout covers the whole call, including the refresh and the retry. Cancelling one request doesn't cancel the shared refresh.
- **Alternatives**: —
- **Why**: Keeps `web-api-client` › *Request timeout* as it is.
- **Depends on**: D12, D15

### D18 — Redirect parameter
- **Question**: What may the `redirect` parameter hold?
- **Decision**: A path inside the app with its query string and hash, never `/login` or `/register`. It is left out for the board list. It survives switching between log in and register.
- **Alternatives**: —
- **Why**: add-auth-ui D8. The board route will keep search text and labels in the URL (`web-card-drag-drop`).
- **Depends on**: D6

### D19 — Back/forward cache
- **Question**: What happens when the browser restores the app from its page cache?
- **Decision**: The page reloads.
- **Alternatives**: —
- **Why**: It could show data of a session that has ended in the meantime.
- **Depends on**: —

### D20 — Where it lives
- **Question**: Where do the code and the specs go?
- **Decision**: Session code in `core/auth`, behavior in a new capability `web-session`. `web-app-shell` › *Failed requests are not retried automatically* gets an exception for the one retry after a 401.
- **Alternatives**: —
- **Why**: Matches the `react-security` skill and keeps `web-auth` about the two screens.
- **Depends on**: —

### D21 — Docs and skills
- **Question**: Which docs change?
- **Decision**: AGENTS.md and the `react-security`, `react-data-layer` and `react-routing` skills, where this change makes them outdated. That includes the open item about the refresh cookie, which the backend has delivered.
- **Alternatives**: —
- **Why**: Conflicts are fixed where they are found.
- **Depends on**: D12, D15

### D22 — Open form when the session expires
- **Question**: A tab shows the log in form because the session couldn't be checked, and another tab finds out that the session has expired. Does the form change?
- **Decision**: No. The form, what was typed and the `redirect` stay, and no banner appears.
- **Alternatives**: Show the banner on the open form.
- **Why**: The user wasn't on a page that expired.
- **Depends on**: D5, D13

### D23 — Login elsewhere while the user is unknown
- **Question**: A signed-in tab doesn't know its user yet, and another tab logs in. Does it go to the board list?
- **Decision**: Yes. It is treated as a different user.
- **Alternatives**: Stay on the page.
- **Why**: A tab never shows one user's data in another user's session.
- **Depends on**: D4, D8

### D24 — Technical clarifications
- **Question**: How are five unclear points of the design settled?
- **Decision**:
  1. A request that refreshed before it was sent isn't sent again after a 401. The session ends as expired.
  2. A signed-in tab that doesn't know its user and receives a refreshed token with a user takes over the email and stays on its page.
  3. A tab without an email loads it whenever it gets a new token, also from another tab.
  4. A tab on an unknown URL that isn't signed in stays blank when the user logs in elsewhere.
  5. A `redirect` that starts with `//` is always refused.
- **Alternatives**: —
- **Why**: One refresh per request, and the specs hold without exceptions.
- **Depends on**: D2, D8, D15, D18

### D25 — Late 401 while a newer refresh is running
- **Question**: A request sent with an old token answers 401 while the token that replaced it is being refreshed. Does it retry at once or wait?
- **Decision**: It waits for the running refresh and retries with its token. It retries at once only when no refresh is running.
- **Alternatives**: Retry with the current token at once, which answers 401 again and would end a healthy session.
- **Why**: Decided once for web and mobile.
- **Depends on**: D2, D15

### D26 — Signed-in tab on an unknown URL
- **Question**: Does a signed-in tab leave the blank page of an unknown URL when the session ends or another user logs in elsewhere?
- **Decision**: Yes, like on any other page: to log in, or to the board list for another user. Only tabs that weren't signed in stay blank.
- **Alternatives**: Stay blank, with the data cleared.
- **Why**: The user's choice.
- **Depends on**: D4, D24

## Facts

- `api/openapi.json` is identical to the backend snapshot and contains `POST /auth/register` (201), `/auth/login` (200), `/auth/refresh` (200), `/auth/logout` (204) and `GET /users/me` — source: both files, compared with `cmp`
- Register and login return `AuthSessionDto {accessToken, accessTokenExpiresAt, user, refreshToken?}`. Refresh returns `AuthTokensDto` without a user — source: `api/openapi.json`
- The refresh cookie is `cardigan_refresh_token` with path `/api/v1/auth`, always `HttpOnly`, `Secure`, `SameSite=Strict` — source: backend `RefreshTokenCookie.kt`
- A refresh rejected with 401 clears the cookie. Logout answers 204 for any valid request and revokes the session even for an already rotated token — source: `api/openapi.json`, backend `AuthService.kt`
- Reusing a rotated refresh token revokes the session, with no grace period — source: shared `api-auth-tokens` › *Reusing a rotated refresh token revokes the session*
- Only 401 `INVALID_REFRESH_TOKEN` ends a session; any other refresh failure is temporary — source: shared `api-auth-tokens` › *Clients end the session on a rejected refresh*, *Other refresh failures are temporary*
- Chrome and Firefox accept `Secure` cookies on `http://localhost`. WebKit landed a change for loopback hosts, the Safari versions that have it are not confirmed — source: WebKit bugs 218980, 232088
- `LoginRoot` and `RegisterRoot` take injected `logIn`/`register` functions, and `useSession()` gives `email` and `logOut` — source: `src/features/auth/`, `src/core/auth/SessionContext.ts`
- `sidebarAccount` builds the footer props and is exported by the boards feature; nothing mounts it — source: `src/features/boards/utils/sidebarAccount.ts`, `src/app/shell/AppShell.tsx`
- jsdom has no `navigator.locks` — source: jsdom; Node 26 has it
- `package.json`, `tsconfig*.json`, `eslint.config.mjs` and `vitest.config.ts` are protected: the agent must ask before editing them — source: `.prism/prism.yml`

## Out of scope

- Board, label and card data, and the phone menu (`web-boards-connect`, `web-labels-connect`, `web-cards-connect`)
- Unsaved card changes and pending card moves when a session ends (`web-cards-connect`)
- Page titles, designs for loading and error pages
- Production hosting and its headers (`infra-vps`)
- HTTPS for local development

## Deferred

None.
