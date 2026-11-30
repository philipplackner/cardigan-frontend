# Proposal

## Why

Users need to manage their labels and attach them to cards (chunk 24, `web-labels-ui`). The `labels` feature folder is empty, and card detail (chunk 22) has a slot that waits for a label picker. The backend already has label endpoints, but the web app has no authenticated data layer yet. So this change builds the screens against a data-access interface, and chunk 36 plugs in the real API and the route (D2).

## What Changes

- **Labels page** (D3, D16, D17): a Root for the shell content area. It is shown on the preview page in this change, and chunk 36 adds its route.
  - Tablet and desktop: header "Labels" with the count ("1 label", "{n} labels") and a "New label" button.
  - Phone: app bar with Back, "Labels" and "+".
  - Intro "Labels are shared across all your boards.", then label rows (dot, name, Edit, Delete) in server order.
  - States: skeleton rows while loading, Figma's "No labels yet" empty state, and the load error "Couldn’t load your labels" / "Check your connection and try again." / "Try again".
  - No refresh control.
- **New label and Edit label dialogs** (D10–D14):
  - Name field, a 20-swatch color grid with the selected color's name, and a preview. New label preselects Red.
  - Name rules come from the shared specs, with the shared web error copy.
  - Duplicate names show "You already have a label named “{name}”.". This shows before submitting (a local check with full Unicode case folding) and after a 409 `ALREADY_USED`.
  - Saving, failure toasts, 404 handling, and the background reloads after a 409 or a failed create follow the board list dialogs (D14, D19). Saving an unchanged Edit closes it without a request.
- **Delete label dialog** (D14): Figma copy. A 404 counts as deleted.
- **Labels field for card detail** (D4–D9):
  - The field shows chips ("No labels" when empty) and an "Edit labels" button.
  - The button opens the label picker: a popover on tablet/desktop, a bottom sheet with "Done" on phone.
  - Card detail passes the selected labels (`{id, name, color}[]`) and gets `onChange` with the same shape. Toggles change the card's draft live.
  - The picker reloads the list on every open and shows a cached list while it loads.
  - The picker has search ("Find a label", case-insensitive contains), a no-match state, loading and error states, and the "no labels yet" state with "Go to Labels". "Manage labels" and "Go to Labels" call an injected callback.
  - After a successful load, labels missing from the list are dropped from the draft.
- **Local list updates** (D15): create, edit and delete responses are applied to the cached list and re-sorted by case-folded name, without a refetch.
- **Labels data access** (D2): an interface (list, create, update, delete) that chunk 36's data layer plugs into. Tests and the preview use an in-memory implementation that follows the shared specs.
- **Case folding** (D12): new dependency `unicode-case-folding` 1.1.2 for full Unicode case folding. Board view's label sorting switches to it, so it matches the shared order exactly.
- **Copy without a design**. These strings are shared with mobile:
  - "Couldn’t load your labels", "Check your connection and try again.", "Try again"
  - "You already have a label named “{name}”."
  - "Couldn’t create the label. Check your connection and try again."
  - "Couldn’t save “{name}”. Check your connection and try again."
  - "Couldn’t delete “{name}”. Check your connection and try again."
  - "“{name}” no longer exists."
  - "No labels match “{query}”."

Not breaking. It builds on the design system (label components, Popover, Dialog), the web foundation (Query, shell) and the board list change (phone menu "Labels" item).

## Capabilities

### New Capabilities

- `web-labels`: web-only behavior of label management and the label picker: the Labels page and its states, the label dialogs with validation, saving and error copy, and the card-detail Labels field with its picker, loading, search and draft rules.

### Modified Capabilities

None. Board view's label order requirement already points to `domain-card`. Switching `sortLabels` to full case folding makes the code match it and changes no requirement.

### Shared-spec requirements

This change implements or depends on these `cardigan-shared-specs` requirements:

- `domain-label` › *Labels have a backend-assigned identifier*: labels are identified by ID in the picker and the draft.
- `domain-label` › *Labels are shared across a user's boards*: the intro text and the picker show all of the user's labels.
- `domain-label` › *Label name*: 1–30 characters, single line.
- `domain-label` › *Label names are unique per user ignoring case*: the local duplicate check and the 409 handling.
- `domain-label` › *Label color is a palette name*: the 20 swatches, sent as the uppercase palette names.
- `domain-label` › *Deleting a label removes it from cards*: the delete dialog copy.
- `domain-card` › *Card labels are a set sorted by name*: chip order in the Labels field, no duplicates in the draft.
- `api-conventions` › *Label list order*: the page and picker keep server order and re-sort local changes the same way.
- `api-conventions` › *Deleting a missing resource is not found*: a 404 on delete counts as deleted.
- `text-length` (all requirements): normalizing and counting the name.
- `api-errors` › field error codes (`REQUIRED`, `TOO_LONG`, `INVALID_CHARACTER`, `ALREADY_USED`): mapped to the name field errors.

## Impact

- `src/features/labels/`: types, data-access interface and context, in-memory implementation and sample labels, view-models, the Labels page, dialogs, Labels field and picker, and i18n strings. Public exports go in `index.ts`.
- `src/features/boards/boardView/utils/sortLabels.ts`: switches to the shared fold function.
- `src/core/utils/`: a `foldCase` wrapper around the new dependency, used by both features.
- `src/core/ui/`: this change is the first feature to use `BottomSheet`, `Checkbox`, `LabelChip`, `LabelRow`, `Option`, `Popover` and `Swatch`. Following the project rule, it removes them from the preview-only coverage and mutation exclude lists (`vitest.config.ts`, `stryker.config.mjs`) and adds their tests.
- `src/preview/`: a labels playground section.
- `package.json`: adds `unicode-case-folding@1.1.2`.
- No API changes. No generated code.
