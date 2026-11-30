# Proposal

## Why

The board view can hand a card's ID to the app layer, but there is nothing to open: the `cards` feature is still empty folders. Users need to read and change a card's title, description and labels and delete it, in the side panel or full screen the Figma Card detail page shows. Building it now against a data access interface lets `web-cards-connect` plug in the real API once the backend's card endpoints exist.

## What Changes

- New card detail in `src/features/cards`: a Root component and a view-model hook that load a card by ID and show it in the existing `Panel` (side panel on tablet and desktop, full screen on phone through `AppLayout`).
- Always-editable form with one draft of title, description and labels; "Save" / "Save changes", "Cancel" and "Delete" in the footer. Save with no changes closes without a request; a successful save closes the card detail.
- Client-side validation of title and description per shared `text-length` and `domain-card`, with errors after the first Save and live after that.
- Saving, save failure, load skeleton, load error, "card no longer exists" and delete confirmation states.
- "Discard changes?" when leaving with unsaved changes, through the card detail's own controls and through a guard the host calls before opening another card or changing route; a native prompt on browser reload or close.
- A slot for the Labels field, filled by the labels feature (`web-labels-ui`). The card detail passes the draft's labels and takes changes back.
- Created and updated times formatted in the device time zone with "today" and "yesterday".
- A `CardsDataAccess` interface (load, update, delete) with a context provider and an in-memory implementation for tests and previews. No real API calls.
- Not breaking. No existing behavior changes.

## Capabilities

### New Capabilities

- `web-card-detail`: viewing, editing and deleting a single card on web: presentation per size, the edit draft and its validation, saving, unsaved-changes handling, deletion, loading and error states, and the label field slot.

### Modified Capabilities

None. `web-board-view` › Opening a card already hands the card ID to the app layer; hosting it is `web-cards-connect`.

### Shared-spec requirements

Implements on the client side or depends on, from `cardigan-shared-specs`:

- `domain-card` › Card title
- `domain-card` › Card description
- `domain-card` › Card display ID
- `domain-card` › Card labels are a set sorted by name
- `domain-card` › Card timestamps
- `domain-card` › Cards have a backend-assigned identifier
- `text-length` › Text is normalized before validation
- `text-length` › Length is counted in Unicode code points
- `text-length` › Invalid characters are rejected
- `text-length` › Clients validate with the same rule
- `text-length` › Backend stores and returns normalized text

## Impact

- **Code:** new files in `src/features/cards/` (`types.ts`, `api/`, `hooks/`, `components/`, `utils/`, `i18n/`, `testing/`, `index.ts`). Possibly a preview section in `src/preview/` to show every state.
- **Reuses:** `core/ui` `Panel`, `AppLayout` panel slot, `Field`, `Input`, `TextArea`, `Button`, `Dialog`, `Skeleton`, `Toast`, `useReturnFocus`; `core/utils/text` (`checkText`); shared translations in `core/i18n`.
- **Other changes:** `web-labels-ui` fills the Labels slot; `web-cards-connect` implements `CardsDataAccess` over the API, hosts the card detail in the board view and connects route changes to the unsaved-changes guard.
- **Dependencies:** none new.
- **API:** none used yet. The backend has no card endpoints.
