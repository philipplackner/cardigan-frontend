# Tasks

`package.json`, `tsconfig*.json`, `eslint.config.mjs`, `.gitignore`, `.prettierignore` and `.prism/prism.yml` are protected by `.prism/prism.yml`: ask the user before editing them. The user has approved the edits that 2.2 describes (decisions.md D31), but no others. `@playwright/test` itself is approved (decisions.md D10).

## 1. Acceptance tests

- [x] 1.1 [acceptance-red] Write every `A` test from tests.md: A01–A57 and A64–A70 as `src/app/auth.acceptance.test.tsx` in `src/app`, and A58–A63 as `e2e/auth.spec.ts` with `playwright.config.ts` as design.md › Playwright describes. Use the shared test helpers of 4.2, 5.2 and 9.2.

## 2. Setup

- [x] 2.1 [plain] Check that `web-api-client` is implemented and that `api/openapi.json` still contains the four auth endpoints and `GET /users/me` with the shapes in decisions.md › Facts. Stop and report if not. Verify with `npm run api:check` passing.
- [x] 2.2 [plain] Add `@playwright/test` as a dev dependency and `npm run e2e` (`playwright test`). Cover `e2e/**` and `playwright.config.ts` with `tsc -b` through a referenced `tsconfig.e2e.json` that has DOM types, and with ESLint. Give that config `"files": []` next to `include`, so `tsc -b` passes while the E2E files don't exist yet. Add both paths to `files` of the `typecheck` and `build` steps in `.prism/prism.yml`. Ignore Playwright's report and result folders in git, ESLint and Prettier. No gate runs the suite. Verify with `npx playwright --version`, `npm run typecheck` and `npm run lint`.

## 3. Request code with a fetch function

- [x] 3.1 [scaffold] Add `src/core/api/requests.ts` with the types of design.md › Request code takes a fetch function and `createRequests` as a stub. Leave `httpClient.ts` unchanged. Verify with `npm run typecheck`.
- [x] 3.2 [red] Write C16 from tests.md as `src/core/api/requests.test.ts` in `src/core/api`.
- [x] 3.3 [green] Move the request code from `httpClient.ts` to `requests.ts` without changing its behavior, and build `requestJson` and `requestVoid` with `createRequests((url, init) => fetch(url, init))` for now, so the global `fetch` is looked up on every call and MSW can replace it. `httpClient.ts` keeps its exports. Verify with the tests of 3.2 and all existing tests in `src/core/api` passing.

## 4. Auth calls

- [x] 4.1 [scaffold] Add `src/core/auth/authApi.ts` with `Credentials`, `SessionUser`, `StartedSession` and stubs for `logIn`, `register`, `refresh` and `logOut`. Verify with `npm run typecheck`.
- [x] 4.2 [red] Write C13 and C14 from tests.md as `src/core/auth/authApi.test.ts` in `src/core/auth`. Put the MSW auth handlers and DTO fixtures that the later groups share in `src/core/auth/testing/authHandlers.ts`.
- [x] 4.3 [green] Implement the four calls as design.md › Auth calls describes, with the `COOKIE` transport and `keepalive`. Verify with the tests of 4.2 passing.

## 5. Tabs

- [x] 5.1 [scaffold] Add `src/core/auth/authTabs.ts` with `AuthMessage`, `AuthTabs` and a stub for `createBrowserAuthTabs`. Verify with `npm run typecheck`.
- [x] 5.2 [red] Write C17–C21 from tests.md as `src/core/auth/authTabs.test.ts`, with the shared in-memory version in `src/core/auth/testing/createInMemoryAuthTabs.ts`.
- [x] 5.3 [green] Implement the browser version with the Web Lock, the `BroadcastChannel`, message validation and the fallback without `navigator.locks`, as design.md › Tabs describes. Verify with the tests of 5.2 passing.

## 6. Session

- [x] 6.1 [scaffold] Add `src/core/auth/createSession.ts` (`SessionState`, `Session`, `createSession`, `SHARED_RESULT_WAIT_MS`) and `src/core/auth/currentSession.ts` (`installSession`, `fetchWithAuth`) with stub bodies. Verify with `npm run typecheck`.
- [x] 6.2 [red] Write C15, C22–C52, C63–C66, C70 and C75 from tests.md as `src/core/auth/createSession.test.ts` in `src/core/auth`. Split it by topic (`createSession.refresh.test.ts`, `createSession.tabs.test.ts`) when it gets long.
- [x] 6.3 [green] Implement the state, `ensureSession`, `logIn`, `register`, `logOut`, `forgetExpiry` and the message table as design.md › Session and › Tabs describe. The access token never appears in the state, in storage or in a log. Verify with the tests of 6.2 that don't call `fetchWithAuth` passing.
- [x] 6.4 [green] Implement `fetchWithAuth`, the shared refresh in the order design.md lists, loading the email, and `installSession`. Switch `httpClient.ts` to `createRequests(fetchWithAuth)`. Verify with the tests of 6.2 and all existing tests in `src/core/api` passing.

## 7. Form failures

- [x] 7.1 [scaffold] Add stubs for `authFailureFrom` in `src/features/auth/api/authFailure.ts` and `createAuthActions` in `src/features/auth/api/createAuthActions.ts`, and export `createAuthActions` from `src/features/auth/index.ts`. Verify with `npm run typecheck`.
- [x] 7.2 [red] Write C09–C11 from tests.md as `authFailure.test.ts` and `createAuthActions.test.ts` in `src/features/auth/api`.
- [x] 7.3 [green] Implement the mapping table of design.md › Mapping failures to the forms. Verify with the tests of 7.2 passing.

## 8. Redirect target, page cache and toasts

- [x] 8.1 [scaffold] Add stubs for `safeRedirectPath` and `redirectParam` in `src/app/auth/redirectTarget.ts` and `reloadOnCacheRestore` in `src/app/auth/reloadOnCacheRestore.ts`, and `dismiss` in `ToastApi` with a stub in `ToastProvider`. Verify with `npm run typecheck`.
- [x] 8.2 [red] Write C01–C08 from tests.md as `redirectTarget.test.ts` and `reloadOnCacheRestore.test.ts` in `src/app/auth`, and C73 in `src/core/ui/Toast.test.tsx`.
- [x] 8.3 [green] Implement the three functions and `dismiss` as design.md › Routes and wiring describes. Verify with the tests of 8.2 passing.

## 9. Routes, guard and app wiring

- [x] 9.1 [scaffold] Add `session` to `RouterContext` and `createAppRouter`, stubs for `connectSession` in `src/app/auth/connectSession.ts` and `useCloseToastsOnSessionEnd` in `src/app/auth/useCloseToastsOnSessionEnd.ts` (not called yet), the optional `account` prop on `AppShell`, and `/login` and `/register` route files with stub components, and regenerate `routeTree.gen.ts`. Keep `App.tsx` compiling. Verify with `npm run typecheck`: the only errors left are in `src/app/testing/renderAppAt.tsx` and its callers, which 9.2 updates.
- [x] 9.2 [red] Write C12, C53–C62, C67–C69, C71, C72 and C74 from tests.md as `src/app/auth/connectSession.test.tsx`, `src/app/authRoutes.test.tsx` and `src/app/App.test.tsx`. Update `renderAppAt` and `renderRouteTreeAt` as design.md › Tests describes, and give the existing route tests that open `/` a signed-in session.
- [x] 9.3 [green] Add the guard to `_authenticated`, `SignedInShell` with the sidebar account and `key={sessionId}`, and the `/login` and `/register` routes with their redirect handling, links and expired banner. Verify with the tests of 9.2 that cover routes passing.
- [x] 9.4 [green] Implement `connectSession` and `useCloseToastsOnSessionEnd`, call the hook in the root route, and wire session, router, query cache and `reloadOnCacheRestore` in `App.tsx`. Verify with the tests of 9.2 and `npx vitest run src/app` passing.
- [x] 9.5 [acceptance-green] Activate the acceptance bundle and make its route tests pass. Verify with `npx vitest run src/app` passing, and for `e2e/` with `npm run typecheck`, `npm run lint` and `npx playwright test --list` showing A58–A63. Verify that `API_PROXY_TARGET=https://example.com npx playwright test --list` fails with a clear message. Don't run the E2E suite here.

## 10. Docs and skills

- [x] 10.1 [plain] Update AGENTS.md: shared refresh across tabs and the delivered refresh cookie in Authentication, the cookie entry removed from Open Items, `npm run e2e` in Commands, and the local limits for Safari, LAN addresses and two local ports in one browser profile. Verify by reading the diff against decisions.md D10, D11, D15 and D21.
- [ ] 10.2 [plain] Update the `react-security`, `react-data-layer` and `react-routing` skills as design.md › Docs and skills lists, and the facts in `.claude/tdd/project.md` that changed (`renderAppAt` with a session, in-memory tabs, Playwright set up, MSW 3's `onUnhandledFrame`). Verify that no skill example contradicts the code.

## 11. Adversarial pass

- [x] 11.1 [adversary] Run mutation testing and a white-box pass over `src/core/auth`, `src/core/api/requests.ts`, `src/app/auth` and `src/features/auth/api`. Focus on refresh and logout races, tabs that miss messages, requests that cross a session change, and redirect values. Verify that every confirmed bug is fixed with a test.

## 12. Integration

- [x] 12.1 [plain] Run `openspec validate web-auth-connect --strict`, `npm run lint`, `npm run typecheck`, `npm run duplication`, `npm test`, `npm run api:check` and `npm run build`. Verify all pass.
- [ ] 12.2 [plain] Ask the user to start the local backend and to allow an E2E run. Then run `npx playwright install chromium` if needed and `npm run e2e`. Verify A58–A63 pass. If the user doesn't want a run now, leave this task open and say so.

## Workflow follow-up

- `web-boards-connect` has to decide how search text survives the router's search parser (decisions.md D34).
- Archive `web-api-client` before this change.
- Archive this change after review.
