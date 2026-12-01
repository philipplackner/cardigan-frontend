# Visual check: web-card-detail-ui

Done by the user on 2026-12-01 in their own browser.

## 10.1 Card detail playground

The user opened `preview.html?cardDetail` and compared it with Figma page `9:7` (Card detail) at 390, 834 and 1440 px in every state: view, editing, empty title, saving, save failed, unsaved changes, delete card, loading and load error.

The user's answer: "Matches".

## Decisions made after the check

- A pointer down on a toast, including its close button, is not an outside click (design.md › 5, spec › Toasts are not outside clicks).
- `Panel.tsx` leaves the coverage and Stryker exclude lists in this change and gets tests for `isCloseDisabled` (design.md › 7).
- The outside-click listener is not active in the phone layout, as design.md › 5 already says.
