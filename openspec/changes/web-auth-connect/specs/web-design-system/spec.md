# Spec Delta

## MODIFIED Requirements

### Requirement: Toast behavior
Toasts SHALL appear at the bottom center of the viewport. A success toast SHALL close by itself after 4 seconds. An error toast SHALL stay until the user closes it. Any toast SHALL close when the session ends or another user takes over, as `web-session` › *An open toast closes with the session* defines. Only one toast SHALL be visible; showing a new toast SHALL replace the current one. Every toast SHALL have a close button.

#### Scenario: Success toast
- **WHEN** a success toast is shown, the window keeps focus, and the pointer is not over the toast
- **THEN** it closes after 4 seconds

#### Scenario: Error toast
- **WHEN** an error toast is shown and the user does nothing for a minute
- **THEN** it is still visible

#### Scenario: Second toast
- **WHEN** a toast is visible and another toast is shown
- **THEN** the first one disappears and only the new one is visible

#### Scenario: Session ends
- **WHEN** an error toast is visible and the user's session ends
- **THEN** the toast closes
