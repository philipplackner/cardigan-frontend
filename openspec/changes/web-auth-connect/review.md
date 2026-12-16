# Artifact review: web-auth-connect

**Verdict:** Ready. All findings are decided: 18 applied, 1 rejected with the risk accepted (S1). Closing toasts (decision D30) was added on top.
**Reviewed:** 2026-12-16, schema `careful-planning-tdd`, repo kind `code`

| Reviewer | Blocker | Major | Minor |
|---|---|---|---|
| Testability | 0 | 3 | 4 |
| Security | 0 | 2 | 2 |
| Hidden assumptions | 0 | 2 | 3 |
| Design contract | 0 | 3 | 3 |

These are the counts as reported: 22 findings. After merging duplicates, 19 remain: 8 major and 11 minor. Finding IDs D1 to D6 are not the decisions D1 to D26 in `decisions.md`. Below, "decision" always marks the latter when the finding text could be misread.

## Conflicts between reviewers

### S3 and A3: what happens to the refresh cookie after a second 401

- S3 proposes one logout request, so a reload doesn't restore the session.
- A3 proposes no logout request, so the cookie stays and a reload may restore the session.
- They can't both apply, because one requires the request and the other forbids it. `decisions.md` D3 covers only a logout request that failed.
- User's decision: A3, no logout request. Recorded as decision D27.

### T7 and A1: what a waiting tab can expect when the refreshing tab closes

- T7 proposes that the waiting tab refreshes within 2 seconds "and its request succeeds".
- A1 proposes to state that the old request may still be running then, so the backend can reject the new refresh as reused and the session ends.
- They can't both apply as written, because T7 promises success in a case where A1 allows the session to end. The time limit in T7 doesn't conflict.
- User's decision: A1, with the 2 second limit from T7 but without the promise of success. Recorded as decision D28.

## Findings

### S1: A refresh can put another user's access token into a running session

**Status:** rejected, risk accepted by the user (decision D29). The alternative was applied.

- Severity: major - one user's requests and writes can go to another user's account. It needs an unusual sequence, so it isn't a blocker.
- Location: design.md > Risks / Trade-offs; also design.md > Session (shared refresh, step 6) and the Tabs message table
- Current text: "A tab that misses the message completely isn't detected, because tokens are opaque."
- Problem: this contradicts `web-session` > *Nothing of an ended session stays* ("SHALL NOT be sent with another session's access token") and the reason given in D23 ("A tab never shows one user's data in another user's session"). `decisions.md` doesn't accept the risk. It can be detected without decoding the token, because `GET /users/me` returns the user's id. The design also makes it worse: a refreshing tab posts `refreshed` with the user it believes it has, and a tab that knows its user accepts `user: null` without a check.
- Failure scenario: tab A is signed in as Ann. Tab B was loaded during an outage, so it shows the login form. Bob submits it and closes or reloads the tab before the response arrives. `keepalive` lets Bob's cookie get stored, but no `signedIn` is posted. Ann's next POST answers 401, tab A refreshes with Bob's cookie and repeats the POST with Bob's token. Ann's board is created in Bob's account, under Ann's email in the sidebar. If tab B was reloaded instead, it posts `refreshed` with `user: null`, and tab A takes Bob's token directly.
- Proposed fix:
  1. In design.md > Session, add after the shared refresh steps:
     "**Checking the user:** a tab that knows its user doesn't adopt a token whose user isn't confirmed. This applies to the token from its own refresh and to a `refreshed` message with `user: null`. It first requests `GET /users/me` with that token, through the plain requests, inside the same shared promise. Same user id: store the token and continue. Different user id: start a new session with that token and user (new `sessionId`), so waiting requests fail as `unauthorized` and `connectSession` clears the cache and opens `/`. If the check fails, don't store the token, set `hasToken` to false and treat the refresh as temporarily failed. After its own refresh, the tab checks before it posts `refreshed`, and the message carries the confirmed user. If the check failed, it posts `refreshFailed`."
  2. In the message table, `refreshed` × `signedIn`, put first: "User known and the message has no user: check the user first, see Session."
  3. Replace the risk bullet with: "[A tab misses a `signedIn` message] → a tab that knows its user checks the user of every refreshed token before using it, at the cost of one `GET /users/me` per refresh. A tab that never learned its user can't detect the change."
  4. In specs/web-session/spec.md, under *Nothing of an ended session stays*, add:
     "#### Scenario: Cookie of another user
     - **WHEN** a tab is signed in as Ann, the refresh cookie now belongs to Bob's session, no message about it reached the tab, and a protected request answers 401
     - **THEN** the request fails with the kind `unauthorized` and is not sent with Bob's access token, Ann's data is dropped, and `/` opens as Bob"
  5. In tests.md, add a test for that scenario, change C45 (Ann with `user: null`), and allow for the extra `/users/me` request in tests that count requests.
  - Alternative: accept the risk. Then record it as a decision in `decisions.md` and limit the spec requirement to changes the tab was told about.
- Upstream: no

- Note from the merge: give the new test a free ID. T2, T3 and T6 use C69 to C71.

### S2 / A2 / D2: Clearing the query cache leaves the previous user's data on a page that stays mounted

**Status:** applied

Reported independently by three reviewers, all as major.

- Severity: major - it breaks an explicit privacy requirement. It is hidden now because `/` is blank, and appears as soon as `web-boards-connect` adds the board list.
- Location: design.md > Routes and wiring in `src/app` (`SignedInShell` bullet and the `connectSession` table); specs/web-session/spec.md > Nothing of an ended session stays
- Current text: "| signed in before and after, elsewhere, `sessionId` changed | clear the cache, go to `/` |"
- Assumption: `queryClient.clear()` plus a navigation to `/` unmounts or refreshes everything on screen.
- Problem: `QueryCache.clear()` in the installed `@tanstack/query-core` 5.108.2 only removes the queries. A mounted `useQuery` keeps its last result until its component renders again. Going to `/` from `/` doesn't remount the page. Component state, such as an open dialog with typed text, survives in any case. A41 and C68 start on another URL and check the cache, so they can't catch this.
- Failure scenario: Ann's tab shows her board list at `/`. Bob logs in in another tab. Ann's tab now shows Bob's email next to Ann's boards, and an open "New board" dialog with Ann's text creates the board in Bob's account.
- Proposed fix (the three proposals combined, they don't contradict each other):
  1. design.md, append to the `_authenticated.tsx` bullet: "It renders `SessionProvider` and `AppShell` with `key={sessionId}`, so another user's session remounts the whole shell and page. Clearing the cache alone isn't enough: mounted queries keep their last result, and going to `/` from `/` remounts nothing. A refresh, a login of the same user, or taking over the email of an unknown user keeps the `sessionId`, so nothing remounts."
  2. design.md, after "Clearing is `queryClient.cancelQueries()` followed by `queryClient.clear()`.": "Both run synchronously in the session listener, without awaiting `cancelQueries()`, so the cache is empty before the new shell renders."
  3. specs/web-session/spec.md, add to the text of *Nothing of an ended session stays*: "This includes what an open page still shows or holds, such as loaded data, open dialogs and typed text."
  4. specs/web-session/spec.md, add to the same requirement:

     ```
     #### Scenario: Other user on the same page
     - **WHEN** Ann's tab shows `/` with loaded data and Bob logs in in another tab
     - **THEN** the page is built anew for Bob, and none of Ann's data or input is left on it
     ```

  5. tasks.md 9.3, change "`SignedInShell` with the sidebar account" to "`SignedInShell` with the sidebar account and `key={sessionId}`".
  6. tests.md, add a route test and its ID to task 9.2: "Another user's login remounts the page at `/`. Arrange: signed in as Ann at `/`, through `renderRouteTreeAt` with `SignedInShell` as the shell and an index page that shows a `useQuery` result naming Ann's board and has a text field with typed text. Act: a raw tab posts `signedIn` with Bob's token and user. Expect: Ann's board name and the typed text are gone, and the query is requested again with Bob's token. Must fail when: only the cache is cleared." `renderRouteTreeAt` has to install and connect its session for this test.
- Upstream: no

### T1: The only real-browser test of the cross-tab lock can pass with no lock

**Status:** applied

- Severity: major - A60 is the only proof that two real tabs don't reuse a rotated refresh token. D10 added Playwright for exactly this.
- Location: tests.md > A60
- Current text: "Act: reload both pages at the same time, then reload the first once more. - Expect: both show the app shell and the email after the first reload, and the first one again after the last reload."
- Problem: Nothing makes the two refresh requests overlap, and nothing counts them. Without a lock, the second tab often refreshes after the first has finished. It then sends the already rotated cookie and succeeds. With a lock but a broken `BroadcastChannel`, two refreshes run one after another and both tabs also stay signed in.
- Failure scenario: `createBrowserAuthTabs` falls back to the in-tab queue in the built app. A60 passes on most runs. Users with two tabs are logged out at random.
- Proposed fix: in tests.md, replace Act, Expect and "Must fail when" of A60 with:
  ```
  - Act: route `**/api/v1/auth/refresh` for the whole context, count the requests and hold each one before it is sent. Reload both pages. When the first refresh is held and both documents have loaded, wait 500 ms, then let all held requests continue. Afterwards remove the route and reload the first page once more.
  - Expect: exactly one refresh request was counted for the two reloads. Both pages show the app shell and the email, and the first one again after the last reload.
  - Must fail when: the Web Lock or the `BroadcastChannel` doesn't work across real tabs. Two refreshes are then counted, and without the lock both carry the same cookie and revoke the session.
  ```
- Upstream: no
- Test sketch:
  - Level: UI (e2e, on request)
  - Arrange and act: two signed-in pages in one context reload while refresh requests are held.
  - Passes when: one refresh is counted and both pages show the email.
  - Fails when: each tab uses its own in-tab queue. Two held requests are counted.

### T2: Register in one tab never has to reach the others, and no test would notice

**Status:** applied

- Severity: major - a tab would stay on one user's page while the browser's shared cookie belongs to another user.
- Location: specs/web-session/spec.md > Session changes reach every tab; tests.md > A40, C42
- Current text: "Log in or register in one tab SHALL sign in tabs that show log in or register, and each SHALL go to its own target page."
- Problem: Every scenario and every cross-tab test uses log in as the source. No test has a receiving tab signed out on `/register`. C42 calls `register()` across tabs, but a log in follows it and hides a missing message. "A tab signed in as the same user SHALL stay where it is" also has no scenario, although A53 tests it.
- Failure scenario: `register` stores the session but doesn't post `signedIn`. All planned tests pass. A second tab on log in stays there, and a tab still signed in as Ann keeps Ann's data.
- Proposed fix:
  - In specs/web-session/spec.md, add after "Log in in another tab":
    ```
    #### Scenario: Register in another tab
    - **WHEN** two tabs are signed out, the second on `/register` with `redirect=/boards/1`, and the user registers in the first
    - **THEN** the second tab opens `/boards/1`, signed in, without a request of its own to register

    #### Scenario: Same user
    - **WHEN** a tab is signed in as Ann on a page and Ann logs in in another tab
    - **THEN** the first tab stays on that page and keeps its loaded data
    ```
  - In tests.md, add to the coverage table and the component tests (and C69 to task 9.2):
    ```
    ### C69: Register reaches the other tab
    - Source: web-session > Session changes reach every tab > Register in another tab
    - Level: route, two tabs
    - Unit under test: `Session.register`, `connectSession`
    - Technique: equivalence class: the other way to start a session
    - Arrange: signed out. The first tab is at `/register`, the second at `/register` with `redirect` `/boards/1`.
    - Act: register in the first tab.
    - Expect: the first tab opens `/`, the second tab's URL becomes `/boards/1`. One register request in total. A probe from the second tab carries the new token.
    - Must fail when: only log in posts `signedIn`, or only `/login` reacts to it.
    ```
  - Map "Same user" to A53 in the coverage table.
- Upstream: no
- Test sketch:
  - Level: integration (route)
  - Arrange and act: two signed-out tabs on `/register`; register in the first.
  - Passes when: the second tab's URL is `/boards/1` and its probe carries the new token.
  - Fails when: `register` posts no message. The second tab keeps showing the form.

### T3: A retry that hangs or is cancelled has no scenario and no test

**Status:** applied

- Severity: major - the requirement promises that the timeout covers the retry, but only the refresh phase is tested.
- Location: specs/web-session/spec.md > Cancelling and timeouts with a refresh
- Current text: "The request timeout of `web-api-client` SHALL cover the whole call, including the refresh and the retry."
- Problem: "Refresh hangs" and "One of two requests is cancelled" (A26, A27, C28) both end while the refresh is pending. Nothing checks the retry.
- Failure scenario: `fetchWithAuth` rebuilds the request for the retry and leaves out `signal`. All planned tests pass. A retry the backend never answers leaves the page loading forever, and leaving the page doesn't cancel it.
- Proposed fix:
  - In specs/web-session/spec.md, add after "Refresh hangs":
    ```
    #### Scenario: Retry hangs
    - **WHEN** a request answers 401, the refresh succeeds, and the retry has not answered 30 seconds after the request started
    - **THEN** the request fails with the kind `timeout` and the user stays signed in

    #### Scenario: Cancelled during the retry
    - **WHEN** the caller cancels a request while its retry is running
    - **THEN** the request rejects with its abort reason
    ```
  - In tests.md, add to the coverage table and the component tests (and C70 to task 6.2):
    ```
    ### C70: The timeout and the caller's signal also cover the retry
    - Source: web-session > Cancelling and timeouts with a refresh > Retry hangs, Cancelled during the retry; D17
    - Level: module, fake timers
    - Unit under test: `requestJson` with an installed session
    - Technique: boundary, and state transition: abort during the second send
    - Arrange: signed in. The probe answers 401 after 10 seconds, the refresh answers `access-2`, and the retry never answers.
    - Act: (a) advance to 29,999 ms, then to 30,000 ms after the start. (b) Abort the caller's signal with an own reason object while the retry is held.
    - Expect: (a) pending at 29,999 ms, then it fails with the kind `timeout`. (b) It rejects with that same reason object. In both cases the session stays signed in.
    - Must fail when: the retry is sent without the signal, or with a timer of its own.
    ```
- Upstream: no
- Test sketch:
  - Level: integration (module)
  - Arrange and act: hold the retry open, then advance time or abort.
  - Passes when: the call fails with `timeout` at 30,000 ms, or rejects with the abort reason.
  - Fails when: the retry has no `signal`. The call is still pending.

### A1: "Auth requests never overlap" only holds while the sending tab stays open

**Status:** applied

- Severity: major - it can log a user out who only pressed reload, and the spec promises the opposite without a limit. The shared spec accepts part of this risk.
- Location: specs/web-session/spec.md > Auth requests never overlap; also Tabs share one refresh > Refreshing tab closes, and design.md > Auth calls and Risks / Trade-offs
- Current text: "Log in, register, refresh and logout requests SHALL run one after another across all tabs of the browser, so that no late response can replace or clear a newer refresh cookie."
- Assumption: The Web Lock is held for as long as the request runs.
- Problem: The browser releases a Web Lock when its page closes or reloads. `keepalive: true` deliberately keeps the request running after that. So the next page or the waiting tab gets the lock while the old request is still in flight, and the requests overlap. The risk entry covers only a lost cookie and says `keepalive` makes it rarer. It doesn't mention the overlap.
- Failure scenario: The refresh on page load takes 3 seconds and the page is blank (D7), so the user presses reload. The old refresh with R1 keeps running. The new page finds the lock free (`waited` is false) and at once sends a second refresh, also with R1. The backend treats this as reuse and revokes the session, so the user lands on log in. The same happens when a refreshing tab closes and the waiting tab refreshes after 1 second. A logout still in flight during a reload can also clear a newer cookie.
- Proposed fix:
  - In specs/web-session/spec.md, *Auth requests never overlap*, replace the requirement text with: "Log in, register, refresh and logout requests SHALL run one after another across all tabs of the browser, so that no late response can replace or clear a newer refresh cookie. This holds as long as the tab that sent the request stays open. When that tab closes or reloads during the request, the next auth request SHALL NOT wait for it. If the backend then rejects a refresh as reused, the session ends like after any rejected refresh."
  - In design.md › Risks, replace the first entry with: "[The tab is closed or reloaded during an auth request] → the lock is released at once while `keepalive` lets the request finish, so the next refresh can be sent with the old cookie. The backend counts that as reuse and the user logs in again. The same happens when the new cookie is lost. `keepalive` only helps when the response arrives before the next refresh is sent. Accepted, because the shared spec has no grace period and D3 and the spec rule out flags in browser storage."
- Upstream: no

- Note from the merge: conflicts with the wording of T7, see *Conflicts between reviewers*. The text calls the risk accepted. Applying it means the user accepts it.

### D1: The change breaks two `web-app-shell` requirements that its delta doesn't modify

**Status:** applied

- Severity: major - after archiving, two main specs would state opposite behavior for the same situation.
- Location: specs/web-app-shell/spec.md > MODIFIED Requirements (missing entries); also specs/web-session/spec.md > Session changes reach every tab, Pages that need a session, and Blank page while the session is checked
- Current text: "**WHEN** a signed-in tab shows the blank page of an unknown URL and the user logs out in another tab - **THEN** the tab opens log in" (web-session)
- Problem:
  - Main spec `web-app-shell` › *Unknown URLs show a blank page* says the app "SHALL keep the URL the user entered. There SHALL be no redirect." D26 makes a signed-in tab leave that URL when the session ends or another user logs in.
  - Main spec `web-app-shell` › *Loading and failed pages show a blank main area* says that while a page inside the shell loads, "the shell SHALL stay usable". D7 shows no shell at all while the session is checked.
  - The delta only modifies *Failed requests are not retried automatically*. `web-session` also says an unknown URL "SHALL still show a blank page without a redirect".
- Failure scenario: A later change, or an adversary pass that works from the main specs, tests "no redirect on unknown URLs" and reports or "fixes" the D26 behavior. The same can happen with the shell during a slow refresh.
- Proposed fix: Add to `specs/web-app-shell/spec.md` under `## MODIFIED Requirements`:

```
### Requirement: Unknown URLs show a blank page
A URL that matches no page SHALL show a blank page and SHALL keep the URL the user entered. Opening it SHALL NOT redirect. The only exception is a signed-in tab whose session ends or is taken over by another user, as `web-session` › *Session changes reach every tab* defines.

#### Scenario: Unknown path
- **WHEN** the user opens `/does-not-exist`
- **THEN** a blank page is shown and the address bar still shows `/does-not-exist`

### Requirement: Loading and failed pages show a blank main area
Once the session is known, while a page inside the shell is still loading, and when it fails to load or render, its main area SHALL be blank and the shell SHALL stay usable. Until the session is known, `web-session` › *Blank page while the session is checked* applies. In development builds a failure SHALL be logged to the browser console. Production builds SHALL NOT log it.

#### Scenario: Page fails to render
- **WHEN** a page inside the shell throws while rendering
- **THEN** the `main` element is empty, the sidebar with the brand is still rendered, and navigating to `/` afterwards renders the index page inside the same shell

#### Scenario: Failure in development
- **WHEN** a page fails in a development build
- **THEN** the error is logged to the browser console
```

  In `proposal.md` › Modified Capabilities, replace the `web-app-shell` entry with: "- `web-app-shell`: *Failed requests are not retried automatically* allows the one retry after a 401 and a successful refresh. *Unknown URLs show a blank page* allows leaving the page when a session ends or changes. *Loading and failed pages show a blank main area* applies once the session is known."

  In `specs/web-session/spec.md` › Pages that need a session, replace "Opening a URL that matches no page SHALL still show a blank page without a redirect." with "Opening a URL that matches no page SHALL still show a blank page without a redirect. *Session changes reach every tab* defines when a signed-in tab leaves it."
- Upstream: no

- Note from the merge: this is finding D1, not decision D1.

### D3: The Playwright files aren't in the PRISM gates, and the list of protected files is incomplete

**Status:** applied

- Severity: major - type errors in the only tests that cover real cookies and tabs can be committed without any gate running.
- Location: tasks.md > introduction and 2.2; proposal.md > Impact
- Current text: "cover `e2e/**` and `playwright.config.ts` with `tsc -b` and ESLint, and ignore Playwright's report and result folders in git, ESLint and Prettier."
- Problem:
  - `.prism/prism.yml` says its `files` lists must hold every input a tool reads, because "A file missing here lets a change skip the step". The `typecheck` step and the `build` step (which runs `tsc -b`) list `src/**`, `scripts/**` and named config files. They don't list `e2e/**` or `playwright.config.ts`. No artifact mentions this file.
  - Task 2.2 also edits `.gitignore` and `.prettierignore`. Both are protected, like `.prism/**`, but the tasks introduction names only `package.json`, `tsconfig*.json` and `eslint.config.mjs`. Proposal › Impact names even fewer.
  - 2.2 verifies `npm run typecheck` before 1.1 has written any E2E file, if setup runs before the test-writer. `playwright.config.*` and `e2e/*` belong to the test-writer in `.claude/tdd/tdd.conf`, so the implementer can't add them. A new tsconfig with only `include` then fails with "No inputs were found". TypeScript skips that error when the config has a `files` key.
- Failure scenario: Someone later renames a helper used in `e2e/auth.spec.ts` and commits only that file. Neither the turn gate nor the commit gate type-checks it. The break shows up at the next manual E2E run, typically before a release.
- Proposed fix: In `tasks.md`, replace the introduction's first sentence with: "`package.json`, `tsconfig*.json`, `eslint.config.mjs`, `.gitignore`, `.prettierignore` and `.prism/prism.yml` are protected by `.prism/prism.yml`: ask the user before editing them."

  Replace 2.2 with: "- [ ] 2.2 [plain] Add `@playwright/test` as a dev dependency and `npm run e2e` (`playwright test`). Cover `e2e/**` and `playwright.config.ts` with `tsc -b` through a referenced `tsconfig.e2e.json` that has DOM types, and with ESLint. Give that config `\"files\": []` next to `include`, so `tsc -b` passes while the E2E files don't exist yet. Add both paths to `files` of the `typecheck` and `build` steps in `.prism/prism.yml`. Ignore Playwright's report and result folders in git, ESLint and Prettier. No gate runs the suite. Verify with `npx playwright --version`, `npm run typecheck` and `npm run lint`."

  In `proposal.md` › Impact, replace "This touches protected files (`package.json`, `tsconfig*.json`)." with "This touches protected files (`package.json`, `tsconfig*.json`, `eslint.config.mjs`, `.gitignore`, `.prettierignore`, `.prism/prism.yml`)."
- Upstream: no

### S3 / A3: A session that ends because the retry answers 401 leaves a valid refresh cookie

**Status:** applied, option 2 (decision D27)

- Severity: minor - it needs a backend that rejects a token it has just issued. The outcome is undefined, so implementers could differ.
- Location: design.md > Session > `fetchWithAuth`, steps 2 and 7; specs/web-session/spec.md > The session ends when it can't be kept
- Current text: "Retry once. If that answers 401 and the `sessionId` is unchanged, end the session as expired and return the response."
- Problem: the refresh has just set a new cookie that is valid for 30 days. The client only drops its access token, and the backend session stays active. D3 accepts a leftover cookie only for a logout request that failed. Here no request is sent at all. Steps 2 and 7 also don't say that `ended` is posted, which "every open tab" needs (A3).
- Failure scenario: a signing key problem on one backend instance makes the retry answer 401. The user of a shared computer sees "Your session has expired" and leaves. The next person reloads the page, the refresh succeeds, and they are in that user's account.
- Proposed fix, option 1 (S3), send one logout request:
  1. In design.md, add after step 7: "When the session ends because of a 401 in step 2 or 7, the refresh cookie is still valid. The session then also calls `authApi.logOut()` in the tab lock and ignores its failure, as `logOut` does. The call is skipped when this tab has a new session by the time it gets the lock."
  2. In specs/web-session/spec.md, add to the requirement text of *The session ends when it can't be kept*: "When a 401 after a successful refresh ends the session, the app SHALL send one logout request, so that a reload doesn't restore it."
  3. Extend A22 and A66 to expect one logout request.
  - Alternative: keep the current behavior and record it in `decisions.md` next to D3. A reload can then recover from a short backend fault.
- Proposed fix, option 2 (A3), leave the cookie as decision D3 does for a failed logout:
  - In specs/web-session/spec.md, add: "After a retried request that answers 401, the app SHALL NOT send a logout request. The refresh cookie stays valid, so a reload may restore the session."
  - In design.md, end steps 2 and 7 with: "post `ended` with reason `expired`. No logout request is sent."
  - Alternative for the user to choose: send one logout request in the tab lock, so the session is really revoked.
- Upstream: no

### S4: `npm run e2e` can run against a deployed backend

**Status:** applied

- Severity: minor - it needs a local override, but it breaks a hard project rule and creates accounts in a real environment.
- Location: design.md > Playwright (D10)
- Current text: "`playwright.config.ts` starts `npm run build && npm run preview` on port 4173, which proxies `/api` to `API_PROXY_TARGET`."
- Problem: AGENTS.md says E2E tests never run against Supabase or any deployed environment. `API_PROXY_TARGET` exists to point the dev server somewhere else, and nothing checks it before the suite runs.
- Failure scenario: a developer has a staging URL in `.env.local` from earlier work and runs `npm run e2e`. Every test registers a user there.
- Proposed fix:
  1. In design.md, add after that sentence: "The config reads `API_PROXY_TARGET` the same way as `vite.config.ts` and throws before starting anything when its host isn't `localhost`, `127.0.0.1` or `[::1]`. `reuseExistingServer` is `false`, so a preview server started with another target is never used."
  2. In tasks.md 9.5, add: "Verify that `API_PROXY_TARGET=https://example.com npx playwright test --list` fails with a clear message."
- Upstream: no

### T4: "Signed in" is ambiguous for a tab whose session couldn't be checked

**Status:** applied

- Severity: minor - design.md settles the behavior, but the specs allow two contradicting tests and no planned test covers the collision.
- Location: specs/web-session/spec.md > Log in and register while signed in; Session changes reach every tab
- Current text: "A signed-in user who opens `/login` or `/register` SHALL be sent to the page in `redirect` if it is valid, otherwise to the board list." and "A signed-in tab that doesn't know its user yet SHALL treat a log in elsewhere as a different user."
- Problem: After a 503 on page load the user counts as signed in, yet `/login` must show its form (D5).
  - By the first sentence, that user must be redirected away from the form.
  - By the second, a log in elsewhere sends that open form to the board list. By "each SHALL go to its own target page" it goes to `redirect`. The design's `connectSession` table says `redirect`.
- Failure scenario: The refresh fails with 503 at `/login?redirect=/boards/1`, then the user logs in in another tab. One test expects `/`, another `/boards/1`, and both quote the spec. C53 covers only the `refreshed` message.
- Proposed fix:
  - In specs/web-session/spec.md, replace the first sentence with: "A signed-in user who opens `/login` or `/register` SHALL be sent to the page in `redirect` if it is valid, otherwise to the board list. While the session couldn't be checked for a temporary reason, the form SHALL show instead."
  - Replace the second sentence with: "A signed-in tab that doesn't know its user yet SHALL treat a log in elsewhere as a different user, unless it shows log in or register. Then it SHALL go to its own target page."
  - In tests.md > C53, replace Act with: "the raw tab posts `refreshed` with `access-2` and `user` `null`, or `signedIn` with `access-2` and Ann's user (parameterized)."
- Upstream: no
- Test sketch:
  - Level: integration (route)
  - Arrange and act: refresh answers 503 at `/login?redirect=/boards/1`, then a raw tab posts `signedIn`.
  - Passes when: the URL becomes `/boards/1`.
  - Fails when: the "session changed, go to `/`" rule is checked before the form rule. The URL is then `/`.

### T5: The avatar wording contradicts the existing spec and the planned test

**Status:** applied

- Severity: minor - the existing helper already does the right thing, but the new spec text makes a correct test wrong.
- Location: specs/web-session/spec.md > Account in the sidebar
- Current text: "the sidebar SHALL show the account footer with the user's email, its first character as the avatar and the "Log out" button."
- Problem: For `ann@example.com` the first character is `a`. A52 expects `A`, and `web-board-list` › *Sidebar account footer* says "uppercased". The requirement's only scenario covers log out, so the email and avatar have no scenario here.
- Failure scenario: A tester following this spec asserts `a`. The test fails against a correct implementation, or someone "fixes" the code and breaks `web-board-list`.
- Proposed fix: in specs/web-session/spec.md, replace the description with: "On tablet and desktop the sidebar SHALL show the account footer that `web-board-list` › *Sidebar account footer* defines, with the session's email. Its "Log out" button SHALL log out." Add, and map it to A52:
  ```
  #### Scenario: Email and avatar
  - **WHEN** a user logs in as `ann@example.com`
  - **THEN** the sidebar shows `ann@example.com`, the avatar `A` and the "Log out" button
  ```
- Upstream: no
- Test sketch:
  - Level: integration (route)
  - Arrange and act: log in as `ann@example.com`.
  - Passes when: the avatar text is `A`.
  - Fails when: the shell takes the raw first character. The avatar is then `a`.

### T6: The page cache scenario can pass without the feature, and its wiring has no gated test

**Status:** applied

- Severity: minor - small feature, but a regression would go unnoticed until someone asks for an E2E run.
- Location: specs/web-session/spec.md > Restored pages are reloaded; tests.md > A63
- Current text: "**WHEN** the user leaves the app for another site, the session ends in another tab, and the user presses back" and "jsdom can't observe `location.reload()` [...] This is the only test of the wiring in `App.tsx`."
- Problem:
  - Whether "back" uses the cache is the browser's choice. If it doesn't, the page loads normally and log in shows, so the scenario holds with no implementation.
  - There is no scenario for a page load that isn't a restore, though C07 tests it.
  - The only wiring test is e2e, which no gate runs. The stated reason isn't quite right: in the installed jsdom, `location.reload()` reports "navigation to another Document" as not implemented (`node_modules/jsdom/lib/jsdom/living/window/navigation.js`). That reaches the console, so a test can see the call.
- Failure scenario: A refactor of `App.tsx` drops `reloadOnCacheRestore`. `npm test` stays green, and a restored page can show data of an ended session.
- Proposed fix:
  - In specs/web-session/spec.md, replace the scenario with:
    ```
    #### Scenario: Restored after a logout elsewhere
    - **WHEN** the browser restores the app from its back/forward cache (`pageshow` with `persisted` true) after the session has ended in another tab
    - **THEN** the page is loaded anew and log in shows

    #### Scenario: Normal page load
    - **WHEN** the page is loaded without the back/forward cache (`pageshow` with `persisted` false)
    - **THEN** the app does not reload it
    ```
  - In tests.md, update the coverage names, remove "This is the only test of the wiring in `App.tsx`." from A63, and add (and C71 to task 9.2):
    ```
    ### C71: The real app reloads a restored page
    - Source: design > Routes and wiring (`App.tsx` calls `reloadOnCacheRestore`)
    - Level: route (`App.test.tsx`)
    - Unit under test: `App`
    - Technique: wiring
    - Arrange: render `App`. Spy on `console.error` and silence it. jsdom reports `location.reload()` there as a navigation that isn't implemented.
    - Act: dispatch a `pageshow` event with `persisted` `false` on `window`, then one with `true`.
    - Expect: no such report after the first event, exactly one after the second.
    - Must fail when: `App.tsx` never calls `reloadOnCacheRestore`.
    ```
  - I read the jsdom source but didn't run this. If the report can't be caught in the Vitest setup, keep A63 as the only wiring test and say so in task 12.2.
- Upstream: no
- Test sketch:
  - Level: integration (route)
  - Arrange and act: render `App` and dispatch both events.
  - Passes when: exactly one reload attempt is reported.
  - Fails when: the wiring is missing (none reported) or `persisted` is ignored (two reported).

- Note from the merge: C71 relies on how jsdom reports `location.reload()`. The reviewer read the source and didn't run it.

### T7: A waiting tab's own refresh has no time limit in the spec

**Status:** applied with edits: without "and its request succeeds" (decision D28)

- Severity: minor - C34 pins the 1 second from the design, but tests.md isn't part of the main spec after archiving.
- Location: specs/web-session/spec.md > Tabs share one refresh > Refreshing tab closes
- Current text: "**THEN** the waiting tab sends its own refresh"
- Problem: There is no bound, so any delay satisfies the scenario until the request's own 30 second timeout ends it.
- Failure scenario: A later change raises the wait to 25 seconds. The spec still holds, while closing a tab freezes the other tab's page for that long.
- Proposed fix: in specs/web-session/spec.md, replace the THEN with: "**THEN** the waiting tab sends its own refresh within 2 seconds after the other tab closed, and its request succeeds". The 2 seconds are my suggestion and leave room around the design's 1 second. The alternative is to state exactly 1 second.
- Upstream: no
- Test sketch:
  - Level: integration (module, fake timers)
  - Arrange and act: a raw tab releases the lock without a message, then advance 2,000 ms.
  - Passes when: one refresh was sent by then.
  - Fails when: the tab waits 25 seconds. No refresh has been sent.

- Note from the merge: conflicts with A1, see *Conflicts between reviewers*.

### A4: A queued logout is assumed to hit the session the user logged out of

**Status:** applied, with the new test C75

- Severity: minor - it needs a log in form in one tab while another tab is signed in. D14 and D22 allow that, but it is rare.
- Location: specs/web-session/spec.md > Log out; design.md > Session, `logOut`
- Current text: "**`logOut`** sets `signedOut`/`none`, posts `ended`, then calls `authApi.logOut()` in the tab lock and ignores its failure."
- Assumption: No other session starts between the click on "Log out" and the moment the logout request gets the lock.
- Problem: The logout request carries no session identifier. It revokes whatever session the shared cookie belongs to when it is sent.
- Failure scenario: Tab B shows the log in form after a temporary failure (D14) and its log in is running. The user presses "Log out" in tab A, which queues behind it. The log in succeeds, sets a new cookie and posts `signedIn`, so both tabs sign in. Then A's queued logout runs, revokes the new session and clears its cookie. Both tabs look signed in, and up to 15 minutes later they show "Your session has expired".
- Proposed fix:
  - In design.md, add to `logOut`: "If this tab has received `signedIn` since the click when the lock is granted, the logout request isn't sent. The cookie then belongs to the newer log in, which wins (D4)."
  - In specs/web-session/spec.md › *Log out*, add after "It SHALL then send one logout request with the `COOKIE` transport.": "It SHALL NOT send it when a newer log in or register has replaced the session in the meantime."
- Upstream: no

### A5: Local setups are assumed to run one origin per browser profile

**Status:** applied

- Severity: minor - development only, but it looks like a bug in the refresh code.
- Location: design.md > Docs and skills (D21); tasks.md > 10.1
- Current text: "`e2e` command, and the local limits for Safari and LAN addresses."
- Assumption: All tabs that share the refresh cookie also share the Web Lock and the `BroadcastChannel`.
- Problem: Cookies ignore the port. Locks and channels are per origin, which includes the port. This project uses git worktrees, so two dev servers (`localhost:5173` and `localhost:5174`), or dev and preview together, are a normal setup. They share `cardigan_refresh_token` but not the lock.
- Failure scenario: A developer has two worktrees open in one Chrome profile. Logging in on one replaces the other's cookie, so the other later refreshes into that user's session. Refreshes at the same time count as reuse and revoke the session. The developer then looks for a bug in the shared refresh.
- Proposed fix:
  - In design.md › Docs and skills, replace the quoted text with: "`e2e` command, and the local limits: Safari, LAN addresses, and two local servers on different ports in one browser profile. Those share the refresh cookie but not the lock or the channel, so they can end each other's session. Use separate browser profiles."
  - In tasks.md 10.1, replace "the local limits for Safari and LAN addresses" with "the local limits for Safari, LAN addresses and two local ports in one browser profile".
- Upstream: no

### D4: `createRequests(fetch)` in task 3.3 bypasses MSW

**Status:** applied

- Severity: minor - the existing tests catch it at once, but following the task as written can't meet its own verify step.
- Location: tasks.md > 3.3
- Current text: "build `requestJson` and `requestVoid` with `createRequests(fetch)` for now"
- Problem: This captures the global `fetch` when `httpClient.ts` is imported. MSW replaces `globalThis.fetch` later, in `server.listen()` inside `beforeAll`. Today `send` looks up `fetch` on every call. The plain fallback in `currentSession.ts` has the same trap, and the design doesn't mention it.
- Failure scenario: After 3.3, the tests in `httpClient.test.ts` and `httpClient.acceptance.test.ts` send real requests to `http://api.test` and fail with the kind `network`. The same happens after 6.4 if `fetchWithAuth` stores `fetch` as its default.
- Proposed fix: In `tasks.md` 3.3, replace "`createRequests(fetch)` for now" with "`createRequests((url, init) => fetch(url, init))` for now, so the global `fetch` is looked up on every call and MSW can replace it".

  In `design.md` › Session, change the doc comment of `fetchWithAuth` in `currentSession.ts` to: "/** Looks up the installed session on every call. Without one it calls the global `fetch`, also looked up on every call, so `core/api` works on its own and MSW can replace it. */"
- Upstream: no

### D5: design.md doesn't explain how the new `Session` relates to `AuthSession` and why `AppShell` gets the account twice

**Status:** applied

- Severity: minor - it is easy to pick the wrong type or path, but the result still works.
- Location: design.md > Decisions > Session, and Routes and wiring (`AppShell` bullet)
- Current text: "`AppShell` gets an optional `account` prop (`{ email: string | null; onLogOut: () => void }`) and builds the footer with `sidebarAccount` from the boards feature."
- Problem:
  - `core/auth` already has `AuthSession`, returned by `useSession()` and built by `createFakeSession`. The change adds `Session`, which `useSession()` does not return. Nothing says which one features may use.
  - `SignedInShell` provides the account through `SessionProvider` and also passes it as a prop. Main spec `web-auth` › *Session interface for the app* asks for one session interface. The prop has a reason, because existing route tests render `AppShell` without a provider and `useSession()` throws there, but the design doesn't give it.
- Failure scenario: `web-boards-connect` builds the phone menu, takes `Session` from the router context instead of `useSession()`, and gives feature code access to `fetchWithAuth` and `logIn`.
- Proposed fix: Add to `design.md` after the `createSession.ts` code block: "`Session` is the app-wide session object. Only `src/app` and `core/auth` use it. `createAuthActions` gets just its `logIn` and `register`. Signed-in screens keep using the existing `AuthSession` from `useSession()`, which holds only `email` and `logOut`. `SignedInShell` builds it from the `Session`."

  Append to the `AppShell` bullet: "It is a prop, not `useSession()`, so the shell can still render without a session in route tests. `SignedInShell` fills the prop and the provider from the same `AuthSession`."
- Upstream: no

### D6: design.md and tests.md use different protected requests after a restore

**Status:** applied

- Severity: minor - the test writer has two instructions, and the design's choice makes request counts ambiguous.
- Location: design.md > Tests, second bullet
- Current text: "After the session is restored, requests are made with `requestJson('GET', '/users/me', currentUserDtoSchema)`, and only against the tab rendered last, since `installSession` keeps one session."
- Problem: `tests.md` › Shared setup uses `requestJson('GET', '/boards', z.unknown())`, "so it can't be confused with the email request to `/users/me`". For earlier tabs it uses the `fetchWithAuth` of the returned `session`.
- Failure scenario: A test written from the design counts `/users/me` requests while the session also loads the email from there. A check such as "the probe was sent exactly once" then fails or passes by accident.
- Proposed fix: In `design.md`, replace that sentence with: "After the session is restored, requests are made with `requestJson('GET', '/boards', z.unknown())`, so they can't be confused with the session's own email request. They go out from the tab rendered last, since `installSession` keeps one session. Requests from an earlier tab use the `fetchWithAuth` of the `session` that `renderAppAt` returned."
- Upstream: no

## Security analysis

### Trust boundaries

#### Boundary: `redirect` search parameter
- Attacker position: anyone who can get a user to click a `/login?redirect=...` link.
- Attack path: use a value that looks like a path but resolves to another origin, so the freshly logged-in user lands on a phishing page.
- What they gain: an open redirect right after login.
- What stops it: `web-session` > *Redirect stays inside the app*. design.md resolves the value with `new URL`, compares the origin, and refuses `//` both before and after resolving. A46, A47 and C01–C05 cover tabs, line breaks, backslashes, `/.//`, `/boards/..//` and the placeholder host. An encoded `/login` can slip past the auth-page check, but it only lands on the app's own login route. No finding.

#### Boundary: Refresh cookie shared by tabs whose tokens and users live in memory
- Attacker position: a second person using the same browser profile, or nobody (an accident).
- Attack path: the cookie changes to Bob's session, and a tab still signed in as Ann doesn't hear about it. Its next refresh returns Bob's access token.
- What they gain: Ann's screen acts on Bob's account. Ann's pending writes are sent as Bob.
- What stops it: only the `signedIn` message. design.md lists a missed message as an accepted risk, but `decisions.md` has no such decision. See **S1**.

#### Boundary: One user's data to the next user in the same tab
- Attacker position: the next user of a shared browser.
- Attack path: Bob logs in while Ann's page is still mounted.
- What they gain: they can read Ann's data.
- What stops it: `cancelQueries()` and `clear()`, plus navigation. That isn't enough when the target is the page already open. See **S2 / A2 / D2**.

#### Boundary: API responses (401s and malformed bodies)
- Attacker position: a faulty proxy or captive portal.
- Attack path: answer 401 with non-backend content to force a logout, or send a 200 without a token.
- What they gain: a forced logout, or a broken session.
- What stops it: a refresh only counts as rejected with the exact code `INVALID_REFRESH_TOKEN` (A24, C23). Login responses are parsed with Zod (A07). No finding for this path. The case where the retry answers 401 again is **S3 / A3**.

#### Boundary: Login, register, refresh and logout as CSRF targets
- Attacker position: another website.
- Attack path: make the browser call these endpoints with the cookie.
- What they gain: a forced refresh or logout.
- What stops it: the `SameSite=Strict` cookie limited to the auth path, same-origin hosting, and `Authorization` headers on all other requests. Credentials mode stays `same-origin`. No finding.

#### Boundary: `BroadcastChannel`
- Attacker position: a script on the same origin.
- Attack path: read access tokens from messages, or post a forged `signedIn`.
- What they gain: an access token.
- What stops it: only same-origin scripts can reach the channel, and such a script could already call the API as the user. Messages are checked with a schema, and the refresh token never passes through. D15 settles this. No finding.

#### Boundary: Route guard
- Attacker position: a signed-out visitor.
- Attack path: open a protected URL directly.
- What they gain: at most the static app shell.
- What stops it: `beforeLoad` awaits `ensureSession()`, and the backend enforces access. The "signed in" state after a temporary failure (D14) holds no token and shows no data. No finding.

#### Boundary: Browser storage, URL and console
- Attacker position: the next user of the browser, or a script that reads storage.
- Attack path: look for tokens or the email that were left behind.
- What they gain: an access token or personal data.
- What stops it: *No tokens in browser storage*, with A08 and A59. No finding.

#### Boundary: Playwright suite to the backend
- Attacker position: none. This is a configuration mistake.
- Attack path: `API_PROXY_TARGET` in `.env.local` points to a deployed backend when `npm run e2e` runs.
- What they gain: nothing, but test accounts are created in a real environment.
- What stops it: nothing in this change. See **S4**.

### Test versus production

#### Invariant: Nothing of an ended session stays > Request from the old session
- What a test would do: post `signedIn`, or log out and log in within one process, and check that `sessionId` changes (A38, A41, C44).
- What differs in production: a tab can be closed after its login request was sent. `keepalive` is there so the cookie still gets stored, but the JavaScript that would post `signedIn` is gone. Frozen tabs can also miss the 1 s wait.
- How it fails: the cookie is Bob's and Ann's tab keeps its `sessionId`. The shared refresh returns Bob's token, and the retry goes out with it. C45 asserts this unsafe handling: a `refreshed` message with `user: null` keeps Ann and adopts the new token.
- What would close the gap: check the user before adopting a token (**S1**).

#### Invariant: Nothing of an ended session stays > Next user / Different user
- What a test would do: put data into `queryClient`, switch users, and check that the cache is empty (A37, A41, A67, C68).
- What differs in production: real pages have mounted `useQuery` observers and local state. `/` is a `BlankPage` in this change.
- How it fails: `QueryCache.clear()` in the installed version 5.108.2 removes queries but doesn't notify mounted observers. At `/`, going to `/` doesn't remount the page. The cache is empty and the tests pass, while Ann's boards stay on screen.
- What would close the gap: remount per session, plus a test with a mounted query (**S2 / A2 / D2**).

#### Invariant: Tabs share one refresh / Auth requests never overlap
- What a test would do: use in-memory tabs with one lock and one channel.
- What differs in production: locks and messages cross processes, so the lock can be granted before the message arrives.
- How it fails: no realistic gap for a single user. The 1 s wait covers the ordering (C34), `createBrowserAuthTabs` is tested with the real Web Locks and `BroadcastChannel` in Node, and A60 and A61 use real tabs. Asking with `ifAvailable` first and queueing second leaves a window of milliseconds in which another tab can overtake. I found no realistic security effect.
- What would close the gap: nothing needed beyond S1.

#### Invariant: The session ends when it can't be kept
- What a test would do: the fake backend rejects the refresh, or always answers 401 to the probe (A21, A22).
- What differs in production: a rejected refresh clears the cookie. A retry that answers 401 doesn't, because the refresh just set a new 30-day cookie.
- How it fails: A22 stops at the banner. In production a reload signs the user back in.
- What would close the gap: **S3 / A3**.

#### Invariant: Log out
- What a test would do: hold the logout response or make it fail (A34–A36).
- What differs in production: a closed tab or a missing network can stop the request.
- How it fails: the cookie stays valid. D3 accepts this, so it isn't a finding.
- What would close the gap: nothing, settled.

#### Invariant: No tokens in browser storage
- What a test would do: check storage and the console in jsdom (A08) and in Chromium (A59).
- What differs in production: nothing relevant, A59 runs the built app.
- How it fails: no realistic gap found.
- What would close the gap: nothing needed.

#### Invariant: Redirect stays inside the app
- What a test would do: call `safeRedirectPath` and log in with bad values.
- What differs in production: the browser's URL parser instead of Node's. Both follow the WHATWG rules.
- How it fails: no realistic gap found.
- What would close the gap: nothing needed.

## Assumptions safe to leave implicit

| Assumption | Where it is implied | Why it is safe |
|---|---|---|
| A protected request that answered 401 was not executed | spec › Refresh and retry after a 401 | The backend authenticates in its security filter, before any controller runs, so repeating a POST can't apply it twice. |
| Request bodies can be sent twice | spec › Body is sent again; design › `fetchWithAuth` | The request code only sends JSON strings and `FormData`, never streams. |
| The new token's lifetime doesn't matter to a tab that adopts it up to 1 s late | design › Shared refresh step 2 | Tokens live 15 minutes, and a 401 stays authoritative. |
| The device clock is right | spec › Expiry time passed | The client doesn't use the clock for session decisions (D2). |
| Old and new app versions in different tabs understand each other | design › Tabs | Messages are schema-checked and unknown ones ignored. Without a message, a tab refreshes itself after 1 s. |
| The lazily loaded `/login` file still exists after a deployment | design › Routes (a session that expires in an old tab) | The installed TanStack Router reloads the page once when a module is missing, and the guard then runs again. At most the expired banner is lost. |
| The browser accepts cookies | spec › The session is restored on page load | If cookies are blocked, a reload shows plain log in. The failure is visible and exposes no data. |
| A log in that fails in the client set no cookie | spec › Response doesn't match the contract | If it did set one, the credentials were correct and a reload signs in the user who typed them. |
| Port 4173 is free for the E2E run | design › Playwright | Unless server reuse is turned on, Playwright stops with an error when the port is taken. |
| The local rate limit doesn't hit the E2E suite | design › Playwright | Limits count per email, and each test registers its own. |
| The backend with the cookie transport is available before this client | proposal › Impact | The endpoints are in the committed contract, task 2.1 checks them, and production hosting is out of scope. |

## New abstractions

| Abstraction | Decision |
|---|---|
| `createRequests`, `FetchFn`, `Requests` (`core/api/requests.ts`) | Fine as is. Two real uses (with auth and plain), reason in D12, and it avoids an import cycle. |
| `authApi` (`logIn`, `register`, `refresh`, `logOut`) | Fine as is. Same place as in the `react-security` skill. |
| `createSession`, `Session`, `SessionState` | Keep and document. The factory is justified (several tabs in one process, alternative rejected in the design). Its relation to `AuthSession` is missing, see D5. |
| `currentSession` (`installSession`, `fetchWithAuth`) | Fine as is. It is a replaceable global, needed so `requestJson` and `requestVoid` keep their signatures. D4 covers the fallback's wording. |
| `AuthTabs`, `AuthMessage`, `createBrowserAuthTabs` | Fine as is. Two implementations, because jsdom has no Web Locks. localStorage events and a SharedWorker are considered and rejected. |
| `createInMemoryAuthTabs` | Fine as is. Test code in a `testing/` folder, as the project does elsewhere. |
| `connectSession` | Fine as is. It keeps routing and the query cache out of `core/auth`. |
| `safeRedirectPath`, `redirectParam` | Fine as is. No existing equivalent in `src`. The skill's prefix check is replaced for a stated reason. |
| `reloadOnCacheRestore` | Fine as is. Small, and its parameters make it testable. |
| `SignedInShell` and the `account` prop on `AppShell` | Keep and document, see D5. `SignedInShell` also needs the `sessionId` key from D2. |
| `session` in `RouterContext` | Fine as is. Follows the existing `queryClient` pattern. |
| `authFailureFrom`, `createAuthActions` (`features/auth/api`) | Fine as is. Fits the feature's injected `LogIn` and `Register` types and the lint boundaries. |

## Coverage

- Artifacts reviewed: `proposal.md`, `specs/web-session/spec.md`, `specs/web-app-shell/spec.md`, `design.md`, `tasks.md`, `tests.md`, with `decisions.md` as settled input
- Missing artifacts: none
- Testability: 24 requirements, 66 scenarios and 138 planned tests checked by name. 7 requirements flagged, with existing scenarios flagged in 2 of them. Finding T1 is against `tests.md` only.
- Security: 9 trust boundaries and 7 invariants. `keepalive` cookies, frozen tabs and the back/forward cache weren't checked in a real browser.
- Hidden assumptions: not applicable are locale and text, disk and memory limits, and device permissions. Whether Safari on iOS can suspend a background tab that holds the Web Lock is unchecked and needs a device.
- Design contract: code mode. All standard artifacts, the main spec `web-app-shell`, the affected code and configs, and the two other active changes were checked. No conflict with `web-api-client` or `web-card-dnd-and-filter`.
- `tests.md`: the security, assumptions and design reviewers read only parts of it in full.
- Nothing was run: no tests, builds or browser checks. The findings come from reading artifacts, code and library sources.
- Reviewers that did not complete: none
- Findings dropped because their evidence did not exist: 0
- Findings dropped because they challenged decisions.md: 0
- Merge: done in the session that wrote these artifacts, by the user's choice. The four reviewers started without that history.
