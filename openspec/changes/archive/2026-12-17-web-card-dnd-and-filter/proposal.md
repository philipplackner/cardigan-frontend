# Proposal

## Why

The web board shows cards, but users can't reorder them, move them between columns or find one on a full board. Both features need the board view that now exists, and web-cards-connect needs the drag & drop interaction before it can save moves.

## What Changes

- **Drag & drop of cards** within and across columns, by mouse, long-press on touch, and keyboard with screen reader announcements. With a dashed gap at the old place, a drop line at the target, auto-scroll, and an edge hint on phones.
- **Moves show at once** and are saved one after another. A failed move is undone alone with a toast. Moves are still sent after the user leaves the board, and dropped when the board is deleted or the session ends. Closing the tab with unsaved moves asks first, and a column can't be deleted while moves are unsaved.
- **Text search** over title, description and card ID, and a **label filter** with all of the user's labels. Both apply at once and without backend calls.
- **Filtered board**: result bar, "1/4" column counts, "No matching cards", hidden add buttons, and rules for dropping a card between hidden ones.
- **Changed key**: Space no longer opens a card, it picks the card up. Enter still opens it.
- The board view takes its filter from outside and reports changes, so the board route can keep it in the URL later.
- Board cards now carry their description, and the board's data access gets a card move.
- New dependency `@dnd-kit/core`.

Not included: the real move request (web-cards-connect), and the board route, URL parameters and real label list wiring (web-boards-connect). See decisions.md › Out of scope.

## Capabilities

### New Capabilities
- `web-card-drag-drop`: moving cards on the web board by mouse, touch and keyboard, the drag visuals and announcements, and how moves are saved, undone and dropped.
- `web-board-filter`: text search and label filter on the web board, their controls per screen size, the label list states, and what the board shows while filtered.

### Modified Capabilities
- `web-board-view`: the header and phone app bar get the search and filter controls, the loading state hides them, Space no longer opens a card, column counts, the empty column text and the add buttons depend on the filter, *Adding a card* allows for a filter that hides the new card, adding a column moves focus differently while filtered, *Stale data recovery* leaves card moves to `web-card-drag-drop`, and refresh also reloads the label list.

## Impact

**Shared requirements implemented (store `cardigan-shared-specs`):**
- `domain-card`: *A card stays in one board*, *Card display ID*, *Card labels are a set sorted by name*, *Card description*
- `domain-ordering`: *Cards have dense positions in their column*, *Order is defined only by positions*, *Changes to a deleted card are not found*, *Concurrent changes resolve as last write wins*
- `domain-label`: *Labels are shared across a user's boards*, *Deleting a label removes it from cards*
- `text-length`: *Text is normalized before validation* (used for search text)
- `api-conventions`: *Move target is the final position*, *Clients recover from a stale move*, *Move responses contain all affected items*, *Retries after a lost response*, *Label list order*

**Code:** `src/features/boards` (mostly `boardView`), a label list hook in `src/features/labels`, small additions to `src/core/ui` (count badges, drop line and filter button leave the preview-only lists) and `src/core/utils`, and the preview page.

**Dependencies on other changes:**
- backend-cards: every card in the board response has `description` and full labels. The move endpoint takes `columnId` and `position` and returns all cards of both columns.
- web-auth-connect: ending the session must clear the whole query client, including its mutations. That is what drops waiting moves. The clear has to happen synchronously when the session ends, before the request that caused it rejects, so `clear()` must not wait for `cancelQueries()`. It also has to close an open toast when a session ends, through a new `dismiss` on `ToastApi`, because error toasts stay until closed and can name a column. The web-auth-connect plan doesn't include the toast yet.
- web-boards-connect: adds the board route, stores the filter in the URL with history replacement and hands it back unchanged, and passes in the label list.
- web-cards-connect: implements the card move against the real API.
- mobile-card-drag-drop: same behavior for all decisions marked (shared).
