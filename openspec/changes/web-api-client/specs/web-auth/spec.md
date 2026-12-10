# Spec Delta

## MODIFIED Requirements

### Requirement: Rate limited
When log in or register fails with 429 `RATE_LIMITED`, the screen SHALL show the error banner "Too many attempts. Try again in {time}." {time} SHALL come from `Retry-After`. It SHALL be in seconds below 60 and otherwise in whole minutes rounded up, with singular and plural forms. The banner SHALL NOT count down. The button SHALL stay enabled.

#### Scenario: Twelve seconds
- **WHEN** log in fails with 429 and `Retry-After: 12`
- **THEN** the banner reads "Too many attempts. Try again in 12 seconds."

#### Scenario: One second
- **WHEN** register fails with 429 and `Retry-After: 1`
- **THEN** the banner reads "Too many attempts. Try again in 1 second."

#### Scenario: Over a minute
- **WHEN** log in fails with 429 and `Retry-After: 61`
- **THEN** the banner reads "Too many attempts. Try again in 2 minutes."

#### Scenario: Exactly a minute
- **WHEN** log in fails with 429 and `Retry-After: 60`
- **THEN** the banner reads "Too many attempts. Try again in 1 minute."

#### Scenario: No usable Retry-After
- **WHEN** register fails with 429 and `Retry-After` is missing, not a positive whole number, or above 86400
- **THEN** the banner reads "Couldn't reach Cardigan. Check your connection and try again."

#### Scenario: Correct password over the limit
- **WHEN** a log in with the correct password fails with 429
- **THEN** the rate limit banner shows, not the wrong credentials banner
