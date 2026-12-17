# web-session Specification

## Purpose
Defines how the web app starts, restores, keeps and ends a user's session, in one tab and across all open tabs, which pages need a session, and where users land after logging in and out. Shared token rules come from `api-auth-tokens`.

## Requirements

### Requirement: Log in and register start a session
A successful log in or register SHALL start a session with the access token and the user from the response. Both requests SHALL ask for the `COOKIE` refresh token transport. Register SHALL NOT need a second log in. A failed request SHALL start no session.

#### Scenario: Log in
- **WHEN** the user logs in with a correct email and password
- **THEN** the request carries `refreshTokenTransport` `COOKIE`, the user is signed in, and the next protected request carries the access token from the response

#### Scenario: Register
- **WHEN** register succeeds
- **THEN** the user is signed in without a log in request

#### Scenario: Wrong password
- **WHEN** log in fails with 401 `INVALID_CREDENTIALS`
- **THEN** the user stays signed out, no refresh is sent, and the form shows its wrong credentials state

### Requirement: Auth failures reach the form
A failed log in or register SHALL be passed to the form as the failures `web-auth` defines: wrong credentials (401 `INVALID_CREDENTIALS` on log in), used email (409 with `ALREADY_USED` for `email` on register), rate limit (429), invalid fields (`VALIDATION_FAILED`), and the general failure for everything else, including a response that doesn't match the contract.

#### Scenario: Used email
- **WHEN** register answers 409 `CONFLICT` with the field error `ALREADY_USED` for `email`
- **THEN** the email field shows "An account with this email already exists."

#### Scenario: Rate limit
- **WHEN** log in answers 429 `RATE_LIMITED` with `Retry-After: 12`
- **THEN** the banner reads "Too many attempts. Try again in 12 seconds."

#### Scenario: Conflict on another field
- **WHEN** register answers 409 without an `ALREADY_USED` field error for `email`
- **THEN** the general failure banner shows

#### Scenario: Response doesn't match the contract
- **WHEN** log in answers 200 without an access token
- **THEN** the general failure banner shows and the user stays signed out

### Requirement: No tokens in browser storage
The access token SHALL be held in memory only and SHALL NOT be written to `localStorage`, `sessionStorage`, IndexedDB, a cookie, the URL or the console. The app SHALL NOT keep the user's email or any flag about the session in browser storage.

#### Scenario: Storage after log in
- **WHEN** the user has logged in
- **THEN** `localStorage`, `sessionStorage` and `document.cookie` are empty of any session data

### Requirement: The session is restored on page load
On page load the app SHALL restore the session with one refresh request before it shows a page that depends on the session. A successful refresh SHALL sign the user in. A refresh rejected with 401 `INVALID_REFRESH_TOKEN` SHALL leave the user signed out, without the session expired banner.

#### Scenario: Reload while signed in
- **WHEN** a signed-in user reloads `/`
- **THEN** one refresh request is sent and the app shell shows

#### Scenario: First visit
- **WHEN** someone without a refresh cookie opens `/`
- **THEN** the refresh answers 401 `INVALID_REFRESH_TOKEN` and log in shows without a banner

### Requirement: Blank page while the session is checked
Until the session is known, a page that needs a session, `/login` and `/register` SHALL show a blank page, without the app shell and without a form.

#### Scenario: Slow refresh
- **WHEN** a user opens `/` and the refresh request has not answered yet
- **THEN** neither the sidebar nor the log in form is shown

### Requirement: Temporary failure on page load
When the refresh on page load fails for any reason other than 401 `INVALID_REFRESH_TOKEN`, pages that need a session SHALL open as signed in, and the next protected request SHALL refresh before it is sent. `/login` and `/register` SHALL show their form.

#### Scenario: Backend down
- **WHEN** a user opens `/` and the refresh answers 503
- **THEN** the app shell shows with an empty email, and no log in page is shown

#### Scenario: Next request refreshes first
- **WHEN** the refresh on page load failed with 503 and a protected request starts after the backend is back
- **THEN** one refresh is sent first and the protected request carries its access token

#### Scenario: Log in page while the backend is down
- **WHEN** a user opens `/login` and the refresh can't reach the backend
- **THEN** the log in form shows without a banner

### Requirement: Refresh and retry after a 401
A protected request that answers 401 SHALL cause one refresh and one retry with the new access token. Requests that fail at the same time SHALL share the refresh. The app SHALL NOT refresh early because of `accessTokenExpiresAt`. A request that failed with an access token that has been replaced in the meantime SHALL be retried without another refresh, unless a refresh is running in any tab. Then it SHALL wait for that refresh and be retried with its token.

#### Scenario: Expired access token
- **WHEN** a protected request answers 401 and the refresh succeeds
- **THEN** the request is sent once more with the new access token and the caller gets that response

#### Scenario: Several requests at once
- **WHEN** three protected requests answer 401 at the same time
- **THEN** one refresh is sent and each request is retried once

#### Scenario: Body is sent again
- **WHEN** a POST with a JSON body answers 401 and the refresh succeeds
- **THEN** the retry has the same method, body and content type

#### Scenario: Late 401 with an old token
- **WHEN** a protected request sent with an old access token answers 401 after a refresh has already replaced that token
- **THEN** it is retried with the current access token and no second refresh is sent

#### Scenario: Late 401 during a newer refresh
- **WHEN** a request sent with token A answers 401 after token B has replaced A, and the refresh that replaces B with C is still running
- **THEN** the request waits for that refresh, is retried once with C and never with B, and the session stays active

#### Scenario: Newer refresh runs in another tab
- **WHEN** the same happens while another tab runs the refresh from B to C
- **THEN** the request is retried once with C, and only that one refresh is sent

#### Scenario: Expiry time passed
- **WHEN** `accessTokenExpiresAt` is in the past on the device clock
- **THEN** a protected request is sent with the access token and without a refresh first

#### Scenario: Other errors
- **WHEN** a protected request answers 403, 404 or 500
- **THEN** no refresh is sent and the request is not repeated

### Requirement: The session ends when it can't be kept
A refresh rejected with 401 `INVALID_REFRESH_TOKEN`, and a retried request that answers 401 again with the current access token, SHALL end the session as expired in every open tab. The request SHALL fail with the kind `unauthorized`. After a retried request that answers 401, the app SHALL NOT send a logout request. The refresh cookie stays valid, so a reload may restore the session.

#### Scenario: Refresh rejected
- **WHEN** a protected request answers 401 and the refresh answers 401 `INVALID_REFRESH_TOKEN`
- **THEN** log in shows "Your session has expired. Log in again to continue."

#### Scenario: Refreshed before sending
- **WHEN** a signed-in tab without an access token refreshes successfully, sends a protected request and gets a 401
- **THEN** the request is not sent again, no second refresh is sent, and the session ends as expired

#### Scenario: Retry answers 401
- **WHEN** the refresh succeeds and the retried request answers 401
- **THEN** no second refresh is sent and log in shows the session expired banner

### Requirement: A 401 for a replaced token keeps the session
When a request that has used its one refresh answers 401, but its access token has been replaced while it ran, the session SHALL stay active. The request SHALL fail with the kind `unauthorized` and SHALL NOT be sent again.

#### Scenario: Token replaced during the retry
- **WHEN** a retry runs with token B, another tab replaces B with C, and the retry then answers 401
- **THEN** the request fails with the kind `unauthorized`, every tab stays signed in, and the next protected request carries C

### Requirement: Other refresh failures keep the session
When a refresh fails for any reason other than 401 `INVALID_REFRESH_TOKEN`, the user SHALL stay signed in. The waiting requests SHALL fail with the kind and status of the failed refresh. A later protected request SHALL try a refresh again.

#### Scenario: Server error on refresh
- **WHEN** a protected request answers 401 and the refresh answers 503
- **THEN** the request fails with the kind `server` and the user stays on the page

#### Scenario: 401 that isn't from the backend
- **WHEN** the refresh answers 401 with an HTML body
- **THEN** the user stays signed in and the request fails with the kind `unauthorized`

#### Scenario: Recovery
- **WHEN** the refresh failed with a network error and a later protected request answers 401 with the network back
- **THEN** a new refresh is sent and that request succeeds

### Requirement: Cancelling and timeouts with a refresh
Cancelling a request that waits for a refresh SHALL reject that request at once and SHALL NOT cancel the refresh for other requests. The request timeout of `web-api-client` SHALL cover the whole call, including the refresh and the retry.

#### Scenario: One of two requests is cancelled
- **WHEN** two requests wait for the same refresh and the caller cancels the first
- **THEN** the first rejects with its abort reason, and the second is retried after the refresh

#### Scenario: Refresh hangs
- **WHEN** a request answers 401 and the refresh has not answered 30 seconds after the request started
- **THEN** the request fails with the kind `timeout`

#### Scenario: Retry hangs
- **WHEN** a request answers 401, the refresh succeeds, and the retry has not answered 30 seconds after the request started
- **THEN** the request fails with the kind `timeout` and the user stays signed in

#### Scenario: Cancelled during the retry
- **WHEN** the caller cancels a request while its retry is running
- **THEN** the request rejects with its abort reason

### Requirement: Tabs share one refresh
Tabs that need a new access token at the same time, including while loading, SHALL send one refresh request in total, and each tab SHALL continue with the access token from it. A failed refresh SHALL count for every waiting tab. When the refreshing tab closes before it has shared a result, a waiting tab SHALL refresh itself.

#### Scenario: Two tabs get a 401
- **WHEN** protected requests in two tabs answer 401 at the same time
- **THEN** one refresh is sent and both tabs retry with its access token

#### Scenario: Two tabs load together
- **WHEN** two tabs of a signed-in user load at the same time
- **THEN** one refresh is sent and both show the app

#### Scenario: Refreshing tab closes
- **WHEN** a tab closes during its refresh without sharing a result while another tab waits
- **THEN** the waiting tab sends its own refresh within 2 seconds after the other tab closed

#### Scenario: Shared refresh fails
- **WHEN** a tab's refresh answers 503 while another tab waits for it
- **THEN** the waiting tab sends no refresh of its own and its request fails with the kind `server`

### Requirement: Auth requests never overlap
Log in, register, refresh and logout requests SHALL run one after another across all tabs of the browser, so that no late response can replace or clear a newer refresh cookie. This holds as long as the tab that sent the request stays open. When that tab closes or reloads during the request, the next auth request SHALL NOT wait for it. If the backend then rejects a refresh as reused, the session ends like after any rejected refresh.

#### Scenario: Log out during a refresh
- **WHEN** the user logs out while a refresh is running
- **THEN** the logout request is sent after the refresh has finished, and the user stays signed out whatever the refresh returns

#### Scenario: Log in during another tab's refresh
- **WHEN** the user submits log in while another tab's refresh is running
- **THEN** the log in request is sent after that refresh has finished

### Requirement: Log out
Log out SHALL end the session in the app at once, without waiting for the backend. It SHALL then send one logout request with the `COOKIE` transport. It SHALL NOT send it when a newer log in or register has replaced the session in the meantime. A failure of that request SHALL be ignored and SHALL NOT be repeated or remembered.

#### Scenario: Log out
- **WHEN** the user clicks "Log out"
- **THEN** log in shows without a banner and a logout request with `refreshTokenTransport` `COOKIE` is sent

#### Scenario: Backend unreachable
- **WHEN** the user logs out and the logout request fails
- **THEN** log in still shows and no error is shown

#### Scenario: Reload after a failed logout
- **WHEN** the logout request never reached the backend and the user reloads the page
- **THEN** the session is restored, because the refresh cookie is still valid

### Requirement: Nothing of an ended session stays
When a session ends or another user takes over, all loaded server data and everything an open page still holds, such as dialogs and typed text, SHALL be dropped before another user can see it. A response of the ended session SHALL NOT sign the user in again. A request that started in it SHALL NOT be sent with another session's access token. This covers changes the tab was told about. A tab that missed a log in elsewhere can't tell that its refreshed token is another user's.

#### Scenario: Next user
- **WHEN** Ann logs out and Bob logs in in the same tab
- **THEN** none of Ann's loaded data is shown or reused

#### Scenario: Request from the old session
- **WHEN** a request of Ann's session is waiting for a refresh, the session ends, and Bob logs in
- **THEN** the request fails with the kind `unauthorized` and is not sent with Bob's access token

#### Scenario: Other user on the same page
- **WHEN** Ann's tab shows `/` with loaded data and Bob logs in in another tab
- **THEN** the page is built anew for Bob, and none of Ann's data or input is left on it

### Requirement: An open toast closes with the session
When a session ends or another user takes over, an open toast SHALL close. A refresh or a log in of the same user SHALL NOT close it.

#### Scenario: Open toast
- **WHEN** an error toast is showing and the session ends, or another user takes over
- **THEN** the toast closes

### Requirement: Session changes reach every tab
Log out in one tab SHALL sign out all tabs, showing log in without a banner. Log in or register in one tab SHALL sign in tabs that show log in or register, and each SHALL go to its own target page. A tab signed in as a different user SHALL drop its data and open the board list as the new user. A tab signed in as the same user SHALL stay where it is.

#### Scenario: Log out in another tab
- **WHEN** the user logs out in one of two tabs
- **THEN** the other tab shows log in without a banner and without a `redirect` parameter

#### Scenario: Log in in another tab
- **WHEN** two tabs show log in, the second with `redirect=/boards/1`, and the user logs in in the first
- **THEN** the second tab opens `/boards/1`, signed in, without a request of its own to log in

#### Scenario: Register in another tab
- **WHEN** two tabs are signed out, the second on `/register` with `redirect=/boards/1`, and the user registers in the first
- **THEN** the second tab opens `/boards/1`, signed in, without a request of its own to register

#### Scenario: Same user
- **WHEN** a tab is signed in as Ann on a page and Ann logs in in another tab
- **THEN** the first tab stays on that page and keeps its loaded data

#### Scenario: Different user
- **WHEN** a tab is signed in as Ann and Bob logs in in another tab
- **THEN** Ann's tab drops its data, opens `/` and shows Bob's email

#### Scenario: Unknown URL
- **WHEN** a tab that isn't signed in shows the blank page of an unknown URL and the user logs in in another tab
- **THEN** the blank page and its URL stay

#### Scenario: Signed in on an unknown URL
- **WHEN** a signed-in tab shows the blank page of an unknown URL and the user logs out in another tab
- **THEN** the tab opens log in

### Requirement: A log in wins over a log out at the same time
When a log in or register in one tab succeeds while a log out in another tab still waits to send its request, the log in SHALL win. All tabs SHALL end up signed in as the user who logged in, and no logout request SHALL be sent.

#### Scenario: Messages cross
- **WHEN** Bob's log in finishes in one tab at the moment another tab logs out
- **THEN** both tabs end up signed in as Bob and no logout request is sent

### Requirement: Log in elsewhere while the user is unknown
A signed-in tab that doesn't know its user yet SHALL treat a log in elsewhere as a different user, unless it shows log in or register. Then it SHALL go to its own target page.

#### Scenario: User not known yet
- **WHEN** a signed-in tab has not loaded its user's email and Ann logs in in another tab
- **THEN** the first tab drops its data, opens `/` and shows Ann's email

### Requirement: Pages that need a session
Every page inside the app shell SHALL need a session. A signed-out user who opens one SHALL be sent to `/login` with the page in the `redirect` parameter. Opening a URL that matches no page SHALL still show a blank page without a redirect. *Session changes reach every tab* defines when a signed-in tab leaves it.

#### Scenario: Protected page while signed out
- **WHEN** a signed-out user opens a protected page with the path `/boards/1?q=bug#top`
- **THEN** `/login` opens with that path, query string and hash in `redirect`

#### Scenario: Board list while signed out
- **WHEN** a signed-out user opens `/`
- **THEN** `/login` opens without a `redirect` parameter

#### Scenario: Session expires on a page
- **WHEN** the session expires while the user is on a protected page other than the board list
- **THEN** `/login` opens with that page in `redirect` and shows the session expired banner

### Requirement: Landing page after log in and register
After log in or register the app SHALL open the page in `redirect`, or the board list when there is none or it isn't valid. The browser's back button SHALL NOT lead back to the form. The links between log in and register SHALL keep `redirect`.

#### Scenario: Back to the requested page
- **WHEN** the user logs in on `/login` with `redirect` `/boards/1?q=bug#top`
- **THEN** the app opens `/boards/1?q=bug#top`

#### Scenario: Register instead
- **WHEN** the user opens `/login` with `redirect` `/boards/1`, follows "Create one" and registers
- **THEN** the app opens `/boards/1`

#### Scenario: After an explicit logout
- **WHEN** the user logs out on a board and logs in again
- **THEN** the board list opens

### Requirement: Redirect stays inside the app
`redirect` SHALL only be followed when it is a path on the app's own origin that starts with a single `/` after the browser's URL rules are applied, and isn't `/login` or `/register`. Any other value SHALL be treated as missing.

#### Scenario: Other sites
- **WHEN** `redirect` is `https://evil.example`, `//evil.example`, `/\evil.example`, `/` followed by a tab and `/evil.example`, `/.//evil.example`, `//app.invalid/boards`, `javascript:alert(1)` or `boards/1`
- **THEN** the board list opens after log in

#### Scenario: Auth pages
- **WHEN** `redirect` is `/login`, `/login/`, `/login?redirect=/login` or `/register`
- **THEN** the board list opens after log in

### Requirement: Log in and register while signed in
A signed-in user who opens `/login` or `/register` SHALL be sent to the page in `redirect` if it is valid, otherwise to the board list. While the session couldn't be checked for a temporary reason, the form SHALL show instead.

#### Scenario: Signed in on log in
- **WHEN** a signed-in user opens `/login`
- **THEN** `/` opens and no form shows

#### Scenario: Signed in with a redirect
- **WHEN** a signed-in user opens `/register` with `redirect` `/boards/1`
- **THEN** `/boards/1` opens

### Requirement: Session expired banner lasts for one visit
The session expired banner SHALL only show on the log in page that the expired session opened. After the user leaves log in, reloads the page or logs in, it SHALL NOT show again for that expiry.

#### Scenario: Register and back
- **WHEN** log in shows the session expired banner and the user opens register and then log in again
- **THEN** log in shows no banner

#### Scenario: Form already open
- **WHEN** `/login` shows its form because the session couldn't be checked, and another tab's refresh is then rejected
- **THEN** the form keeps the typed values and the `redirect` parameter and shows no banner

### Requirement: User's email
The session SHALL hold the email from the log in or register response. After a page load the app SHALL load it once with the current-user endpoint. While it is unknown, and when loading it fails, it SHALL stay empty without an error. After a failure it SHALL be loaded again after the next successful refresh, also when another tab did that refresh.

#### Scenario: After log in
- **WHEN** the user logs in and the response holds `ann@example.com`
- **THEN** the sidebar shows `ann@example.com` and no current-user request is sent

#### Scenario: After a reload
- **WHEN** a signed-in user reloads the page
- **THEN** the app sends one current-user request and the sidebar shows its email

#### Scenario: Email fails to load
- **WHEN** the current-user request answers 500 after a reload
- **THEN** the sidebar shows no email and no error, and the request is sent again after the next successful refresh

### Requirement: Account in the sidebar
On tablet and desktop the sidebar SHALL show the account footer that `web-board-list` › *Sidebar account footer* defines, with the session's email. Its "Log out" button SHALL log out.

#### Scenario: Email and avatar
- **WHEN** a user logs in as `ann@example.com`
- **THEN** the sidebar shows `ann@example.com`, the avatar `A` and the "Log out" button

#### Scenario: Log out from the sidebar
- **WHEN** a signed-in user presses "Log out" in the sidebar
- **THEN** the session ends without a confirmation

### Requirement: Restored pages are reloaded
When the browser shows the app again from its back/forward cache, the app SHALL reload the page.

#### Scenario: Restored after a logout elsewhere
- **WHEN** the browser restores the app from its back/forward cache (`pageshow` with `persisted` true) after the session has ended in another tab
- **THEN** the page is loaded anew and log in shows

#### Scenario: Normal page load
- **WHEN** the page is loaded without the back/forward cache (`pageshow` with `persisted` false)
- **THEN** the app does not reload it
