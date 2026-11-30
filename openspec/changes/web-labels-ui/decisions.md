# Decisions: web-labels-ui

Confirmed with Philipp Lackner on 2026-11-30, through the coordinator session (cardiganapp-01). The coordinator merged the questions of four sessions (web + mobile × labels, card detail). Decisions marked "shared" were decided once for several sessions. Decisions marked "local" follow from facts or earlier web decisions and were part of the confirmed summary.

**Workflow**: Test-first (careful-planning-tdd) — view-models, dialogs, the picker and the list states all have behavior a test can observe.

## Summary

Build chunk 24 (`web-labels-ui`): the Labels page (list, count, empty, loading and load error states), the New, Edit and Delete label dialogs, and the Labels field that card detail embeds (chips, "Edit labels", and the label picker as a popover on tablet/desktop or a bottom sheet on phone). Label data comes through a labels data-access interface passed in from the app layer, with an in-memory implementation for tests and the preview. The real API, the route and nav wiring, and saving card labels belong to later chunks.

## Decisions

### D1 — Workflow
- **Question**: Test-first or plain workflow?
- **Decision**: Test-first.
- **Alternatives**: Plain.
- **Why**: User decision (recommended option), shared across the four sessions.
- **Depends on**: —

### D2 — Scope
- **Question**: What does this change build?
- **Decision**: The Labels page, the New/Edit/Delete label dialogs, the Labels field with the label picker for card detail, a labels data-access interface with an in-memory implementation, and a preview playground section. No route and no nav wiring (web-labels-connect, chunk 36). No real API. No saving of card labels (web-cards-connect). No label filter (web-search-filter).
- **Alternatives**: —
- **Why**: Follows the chunk file and the board view pattern (add-board-view-ui D4, D6). Confirmed in the summary.
- **Depends on**: —

### D3 — Navigation (local)
- **Question**: Where does label management live in navigation?
- **Decision**: Tablet and desktop reach it through the sidebar's "Labels" nav item. Phone reaches it through the board list's ⋯ phone menu item "Labels", and the phone Labels screen has a back button. Both entries already exist. This change exposes the page as a Root that takes injected callbacks (back on phone). Wiring the route is chunk 36.
- **Alternatives**: —
- **Why**: Answered by Figma and existing code, not asked. Confirmed in the summary.
- **Depends on**: D2

### D4 — No inline create (local)
- **Question**: Can a label be created inline from the picker?
- **Decision**: No. The picker footer has "Manage labels". The no-labels state has "You don’t have any labels yet", "Create labels on the Labels page, then come back to add them to this card." and "Go to Labels". Both call one injected "manage labels" callback. Card detail discards its draft silently when this is used (decided in the card sessions).
- **Alternatives**: Inline create.
- **Why**: Figma has no inline create. Confirmed in the summary.
- **Depends on**: D3

### D5 — Picker slot contract
- **Question**: What does the labels feature hand to card detail's label-picker slot?
- **Decision**: The labels feature renders the whole Labels field: chips (or "No labels"), the "Edit labels" button, and the picker. The app layer passes it into card detail's slot. Card detail passes the selected labels as `{id, name, color}[]` from the card and receives `onChange` with the same shape. The chips need no request. They have no remove control. The field takes a `disabled` flag: card detail disables "Edit labels" while a card save runs, and hides the whole field while the card loads or after its load failed.
- **Alternatives**: Picker only, with card detail rendering chips and trigger; passing IDs only, with the field loading the label list on mount.
- **Why**: User decision (recommended options), agreed with the web-card session. Mobile uses a different split.
- **Depends on**: D2

### D6 — Picker edits the card draft (shared)
- **Question**: Are label toggles saved immediately or part of the card draft?
- **Decision**: Toggles change the card's unsaved draft at once. Card detail's Save persists them, and Cancel or discard drops them. On phone, toggles apply live; "Done" and any dismiss (outside tap, Escape) only close the sheet. The design-system sheet has no swipe gesture. The desktop popover has no Done button.
- **Alternatives**: Each toggle saves on its own; phone stages toggles until Done.
- **Why**: User decision (recommended options).
- **Depends on**: D5

### D7 — Picker loading (shared)
- **Question**: When and how does the picker load labels?
- **Decision**: The picker loads the label list every time it opens. The Labels page and the picker share one cached list. With a cached list, the picker shows it at once while it reloads. Skeleton option rows show only when nothing is cached. If the load fails with nothing cached, the picker shows "Couldn’t load your labels" with "Try again". If a background reload fails while a cached list shows, the cached list stays and no error shows.
- **Alternatives**: Skeleton on every open; load once per card detail.
- **Why**: User decision (recommended option). The reload-failure rule came from the mobile-labels session and applies to web too.
- **Depends on**: D5

### D8 — Picker search and order (shared)
- **Question**: How do search and the no-match state behave?
- **Decision**: The search field "Find a label" filters by a case-insensitive "contains" match on the name. The query is trimmed first, and a blank or spaces-only query shows all labels. When nothing matches it shows "No labels match “{query}”.". Labels show in the list's order (server order: shared `api-conventions` › Label list order).
- **Alternatives**: —
- **Why**: User decision (recommended option). The trimming rule was decided once for all pickers in a later round.
- **Depends on**: D7

### D9 — Gone labels in the draft (shared)
- **Question**: What happens to a selected label that's missing from the loaded list?
- **Decision**: After a successful load, selected labels that aren't in the list are dropped from the draft (via `onChange`). After a failed load, nothing is dropped.
- **Alternatives**: Keep them until save.
- **Why**: User decision (recommended option). The failed-load part came from the mobile-labels session.
- **Depends on**: D6, D7

### D10 — Default color (shared)
- **Question**: Which color is preselected in the New label dialog?
- **Decision**: Red, the first color in palette order.
- **Alternatives**: Least-used color, random, none selected.
- **Why**: User decision (recommended option).
- **Depends on**: —

### D11 — Duplicate names (shared)
- **Question**: How is a name that's already used (ignoring case) handled?
- **Decision**: "You already have a label named “{name}”." shows under the Name field. It shows before submitting when the name clashes with another label in the loaded list after full Unicode case folding, and after a 409 `ALREADY_USED` from the server. Editing a label to a case variant of its own name is not a clash.
- **Alternatives**: Server check only, with "A label with this name already exists." (this session's recommendation, not chosen).
- **Why**: User decision. Copy shared with mobile.
- **Depends on**: D12

### D12 — Case folding dependency
- **Question**: How does the web client do full Unicode case folding?
- **Decision**: Add the npm package `unicode-case-folding`, pinned at 1.1.2. It is MIT-licensed with no dependencies and applies the C and F mappings from Unicode CaseFolding.txt. The local duplicate check (D11) and the local re-sort (D15) use it. Board view's `sortLabels` switches to it too.
- **Alternatives**: A generated fold table in `core/utils` (this session's recommendation, not chosen; mobile uses that); `toUpperCase().toLowerCase()`.
- **Why**: User decision. The user approved the dependency. 1.1.2 is chosen because 2.x was published three days before this review.
- **Depends on**: —

### D13 — Name validation (local)
- **Question**: Which name rules and errors apply?
- **Decision**: The name is required, single-line and 1–30 characters, normalized and counted by shared `text-length` (shared `domain-label` › Label name). Errors follow add-board-view-ui D12 (they show on first submit, then update live) and D13 (generic copy: "Enter a name.", "Use at most {n} characters.", "Use a single line without control characters."). Server field errors show under the field.
- **Alternatives**: —
- **Why**: Shared web decisions. Confirmed in the summary.
- **Depends on**: —

### D14 — Saving and failures (shared copy)
- **Question**: What do the dialogs do while saving and when a save fails?
- **Decision**: Saving follows add-board-view-ui D15: the submit button shows a spinner, fields and Cancel are disabled, and Escape or an outside click doesn't close the dialog. A network error or 5xx keeps the dialog open with its input and shows a toast. There is no success toast. Copy:
  - Create: "Couldn’t create the label. Check your connection and try again."
  - Edit: "Couldn’t save “{name}”. Check your connection and try again."
  - Delete: "Couldn’t delete “{name}”. Check your connection and try again."
  - A 404 on edit closes the dialog, shows "“{name}” no longer exists." and reloads the list.
  - A 404 on delete counts as deleted.
  - Saving an Edit without a change closes it without a request (add-board-view-ui D19).
  - Delete dialog copy comes from Figma: "Delete label “{name}”?", "It will be removed from every card that uses it, on all boards. This can’t be undone.", "Cancel", "Delete label".
- **Alternatives**: Different copy.
- **Why**: User decision (recommended option), copy shared with mobile.
- **Depends on**: D13

### D15 — Local list updates (local)
- **Question**: How does the list change after a create, edit or delete?
- **Decision**: The response is applied to the cached list without a refetch (add-board-view-ui D21). The list is re-sorted by case-folded name (D12), so it keeps the server's order.
- **Alternatives**: —
- **Why**: Shared web decision. Confirmed in the summary.
- **Depends on**: D12

### D16 — Labels page states and copy
- **Question**: Which states does the Labels page have, and what copy shows where Figma has no frame?
- **Decision**: Header "Labels" with the count ("1 label", "{n} labels") once loaded, and the intro "Labels are shared across all your boards.". Empty state from Figma. Loading uses skeleton rows with no count. Load error: "Couldn’t load your labels", "Check your connection and try again.", "Try again". There is no refresh control on web.
- **Alternatives**: A refresh button like the board list.
- **Why**: User decision (recommended options). Plurals follow add-board-view-ui D9.
- **Depends on**: —

### D17 — Sizes without frames (shared)
- **Question**: What do sizes without their own frame show?
- **Decision**: Tablet reuses the desktop states. Phone uses skeleton rows for loading and the phone New label dialog layout for Edit label.
- **Alternatives**: Ask for more frames.
- **Why**: User decision, same rule as add-board-view-ui D20.
- **Depends on**: —

### D18 — Accessible names (shared)
- **Question**: Which accessible names are used?
- **Decision**: "Back", "New label", "Edit “{name}”", "Delete “{name}”". Swatches read the color name ("Red") with a selected state. Picker rows read the label name with a checked state. Chips in the Labels field read "Label {name}". The trigger reads "Edit labels".
- **Alternatives**: —
- **Why**: Decided in the mobile-labels and card sessions. The user wants web to match.
- **Depends on**: —

### D19 — Clash and failure edge cases (shared)
- **Question**: Do the label dialogs follow the board list's rules for duplicate-name and failed-save edge cases?
- **Decision**: Yes, the same rules as `web-board-list`:
  - After a 409 `ALREADY_USED`, the labels reload in the background.
  - After a create fails without a response or with a 5xx, the labels reload in the background, and "Create label" stays disabled until that reload finishes. A create that reached the server is then caught by the local clash check on retry.
  - While the labels haven't loaded (loading or load error), the local clash check is skipped and the server decides.
  - An unknown server error code for `name` shows "Use a single line without control characters." under the Name field. An error with no field shows the failure toast.
- **Alternatives**: Only the decided rules, with no background reloads.
- **Why**: User decision (recommended option), confirmed after decisions.md was first written.
- **Depends on**: D11, D14

### D20 — Live re-checks and server errors (shared)
- **Question**: After the first submit, do the duplicate-name message and server field errors update while typing?
- **Decision**: Yes. Typing re-runs the name checks and the local clash check. A server field error disappears as soon as the name changes.
- **Alternatives**: Clash check only on submit.
- **Why**: User decision (recommended option), from the test plan review.
- **Depends on**: D11, D13

### D21 — Normalized text (shared)
- **Question**: Do the dialogs and the picker search work on normalized text?
- **Decision**: Yes:
  - The clash message quotes the normalized name.
  - An Edit whose normalized name and color are unchanged closes without a request.
  - The no-match message shows the trimmed query.
  - Picker search normalizes the query (NFC, as in `text-length`) before folding, so a decomposed "é" finds "Café".
  - Create and update send the normalized name, not the raw input.
- **Alternatives**: —
- **Why**: User decision (recommended option). The last point came from the mobile-labels session.
- **Depends on**: D8, D11

### D22 — Session end
- **Question**: What happens when a label request fails because the session ended?
- **Decision**: Nothing extra: no toast and no field error. The dialog or picker stays as it is while `core/auth` redirects.
- **Alternatives**: Show the failure toast.
- **Why**: User decision (recommended option).
- **Depends on**: —

### D23 — Test hooks
- **Question**: Which test hooks does the design add?
- **Decision**: All four proposed:
  - `LabelsTestProviders` includes the `AppBarSlotProvider`.
  - A saving primary button has `aria-busy="true"` and is disabled.
  - The dialog preview is a group named "Preview", and `LabelChip`/`Label` expose `data-color`.
  - The design lists the props of the `core/ui` components that get their first tests here.
- **Alternatives**: —
- **Why**: User decision (recommended option).
- **Depends on**: —

### D24 — CSS-only size rules
- **Question**: How are the CSS-only size rules (D17) verified?
- **Decision**: Keep the class-level tests. Add a manual task to check tablet loading and the phone Edit dialog on the preview page against Figma.
- **Alternatives**: Manual check only.
- **Why**: User decision (recommended option).
- **Depends on**: D17

### D25 — Picker copy and search field (shared)
- **Question**: What exact copy and accessible name do the picker's search field and load error use?
- **Decision**: The search field always has the accessible name "Find a label", with the same text as placeholder while empty. The picker's load error uses a straight apostrophe: "Couldn't load your labels". The Labels page's load error title keeps the curly apostrophe: "Couldn’t load your labels".
- **Alternatives**: —
- **Why**: User decision, from the mobile-labels session.
- **Depends on**: D7

### D26 — List order on the page (shared)
- **Question**: Does the Labels page sort the list itself?
- **Decision**: No. It shows the server's order and sorts only to place a created or edited label (D15).
- **Alternatives**: —
- **Why**: User decision, from the mobile-labels session.
- **Depends on**: D15

## Facts

- Label endpoints exist: `GET /api/v1/labels` (LabelListDto), `POST /api/v1/labels`, `PATCH` and `DELETE /api/v1/labels/{labelId}`. Colors are uppercase enum values. Create and update can return 409 CONFLICT, and delete can return 404 — source: `/Users/philipplackner/IdeaProjects/cardigan/app/src/test/resources/openapi/openapi.json`
- The backend folds names with `UCharacter.foldCase(text, true)` (ICU, full folding) — source: `board/src/main/kotlin/.../domain/text/CaseFolding.kt` in the backend repo
- Shared label rules: name 1–30, unique per user after case folding, 20 palette names, deleting removes the label from cards — source: `domain-label` (cardigan-shared-specs)
- Label list and card labels are sorted by case-folded name — source: `api-conventions` › Label list order, `domain-card` › Card labels are a set sorted by name
- `core/ui` already has `LabelChip`, `LabelRow`, `LabelDot`, `Label`, `Swatch`/`SwatchGroup`, `Popover`, and `LABEL_COLORS` (lowercase, Figma order) — source: `src/core/ui/`
- The sidebar has a "Labels" nav item slot, and the board list phone menu has a "Labels" item — source: `src/core/ui/Sidebar.tsx`, `src/features/boards/components/PhoneMenu.tsx`
- `features/labels` exists with empty folders — source: `src/features/labels/`
- Board view's `sortLabels` uses `toLocaleLowerCase('en-US')` — source: `src/features/boards/boardView/utils/sortLabels.ts`
- Figma Labels page (9:8): list, loading (desktop), no labels yet, New label (desktop, phone), Edit label (desktop), Delete label (desktop, phone). There are no frames for errors, validation or saving, and no annotations — source: Figma file `MALwbOph7Uj2QtiTy21JaQ`
- Figma Card detail (9:7) "Labels on a card": picker popover (desktop), picker sheet with Done (phone), no-labels states — source: Figma

## Out of scope

- Label filter on the board (web-search-filter)
- Saving label attachments to cards (web-cards-connect)
- The real labels API, DTO mapping, route and nav wiring (web-labels-connect)
- Hosting the Labels field inside card detail (web-card-detail-ui and web-cards-connect)
- Creating a label inline from the picker
- A refresh control on the Labels page

## Deferred

None
