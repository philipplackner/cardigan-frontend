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
