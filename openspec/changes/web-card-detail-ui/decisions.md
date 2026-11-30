# Decisions: web-card-detail-ui

Confirmed with Philipp Lackner (through the orchestrator session cardiganapp-01) on 2026-11-30.

**Workflow**: Test-first (careful-planning-tdd) — the card detail view model and screens (validation, dirty state, save, delete, discard prompt, load and error states) are observable against an in-memory cards data access.

## Summary

The `cards` feature gets a card detail that views, edits and deletes an existing card: a side panel on tablet and desktop, full screen on phone, as in Figma's Card detail page. It loads the card through a new cards data access interface with an in-memory test double, edits title, description and labels as one draft with an explicit Save, and asks before discarding unsaved changes. The labels feature fills the Labels field through a slot. Hosting in the board view, routes and the real API belong to `web-cards-connect`.

## Decisions

### D1 — Workflow
- **Question**: Test-first or plain workflow?
- **Decision**: Test-first.
- **Alternatives**: Plain.
- **Why**: The change is mostly behavior a test can observe.
- **Depends on**: —

### D2 — Creating cards
- **Question**: Does the card detail support creating a new card?
- **Decision**: No. The card detail views, edits and deletes existing cards. New cards come only from the board view's quick add.
- **Alternatives**: A create mode in the card detail.
- **Why**: Figma has no new-card frame; quick add already exists (`web-board-view` › Adding a card).
- **Depends on**: —

### D3 — Presentation
- **Question**: How is the card detail presented per size?
- **Decision**: Side panel on tablet (834) and desktop (1440), full screen on phone (390), as in Figma page `9:7`. Desktop/tablet header: display ID and "in {column}" with a close button. Phone: app bar with close button and display ID, then "{column} · {board}". The host passes the board key, board name and column name.
- **Alternatives**: —
- **Why**: Figma is the source of truth.
- **Depends on**: —

### D4 — Card data and data access
- **Question**: Where does the card detail get its data?
- **Decision**: It loads the full card by ID (id, number, title, description, labels `{id, name, color}`, created and updated time) through a new cards data access interface with load, update (title, description, label IDs) and delete. An in-memory test double ships with it. No real API in this change.
- **Alternatives**: Reuse the board view's card data (lacks description and timestamps).
- **Why**: The backend has no card endpoints yet; `web-cards-connect` implements the interface.
- **Depends on**: D2

### D5 — Form and Save
- **Question**: How does editing work?
- **Decision**: The form is always editable. Title, description and labels form one draft. Footer: "Delete", "Cancel", "Save"; the label reads "Save changes" while the draft differs from the loaded card. Save with no changes closes without a request. A successful save closes the card detail.
- **Alternatives**: Stay open after save.
- **Why**: Matches Figma's footer; Save acts like a dialog confirm.
- **Depends on**: D4

### D6 — Labels
- **Question**: How do labels get edited?
- **Decision**: Label changes are held in the draft until Save; Cancel and Discard revert them. The labels feature supplies the whole Labels field (chips, "No labels", "Edit labels", picker) through a slot. The card detail passes the draft's label objects and takes an `onChange` with the same shape; it stays label-agnostic. A label the picker drops (deleted elsewhere) counts as a draft change. Chips have no remove control. When the picker's background reload fails, no `onChange` arrives and nothing changes.
- **Alternatives**: Apply label toggles immediately.
- **Why**: One Save/Cancel for the whole form.
- **Depends on**: D5

### D7 — Validation
- **Question**: Which validation messages show and when?
- **Decision**: Title (single line, 1–200): "Enter a title.", "Use at most 200 characters.", "Use a single line without control characters." (also for pasted line breaks). Enter in the title does nothing. Description (multi-line, 0–10,000): "Use at most 10,000 characters.", "Remove control characters.". Errors show after the first Save, then update live. Save is disabled while an error shows.
- **Alternatives**: For the description character error, "Use only text without control characters."
- **Why**: Reuses board view wording; line breaks are allowed in the description.
- **Depends on**: D5

### D8 — Saving
- **Question**: What happens while saving and when it fails?
- **Decision**: Save shows "Saving…" with a spinner; fields, Delete, Cancel and close are disabled. On failure: toast "Couldn’t save {displayId}. Check your connection and try again.", edits kept, form enabled again. Same on every size.
- **Alternatives**: —
- **Why**: Figma Saving and Save failed frames.
- **Depends on**: D5

### D9 — Unsaved changes
- **Question**: Which actions ask "Discard changes?" when the draft has changes?
- **Decision**: Close (×), Escape, Cancel, a click outside the side panel, opening another card, a route change, and browser reload/close (native prompt). Not "Manage labels" / "Go to Labels" from the picker; those discard silently. Dialog: "Discard changes?", "Your changes to {displayId} haven’t been saved.", "Keep editing", "Discard".
- **Alternatives**: Fewer triggers.
- **Why**: Protects the draft wherever the user can leave.
- **Depends on**: D5

### D10 — Delete
- **Question**: How does delete behave?
- **Decision**: "Delete" opens "Delete card {displayId}?" with "“{title}” will be deleted. This can’t be undone.", "Cancel", "Delete card". While deleting, "Delete card" shows a spinner and the dialog can't be dismissed. Failure keeps the dialog and shows toast "Couldn’t delete {displayId}. Check your connection and try again.". Success or a 404 closes the card detail without a toast.
- **Alternatives**: —
- **Why**: Board delete pattern.
- **Depends on**: D4

### D11 — Loading and load error
- **Question**: What shows while the card loads and when loading fails?
- **Decision**: Skeleton fields while loading. On failure: "Couldn’t load this card", "Check your connection and try again.", "Try again".
- **Alternatives**: Wait for Figma frames.
- **Why**: Mirrors the board view; Figma has no frames for it.
- **Depends on**: D4

### D12 — Card no longer exists
- **Question**: What happens on a 404?
- **Decision**: A 404 on load or save closes the card detail and shows toast "This card no longer exists."; the host refreshes the board. A 404 on delete counts as deleted (D10).
- **Alternatives**: A message inside the panel.
- **Why**: Mirrors how the board view handles gone resources.
- **Depends on**: D4

### D13 — Timestamps
- **Question**: How are created and updated times shown?
- **Decision**: "Created {time}" and "Updated {time}" in the device time zone, 24-hour, `MMM d, yyyy, HH:mm`; the date part becomes "today" or "yesterday" when it matches, on both lines.
- **Alternatives**: —
- **Why**: Figma shows "Created Oct 12, 2026, 14:03" / "Updated today, 11:20".
- **Depends on**: D4

### D14 — Accessible names
- **Question**: What accessible names do the controls get?
- **Decision**: "Close card", "Edit labels", "Delete card {displayId}", label chips read as "Label {name}".
- **Alternatives**: —
- **Why**: Same names on web and mobile.
- **Depends on**: D3, D6

### D15 — Title quoted in the delete dialog
- **Question**: With an unsaved title change, which title does the delete dialog quote?
- **Decision**: The saved title of the loaded card.
- **Alternatives**: The draft title.
- **Why**: The stored card is what gets deleted.
- **Depends on**: D10

### D16 — Field errors from the server
- **Question**: How do field errors returned by the server on save behave?
- **Decision**: A server field error clears on the next change to that field; then the client check decides. Known codes show under their fields with the server's `max` when given, else the client limit. Any unknown code also shows the save failed toast.
- **Alternatives**: Any edit clears all server errors.
- **Why**: Save would otherwise stay disabled for good.
- **Depends on**: D7, D8

### D17 — Times later than today
- **Question**: How does a created or updated time on a later day than today show?
- **Decision**: Full date format for every day other than today or yesterday, future days included.
- **Alternatives**: Clamp to "today".
- **Why**: Clock skew between device and backend is rare; the full date is never wrong.
- **Depends on**: D13

### D18 — Busy and not-loaded states
- **Question**: What can the user do while a request runs or the card isn't loaded?
- **Decision**: Save and "Delete card" are disabled while their request runs, so no double submit. "Edit labels" (the Labels field) is disabled while saving. While loading or after a load failure, the form and footer actions are hidden; close, Escape and Cancel close at once and a leave request from the host continues at once.
- **Alternatives**: —
- **Why**: User: "shouldn't be possible because the btn needs to be turned off while loading".
- **Depends on**: D8, D10, D11

### D19 — Technical details from the test plan review
- **Question**: Accept the proposed resolutions for technical gaps?
- **Decision**: (a) The loading body is `role="status"` named "Loading card" with `aria-busy`. (b) `requestLeave` with only the delete dialog open and no changes resolves true; with a discard dialog already open it switches to the leave reason and every pending call gets the user's choice; while saving or deleting it resolves false. (c) Internal reducer actions: `loaded{card}`, `loadFailed`, `saveSucceeded{card}`, `saveFailed{error}`, `deleteFailed`. (d) `renderCardDetail` takes an optional `queryClient`. (e) Moving `checkCardTitle` to core also updates `limits.test.ts`'s import, no re-export. (f) `checkCardDescription('')` returns no error. Per-width header layout is tested by injecting a stylesheet, as `AppLayout.test.tsx` does. Months are abbreviated Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec.
- **Alternatives**: Visual check only for widths.
- **Why**: Makes every behavior testable.
- **Depends on**: D3, D9, D13

## Facts

- Card description is plain text, 0–10,000; title single line, 1–200 — source: shared `domain-card` › Card title, Card description.
- Text is normalized and counted in code points; clients validate with the same rule — source: shared `text-length`.
- Card labels are a set sorted by case-folded name — source: shared `domain-card` › Card labels are a set sorted by name.
- Display ID is `{boardKey}-{number}` — source: shared `domain-card` › Card display ID.
- Board view hands the card ID to the app layer when a tile is activated — source: `openspec/specs/web-board-view/spec.md` › Opening a card.
- Backend OpenAPI has no card endpoints yet (boards, columns, labels, auth, users only) — source: `/Users/philipplackner/IdeaProjects/cardigan/app/src/test/resources/openapi/openapi.json`.
- Existing data-access pattern: interface + context provider + in-memory double — source: `src/features/boards/boardView/types.ts`, `api/BoardViewDataAccessProvider.tsx`, `testing/createInMemoryBoardViewDataAccess`.
- Text checks exist in `src/core/utils/text.ts` (`checkText`), single-line message in `src/core/i18n/en/common.json`.
- Figma Card detail page `9:7` frames: Card detail (phone, tablet, desktop), Label picker, No labels yet, Editing, Empty title, Saving, Unsaved changes, Delete card, Save failed — source: Figma `get_metadata`.
- `src/features/cards` exists with empty `api`, `components`, `hooks`, `utils` folders — source: repo.

## Out of scope

- Hosting the card detail in the board view, routes and URL state, wiring "opening another card" and route-change prompts to the real router, persisting through the API (`web-cards-connect`).
- The label picker and the Labels field content (`web-labels-ui`).
- Creating cards in the card detail (D2).
- Moving cards between columns.

## Deferred

- None.
