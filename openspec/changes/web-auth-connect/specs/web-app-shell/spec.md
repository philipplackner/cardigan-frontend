# Spec Delta

## MODIFIED Requirements

### Requirement: Failed requests are not retried automatically
A request for server data or a change that fails SHALL NOT be repeated automatically. The only exception is the single retry after a 401 and a successful refresh, as `web-session` defines. A request made while the browser is offline SHALL be sent at once and SHALL NOT be held to be sent when the network returns.

#### Scenario: Load fails
- **WHEN** loading a page's data fails with anything other than a 401
- **THEN** exactly one request was sent

#### Scenario: Change made offline
- **WHEN** the browser is offline and the user starts a change
- **THEN** the request fails at once, and no request is sent when the network comes back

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
