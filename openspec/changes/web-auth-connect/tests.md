# Test plan: web-auth-connect

Sources are shortened: `web-session` and `web-app-shell` are the delta specs of this change, "design" is design.md, "D7" is a decision in decisions.md. The whole change is test-first (D1). Docs, dependencies and configuration are `[plain]` and have no tests here.

## Shared setup

These rules apply to every test below, unless the test says otherwise.

- **Levels:** `route`, `unit`, as in project.md. `module` means a `*.test.ts` file in the `node` project next to the module, with MSW. `e2e` means Playwright (design › Playwright). No gate runs `e2e`.
- **Auth handlers** (`src/core/auth/testing/authHandlers.ts`): one fake backend per test. It records every request in order (path, method, parsed body, `Authorization`, content type, start and end), lets a test hold a response open, and lets it queue different answers per endpoint. Bodies follow `api/openapi.json`, errors are complete problem bodies (`aProblem`). Tokens are opaque strings such as `access-1`, not JWTs.
- **MSW:** MSW 3 is installed. The existing tests use `server.listen({ onUnhandledFrame: 'error' })`. An undeclared request must fail the test.
- **Signed in:** refresh answers 200 with `access-1`, `GET /users/me` answers `ann@example.com`, and the test waits until the sidebar shows that email. Request counts start after that, unless the test is about page load.
- **Signed out:** refresh answers 401 `INVALID_REFRESH_TOKEN`.
- **Rejected refresh** always means 401 with code `INVALID_REFRESH_TOKEN`.
- **Probe:** a protected request to `/boards`, so it can't be confused with the email request to `/users/me`. In a route test it is `requestJson('GET', '/boards', z.unknown())`, sent from the tab rendered last. From an earlier tab, use the `fetchWithAuth` of the `session` that `renderAppAt` returns.
- **Two tabs:** two `renderAppAt` calls with tabs from one `createInMemoryAuthTabs()`. Scope queries to each render's `container`. "Raw tab" is an `openTab()` the test drives itself, without a session.
- **Reload:** unmount, dispose the session, then call `renderAppAt` again at the current URL with a fresh session. The fake backend keeps its state.
- **Log in shows** means the form "Log in to Cardigan" is there and the navigation "Main" is not. **App shell shows** is the reverse.
- **URL** means `router.state.location`: path, query string and hash. `/?q=bug#top` is the protected target that isn't the board list. `/boards/1` has no page yet, so only its URL is checked.
- Existing tests that open `/` (`routes.test.tsx`, `App.test.tsx`) need a signed-in session from now on. Their assertions stay.

## Coverage

| Spec > Requirement > Scenario | Tests |
|---|---|
| `web-app-shell` > Failed requests are not retried automatically > Load fails | A20 |
| `web-app-shell` > Failed requests are not retried automatically > Change made offline | A54 |
| `web-session` > Log in and register start a session > Log in | A01 |
| `web-session` > Log in and register start a session > Register | A02 |
| `web-session` > Log in and register start a session > Wrong password | A03 |
| `web-session` > Log in and register start a session (both ask for `COOKIE`, a failure starts no session) | C13, C41 |
| `web-session` > Auth failures reach the form > Used email | A04 |
| `web-session` > Auth failures reach the form > Rate limit | A05 |
| `web-session` > Auth failures reach the form > Conflict on another field | A06 |
| `web-session` > Auth failures reach the form > Response doesn't match the contract | A07 |
| `web-session` > Auth failures reach the form (all failures) | C09, C10, C11, C12 |
| `web-session` > No tokens in browser storage > Storage after log in | A08, A59 |
| `web-session` > The session is restored on page load > Reload while signed in | A09, A58 |
| `web-session` > The session is restored on page load > First visit | A10 |
| `web-session` > The session is restored on page load (one refresh request) | C22 |
| `web-session` > Blank page while the session is checked > Slow refresh | A11 |
| `web-session` > Temporary failure on page load > Backend down | A12 |
| `web-session` > Temporary failure on page load > Next request refreshes first | A13 |
| `web-session` > Temporary failure on page load > Log in page while the backend is down | A14 |
| `web-session` > Temporary failure on page load (any other reason) | C23, C25, C26, C27, C53 |
| `web-session` > Refresh and retry after a 401 > Expired access token | A15, A62 |
| `web-session` > Refresh and retry after a 401 > Several requests at once | A16 |
| `web-session` > Refresh and retry after a 401 > Body is sent again | A17 |
| `web-session` > Refresh and retry after a 401 > Late 401 with an old token | A18 |
| `web-session` > Refresh and retry after a 401 > Late 401 during a newer refresh | A64 |
| `web-session` > Refresh and retry after a 401 > Newer refresh runs in another tab | A65 |
| `web-session` > Refresh and retry after a 401 > Expiry time passed | A19 |
| `web-session` > Refresh and retry after a 401 > Other errors | A20 |
| `web-session` > Refresh and retry after a 401 (any 401, every expiry) | C31, C32, C52 |
| `web-session` > Refresh and retry after a 401 (same token text after a refresh) | C78 |
| `web-session` > Log out (other messages during its wait) | C79 |
| `web-session` > Refresh and retry after a 401 (a late 401 waits for a refresh in any tab, D25) | C63, C64, C65 |
| `web-session` > The session ends when it can't be kept > Refresh rejected | A21 |
| `web-session` > The session ends when it can't be kept > Refreshed before sending | A66, C25 |
| `web-session` > The session ends when it can't be kept > Retry answers 401 | A22 |
| `web-session` > The session ends when it can't be kept (in every open tab) | A56, C38 |
| `web-session` > A 401 for a replaced token keeps the session > Token replaced during the retry | C77 |
| `web-session` > Other refresh failures keep the session > Server error on refresh | A23 |
| `web-session` > Other refresh failures keep the session > 401 that isn't from the backend | A24 |
| `web-session` > Other refresh failures keep the session > Recovery | A25 |
| `web-session` > Other refresh failures keep the session (kind and status) | C24 |
| `web-session` > Cancelling and timeouts with a refresh > One of two requests is cancelled | A26 |
| `web-session` > Cancelling and timeouts with a refresh > Refresh hangs | A27 |
| `web-session` > Cancelling and timeouts with a refresh > Retry hangs | C70 |
| `web-session` > Cancelling and timeouts with a refresh > Cancelled during the retry | C70 |
| `web-session` > Cancelling and timeouts with a refresh (the refresh goes on) | C28 |
| `web-session` > Tabs share one refresh > Two tabs get a 401 | A28 |
| `web-session` > Tabs share one refresh > Two tabs load together | A29, A60 |
| `web-session` > Tabs share one refresh > Refreshing tab closes | A30 |
| `web-session` > Tabs share one refresh > Shared refresh fails | A31 |
| `web-session` > Tabs share one refresh (every waiting tab) | C17, C19, C34, C35, C36, C37, C39 |
| `web-session` > Auth requests never overlap > Log out during a refresh | A32 |
| `web-session` > Auth requests never overlap > Log in during another tab's refresh | A33 |
| `web-session` > Auth requests never overlap (all four requests) | C17, C18, C21, C42 |
| `web-session` > Log out > Log out | A34 |
| `web-session` > Log out > Backend unreachable | A35 |
| `web-session` > Log out > Reload after a failed logout | A36 |
| `web-session` > Log out (one logout request) | C43 |
| `web-session` > Log out (not sent after a newer log in) | C75 |
| `web-session` > Nothing of an ended session stays > Next user | A37 |
| `web-session` > Nothing of an ended session stays > Request from the old session | A38 |
| `web-session` > Nothing of an ended session stays > Other user on the same page | C72 |
| `web-session` > An open toast closes with the session > Open toast | C73, C74 |
| `web-design-system` > Toast behavior > Session ends | C73, C74 |
| `web-session` > Nothing of an ended session stays (late responses) | C29, C30, C40, C50, C55 |
| `web-session` > Session changes reach every tab > Log out in another tab | A39, A61 |
| `web-session` > Session changes reach every tab > Log in in another tab | A40, A61 |
| `web-session` > Session changes reach every tab > Different user | A41 |
| `web-session` > A log in wins over a log out at the same time > Messages cross | C76 |
| `web-session` > Log in elsewhere while the user is unknown > User not known yet | A67, C44 |
| `web-session` > Session changes reach every tab > Unknown URL | A68 |
| `web-session` > Session changes reach every tab > Signed in on an unknown URL | A70, C68 |
| `web-session` > Session changes reach every tab > Register in another tab | C69 |
| `web-session` > Session changes reach every tab > Same user | A53 |
| `web-session` > Log in elsewhere while the user is unknown (on a form) | C53 |
| `web-session` > Pages that need a session > Protected page while signed out | A42, C06 |
| `web-session` > Pages that need a session > Board list while signed out | A10 |
| `web-session` > Pages that need a session > Session expires on a page | A21 |
| `web-session` > Pages that need a session (unknown URL) | A55 |
| `web-app-shell` > Unknown URLs show a blank page > Unknown path | A55 |
| `web-app-shell` > Loading and failed pages show a blank main area | existing tests in `routes.test.tsx`, A11 |
| `web-session` > Landing page after log in and register > Back to the requested page | A43 |
| `web-session` > Landing page after log in and register > Register instead | A44 |
| `web-session` > Landing page after log in and register > After an explicit logout | A45 |
| `web-session` > Landing page after log in and register (links, back button, invalid value) | A43, C59, C60, C62 |
| `web-session` > Redirect stays inside the app > Other sites | A46, C02, C03 |
| `web-session` > Redirect stays inside the app > Auth pages | A47, C04 |
| `web-session` > Log in and register while signed in > Signed in on log in | A48 |
| `web-session` > Log in and register while signed in > Signed in with a redirect | A49 |
| `web-session` > Session expired banner lasts for one visit > Register and back | A50 |
| `web-session` > Session expired banner lasts for one visit > Form already open | A69, C67 |
| `web-session` > Session expired banner lasts for one visit (reload) | A51 |
| `web-session` > User's email > After log in | A52 |
| `web-session` > User's email > After a reload | A09 |
| `web-session` > User's email > Email fails to load | A57 |
| `web-session` > User's email (loaded again after another tab's refresh, D24) | C45, C66 |
| `web-session` > User's email (once, right user) | C49, C50 |
| `web-session` > Account in the sidebar > Log out from the sidebar | A34 |
| `web-session` > Account in the sidebar > Email and avatar | A52 |
| `web-session` > Restored pages are reloaded > Restored after a logout elsewhere | A63, C07, C71 |
| `web-session` > Restored pages are reloaded > Normal page load | C07, C71 |

## Acceptance tests

### A01: Log in starts a session with the token from the response
- Source: web-session > Log in and register start a session > Log in
- Level: route
- Arrange: signed out, at `/login`. Log in answers 200 with `access-9`.
- Act: fill in "Email" and "Password", press "Log in", wait for the app shell, then send the probe.
- Expect: exactly one log in request with `refreshTokenTransport` `COOKIE`. The URL is `/`, the app shell shows, and the probe carries `Authorization: Bearer access-9`.
- Must fail when: the token of the response isn't kept. The probe has no header or triggers a refresh.

### A02: Register signs in without a log in request
- Source: web-session > Log in and register start a session > Register
- Level: route
- Arrange: signed out, at `/register`. Register answers 201 with `access-9`.
- Act: fill in the three fields with a valid email and password, press "Create account", then send the probe.
- Expect: the app shell shows at `/`, no request went to `/auth/login`, and the probe carries `access-9`.
- Must fail when: register only creates the account and then logs in or opens the log in form.

### A03: A wrong password shows the form's state and sends no refresh
- Source: web-session > Log in and register start a session > Wrong password
- Level: route
- Arrange: signed out, at `/login`. Log in answers 401 `INVALID_CREDENTIALS`.
- Act: submit the form.
- Expect: an `alert` reads "Email or password is incorrect.", the URL is still `/login`, and no refresh was sent after the one of the page load.
- Must fail when: log in goes through `fetchWithAuth` and its 401 starts a refresh.

### A04: A used email shows under the email field
- Source: web-session > Auth failures reach the form > Used email
- Level: route
- Arrange: signed out, at `/register`. Register answers 409 `CONFLICT` with the field error `email`/`ALREADY_USED`.
- Act: submit a valid form.
- Expect: the "Email" field is described by "An account with this email already exists." and no `alert` shows.
- Must fail when: the 409 is mapped to the general failure.

### A05: A rate limit shows the wait
- Source: web-session > Auth failures reach the form > Rate limit
- Level: route
- Arrange: signed out, at `/login`. Log in answers 429 `RATE_LIMITED` with `Retry-After: 12`.
- Act: submit the form.
- Expect: an `alert` reads "Too many attempts. Try again in 12 seconds."
- Must fail when: `retryAfterSeconds` is lost between the `DataError` and the form.

### A06: A conflict on another field shows the general banner
- Source: web-session > Auth failures reach the form > Conflict on another field
- Level: route
- Arrange: signed out, at `/register`. Register answers 409 with no field errors.
- Act: submit a valid form.
- Expect: an `alert` reads "Couldn't reach Cardigan. Check your connection and try again." and the email field shows no error.
- Must fail when: every 409 on register counts as a used email.

### A07: A log in response without an access token signs nobody in
- Source: web-session > Auth failures reach the form > Response doesn't match the contract
- Level: route
- Arrange: signed out, at `/login`. Log in answers 200 with a valid user but no `accessToken`.
- Act: submit the form, then navigate to `/`.
- Expect: the general banner shows after the submit. After the navigation, log in shows and the app shell doesn't.
- Must fail when: the response isn't parsed, so the session starts with an undefined token.

### A08: Log in leaves no trace outside memory
- Source: web-session > No tokens in browser storage (requirement and Storage after log in)
- Level: route
- Arrange: signed out, at `/login`. Spies on all `console` methods. Log in answers with `access-9` and `ann@example.com`.
- Act: log in and wait for the app shell.
- Expect: `localStorage` and `document.cookie` are empty. No key or value in `sessionStorage`, no part of the URL and no console argument contains `access-9` or `ann@example.com`.
- Must fail when: the token, the email or a "logged in" flag is stored to survive a reload.

### A09: A reload restores the session, the page and the email
- Source: web-session > The session is restored on page load > Reload while signed in; User's email > After a reload
- Level: route
- Arrange: refresh answers 200 with `access-1`, `/users/me` answers `ann@example.com`.
- Act: open `/?q=bug#top`.
- Expect: the app shell shows and the sidebar shows `ann@example.com`. Exactly one refresh with the body `{ "refreshTokenTransport": "COOKIE" }` was sent, then exactly one `/users/me` request with `Bearer access-1`. The URL is still `/?q=bug#top`.
- Must fail when: going from unknown to signed in counts as a new user and sends the tab to `/`.

### A10: A first visit to the board list shows plain log in
- Source: web-session > The session is restored on page load > First visit; Pages that need a session > Board list while signed out
- Level: route
- Arrange: signed out.
- Act: open `/`.
- Expect: log in shows, the URL is `/login` without any query string, and there is no `status` and no `alert`.
- Must fail when: a rejected refresh on page load counts as an expired session, or `redirect=/` is added.

### A11: The page is blank until the session is known
- Source: web-session > Blank page while the session is checked > Slow refresh
- Level: route
- Arrange: hold the refresh response open.
- Act: open `/`, `/login` and `/register` (parameterized). Wait until the refresh request has arrived.
- Expect: no navigation "Main", no form and no text fields. After the refresh is released with 401 `INVALID_REFRESH_TOKEN`, the form shows.
- Must fail when: a route renders before `ensureSession` has finished.

### A12: A backend outage on page load keeps the user in the app
- Source: web-session > Temporary failure on page load > Backend down
- Level: route
- Arrange: refresh answers 503.
- Act: open `/`.
- Expect: the app shell shows with the "Log out" button and without an email, the URL is `/`, and no `alert` or `status` shows.
- Must fail when: any failed refresh signs the user out.

### A13: The next request refreshes before it is sent
- Source: web-session > Temporary failure on page load > Next request refreshes first
- Level: route
- Arrange: refresh answers 503, then 200 with `access-2`. Open `/` and wait for the app shell.
- Act: send the probe.
- Expect: the second refresh is sent and finished before the probe, the probe is sent once with `Bearer access-2`, and it succeeds.
- Must fail when: the probe goes out without a token first and only refreshes after its 401.

### A14: Log in and register show their form when the backend can't be reached
- Source: web-session > Temporary failure on page load > Log in page while the backend is down
- Level: route
- Arrange: refresh fails with a network error.
- Act: open `/login` and `/register` (parameterized).
- Expect: the page's form shows, with no `status` and no `alert`, and the URL doesn't change.
- Must fail when: "signed in without a token" sends the user from the form to the board list.

### A15: An expired token is refreshed and the request retried
- Source: web-session > Refresh and retry after a 401 > Expired access token
- Level: route
- Arrange: signed in. The probe answers 401 `UNAUTHENTICATED` for `access-1` and 200 for `access-2`. Refresh answers `access-2`.
- Act: send the probe.
- Expect: the probe was sent twice, with `access-1` and then `access-2`, with one refresh in between. The caller gets the 200 body.
- Must fail when: the retry reuses the old token.

### A16: Requests that fail together share one refresh
- Source: web-session > Refresh and retry after a 401 > Several requests at once
- Level: route
- Arrange: as A15, with three paths. Hold their 401s until all three requests have arrived.
- Act: start the three requests at once.
- Expect: one refresh. Each path was sent exactly twice, and all three calls succeed.
- Must fail when: each 401 starts its own refresh.

### A17: The retry carries the same body
- Source: web-session > Refresh and retry after a 401 > Body is sent again
- Level: route
- Arrange: signed in. `POST /boards` answers 401 for `access-1` and 201 for `access-2`.
- Act: call `requestVoid('POST', '/boards', { body: { name: 'Wörk 👍🏽' } })`.
- Expect: two requests with the same method, the same JSON body and the content type `application/json`.
- Must fail when: the retry is built from the URL only, or from a body that has already been read.

### A18: A late 401 with an old token doesn't refresh again
- Source: web-session > Refresh and retry after a 401 > Late 401 with an old token
- Level: route
- Arrange: signed in. Start a slow request with `access-1` and hold its 401 open. Send the probe, whose 401 replaces the token with `access-2`.
- Act: release the 401 of the slow request.
- Expect: the slow request is retried with `access-2` and succeeds. The total is still one refresh.
- Must fail when: every 401 starts a refresh, whichever token it was sent with.

### A19: The expiry time on the device clock is ignored
- Source: web-session > Refresh and retry after a 401 > Expiry time passed
- Level: route
- Arrange: signed out, at `/login`. The log in response has `accessTokenExpiresAt` one hour in the past. Log in.
- Act: send the probe.
- Expect: the probe is sent once with the token from log in, and no refresh is sent.
- Must fail when: the client refreshes or refuses to send because the timestamp has passed.

### A20: Other failures are neither refreshed nor repeated
- Source: web-session > Refresh and retry after a 401 > Other errors; web-app-shell > Failed requests are not retried automatically > Load fails
- Level: route
- Arrange: signed in. The probe answers 403, 404, 500 or a network error (parameterized).
- Act: load the probe with the returned `queryClient.fetchQuery`.
- Expect: the query fails, the probe was sent exactly once, and no refresh was sent.
- Must fail when: the retry covers every failed response, or the query client retries.

### A21: A rejected refresh opens log in with the banner and the page to return to
- Source: web-session > The session ends when it can't be kept > Refresh rejected; Pages that need a session > Session expires on a page
- Level: route
- Arrange: signed in at `/?q=bug#top`. The probe answers 401, the next refresh is rejected.
- Act: send the probe.
- Expect: the call fails with the kind `unauthorized`. Log in shows with a `status` "Your session has expired. Log in again to continue." The path is `/login` and its `redirect` is `/?q=bug#top`.
- Must fail when: the session ends without the reason `expired`, or the page's query string or hash is dropped.

### A22: A retry that answers 401 ends the session
- Source: web-session > The session ends when it can't be kept > Retry answers 401
- Level: route
- Arrange: signed in. The probe always answers 401. Refresh answers `access-2`.
- Act: send the probe.
- Expect: two probe requests, one refresh, the call fails with the kind `unauthorized`, and log in shows the session expired banner. No logout request is sent.
- Must fail when: the second 401 refreshes again (more than one refresh) or leaves the user on the page.

### A23: A server error on refresh fails the request and keeps the session
- Source: web-session > Other refresh failures keep the session > Server error on refresh
- Level: route
- Arrange: signed in at `/?q=bug#top`. The probe answers 401, the next refresh answers 503.
- Act: send the probe.
- Expect: the call fails with the kind `server` and status 503. The app shell still shows, the URL is unchanged, and the probe was sent once.
- Must fail when: the caller gets its own 401 instead of the refresh failure, or the user is signed out.

### A24: A 401 page from a proxy doesn't end the session
- Source: web-session > Other refresh failures keep the session > 401 that isn't from the backend
- Level: route
- Arrange: signed in. The probe answers 401, the next refresh answers 401 with an HTML body.
- Act: send the probe.
- Expect: the call fails with the kind `unauthorized`, and the app shell still shows with the email.
- Must fail when: the session ends on the status alone, without checking the code.

### A25: A later request recovers after a failed refresh
- Source: web-session > Other refresh failures keep the session > Recovery
- Level: route
- Arrange: signed in. The probe answers 401 for `access-1`. The next refresh fails with a network error, the one after answers `access-2`.
- Act: send the probe, wait for its failure, send the probe again.
- Expect: the first call fails with the kind `network`. The second sends a new refresh and succeeds.
- Must fail when: the failed refresh promise is kept and reused.

### A26: Cancelling one waiting request leaves the other alone
- Source: web-session > Cancelling and timeouts with a refresh > One of two requests is cancelled
- Level: route
- Arrange: signed in. Two requests answer 401, the first with a caller's signal. Hold the refresh open.
- Act: abort the first with an own reason object while the refresh is held. Then release the refresh with `access-2`.
- Expect: the first call rejects with that same reason object before the refresh is released, and isn't sent again. The second is retried with `access-2` and succeeds. One refresh was sent and it wasn't aborted.
- Must fail when: the caller's signal is passed to the shared refresh, or the first call waits until the refresh ends.

### A27: The timeout covers the refresh
- Source: web-session > Cancelling and timeouts with a refresh > Refresh hangs
- Level: route, fake timers from the moment the user is signed in
- Arrange: signed in. The probe answers 401 after 10 seconds, the refresh never answers.
- Act: send the probe and advance to 29,999 ms, then to 30,000 ms after its start.
- Expect: still pending at 29,999 ms. At 30,000 ms the call fails with the kind `timeout`, and the app shell still shows.
- Must fail when: the timer starts again for the refresh. The call is then pending until 40 seconds.

### A28: Two tabs with a 401 send one refresh
- Source: web-session > Tabs share one refresh > Two tabs get a 401
- Level: route, two tabs
- Arrange: both tabs signed in with `access-1`. The probe answers 401 for `access-1` and 200 for `access-2`. Hold both 401s until both requests have arrived.
- Act: send the probe in both tabs.
- Expect: one refresh. Each tab's probe is retried with `access-2` and gets 200.
- Must fail when: the second tab refreshes after it gets the lock. The total is then two.

### A29: Two tabs that load together send one refresh
- Source: web-session > Tabs share one refresh > Two tabs load together
- Level: route, two tabs
- Arrange: hold the refresh open.
- Act: render both tabs at `/`, then release the refresh with `access-1`.
- Expect: one refresh in total. Both tabs show the app shell and, in the end, the email.
- Must fail when: each tab restores the session on its own, or the waiting tab never loads the email.

### A30: A tab refreshes itself when the refreshing tab is gone
- Source: web-session > Tabs share one refresh > Refreshing tab closes
- Level: route, one tab and a raw tab
- Arrange: signed in. The raw tab holds the lock. The probe answers 401 for `access-1`.
- Act: send the probe, wait for its 401, then let the raw tab release the lock without a message.
- Expect: no refresh while the lock is held. Afterwards this tab sends one refresh and the probe succeeds with the new token.
- Must fail when: a waiting tab only ever waits for a message. The call never finishes.

### A31: A failed refresh counts for the waiting tab
- Source: web-session > Tabs share one refresh > Shared refresh fails
- Level: route, two tabs
- Arrange: both tabs signed in. The probe answers 401. Hold the refresh that the first tab starts.
- Act: send the probe in the first tab, then in the second. Release the refresh with 503.
- Expect: one refresh in total. The second tab's call fails with the kind `server` and status 503, and both tabs still show the app shell.
- Must fail when: only successful results are shared. The second tab then sends its own refresh.

### A32: Logging out during a refresh wins over its result
- Source: web-session > Auth requests never overlap > Log out during a refresh; D13
- Level: route
- Arrange: signed in. The probe answers 401. Hold the refresh open.
- Act: press "Log out", then release the refresh with 200, 503 or 401 `INVALID_REFRESH_TOKEN` (parameterized).
- Expect: log in shows before the refresh is released. The logout request starts after the refresh has finished. Afterwards log in still shows, without a `status` banner, and the probe isn't sent again.
- Must fail when: a late 200 stores its token and signs the user in again, or a late rejection turns the logout into an expired session.

### A33: Log in waits for another tab's refresh
- Source: web-session > Auth requests never overlap > Log in during another tab's refresh
- Level: route, one tab and a raw tab
- Arrange: signed out at `/login`. The raw tab then holds the lock, as a tab does during a refresh.
- Act: submit log in, then let the raw tab release the lock.
- Expect: while the lock is held, the button reads "Logging in…" and no log in request was sent. After that, one is sent and the app shell shows.
- Must fail when: log in doesn't take the lock.

### A34: Log out ends the session at once and tells the backend
- Source: web-session > Log out > Log out; Account in the sidebar > Log out from the sidebar
- Level: route
- Arrange: signed in at `/?q=bug#top`. Hold the logout response open.
- Act: press "Log out" in the sidebar once.
- Expect: no dialog. Log in shows while the logout is still unanswered, the URL is `/login` without a query string, and no `status` shows. One logout request with `refreshTokenTransport` `COOKIE` was sent.
- Must fail when: the app waits for the backend before it leaves the page, or keeps the page in `redirect`.

### A35: A failed logout changes nothing for the user
- Source: web-session > Log out > Backend unreachable
- Level: route
- Arrange: signed in. Logout fails with a network error or answers 500 (parameterized).
- Act: press "Log out" and wait for the failed response.
- Expect: log in shows with no `alert` and no `status`, exactly one logout request was sent, `localStorage` is empty, and there is no unhandled rejection.
- Must fail when: the failure is rethrown, shown, repeated or remembered.

### A36: A reload after a failed logout restores the session
- Source: web-session > Log out > Reload after a failed logout; D3
- Level: route
- Arrange: signed in. Logout fails with a network error. Press "Log out" and wait until the request has failed. Refresh answers 200.
- Act: reload at `/`.
- Expect: one refresh is sent and the app shell shows.
- Must fail when: a "logged out" flag blocks the refresh.

### A37: The next user sees nothing of the last one
- Source: web-session > Nothing of an ended session stays > Next user
- Level: route
- Arrange: Ann is signed in. Load a query with the returned `queryClient` whose response names Ann's board.
- Act: press "Log out", then log in as Bob.
- Expect: the sidebar shows Bob's email and not Ann's. The query cache holds no data for that key. Loading the same key again sends a request with Bob's token.
- Must fail when: logout only drops the token and keeps the cache.

### A38: A waiting request is never sent as another user
- Source: web-session > Nothing of an ended session stays > Request from the old session
- Level: route
- Arrange: Ann is signed in. The probe answers 401 and waits for a refresh that is held open.
- Act: press "Log out", submit log in as Bob, release the refresh, and wait until Bob is signed in.
- Expect: the probe's call fails with the kind `unauthorized`. The probe was sent once, and never with Bob's token. Bob stays signed in.
- Must fail when: the retry uses whatever token is current.

### A39: Log out reaches the other tab
- Source: web-session > Session changes reach every tab > Log out in another tab
- Level: route, two tabs
- Arrange: both tabs signed in, the second at `/?q=bug#top`.
- Act: press "Log out" in the first tab.
- Expect: the second tab shows log in, its URL is `/login` without a `redirect`, and it has no `status` banner. One logout request in total.
- Must fail when: the second tab treats the end as an expired session.

### A40: Log in reaches the other tab, which goes to its own page
- Source: web-session > Session changes reach every tab > Log in in another tab
- Level: route, two tabs
- Arrange: signed out. The first tab is at `/login`, the second at `/login` with `redirect` `/boards/1`.
- Act: log in in the first tab.
- Expect: the first tab opens `/`. The second tab's URL becomes `/boards/1`. One log in request in total, and no refresh after the page loads. A probe from the second tab carries the new token.
- Must fail when: tabs on the form ignore the message, or use the other tab's target.

### A41: A tab of another user switches to the new one
- Source: web-session > Session changes reach every tab > Different user
- Level: route, one tab and a raw tab
- Arrange: signed in as Ann at `/?q=bug#top` with a loaded query. The raw tab stands for the tab where Bob logs in, so Ann's tab sees no logout first.
- Act: the raw tab posts `signedIn` with Bob's token and user.
- Expect: the URL is `/`, the sidebar shows Bob's email, the query cache no longer holds Ann's data, and a probe carries Bob's token.
- Must fail when: only the token is replaced. The tab stays on Ann's page with Ann's data.

### A42: A protected page sends a signed-out user to log in with the full target
- Source: web-session > Pages that need a session > Protected page while signed out; design > Tests (`/` is the only protected page in this change)
- Level: route
- Arrange: signed out.
- Act: open `/?q=bug#top`.
- Expect: log in shows, the path is `/login`, and the `redirect` value is exactly `/?q=bug#top`.
- Must fail when: only the path is kept, so `redirect` is missing.

### A43: Log in returns to the requested page, and back doesn't lead to the form
- Source: web-session > Landing page after log in and register > Back to the requested page
- Level: route
- Arrange: signed out, at `/login` with `redirect` `/boards/1?q=bug#top`.
- Act: log in.
- Expect: the URL is `/boards/1?q=bug#top`, and the history has no entry for `/login` to go back to.
- Must fail when: the query string or hash is encoded into the path, or the navigation pushes instead of replacing.

### A44: The redirect survives the switch to register
- Source: web-session > Landing page after log in and register > Register instead
- Level: route
- Arrange: signed out, at `/login` with `redirect` `/boards/1`.
- Act: follow "Create one", then register.
- Expect: the form "Create your account" shows after the click. After registering, the URL is `/boards/1`.
- Must fail when: the link drops the search parameter. The app then opens `/`.

### A45: After an explicit logout, log in opens the board list
- Source: web-session > Landing page after log in and register > After an explicit logout
- Level: route
- Arrange: signed in at `/?q=bug#top`.
- Act: press "Log out", then log in.
- Expect: the URL is `/` without a query string or hash.
- Must fail when: the last page is remembered outside the URL.

### A46: A redirect to another site is ignored
- Source: web-session > Redirect stays inside the app > Other sites
- Level: route
- Arrange: signed out, at `/login` with the percent-encoded `redirect` `https://evil.example`, `//evil.example`, `/\evil.example`, `/<tab>/evil.example`, `/.//evil.example`, `//app.invalid/boards`, `javascript:alert(1)` or `boards/1` (parameterized).
- Act: log in.
- Expect: the URL is `/` and the app shell shows.
- Must fail when: the check is only `startsWith('/')` and not `startsWith('//')`.

### A47: A redirect to an auth page is ignored
- Source: web-session > Redirect stays inside the app > Auth pages
- Level: route
- Arrange: signed out, at `/login` with `redirect` `/login`, `/login/`, `/login?redirect=/login` or `/register` (parameterized).
- Act: log in.
- Expect: the URL is `/` and the app shell shows.
- Must fail when: the target is compared as a whole string, so `/login/` or a query string passes.

### A48: A signed-in user doesn't see the log in form
- Source: web-session > Log in and register while signed in > Signed in on log in
- Level: route
- Arrange: refresh answers 200. Watch the DOM for the form from the first render on.
- Act: open `/login`.
- Expect: the URL is `/`, the app shell shows, and the form never appeared.
- Must fail when: the redirect happens after the form has rendered.

### A49: A signed-in user on register goes to the redirect
- Source: web-session > Log in and register while signed in > Signed in with a redirect
- Level: route
- Arrange: refresh answers 200.
- Act: open `/register` with `redirect` `/boards/1`.
- Expect: the URL is `/boards/1` and no form shows.
- Must fail when: only `/login` has the check, or it always opens `/`.

### A50: The expired banner is gone after a visit to register
- Source: web-session > Session expired banner lasts for one visit > Register and back
- Level: route
- Arrange: an expired session as in A21, with the banner showing.
- Act: follow "Create one", then "Log in".
- Expect: the log in form shows without a `status`.
- Must fail when: the reason `expired` is never cleared.

### A51: A reload drops the expired banner
- Source: web-session > Session expired banner lasts for one visit; D13
- Level: route
- Arrange: an expired session as in A21, with the banner showing. Refresh is still rejected.
- Act: reload at the current URL.
- Expect: the log in form shows without a `status`, and `redirect` is still `/?q=bug#top`.
- Must fail when: the expiry is kept in the URL or in storage.

### A52: The sidebar shows the email from the log in response
- Source: web-session > User's email > After log in; Account in the sidebar
- Level: route
- Arrange: signed out, at `/login`. The response holds `ann@example.com`.
- Act: log in.
- Expect: the sidebar shows `ann@example.com`, the avatar text `A` and the "Log out" button. No request went to `/users/me`.
- Must fail when: the user of the response is ignored and loaded again.

### A53: A tab of the same user stays where it is
- Source: web-session > Session changes reach every tab > Same user
- Level: route, one tab and a raw tab
- Arrange: signed in as Ann at `/?q=bug#top`, with the email loaded and a loaded query.
- Act: the raw tab posts `signedIn` with Ann's user and `access-5`.
- Expect: the URL and the query data are unchanged. A probe carries `access-5`.
- Must fail when: every `signedIn` message counts as a new user.

### A54: A change made offline fails at once and isn't sent later
- Source: web-app-shell > Failed requests are not retried automatically > Change made offline
- Level: route
- Arrange: signed in. `POST /boards` fails with a network error. The browser reports offline.
- Act: run a mutation on the returned `queryClient` that calls `requestVoid('POST', '/boards')`. Then make the browser report online again and wait for pending work.
- Expect: the mutation fails with the kind `network` while still offline. `POST /boards` was sent exactly once in total, and no refresh was sent.
- Must fail when: the mutation is paused until the network returns, or a network error counts as a reason to refresh and retry.

### A55: An unknown URL stays blank for a signed-out user
- Source: web-session > Pages that need a session (last sentence)
- Level: route
- Arrange: signed out.
- Act: open `/does-not-exist`.
- Expect: the URL is unchanged, and neither the navigation "Main" nor a form shows.
- Must fail when: the guard sits on the root route.

### A56: An expired session shows the banner in every tab
- Source: web-session > The session ends when it can't be kept (in every open tab)
- Level: route, two tabs
- Arrange: both tabs signed in, the first at `/?q=bug#top`, the second at `/`. The probe answers 401, the next refresh is rejected.
- Act: send the probe in the second tab.
- Expect: the first tab shows log in with the `status` banner and `redirect` `/?q=bug#top`. One refresh in total.
- Must fail when: the expiry isn't passed on, or arrives as a plain logout.

### A57: A failed email request stays silent and is made again after a refresh
- Source: web-session > User's email > Email fails to load
- Level: route
- Arrange: refresh answers 200. `/users/me` answers 500, then 200 with `ann@example.com`.
- Act: open `/` and wait for the 500. Then send a probe that answers 401 for `access-1`.
- Expect: after the 500, the app shell shows without an email, `alert` or `status`, and no second `/users/me` request was sent. After the refresh there is a second one, and the sidebar shows the email.
- Must fail when: the email is requested only once per page load, or retried without a refresh.

### A58: Register, reload, log out and log in against the real backend
- Source: design > Playwright, first bullet; web-session > The session is restored on page load > Reload while signed in
- Level: e2e
- Arrange: a unique email.
- Act: register, reload, press "Log out", then log in with the same email and password.
- Expect: the sidebar shows the email after registering, after the reload and after the log in. After "Log out", the log in form shows.
- Must fail when: the proxy or the client loses the real cookie. The reload then shows log in.

### A59: The real cookie is protected and browser storage is empty
- Source: design > Playwright, second bullet; web-session > No tokens in browser storage; `api-auth-tokens` > Web uses a protected refresh cookie
- Level: e2e
- Arrange: a new user.
- Act: register. Read the context's cookies, `document.cookie`, `localStorage`, `sessionStorage` and the IndexedDB databases.
- Expect: `cardigan_refresh_token` is `HttpOnly`, `Secure` and `SameSite=Strict` with the path `/api/v1/auth`. `document.cookie` and `localStorage` are empty, there is no IndexedDB database, and `sessionStorage` holds no session data.
- Must fail when: the client asks for the `BODY` transport. The cookie is then missing.

### A60: Two real tabs reloaded together stay signed in
- Source: design > Playwright, third bullet; web-session > Tabs share one refresh > Two tabs load together
- Level: e2e
- Arrange: a new user with two pages in one browser context, both signed in.
- Act: route `**/api/v1/auth/refresh` for the whole context, count the requests and hold each one before it is sent. Reload both pages. When the first refresh is held and both documents have loaded, wait 500 ms, then let all held requests continue. Afterwards remove the route and reload the first page once more.
- Expect: exactly one refresh request was counted for the two reloads. Both pages show the app shell and the email, and the first one again after the last reload.
- Must fail when: the Web Lock or the `BroadcastChannel` doesn't work across real tabs. Two refreshes are then counted, and without the lock both carry the same cookie and revoke the session.

### A61: Log out and log in reach the other real tab
- Source: design > Playwright, fourth bullet; web-session > Session changes reach every tab
- Level: e2e
- Arrange: a new user with two pages in one browser context, both signed in.
- Act: press "Log out" in the first page. Then log in there.
- Expect: the second page shows the log in form after the logout, and the app shell with the email after the log in.
- Must fail when: the `BroadcastChannel` isn't opened in the built app.

### A62: A 401 is recovered with the real refresh endpoint
- Source: design > Playwright, fifth bullet; web-session > Refresh and retry after a 401 > Expired access token
- Level: e2e
- Arrange: a signed-in user. Intercept only the first `GET /users/me` after the reload and answer it with 401 `UNAUTHENTICATED`.
- Act: reload.
- Expect: two refresh requests answered 200, and the sidebar shows the email.
- Must fail when: the second refresh sends an outdated cookie or isn't sent.

### A63: The app reloads when it is restored from the page cache
- Source: web-session > Restored pages are reloaded > Restored after a logout elsewhere; D19
- Level: e2e. jsdom can't observe `location.reload()`, and Playwright turns the real back/forward cache off, so the restore is simulated.
- Arrange: a signed-in user. Set a marker on `window`, then clear the context's cookies, as after a logout elsewhere.
- Act: dispatch `new PageTransitionEvent('pageshow', { persisted: true })` on `window`.
- Expect: a new document loads without the marker, and the log in form shows.
- Must fail when: `App.tsx` never calls `reloadOnCacheRestore`.

### A64: A late 401 waits for a newer refresh in its own tab
- Source: web-session > Refresh and retry after a 401 > Late 401 during a newer refresh; D25
- Level: route
- Arrange: signed in with `access-1`. Start a slow request and hold its 401 open. Send the probe, whose 401 replaces the token with `access-2`. Send the probe again: it answers 401 for `access-2`, and the refresh that brings `access-3` is held open.
- Act: release the 401 of the slow request. Check that it isn't sent again while the refresh is held. Then release the refresh.
- Expect: the slow request was sent exactly twice, with `access-1` and then `access-3`, and succeeds. There were two refreshes in total, and the app shell still shows.
- Must fail when: the slow request sees that its token was replaced and retries at once with `access-2`. That answers 401 and ends a healthy session.

### A65: A late 401 waits for a newer refresh in another tab
- Source: web-session > Refresh and retry after a 401 > Newer refresh runs in another tab; D25
- Level: route, two tabs
- Arrange: both tabs signed in with `access-1`. The second tab starts a slow request and its 401 is held open. The second tab's probe replaces the token with `access-2` in both tabs. The first tab's probe answers 401 for `access-2`, and its refresh, which brings `access-3`, is held open.
- Act: release the 401 of the slow request. Check that it isn't sent again while the refresh is held. Then release the refresh.
- Expect: the slow request was sent exactly twice, with `access-1` and then `access-3`, and succeeds. Only the first tab's refresh was sent after the one that brought `access-2`. Both tabs show the app shell.
- Must fail when: the tab compares its tokens before it waits for the lock, so it only notices refreshes of its own.

### A66: A request that refreshed first ends the session on a 401
- Source: web-session > The session ends when it can't be kept > Refreshed before sending; D24
- Level: route
- Arrange: refresh answers 503, then 200 with `access-2`. `/users/me` answers 200. Open `/?q=bug#top` and wait for the app shell. The probe always answers 401.
- Act: send the probe.
- Expect: the probe was sent once, with `access-2`. One refresh was sent after the one of the page load. The call fails with the kind `unauthorized`, and log in shows the session expired banner. No logout request is sent.
- Must fail when: the request gets its normal refresh and retry on top of the refresh before it.

### A67: A tab that doesn't know its user switches to the new log in
- Source: web-session > Log in elsewhere while the user is unknown > User not known yet; D23
- Level: route, one tab and a raw tab
- Arrange: refresh answers 200, `/users/me` answers 500. Open `/?q=bug#top`, wait for the failed email request, and load a query with the returned `queryClient`.
- Act: the raw tab posts `signedIn` with Ann's token and user.
- Expect: the URL is `/`, the sidebar shows Ann's email, and the query cache no longer holds the loaded data.
- Must fail when: an unknown user is treated as the same user. Data of one user would then show in another user's session.

### A68: A log in elsewhere leaves the blank page of an unknown URL alone
- Source: web-session > Session changes reach every tab > Unknown URL; D24
- Level: route, one tab and a raw tab
- Arrange: signed out. Open `/does-not-exist`. In a second case the raw tab first posts `ended`, so the state is signed out instead of unknown (parameterized).
- Act: the raw tab posts `signedIn` with Ann's token and user.
- Expect: the URL is still `/does-not-exist`, and neither the navigation "Main" nor a form shows.
- Must fail when: every new `sessionId` outside the forms opens the board list, also when the tab wasn't signed in before.

### A69: An open log in form survives an expiry found by another tab
- Source: web-session > Session expired banner lasts for one visit > Form already open; D22
- Level: route, two tabs
- Arrange: refresh answers 503. Open the first tab at `/login` with `redirect` `/boards/1`, so it shows the form, and the second at `/`. In the first, type an email and a password. The next refresh is rejected.
- Act: send the probe in the second tab. Wait until the second tab shows log in with the banner. Then submit the form in the first tab.
- Expect: before the submit, the first tab's fields still hold the typed values, `redirect` is still `/boards/1`, and no `status` shows there. After the log in, its URL is `/boards/1`.
- Must fail when: every end of a session navigates to `/login`. The `redirect` is then lost and the banner appears on the open form.

### A70: A signed-in tab leaves an unknown URL when the user logs out elsewhere
- Source: web-session > Session changes reach every tab > Signed in on an unknown URL; D26
- Level: route, two tabs
- Arrange: both tabs signed in. Navigate the first with its returned `router` to `/does-not-exist`, so it shows the blank page.
- Act: press "Log out" in the second tab.
- Expect: the first tab shows log in. Its URL is `/login` without a `redirect`, and no `status` shows.
- Must fail when: the reaction to a session's end sits in the app shell or its guard. The blank page has neither, so it would stay.

## Component tests

### C01: Valid targets are returned with path, query string and hash
- Source: design > Routes and wiring (`safeRedirectPath`)
- Level: unit
- Unit under test: `safeRedirectPath`
- Technique: equivalence class
- Arrange: none
- Act: call it with `/`, `/?q=bug#top`, `/boards/1?q=a%20b&label=x#top`, `/boards/../labels`, `/boards/ü`, `/login-help`, `/login/help` and `/boards/1?next=//evil.example`.
- Expect: each resolved value: unchanged, except `/labels` for the fourth and `/boards/%C3%BC` for the fifth.
- Must fail when: the auth page check uses `startsWith('/login')`, or `//` is refused anywhere in the string.

### C02: Values that can't be resolved give the board list instead of an error
- Source: design > Routes and wiring (`safeRedirectPath`: otherwise `/`)
- Level: unit
- Unit under test: `safeRedirectPath`
- Technique: break vector: malformed URL
- Arrange: none
- Act: call it with `//`, `/\`, `//[` and `''`.
- Expect: `/` for each, nothing is thrown.
- Must fail when: `new URL` throws out of the function. The log in route then breaks.

### C03: Tricks the browser's URL rules turn into another origin are refused
- Source: web-session > Redirect stays inside the app; D24; design > Routes and wiring (`safeRedirectPath`)
- Level: unit
- Unit under test: `safeRedirectPath`
- Technique: break vector: control characters and slashes
- Arrange: none
- Act: call it with `/` + line feed + `/evil.example`, `/` + carriage return + `/evil.example`, `///evil.example`, `/\/evil.example`, `/boards/..//evil.example`, `//app.invalid/boards`, `//user@app.invalid/boards`, a space + `//evil.example` and a space + `/boards/1`.
- Expect: `/` for each.
- Must fail when: only the tab is stripped, the resolved path isn't checked for `//`, or only the origin is compared, so the placeholder host `app.invalid` passes.

### C04: Auth pages are refused after the path is resolved
- Source: design > Routes and wiring (`safeRedirectPath`: the path without trailing slashes)
- Level: unit
- Unit under test: `safeRedirectPath`
- Technique: equivalence class
- Arrange: none
- Act: call it with `/./login`, `/boards/../register`, `/login//` and `/register?x=1#y`.
- Expect: `/` for each.
- Must fail when: the comparison uses the raw value, or removes only one trailing slash.

### C05: Values that aren't strings give the board list
- Source: design > Routes and wiring (`safeRedirectPath(value: unknown)`)
- Level: unit
- Unit under test: `safeRedirectPath`
- Technique: break vector: wrong type
- Arrange: none
- Act: call it with `undefined`, `null`, `1`, `true`, `['/boards/1']` and `{}`.
- Expect: `/` for each.
- Must fail when: the value is converted to a string first, so the array passes as `/boards/1`.

### C06: The redirect parameter is left out where it has no use
- Source: design > Routes and wiring (`redirectParam`); D18
- Level: unit
- Unit under test: `redirectParam`
- Technique: decision table
- Arrange: none
- Act: call it with `/`, `/login`, `/register?redirect=%2Fboards%2F1`, `//evil.example`, `/?q=bug`, `/#top` and `/boards/1?q=bug#top`.
- Expect: `undefined` for the first four, the same string for the last three.
- Must fail when: only the path is compared with `/`, so `/?q=bug` is dropped.

### C07: Only a page from the cache is reloaded
- Source: design > Routes and wiring (`reloadOnCacheRestore`); web-session > Restored pages are reloaded
- Level: unit
- Unit under test: `reloadOnCacheRestore`
- Technique: decision table
- Arrange: an `EventTarget` and a `reload` spy.
- Act: dispatch `pageshow` with `persisted` `false`, then with `true`.
- Expect: no call after the first event, one after the second.
- Must fail when: `persisted` isn't checked. Every normal page load would then reload forever.

### C08: The cache listener can be stopped
- Source: design > Routes and wiring (`reloadOnCacheRestore` returns the function that stops it)
- Level: unit
- Unit under test: `reloadOnCacheRestore`
- Technique: state transition
- Arrange: as C07, then call the returned function.
- Act: dispatch `pageshow` with `persisted` `true`.
- Expect: `reload` isn't called.
- Must fail when: the returned function removes a different listener.

### C09: Each API failure becomes the right form failure
- Source: design > Mapping failures to the forms; web-session > Auth failures reach the form
- Level: unit
- Unit under test: `authFailureFrom`
- Technique: decision table over the error and the request
- Arrange: `DataError`s
- Act: map each row.
- Expect:
  - 401 `INVALID_CREDENTIALS`: `logIn` → `invalidCredentials`, `register` → `other`.
  - 401 `UNAUTHENTICATED` on `logIn`, and 400 `INVALID_CREDENTIALS` on `logIn` → `other`.
  - 409 with `email`/`ALREADY_USED`: `register` → `emailUsed`, `logIn` → `other`. With a second field error before it, `register` → `emailUsed`.
  - 409 with `name`/`ALREADY_USED` or `email`/`TOO_LONG` on `register` → `other`.
  - 429 with a wait of 12 on both requests → `rateLimited` with `retryAfterSeconds` 12.
  - 400 `VALIDATION_FAILED` with two field errors on both requests → `invalidFields` with both, in order.
  - 400 `MALFORMED_REQUEST`, 503, `network`, `timeout` and `serialization` → `other`.
- Must fail when: a row ignores the request, the code or the field, for example any 401 on log in shown as wrong credentials.

### C10: Anything that isn't a `DataError` is a general failure
- Source: design > Mapping failures to the forms (last row)
- Level: unit
- Unit under test: `authFailureFrom`
- Technique: break vector: unexpected error value
- Arrange: none
- Act: map `new Error('x')`, `undefined`, `'text'` and a plain object `{ status: 401, code: 'INVALID_CREDENTIALS' }`.
- Expect: `other` for each, nothing is thrown.
- Must fail when: the function reads fields without checking the type.

### C11: The auth actions return results and never reject
- Source: design > Mapping failures to the forms (`createAuthActions`, "`AuthResult` never rejects")
- Level: unit
- Unit under test: `createAuthActions`
- Technique: decision table: `logIn`/`register`, resolves/rejects
- Arrange: a hand-written session object whose functions record their argument and resolve, or reject with 401 `INVALID_CREDENTIALS`.
- Act: call both actions with `Ann@Example.com` and `" pass word "`.
- Expect: the session function of the same name gets exactly those values. Success gives `{ ok: true }`. The rejection gives `{ ok: false }` with `invalidCredentials` for `logIn` and `other` for `register`.
- Must fail when: `register` is wired to `logIn` or maps its errors as a log in.

### C12: A rate limit without a usable wait shows the general banner
- Source: main spec `web-auth` > Rate limited > No usable Retry-After
- Level: route
- Unit under test: `createAuthActions` with the register route
- Technique: boundary
- Arrange: signed out, at `/register`. Register answers 429 without `Retry-After`, or with `0` (parameterized).
- Act: submit a valid form.
- Expect: an `alert` reads "Couldn't reach Cardigan. Check your connection and try again."
- Must fail when: the missing wait is turned into a number, so the banner reads "0 seconds" or "NaN".

### C13: Each auth call sends the documented request
- Source: design > Auth calls; web-session > Log in and register start a session
- Level: module
- Unit under test: `authApi.logIn`, `register`, `refresh`, `logOut`
- Technique: decision table over the four calls
- Arrange: handlers for the four paths. Spy on the global `fetch` and let it through.
- Act: make each call. Use the email `Ann@Example.com` and the password `" pässwörd👍🏽 "`.
- Expect: `POST` to `/auth/login`, `/auth/register`, `/auth/refresh` and `/auth/logout`. Log in and register send exactly `email`, `password` and `refreshTokenTransport` `COOKIE`. Refresh and logout send exactly `refreshTokenTransport` `COOKIE`. Every fetch has `keepalive` `true`, and its credentials mode is unset or `same-origin`.
- Must fail when: logout forgets the transport (the backend answers 400), the password is trimmed, or `keepalive` is missing.

### C14: Responses are reduced to the token and the user
- Source: design > Auth calls (`StartedSession`, `refresh` resolves with the access token, `accessTokenExpiresAt` is not kept)
- Level: module
- Unit under test: `authApi.logIn`, `register`, `refresh`
- Technique: equivalence class
- Arrange: log in answers 200 and register 201 with a full `AuthSessionDto`, refresh answers 200 with `AuthTokensDto`.
- Act: make each call.
- Expect: log in and register resolve with exactly `{ accessToken, user: { id, email } }`, refresh with the token string.
- Must fail when: the whole DTO is passed on, including the expiry or a refresh token.

### C15: Auth calls carry no token and never refresh
- Source: design > Auth calls ("plain requests, no token, never refreshes")
- Level: module
- Unit under test: `authApi.refresh`, with an installed signed-in session
- Technique: break vector: recursion
- Arrange: install a signed-in session. Refresh answers 401 `INVALID_REFRESH_TOKEN`.
- Act: call `authApi.refresh()`.
- Expect: it rejects with a `DataError` of kind `unauthorized` and code `INVALID_REFRESH_TOKEN`. One request was sent, without an `Authorization` header.
- Must fail when: the auth calls use `requestJson` from `httpClient`. The refresh then waits for itself.

### C16: A `DataError` from the fetch function reaches the caller unchanged
- Source: design > Request code takes a fetch function
- Level: module
- Unit under test: `createRequests`
- Technique: every way a collaborator can fail
- Arrange: a fetch function that rejects with a `DataError` of kind `server` and status 503.
- Act: call `requestJson` and `requestVoid` of the result.
- Expect: both reject with that same object.
- Must fail when: every rejection of the fetch function is wrapped as `network`.

### C17: Tasks run one at a time across tabs, in order
- Source: design > Tabs (`runExclusive`)
- Level: module
- Unit under test: `runExclusive` of `createBrowserAuthTabs()` and of `createInMemoryAuthTabs()` (the same cases for both)
- Technique: state transition
- Arrange: two tabs. The first starts a task that is held open.
- Act: ask for a task in the second tab, then for another one in the first. Release the held task.
- Expect: the first task got `waited` `false`, the other two `true`. No two tasks ran at the same time, they ran in the order they were asked for, and each call resolves with its task's value. A task asked for after all have finished gets `waited` `false` again.
- Must fail when: the lock is per tab, or `waited` is always `false`.

### C18: A failed task frees the lock
- Source: design > Tabs (`runExclusive`)
- Level: module
- Unit under test: as C17, both versions
- Technique: every way a collaborator can fail
- Arrange: a task that rejects with a known error.
- Act: run it in one tab, then run another task in the second tab.
- Expect: the first call rejects with that same error, the second task runs.
- Must fail when: the in-tab queue chains on a rejected promise and stops for good.

### C19: A message reaches every other tab but not the sender
- Source: design > Tabs (`post`, `subscribe`)
- Level: module
- Unit under test: as C17, both versions, with three tabs
- Technique: equivalence class over the four message types
- Arrange: every tab subscribes. The third then unsubscribes.
- Act: the first tab posts one message of each type, including `refreshed` with `user` `null` and `refreshFailed` without a status.
- Expect: the second tab gets all four, unchanged and in order. The first and the third get none.
- Must fail when: the sender hears itself, or the message check refuses `user: null` or a missing status.

### C20: Unknown messages are ignored
- Source: design > Tabs (checked with a Zod schema, unknown ones are ignored)
- Level: module
- Unit under test: `createBrowserAuthTabs().subscribe`
- Technique: break vector: malformed data from outside
- Arrange: a subscribed tab, and a plain `BroadcastChannel('cardigan-auth')`.
- Act: post `null`, `'ended'`, `{ type: 'newType' }`, `{ type: 'refreshed', user: null }` and `{ type: 'ended', reason: 'other' }`, then a valid `ended` message.
- Expect: the listener is called once, with the valid message, and nothing is thrown.
- Must fail when: messages are cast instead of parsed. A tab would then store an undefined token.

### C21: Without Web Locks, tasks still don't overlap inside the tab
- Source: design > Tabs (fallback without `navigator.locks`)
- Level: module
- Unit under test: `createBrowserAuthTabs().runExclusive`
- Technique: break vector: missing browser API
- Arrange: `navigator` without `locks`. One tab.
- Act: start a held task, ask for a second and a third, then let the first reject.
- Expect: the second starts only after the first has ended, the third after the second. `waited` is `false` for the first and `true` for the others.
- Must fail when: the fallback runs tasks directly, or throws because `locks` is undefined.

### C22: The session is restored once, whoever asks
- Source: design > Session (`ensureSession`: "once per page load", "Later calls return the current state")
- Level: module
- Unit under test: `Session.ensureSession`
- Technique: state transition
- Arrange: refresh answers 200, 503 or a rejection (parameterized).
- Act: call it twice at the same time, then once more after it has finished. For the 200 case also call it after `logOut()`.
- Expect: one refresh in total. All calls resolve with the current state and never with `unknown`. After `logOut()` it is `signedOut` with the reason `none`.
- Must fail when: every navigation through the guard sends a refresh, or a call after logout signs the user back in.

### C23: Only the exact rejection signs the user out on page load
- Source: design > Session (`ensureSession`, shared refresh step 6); web-session > Temporary failure on page load
- Level: module
- Unit under test: `Session.ensureSession`
- Technique: decision table
- Arrange: refresh answers as listed.
- Act: call `ensureSession()`.
- Expect: 401 `INVALID_REFRESH_TOKEN` → `{ status: 'signedOut', reason: 'none' }`. 401 `UNAUTHENTICATED`, 401 `invalid_refresh_token` (lower case), 403 `INVALID_REFRESH_TOKEN`, 400, 429, 500, a network error, and 200 without `accessToken` → signed in with `hasToken` `false` and `email` `null`. It never rejects.
- Must fail when: the check looks only at the status or only at the code, or ignores case.

### C24: A failure without a status keeps its own kind
- Source: web-session > Other refresh failures keep the session
- Level: module
- Unit under test: `Session.fetchWithAuth`
- Technique: every way a collaborator can fail
- Arrange: signed in. The probe answers 401. The refresh answers 200 with a body that doesn't match the contract.
- Act: send the probe.
- Expect: it rejects with a `DataError` of kind `serialization`. The state is still signed in with the same `sessionId`.
- Must fail when: every failed refresh is reported as `server` or `unauthorized`.

### C25: A request that refreshed first doesn't refresh a second time
- Source: design > Session (`fetchWithAuth` step 2); D24; web-session > The session ends when it can't be kept > Refreshed before sending
- Level: module
- Unit under test: `Session.fetchWithAuth`
- Technique: state transition
- Arrange: `ensureSession` failed with 503. The next refresh answers `access-2`. The probe always answers 401. A raw tab records messages.
- Act: send the probe.
- Expect: one refresh after the page load's. The probe was sent exactly once, with `access-2`, and the call returns that 401 response. The state is `signedOut` with the reason `expired`, and the raw tab got `ended` with the reason `expired`.
- Must fail when: the 401 starts another refresh, or the token counts as "replaced since the start" and the request is sent again with the same token.

### C26: A rejected refresh before the first send fails the request unsent
- Source: design > Session (`fetchWithAuth` steps 2, 5 and 6)
- Level: module
- Unit under test: `Session.fetchWithAuth`
- Technique: state transition
- Arrange: `ensureSession` failed with 503. The next refresh is rejected.
- Act: send the probe.
- Expect: it rejects with a `DataError` of kind `unauthorized` and status 401. The probe was never sent. The state is `signedOut` with the reason `expired`.
- Must fail when: the request is sent without a token after the session has ended.

### C27: A second temporary failure before the first send fails the request unsent
- Source: design > Session (`fetchWithAuth` steps 2 and 6)
- Level: module
- Unit under test: `Session.fetchWithAuth`
- Technique: state transition
- Arrange: `ensureSession` failed with 503. The next refresh answers 502.
- Act: send the probe.
- Expect: it rejects with the kind `server` and status 502. The probe was never sent, and the state is still signed in with `hasToken` `false`.
- Must fail when: the request goes out without a token, or reports the 503 of the page load.

### C28: The refresh finishes even when its only request is cancelled
- Source: design > Session (`fetchWithAuth` step 4: the refresh ignores the signal); D17
- Level: module
- Unit under test: `Session.fetchWithAuth`
- Technique: state transition
- Arrange: signed in. The probe answers 401 for `access-1`. Hold the refresh open.
- Act: abort the only waiting request, release the refresh with `access-2`, then send a new probe.
- Expect: the new probe is sent with `access-2` straight away, and the total is one refresh.
- Must fail when: the last cancelled request aborts the refresh. The new cookie's token is then lost.

### C29: A 401 that arrives after the session has ended starts nothing
- Source: web-session > Nothing of an ended session stays; design > Session (`fetchWithAuth` step 5)
- Level: module
- Unit under test: `Session.fetchWithAuth`
- Technique: state transition: the session changes during the first send, not during the refresh
- Arrange: Ann is signed in. Hold the probe's first response. Then log out, or log out and log in as Bob (parameterized).
- Act: release the probe with 401.
- Expect: the call ends with that 401 response. No refresh was sent, the probe wasn't sent again, and Bob is still signed in.
- Must fail when: step 4 sees a replaced token and retries with Bob's.

### C30: An old retry that answers 401 doesn't end the new session
- Source: design > Session (`fetchWithAuth` step 7: "and the `sessionId` is unchanged")
- Level: module
- Unit under test: `Session.fetchWithAuth`
- Technique: state transition
- Arrange: Ann's probe got 401, was refreshed, and its retry is held open. Then Ann logs out and Bob logs in.
- Act: release the retry with 401.
- Expect: Bob's state is unchanged, and no `ended` message was posted after Bob's `signedIn`.
- Must fail when: the second 401 ends whichever session is current.

### C31: A retry that fails differently is returned as it is
- Source: design > Session (`fetchWithAuth` step 7)
- Level: module
- Unit under test: `Session.fetchWithAuth`
- Technique: equivalence class
- Arrange: signed in. The probe answers 401, then 404 or 500 (parameterized). Refresh succeeds.
- Act: send the probe.
- Expect: the caller gets the second response, the probe was sent twice, and the session stays.
- Must fail when: any failed retry ends the session or returns the first 401.

### C32: Every 401 of a protected request counts
- Source: design > Session (`fetchWithAuth` step 3: "Any 401 counts, whatever its code")
- Level: module
- Unit under test: `Session.fetchWithAuth`
- Technique: equivalence class
- Arrange: signed in. The probe's first answer is 401 with an HTML body, an empty body or an unknown code (parameterized), then 200.
- Act: send the probe.
- Expect: one refresh, then the 200.
- Must fail when: the refresh depends on the code `UNAUTHENTICATED`.

### C33: Requests without a session are sent plain
- Source: design > Session (`fetchWithAuth` step 1)
- Level: module
- Unit under test: `Session.fetchWithAuth`
- Technique: state transition
- Arrange: a session that is `unknown`, and one that is `signedOut` (parameterized). The probe answers 401.
- Act: send the probe.
- Expect: one request without an `Authorization` header. The 401 response is returned, no refresh is sent, and the state doesn't change.
- Must fail when: the header is `Bearer undefined` or `Bearer null`, or the 401 starts a refresh.

### C34: A waiting tab gives the other tab's message one second
- Source: design > Session (shared refresh step 2, `SHARED_RESULT_WAIT_MS`)
- Level: module, fake timers
- Unit under test: `createSession` with a raw tab
- Technique: boundary
- Arrange: signed in. The raw tab holds the lock, the probe got 401 and waits. The raw tab releases the lock.
- Act: (a) post `refreshed` with `access-2` 999 ms later. (b) Post nothing and advance to 999 ms, then to 1,000 ms.
- Expect: (a) no refresh, and the probe is retried with `access-2`. (b) No refresh at 999 ms, one at 1,000 ms.
- Must fail when: the tab refreshes as soon as it gets the lock, or waits for a different time.

### C35: A lock held by a failed log in isn't taken for a refresh result
- Source: design > Session (shared refresh steps 2 to 4); web-session > Auth requests never overlap
- Level: module
- Unit under test: two sessions on shared in-memory tabs
- Technique: ordering
- Arrange: tab A is signed in, its probe answers 401 for `access-1`. Tab B's log in is held open.
- Act: send A's probe, then release B's log in with 401 `INVALID_CREDENTIALS`.
- Expect: A sends one refresh after the log in has finished, and its probe succeeds. A is still signed in.
- Must fail when: a failed log in posts `ended` or `refreshFailed`, or A never goes on.

### C36: An old failure message isn't reused
- Source: design > Session (shared refresh step 2: only a message "that arrived while waiting for the lock" counts); web-session > Other refresh failures keep the session
- Level: module
- Unit under test: `createSession` with a raw tab
- Technique: ordering
- Arrange: signed in. The raw tab posts `refreshFailed` while this tab waits for nothing. Then the raw tab holds the lock, the probe gets its 401 and waits, and the raw tab releases the lock without a message.
- Act: wait for the call to finish.
- Expect: this tab sends its own refresh and the probe succeeds.
- Must fail when: the last message is remembered and passed on to a later request.

### C37: A failed refresh counts for more than one waiting tab
- Source: web-session > Tabs share one refresh ("every waiting tab")
- Level: module
- Unit under test: three sessions on shared in-memory tabs
- Technique: one, many
- Arrange: all signed in, all probes answer 401. Hold the first tab's refresh until the others wait.
- Act: release it with 503. Then, separately, the same with a network error.
- Expect: one refresh in total. All three calls fail with the same kind and status, `network` without a status in the second case.
- Must fail when: the third tab gets the lock after the second and refreshes because it waits for a new message.

### C38: A waiting tab doesn't refresh after a rejection
- Source: design > Session (shared refresh steps 2 and 6); web-session > The session ends when it can't be kept
- Level: module
- Unit under test: two sessions on shared in-memory tabs
- Technique: state transition
- Arrange: both signed in, both probes answer 401. Hold the first tab's refresh until the second waits.
- Act: release it as rejected.
- Expect: one refresh in total. Both calls end with status 401, and both states are `signedOut` with the reason `expired`.
- Must fail when: the waiting tab still refreshes when it gets the lock.

### C39: Two loading tabs share a rejection without an expired state
- Source: design > Tabs (message table: `ended` in `unknown`); web-session > The session is restored on page load
- Level: module
- Unit under test: two sessions on shared in-memory tabs
- Technique: state transition
- Arrange: both `unknown`. Hold the refresh open.
- Act: call `ensureSession()` in both, then release the refresh as rejected.
- Expect: one refresh. Both resolve with `signedOut` and the reason `none`.
- Must fail when: the second tab takes the reason `expired` from the message and shows the banner.

### C40: A refresh that ends after logout is dropped without a message
- Source: design > Session (shared refresh step 5)
- Level: module
- Unit under test: `createSession` with a raw tab that records messages
- Technique: state transition
- Arrange: signed in with a held refresh.
- Act: call `logOut()`, then release the refresh with 200 or as rejected (parameterized).
- Expect: the raw tab got exactly one message, `ended` with the reason `loggedOut`.
- Must fail when: the late result is still posted. Other tabs would sign in again or show the expired banner.

### C41: A failed log in changes nothing
- Source: design > Session ("On failure the state stays as it was"); web-session > Log in and register start a session
- Level: module
- Unit under test: `Session.logIn`, `Session.register`
- Technique: state transition
- Arrange: a session that is `signedOut`, and one that is signed in without a token after a 503 (parameterized). A raw tab records messages. The request answers 429, then 200.
- Act: call it twice.
- Expect: the first call rejects with the `DataError`, `getState()` returns the same object as before, and no message was posted. The second call succeeds.
- Must fail when: the state is cleared before the request, or the lock isn't freed after the failure.

### C42: No two auth requests run at the same time
- Source: web-session > Auth requests never overlap; D16
- Level: module
- Unit under test: two sessions on shared in-memory tabs
- Technique: ordering
- Arrange: both tabs signed in. All four auth endpoints answer with a delay and record start and end.
- Act: start a refresh through a 401 in tab A and wait until it is running. Then call, without waiting in between, `logOut()` in tab B, `register()` in tab B and `logIn()` in tab A.
- Expect: the recorded auth requests never overlap. They are sent in the order refresh, logout, register, log in. The final state in both tabs is the user of the last log in.
- Must fail when: one of the calls skips the lock, most likely logout because the app doesn't wait for it.

### C43: A second logout does nothing
- Source: design > Session (`logOut` "does nothing when already signed out")
- Level: module
- Unit under test: `Session.logOut`
- Technique: state transition: twice
- Arrange: signed in. A raw tab records messages.
- Act: call `logOut()` twice in a row.
- Expect: the state is `signedOut` right after the first call returns. One logout request and one `ended` message in total.
- Must fail when: a double click sends two requests.

### C44: A `signedIn` message is handled by state and user
- Source: design > Tabs (message table, row `signedIn`); D23
- Level: module
- Unit under test: `createSession` with a raw tab
- Technique: decision table
- Arrange: the states `unknown`, `signedOut` with the reason `expired`, signed in as Ann, signed in as Ann while Bob's message arrives, and signed in with the user unknown (`/users/me` answered 500) while Ann's message arrives.
- Act: the raw tab posts `signedIn` with `access-7`.
- Expect: the first two are signed in with the message's email. Same user: the same `sessionId`. Other user: a new `sessionId` and Bob's email. Unknown user: a new `sessionId` and Ann's email. In every case `hasToken` is `true` and the next probe carries `access-7`.
- Must fail when: a signed-out tab ignores the message, the same user gets a new `sessionId`, or an unknown user counts as the same one.

### C45: A `refreshed` message never signs a signed-out tab in
- Source: design > Tabs (message table, row `refreshed`); D24
- Level: module
- Unit under test: `createSession` with a raw tab
- Technique: decision table
- Arrange: the states `unknown`, `signedOut`, signed in as Ann with a token, signed in without a token, and signed in with a token but the user unknown (`/users/me` answered 500). `/users/me` then answers 200, because a new token without a user loads the email.
- Act: the raw tab posts `refreshed` with `access-7` and `user` `null`. For Ann also once with Bob as user. For the unknown user only with Ann as user.
- Expect: `unknown` becomes signed in. `signedOut` stays, and its next probe has no header. Ann keeps her `sessionId` and email, and her next probe carries `access-7`. Without a token, `hasToken` becomes `true`. With Bob as user, Ann's tab gets a new `sessionId` and Bob's email. The unknown user becomes Ann: her email shows in the state, the `sessionId` stays, and no new `/users/me` request is sent.
- Must fail when: a late `refreshed` message after logout signs the tab in again, `user: null` clears the email, or a user that was unknown counts as a different one and throws the tab off its page.

### C46: `ended` and `refreshFailed` messages only act where they apply
- Source: design > Tabs (message table, rows `refreshFailed` and `ended`)
- Level: module
- Unit under test: `createSession` with a raw tab
- Technique: decision table
- Arrange: the states `unknown`, signed in, and `signedOut` with the reason `expired`.
- Act: the raw tab posts `refreshFailed`, then `ended` with `loggedOut` or `expired` (parameterized).
- Expect: `refreshFailed` changes no state. `ended`: `unknown` becomes `signedOut` with `none` for both reasons, signed in becomes `signedOut` with `none` or `expired` by reason, and `signedOut` keeps the reason `expired`.
- Must fail when: a logout message clears the expired banner of a tab that already shows it.

### C47: The state is stable and holds no token
- Source: design > Session (`getState`, `subscribe`, "never part of the state")
- Level: module
- Unit under test: `Session.getState`, `Session.subscribe`
- Technique: state transition
- Arrange: a session with two listeners.
- Act: log in, unsubscribe the second listener, then log out.
- Expect: `getState()` returns the same object on repeated calls without a change, and a different one after each change. The first listener saw both changes, the second only the first. The serialized signed-in state doesn't contain the token.
- Must fail when: `getState` builds a new object each time. React then renders forever.

### C48: A disposed session ignores other tabs
- Source: design > Session (`dispose`)
- Level: module
- Unit under test: `Session.dispose`
- Technique: state transition
- Arrange: signed in, then `dispose()`.
- Act: a raw tab posts `ended`.
- Expect: the state is unchanged and no listener is called.
- Must fail when: `dispose` doesn't unsubscribe, so sessions of earlier tests react to later ones.

### C49: The email request runs once, even when it needs a refresh itself
- Source: design > Session (Email: "one at a time"); web-session > User's email
- Level: module
- Unit under test: `createSession`
- Technique: break vector: recursion
- Arrange: the page load's refresh answers `access-1`. `/users/me` answers 401 for `access-1` and 200 for `access-2`.
- Act: call `ensureSession()` and wait for the email.
- Expect: two refreshes and two `/users/me` requests in total, the original and its retry. The email is set.
- Must fail when: the second refresh starts another email request while the first is still running.

### C50: A late email of the old user is dropped
- Source: design > Session (Email: "dropped when the `sessionId` has changed"); web-session > Nothing of an ended session stays
- Level: module
- Unit under test: `createSession`
- Technique: ordering
- Arrange: Ann's session is restored, her `/users/me` response is held. Ann logs out and Bob logs in.
- Act: release Ann's response.
- Expect: the state shows Bob's email and the same `sessionId` as before the release.
- Must fail when: the result is written to whichever session is current.

### C51: Forgetting the expiry only touches an expired state
- Source: design > Session (`forgetExpiry`)
- Level: module
- Unit under test: `Session.forgetExpiry`
- Technique: decision table
- Arrange: a session that is `signedOut` with `expired`, and one that is signed in.
- Act: call `forgetExpiry()`.
- Expect: the first becomes `signedOut` with `none`. The second keeps the same state object and its token.
- Must fail when: leaving `/login` after a log in signs the user out again.

### C52: Every expiry gets its own refresh
- Source: web-session > Refresh and retry after a 401
- Level: module
- Unit under test: `Session.fetchWithAuth`
- Technique: state transition: twice
- Arrange: signed in. The probe accepts only the newest token. The refreshes answer `access-2`, then `access-3`.
- Act: send the probe with `access-1` expired. Then let `access-2` expire and send it again.
- Expect: both calls succeed, with one refresh each, and the last retry carries `access-3`.
- Must fail when: the promise of the first successful refresh is kept. The second call then ends the session.

### C53: A form without a checked session closes once a token arrives
- Source: design > Routes and wiring (`connectSession` table, row 3); D4, D5
- Level: route, one tab and a raw tab
- Unit under test: `connectSession`
- Technique: state transition
- Arrange: refresh answers 503. Open `/login` with `redirect` `/boards/1`, so the form shows while signed in without a token.
- Act: the raw tab posts `refreshed` with `access-2` and `user` `null`, or `signedIn` with `access-2` and Ann's user (parameterized).
- Expect: the URL becomes `/boards/1` and no form shows.
- Must fail when: only a new `sessionId` or a change from signed out counts, so the tab stays on the form.

### C54: A refreshed token leaves the page alone
- Source: design > Routes and wiring (`connectSession` table, last row)
- Level: route
- Unit under test: `connectSession`
- Technique: equivalence class
- Arrange: signed in at `/?q=bug#top` with a loaded query. The probe answers 401, the refresh succeeds.
- Act: send the probe.
- Expect: the URL and the loaded query data are unchanged, and the query isn't requested again.
- Must fail when: every state change clears the cache.

### C55: A query of the ended session can't write into the new one
- Source: design > Routes and wiring (`cancelQueries()` followed by `clear()`); web-session > Nothing of an ended session stays
- Level: route
- Unit under test: `connectSession`
- Technique: ordering
- Arrange: Ann is signed in. Start a query whose response with Ann's data is held open.
- Act: press "Log out", log in as Bob, then release the response.
- Expect: the query cache holds no data for that key.
- Must fail when: the cache is cleared but the running query isn't stopped.

### C56: A page can't hold up the end of a session
- Source: design > Routes and wiring (`ignoreBlocker: true`)
- Level: route
- Unit under test: `connectSession`
- Technique: every way a collaborator can fail
- Arrange: signed in. Register a blocker on the router's history that refuses every navigation.
- Act: press "Log out".
- Expect: log in shows at `/login`.
- Must fail when: the navigation respects blockers. The user then sees an empty page without a session.

### C57: Ending a session replaces the page in the history
- Source: design > Routes and wiring (`replace: true`, `connectSession` table rows 2 and 4)
- Level: route
- Unit under test: `connectSession`
- Technique: equivalence class: logout, expiry, another user
- Arrange: signed in at `/?q=bug#top`.
- Act: end the session by "Log out", by a rejected refresh, or by a `signedIn` message for Bob (parameterized).
- Expect: the history has as many entries as before.
- Must fail when: one of the three navigations pushes a new entry.

### C58: A stopped connection no longer reacts
- Source: design > Routes and wiring (`connectSession` returns the function that stops it)
- Level: route
- Unit under test: `connectSession`
- Technique: state transition
- Arrange: a signed-in session, a router from `createAppRouter` with a memory history at `/`, and a query client with data. Connect them and call the returned function.
- Act: call `session.logOut()`.
- Expect: the router's URL and the query data are unchanged.
- Must fail when: the function doesn't unsubscribe.

### C59: A broken redirect parameter still shows the form
- Source: design > Routes and wiring (`validateSearch` with `.catch(undefined)`); web-session > Landing page after log in and register
- Level: route
- Unit under test: the `/login` and `/register` routes
- Technique: break vector: hand-edited search params
- Arrange: signed out, at `/login` and `/register` with `?redirect=123`, `?redirect=true` or `?redirect=/boards/1&redirect=/boards/2` (parameterized).
- Act: log in or register.
- Expect: the form shows first, then the URL is `/`.
- Must fail when: the schema throws and the route shows its error page.

### C60: The link from register to log in keeps the redirect
- Source: web-session > Landing page after log in and register ("The links between log in and register SHALL keep `redirect`")
- Level: route
- Unit under test: the `/register` route
- Technique: equivalence class: the other direction of A44
- Arrange: signed out, at `/register` with `redirect` `/boards/1?q=bug#top`.
- Act: follow "Log in".
- Expect: the log in form shows, and `redirect` is still `/boards/1?q=bug#top`.
- Must fail when: only the link on log in passes the parameter on.

### C61: The real app connects the session, the requests and the router
- Source: design > Routes and wiring (`App.tsx` creates, installs and connects the session)
- Level: route (`App.test.tsx`)
- Unit under test: `App`
- Technique: wiring
- Arrange: refresh answers 200, `/users/me` answers `ann@example.com`, logout answers 204.
- Act: render `App` at `/`, wait for the email, send the probe, then press "Log out".
- Expect: the sidebar shows the email, the probe carries the access token, and the log in form shows after "Log out".
- Must fail when: `installSession` or `connectSession` is missing in `App.tsx`. All other route tests would still pass, because `renderAppAt` does its own wiring.

### C62: A log in that finishes after leaving the form still opens the target
- Source: design > Routes and wiring (`connectSession` navigates, also after the user left the form)
- Level: route
- Unit under test: `connectSession`
- Technique: ordering
- Arrange: signed out, at `/login` with `redirect` `/boards/1`. Hold the log in response open.
- Act: submit, navigate with the returned `router` to `/register` with the same `redirect`, then release the response.
- Expect: the URL becomes `/boards/1`, and the register form is gone.
- Must fail when: the log in page's own callback navigates. The user then stays on register although signed in.

### C63: A late 401 shares the failure of the newer refresh
- Source: web-session > Refresh and retry after a 401; Other refresh failures keep the session; design > Session (shared refresh steps 2 and 6); D25
- Level: module
- Unit under test: `Session.fetchWithAuth`, two sessions on shared in-memory tabs
- Technique: decision table: the newer refresh runs in the same tab or another one, and answers 503 or is rejected
- Arrange: as A64 or A65, with the refresh of `access-2` held open and the late 401 already released.
- Act: release the refresh with 503 or as rejected.
- Expect: the late request was sent once and no further refresh is sent. 503: it rejects with the kind `server` and status 503, and the session stays. Rejected: the call ends with status 401, and the state is `signedOut` with the reason `expired`.
- Must fail when: the late request falls back to `access-2` after the failure, or starts a refresh of its own.

### C64: A late 401 uses the current token when the other tab is gone
- Source: design > Session (shared refresh steps 2 and 3); D25
- Level: module, fake timers
- Unit under test: `Session.fetchWithAuth` with a raw tab
- Technique: every way a collaborator can fail
- Arrange: signed in. A slow request was sent with `access-1`, then the token was replaced with `access-2`. The raw tab holds the lock. Release the slow request's 401.
- Act: let the raw tab release the lock without a message, then advance 1,000 ms.
- Expect: the slow request is retried with `access-2` and succeeds. No refresh was sent after the one that brought `access-2`.
- Must fail when: a tab that has waited always refreshes after the wait, although its token is newer than the failed one.

### C65: A request that joined a pass for an older token still gets its refresh
- Source: design > Session (`fetchWithAuth` step 4: "call it once more")
- Level: module
- Unit under test: `Session.fetchWithAuth` with a raw tab
- Technique: ordering
- Arrange: signed in. Request 1 was sent with `access-1` and its 401 is held, then the token was replaced with `access-2`. The raw tab holds the lock. Release request 1's 401, so its pass waits for the lock. Then send request 2 with `access-2`, which answers 401 for that token. Request 1's path accepts every token but `access-1`.
- Act: let the raw tab release the lock without a message.
- Expect: one refresh is sent, which brings `access-3`. Request 2 was sent exactly twice, with `access-2` and then `access-3`. Both requests succeed and the session stays.
- Must fail when: request 2 takes the end of the joined pass for a refresh and retries with `access-2`. Its second 401 then ends the session.

### C66: A token from another tab loads a missing email
- Source: web-session > User's email (last sentence); design > Session (Email); D24
- Level: module
- Unit under test: `createSession` with a raw tab
- Technique: state transition
- Arrange: `ensureSession` succeeded, `/users/me` answered 500 and now answers 200 with `ann@example.com`. This tab waits for no refresh.
- Act: the raw tab posts `refreshed` with `access-7` and `user` `null`.
- Expect: one more `/users/me` request with `Bearer access-7`, then the state holds Ann's email with the same `sessionId`. This tab sent no refresh of its own.
- Must fail when: the email is only loaded after the tab's own refresh, so it stays empty until the token expires.

### C67: An open form stays on every end of the session and forgets the expiry
- Source: design > Routes and wiring (`connectSession` table, row 1); D22
- Level: route, one tab and a raw tab
- Unit under test: `connectSession`
- Technique: decision table: `/login` or `/register`, reason `expired` or `loggedOut`
- Arrange: refresh answers 503. Open the page with `redirect` `/boards/1`, so its form shows, and put data into the returned `queryClient`.
- Act: the raw tab posts `ended` with the reason. On `/register`, then follow "Log in".
- Expect: the URL doesn't change after the message, and the query cache is empty. The session state is `signedOut` with the reason `none`. No `status` shows, also not on the log in form opened from register.
- Must fail when: only `/login` is an exception, or the reason `expired` is kept and the banner shows on the next visit to log in.

### C68: An expiry or another user also moves a signed-in tab off an unknown URL
- Source: design > Routes and wiring (`connectSession` table, rows 2 and 4, and the sentence above it); D26
- Level: route, one tab and a raw tab
- Unit under test: `connectSession`
- Technique: decision table: session expired, another user
- Arrange: signed in as Ann. Put data into the returned `queryClient`, then navigate with the returned `router` to `/does-not-exist?q=bug#top`.
- Act: the raw tab posts `ended` with the reason `expired`, or `signedIn` with Bob's token and user (parameterized).
- Expect: the query cache no longer holds Ann's data. Expired: log in shows with the session expired banner, and `redirect` is `/does-not-exist?q=bug#top`. Bob: the URL is `/` and the sidebar shows Bob's email.
- Must fail when: unknown URLs are left out of the reaction for every tab, not only for tabs that aren't signed in.

### C69: Register reaches the other tab
- Source: web-session > Session changes reach every tab > Register in another tab
- Level: route, two tabs
- Unit under test: `Session.register`, `connectSession`
- Technique: equivalence class: the other way to start a session
- Arrange: signed out. The first tab is at `/register`, the second at `/register` with `redirect` `/boards/1`.
- Act: register in the first tab.
- Expect: the first tab opens `/`, the second tab's URL becomes `/boards/1`. One register request in total. A probe from the second tab carries the new token.
- Must fail when: only log in posts `signedIn`, or only `/login` reacts to it.

### C70: The timeout and the caller's signal also cover the retry
- Source: web-session > Cancelling and timeouts with a refresh > Retry hangs, Cancelled during the retry; D17
- Level: module, fake timers
- Unit under test: `requestJson` with an installed session
- Technique: boundary, and state transition: abort during the second send
- Arrange: signed in. The probe answers 401 after 10 seconds, the refresh answers `access-2`, and the retry never answers.
- Act: (a) advance to 29,999 ms, then to 30,000 ms after the start. (b) Abort the caller's signal with an own reason object while the retry is held.
- Expect: (a) pending at 29,999 ms, then it fails with the kind `timeout`. (b) It rejects with that same reason object. In both cases the session stays signed in.
- Must fail when: the retry is sent without the signal, or with a timer of its own.

### C71: The real app reloads a restored page
- Source: design > Routes and wiring (`App.tsx` calls `reloadOnCacheRestore`)
- Level: route (`App.test.tsx`)
- Unit under test: `App`
- Technique: wiring
- Arrange: render `App`. Spy on `console.error` and silence it. jsdom reports `location.reload()` there as a navigation that isn't implemented.
- Act: dispatch a `pageshow` event with `persisted` `false` on `window`, then one with `true`.
- Expect: no such report after the first event, exactly one after the second.
- Must fail when: `App.tsx` never calls `reloadOnCacheRestore`.
- Note: if the Vitest setup doesn't let the test see that report, leave C71 out, say so in the final message, and A63 stays the only wiring test.

### C72: Another user's login remounts the page at `/`
- Source: web-session > Nothing of an ended session stays > Other user on the same page; design > Routes and wiring (`key={sessionId}`)
- Level: route, one tab and a raw tab
- Unit under test: `SignedInShell`, `connectSession`
- Technique: state transition: new user while the same route stays open
- Arrange: signed in as Ann at `/`, through `renderRouteTreeAt` with `SignedInShell` as the shell and an index page that shows a `useQuery` result naming Ann's board and has a text field. Type text into the field.
- Act: the raw tab posts `signedIn` with Bob's token and user.
- Expect: Ann's board name and the typed text are gone, and the query is requested again with Bob's token.
- Must fail when: only the cache is cleared. The mounted query and the text field then keep Ann's data.

### C73: `dismiss` closes the toast that is showing
- Source: web-session > An open toast closes with the session > Open toast; design > Routes and wiring (Toasts)
- Level: component, next to the existing toast tests
- Unit under test: `ToastProvider`, `useToast`
- Technique: state transition
- Arrange: a `ToastProvider` with a child that calls `useToast()`.
- Act: (a) call `dismiss` without a toast. (b) Show an error toast, call `dismiss`. (c) Show another error toast.
- Expect: (a) nothing shows and nothing is thrown. (b) The toast is gone. (c) The new toast shows.
- Must fail when: `dismiss` only affects success toasts, or a dismissed provider can't show the next toast.

### C74: An open toast closes when the session ends or changes, and only then
- Source: web-session > An open toast closes with the session > Open toast; design > Routes and wiring (Toasts); D30
- Level: route, one tab and a raw tab
- Unit under test: `useCloseToastsOnSessionEnd` in the root route
- Technique: decision table
- Arrange: signed in as Ann at `/`. Show an error toast "Couldn't move the card to Review." through a child passed to `renderAppAt`.
- Act: (a) press "Log out". (b) The raw tab posts `ended` with the reason `expired`. (c) The raw tab posts `signedIn` with Bob's token and user. (d) The raw tab posts `signedIn` with Ann's user and `access-5`. (e) The raw tab posts `refreshed` with `access-5` and `user` `null`. Each case starts anew.
- Expect: the toast is gone in (a), (b) and (c). In (d) and (e) it still shows.
- Must fail when: the toast of the ended session stays on screen for the next user, or every refresh closes toasts.

### C75: A queued logout isn't sent after a newer log in
- Source: web-session > Log out; design > Session (`logOut`); D4
- Level: module
- Unit under test: `Session.logOut` with a raw tab
- Technique: ordering
- Arrange: signed in as Ann. The raw tab holds the lock, as during its own log in.
- Act: call `logOut()`. Then (a) the raw tab posts `signedIn` with `access-7` and Ann's user and releases the lock, or (b) it releases the lock without a message.
- Expect: (a) no logout request is sent, and this tab is signed in and its next probe carries `access-7`. (b) One logout request is sent.
- Must fail when: the queued logout runs anyway and revokes the session of the newer log in.

### C76: A log in that crosses with a log out wins in every tab
- Source: web-session > A log in wins over a log out at the same time > Messages cross; D32
- Level: module, two sessions on shared in-memory tabs
- Unit under test: `Session.logOut`, `Session.logIn`
- Technique: race: both messages are under way at the same time
- Arrange: tab A is signed in as Ann. Tab B's page load refresh answered 503, so it is signed in without a token. Tab B's log in as Bob, or as Ann (parameterized), is running and its response is held. Messages between the tabs arrive with a delay.
- Act: release the log in response, and call `logOut()` in tab A after tab B has posted `signedIn` and before the message arrives.
- Expect: in the end both tabs are signed in with the email of the user who logged in, and the next probe of each tab carries that log in's token. No logout request was sent.
- Must fail when: tab A's `ended` message signs out the tab that just logged in, and nothing brings it back.

### C77: A 401 for a token that was replaced meanwhile keeps the session
- Source: web-session > A 401 for a replaced token keeps the session > Token replaced during the retry; D33
- Level: module
- Unit under test: `fetchWithAuth` with a raw tab
- Technique: ordering, parameterized: a retry after a refresh, and a request that refreshed before it was sent
- Arrange: the request's last send runs with `access-2` and is held. A raw tab records messages.
- Act: the raw tab posts `refreshed` with `access-3` and `user` `null`. Then the held request answers 401.
- Expect: the call fails with the kind `unauthorized` and isn't sent again. The state is still signed in with the same `sessionId`, no `ended` message was posted, and the next probe carries `access-3`.
- Must fail when: every second 401 ends the session, whatever token it was sent with.

### C78: A refresh that returns the same token text counts as a replacement
- Source: web-session > Refresh and retry after a 401 ("one refresh and one retry"); web-session > A 401 for a replaced token keeps the session; design > Session (shared refresh, last paragraph)
- Level: module
- Unit under test: `fetchWithAuth`
- Technique: break vector: the backend returns an identical access token within one second
- Arrange: signed in with `access-1`. (a) The probe answers 401 once, then 200. The refresh answers `access-1` again. (b) The retry after a refresh runs with `access-2` and is held, with a raw tab that records messages.
- Act: (a) send the probe. (b) The raw tab posts `refreshed` with `access-2` again and `user` `null`, then the held retry answers 401.
- Expect: (a) exactly one refresh and one retry, and the call succeeds. (b) The call fails with the kind `unauthorized`, the session stays signed in, and no `ended` message was posted.
- Must fail when: tokens are compared by their text.

### C79: A waiting logout ignores other messages
- Source: web-session > Log out ("SHALL NOT send it when a newer log in or register has replaced the session in the meantime"); design > Session (`logOut`)
- Level: module, fake timers
- Unit under test: `Session.logOut` with a raw tab
- Technique: ordering: an unrelated message arrives first
- Arrange: signed in as Ann. The raw tab holds the lock. Call `logOut()`, then release the lock.
- Act: during the wait, the raw tab posts `refreshed` with `access-5` and `user` `null`, and after that `signedIn` with `access-7` and Ann's user, both within 250 ms.
- Expect: no logout request was sent, and this tab is signed in. Its next probe carries `access-7`.
- Must fail when: any message ends the wait, so the logout request goes out and revokes the newer session.
