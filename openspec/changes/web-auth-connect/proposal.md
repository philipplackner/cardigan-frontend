# Proposal

## Why

The log in and register screens exist but aren't mounted, and no request carries a token. Every later web connect chunk calls protected endpoints, so the app needs a real session first. The backend's auth endpoints and the refresh cookie are now in the OpenAPI snapshot. This is breakdown chunk 29 (`web-auth-connect`) and it unlocks `web-boards-connect` and `web-labels-connect`.

## What Changes

- Log in, register, refresh and log out against the backend, with the `COOKIE` refresh token transport.
- Keep the access token in memory. Attach it to every API request made through `requestJson` and `requestVoid`, refresh once after a 401 and retry once.
- Share one refresh across all open tabs, and share login and logout between them.
- Restore the session on page load. Protected pages stay blank until the answer is known.
- Add `/login` and `/register`. Signed-out users who open a protected page go to log in and return afterwards.
- End the session on logout and on a rejected refresh: drop the token, clear the query cache, close an open toast, go to log in.
- Show the user's email and "Log out" in the sidebar.
- Add Playwright with a small auth suite that runs against the local backend on request.
- Update AGENTS.md and three skills that this change makes outdated.
- Not breaking for the backend or other clients. `/` now needs a session.

## Capabilities

### New Capabilities
- `web-session`: how the web app starts, restores, keeps and ends a session, in one tab and across tabs, which pages need one, and where users land after login and logout.

### Modified Capabilities
- `web-app-shell`: *Failed requests are not retried automatically* allows the one retry after a 401 and a successful refresh. *Unknown URLs show a blank page* allows leaving the page when a session ends or changes. *Loading and failed pages show a blank main area* applies once the session is known.
- `web-design-system`: *Toast behavior* lets an open toast close when the session ends or changes.

## Shared-spec requirements

Implemented:
- `api-auth-tokens` › *Protected requests use a bearer access token*
- `api-auth-tokens` › *Access tokens are opaque to clients*
- `api-auth-tokens` › *Client chooses the refresh token transport* (web sends `COOKIE`)
- `api-auth-tokens` › *Web uses a protected refresh cookie* (client side: access token in memory only)
- `api-auth-tokens` › *Clients refresh once on an unauthenticated response*
- `api-auth-tokens` › *Clients end the session on a rejected refresh*
- `api-auth-tokens` › *Other refresh failures are temporary*
- `api-auth-tokens` › *Logout ends only the current session* (client side)

Depended on:
- `api-auth-tokens` › *Refresh rotates the refresh token*
- `api-auth-tokens` › *Reusing a rotated refresh token revokes the session*
- `api-auth-tokens` › *A failed cookie refresh clears the cookie*
- `api-auth-tokens` › *Auth endpoints are rate limited*
- `api-errors` › *Clients handle unknown error codes by status*
- `api-errors` › *Uniqueness clashes are conflicts*
- `api-conventions` › *Same-origin only*

## Impact

- Code: `src/core/auth/` (session, tabs, auth calls), `src/core/api/` (request code takes a fetch function), `src/features/auth/api/` (error mapping), `src/core/ui/` (`dismiss` for toasts), `src/app/` (routes, guard, redirect, shell, wiring), test helpers.
- Depends on the change `web-api-client`, which is implemented but not archived. Archive it first.
- Dependencies: `@playwright/test` (dev, approved in D10).
- Tooling: `npm run e2e`, `playwright.config.ts`, type checking and linting for `e2e/`. This touches protected files (`package.json`, `tsconfig*.json`, `eslint.config.mjs`, `.gitignore`, `.prettierignore`, `.prism/prism.yml`).
- Other repos: none. The auth endpoints already exist. `web-boards-connect` no longer has to mount the sidebar account footer.
