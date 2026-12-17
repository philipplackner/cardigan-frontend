# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- `BoardViewRoot` runs on the preview page and in tests only. There is no board route (decisions.md D4). The host passes everything from outside.
- The open board is one TanStack Query entry, `['boardView', 'detail', boardId]`. Changes are written into it from responses. `staleTime` is `Infinity`, there are no retries, and `networkMode` is `'always'`, so offline requests fail at once.
- Features don't import each other, and a test checks it.
- jsdom has no layout. Everything that depends on rectangles has to be a pure function over numbers, or be checked by hand.
- `BoardViewScreen` renders both the wide header and the phone app bar content and switches them with CSS. The label picker shows the pattern for parts that need JS: `useIsPhoneLayout`.

## Goals / Non-Goals

**Goals:**
- The query cache holds only what the server confirmed. Unsaved moves are a separate list replayed on top.
- Drop positions, filter matching and keyboard targets are pure functions.
- web-cards-connect only has to implement one data-access method.

**Non-Goals:**
- Virtualized columns. All cards render, as today.
- Coalescing several waiting moves of one card into one request.
- Animating cards that appear or disappear, and the height of the columns.

## Decisions

Paths are relative to `src/features/boards/boardView/` unless they start with `src/`.

### 1. Types (`types.ts`)

```ts
export type BoardCard = { id; number; title; description: string; position; labels }   // description is new, '' when empty
export type MovedCard = BoardCard & { columnId: string }

// added to BoardViewDataAccess
/** Moves the card to its final `position` in the column. Resolves with all cards of the source and the target column. */
moveCard(boardId: string, cardId: string, columnId: string, position: number): Promise<MovedCard[]>

export type BoardFilter = { text: string; labelIds: readonly string[] }
export const EMPTY_BOARD_FILTER: BoardFilter   // { text: '', labelIds: [] }

/** The user's labels, passed in by the app layer. */
export type BoardLabelList = {
  /** `loading` and `error` only while nothing has loaded yet. */
  status: 'loading' | 'error' | 'ready'
  /** In server order. Empty unless `ready`. */
  labels: readonly CardLabel[]
  /** True when the latest load succeeded and none is running. Only then may gone labels leave the filter. */
  isConfirmed: boolean
  onReload: () => void
}
```

`moveCard` rejects with a `BoardViewError`: `notFound` for a missing card, column or board, `outOfRange` for a bad position, `other` for the rest. `createCard` also returns `description`.

### 2. Card moves as pure functions (`utils/cardMoves.ts`)

```ts
/** Where a card lands relative to another card of the column. */
export type CardAnchor = { kind: 'after'; cardId: string } | { kind: 'before'; cardId: string } | { kind: 'end' }

export type CardMove = {
  cardId: string
  displayId: string
  columnId: string
  anchor: CardAnchor
  /** Final index in the full column at the time of the drop. Used when the anchor card is no longer there. */
  index: number
  /** Name of the column the card came from. Used when the board is no longer cached. */
  fromColumnName: string
}

/** A drop as the screen reports it. `index` counts the column's visible cards without the moved card. */
export type CardDrop = { cardId: string; columnId: string; index: number }

/** `null` when the drop is the card's old visible place, or the card or column is missing. */
export function planCardMove(board: BoardDetail, visibleColumns: readonly BoardColumn[], drop: CardDrop): CardMove | null
/** Final index to send, or `null` when the card or column is missing. */
export function positionOfMove(board: BoardDetail, move: CardMove): number | null
/** The board with the move applied and dense positions. Unchanged (same object) when the card or column is missing. */
export function applyCardMove(board: BoardDetail, move: CardMove): BoardDetail
/** Applies the moves in order. Returns the same object for an empty list. */
export function replayCardMoves(board: BoardDetail, moves: readonly CardMove[]): BoardDetail
/** Writes a move response into the saved board. */
export function applyMovedCards(board: BoardDetail, move: CardMove, cards: readonly MovedCard[]): { board: BoardDetail; isStale: boolean }
```

- `planCardMove` anchors to the visible card directly above the drop (`after`), else to the visible card below (`before`), else `end` (D5). It removes the moved card before it counts.
- `positionOfMove` works on the column without the moved card: the anchor's index (plus one for `after`), the length for `end`, and `index` limited to 0..length when the anchor card isn't in that column.
- `applyMovedCards`: every column that appears in the response takes the response's cards, sorted by `position`. Every other column loses the cards that the response contains. `isStale` is true when a column's set of card IDs then differs from `applyCardMove(board, move)`, when the response names a column the board doesn't have, or when the source column should still have cards but isn't in the response. The order of the response is never a reason for `isStale`.

**Why anchors instead of a plain index:** an earlier waiting move can fail, or the server can return cards from another device. An index would then point to a different place, and an anchor still means "after this card". Replaying an already applied move also changes nothing, so a refresh that overlaps a save can't move the card twice.

### 3. The move queue (`api/cardMoveQueue.ts`, `src/features/boards/api/cardMoves.ts`)

Moves are TanStack mutations with `mutationKey: cardMoveKeys.board(boardId)` and `scope: { id: 'moveCard:' + boardId }`. The library then runs them one at a time in order, and they survive an unmount. Pending mutations *are* the list of unsaved moves, so there is no second store.

```ts
// src/features/boards/api/cardMoves.ts
export const cardMoveKeys = { board: (boardId: string) => ['boardView', 'moveCard', boardId] as const }

/** Forgets all moves of a board. Waiting ones are never sent, a running one reports nothing. */
export function dropCardMoves(queryClient: QueryClient, boardId: string): void
/** Forgets only the waiting moves of a board. The running one (the first pending) and the reload record stay. */
export function dropWaitingCardMoves(queryClient: QueryClient, boardId: string): void

// api/cardMoveQueue.ts
/** What the host of a move shows. Called at most once per move or reload. */
export type CardMoveMessages = {
  onFailed: (move: CardMove, columnName: string) => void
  onStale: (move: CardMove) => void
  /** A stale move couldn't be followed by a reload. */
  onReloadFailed: () => void
}

export function useMoveCard(boardId: string, messages: CardMoveMessages): { moveCard: (move: CardMove) => void }
/** Unsaved moves of the board in drop order. */
export function usePendingCardMoves(boardId: string): readonly CardMove[]
```

- **Sending:** the mutation function reads the saved board from the cache when it starts and sends `positionOfMove`. If the card or column is missing there, it fails with `notFound` without a request. If the board isn't cached, it sends `index`.
- **Keeping the board cached:** while a move runs, the mutation function holds a disabled `QueryObserver` on the board's query. One move of a board always runs while others wait, so the cached board isn't garbage-collected before its moves have ended, and toasts use the current column name also long after the user left (D43). `fromColumnName` is only the fallback for a board that was removed from the cache on purpose.
- **Success:** `applyMovedCards` goes into the cache, then the existing `afterChange` runs (board list reload, restart of a running board load). `isStale` marks the board for a reload. `afterChange` restarts a running load only while the board view is mounted. If a load runs and the board's query isn't active, the queue marks the board for a reload, which cancels that load.
- **Card in a response before its create response:** a move response or a reload can contain a card whose create response is still on its way. `addCard` in `utils/applyChanges.ts` therefore replaces a card with the same ID, in whatever column it is, instead of appending a second one. The card keeps its current column and position.
- **Failure:** the mutation leaves the pending list, which undoes exactly that move. Every failure marks the board for a reload. If a later move of the same card is pending, nothing else happens. Otherwise `notFound` and `outOfRange` remember the move as the stale one to report (the last one wins), and everything else calls `onFailed` with the name of the column the card is in now.
- **Reload:** when the last pending move of the board has ended and the board is marked, the queue cancels a running load and fetches the board once. If a stale move is remembered, it then calls `onStale` after a successful load, or `onReloadFailed` when the load failed with anything but `notFound`. Without a remembered stale move it calls nothing, also when the load fails. A reload whose board was forgotten reports nothing and writes nothing. If another load replaces the reload while the board is still there, the message comes after that load. After the load, and before it calls any message, the queue checks that the board's reload record still exists and that the query cache still holds the same query as at the start of the load. It doesn't rely on the result of the load, because `cancelQueries()` makes a running `fetchQuery` resolve with the old data. The mark is a small record per `QueryClient` and board (a `WeakMap`), because the view may be gone by then.
- **Board gone while others wait:** after a `notFound` with other moves waiting, the mutation function first calls `loadBoard` and ignores the result unless that is also `notFound`. Then it calls `dropWaitingCardMoves` before it fails, so they are never sent. The normal reload then reports the missing board once.
- **Reload finds no board:** if the board's query is active (`query.isActive()`, so an enabled observer is mounted), nothing is reported here. The view model's existing "board gone" handling shows its toast and leaves. If it isn't active, the queue removes the cached board, removes the board from the board list, and calls `onStale` only if a stale move is remembered.
- **Forgotten moves are silent:** `dropCardMoves` removes the mutations from the mutation cache. A running move checks at the end whether it is still in the cache. If not, it writes nothing, marks nothing and calls nothing. `queryClient.clear()` empties the same cache but not the reload records. The queue therefore also deletes a board's record when the board's running move is removed from the mutation cache while pending, and `dropCardMoves` deletes it directly.
- **Leave prompt:** while the mutation cache holds a pending card move of any board, a `beforeunload` listener on the window calls `preventDefault()`, as the card detail does for unsaved changes. The queue adds and removes it by watching the mutation cache, not in the board view, so it also works after the user left the board and ends with dropped moves.
- **Running board delete:** `useDeleteBoard` gets the mutation key `boardsKeys.delete` (`['boards', 'delete']`). Before it sends, the mutation function waits until no delete of its board is pending. After the wait, and directly before every request it makes, the mutation function checks that its mutation is still in the mutation cache. If not, it sends nothing and ends silently. This covers a successful delete and the end of the session, because `queryClient.clear()` removes the delete mutation too and so also ends the wait. After a failed delete the move is still in the cache and goes on. A running move that fails before the delete has succeeded is reported as usual.
- **Column delete:** the view model sets `isDeleteBlocked` for the delete column dialog while `usePendingCardMoves` isn't empty. `DeleteColumnDialog` then disables its delete button, and `submitDelete` does nothing. Column deletes aren't in the queue's scope, so without this the server could delete a card whose move out of the column is still waiting. The dialog reads its card count from `status.board`, so it changes when a move is undone.
- **Where the shared parts live:** `cardMoveKeys`, `dropCardMoves` and the reload records live in `src/features/boards/api/cardMoves.ts`, which imports nothing from `boardView`. `boardsQueries.ts` and `cardMoveQueue.ts` both import it, so `boards/api` never depends on `boardView`. `removeBoard` in `boardsQueries.ts` (used by delete, and by a rename that finds no board) calls `dropCardMoves` and is exported, so the queue uses it for a missing board. The view model's `boardGone` also calls `dropCardMoves`.
- `useMoveCard` builds its messages with `useToast` and `t` from the view model. Both stay valid after the unmount, because the toast provider sits above the router.

**Alternatives:** optimistic writes with a snapshot per move (rejected: restoring a snapshot would also undo later moves, against D6). A hand-written queue class (rejected: it would repeat what scoped mutations do).

### 4. Filter functions (`utils/filterBoard.ts`)

```ts
export function isFilterActive(filter: BoardFilter): boolean            // blank text counts as none
export function cardMatches(card: BoardCard, boardKey: string, filter: BoardFilter): boolean
/** All columns with only their matching cards. Returns `board.columns` itself when the filter is inactive. */
export function filterColumns(board: BoardDetail, filter: BoardFilter): readonly BoardColumn[]
/** Drops label IDs that aren't in `labels`. Returns the same object when nothing changes. */
export function dropGoneLabelIds(filter: BoardFilter, labels: readonly CardLabel[]): BoardFilter
/** Selected labels with name and color, sorted with `sortLabels`. IDs known neither to `labels` nor to a card are left out. */
export function selectedLabels(filter: BoardFilter, labels: readonly CardLabel[], board: BoardDetail): CardLabel[]
```

Comparison uses a new `containsFolded(text: string, query: string, kind: TextKind): boolean` in `src/core/utils/foldCase.ts`. It normalizes both sides (the query always as `'singleLine'`), folds them and checks `includes`. An empty query matches everything. `filterLabels` in the labels feature switches to it, so both searches follow one rule. The folded fields of a card are cached in a `WeakMap` keyed by the card object, so typing doesn't fold long descriptions again.

### 5. Filter state (`hooks/useBoardFilter.ts`)

```ts
export function useBoardFilter(params: {
  filter: BoardFilter                          // from the host
  onFilterChange: (filter: BoardFilter) => void
  labelList: BoardLabelList
}): { filter: BoardFilter; isSearchOpen: boolean; onAction: (action: BoardFilterAction) => void }

export type BoardFilterAction =
  | { type: 'searchChange'; text: string }
  | { type: 'searchClear' }        // the X
  | { type: 'searchToggle' }       // the icon of the compact controls
  | { type: 'labelToggle'; labelId: string }
  | { type: 'labelsClear' }
  | { type: 'filterClear' }        // "Clear filters"
```

- The hook keeps its own copy, so the text field never waits for the router. Each change is reported to the host at once.
- The host's `filter` is compared by value. Two filters are equal when their texts are identical and they have the same set of label IDs, in any order. The host must not trim or otherwise change a reported filter. A value the hook reported and the host hasn't handed back yet is only a late echo, so it is ignored, also while the user types on. A value equal to the last one from the host is no new value and changes nothing. Reported values that the host hasn't handed back yet are kept in order. A value from the host that equals one of them is an echo of the oldest equal one. It removes that one and all older ones from the list and changes nothing else. A value that equals none of them replaces the copy and empties the list.
- `isSearchOpen` is true whenever the text isn't empty, so the compact controls never have a hidden active search. For an empty text the hook remembers an `open` flag. With compact controls (`useHasCompactFilter`, section 8), `searchToggle` opens, or closes and clears the text, and a text emptied by `searchChange`, `searchClear`, `filterClear` or a new filter from the host leaves the field as it was shown. With wide controls, emptying the text sets the flag to false. `labelsClear` never changes it.
- When `labelList` is `ready` and `isConfirmed`, `dropGoneLabelIds` applies to the returned filter, and the reduced filter is reported to the host once.

### 6. View model and screen state (`hooks/useBoardViewModel.ts`, `hooks/boardViewReducer.ts`)

`BoardViewRoot` gets `filter: BoardFilter`, `onFilterChange: (filter: BoardFilter) => void` and `labelList: BoardLabelList` as required props next to the existing callbacks. `useBoardViewModel(boardId, callbacks, { filter, onFilterChange, labelList })` takes them as its third parameter.

`BoardViewState` gets:

```ts
filter: {
  text: string
  labelIds: readonly string[]
  isActive: boolean
  isSearchOpen: boolean
  /** All cards when no filter is active. */
  matchCount: number
  totalCount: number
  selectedLabels: readonly CardLabel[]
  labelList: BoardLabelList
}
/** The columns to show: unsaved moves applied, then filtered. Empty until the board is ready. */
visibleColumns: readonly BoardColumn[]
```

- `status.board` has the unsaved moves applied and holds all cards. Counts in the header and in the delete dialog keep using it.
- New actions: all of `BoardFilterAction`, and `{ type: 'moveCard'; focus?: boolean } & CardDrop`. `moveCard` runs `planCardMove` and starts a move unless the plan is `null`. It also asks for focus on the card when the action has `focus: true` (keyboard drops).
- `refresh` and `tryAgain` also call `labelList.onReload()`. Background reloads after a failure don't.
- `FocusTarget` gets `{ kind: 'card'; cardId: string }`, and `columnMenu` gets an optional `scroll: boolean`. Tiles carry `data-card-id`.
- `addColumnAdded` gets `isFiltered: boolean` and then focuses the new column's menu button with scrolling, because "Add card" isn't there. After a filtered delete of the last column, focus goes to the previous column's menu button. Otherwise the request would wait and take focus as soon as the filter is cleared.
- If the tile of a card had focus when its move was undone, the view model asks for focus on that card again, since the tile moved to another column.

### 7. Dragging (`components/CardDragArea.tsx`, `hooks/useCardDrag.ts`, `utils/dropTarget.ts`)

```ts
/** `index` counts the visible cards of the column without the dragged card. */
export type DropTarget = { columnId: string; index: number }

export type ColumnBox = { id: string; left: number; right: number; top: number; cards: { id: string; top: number; bottom: number }[] }
/** `null` outside the board area or outside all columns. `area` is the visible board area. A column reaches down to `area.bottom`. Edges count as inside. */
export function targetAtPoint(columns: readonly ColumnBox[], area: { left: number; right: number; top: number; bottom: number }, point: { x: number; y: number }, draggedId: string): DropTarget | null
export function targetForKey(columns: readonly BoardColumn[], cardId: string, target: DropTarget, key: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'): DropTarget
/** The card's current place, or `null` when it isn't visible. */
export function targetOfCard(columns: readonly BoardColumn[], cardId: string): DropTarget | null
/** Pixels per 1/60 second: 0 in the middle, rising to ±12 from 20 % of the length before an edge up to the edge, and ±12 past it. */
export function autoScrollSpeed(pointer: number, start: number, end: number): number
export function scrollableSides(scroll: { left: number; clientWidth: number; scrollWidth: number }): { left: boolean; right: boolean }   // 1 px tolerance
```

- **Library:** `@dnd-kit/core` with `MouseSensor` (5 px distance), `TouchSensor` (250 ms delay, 8 px tolerance) and `KeyboardSensor` (Space starts, Space or Enter ends, Escape cancels). Only core is needed, because `targetAtPoint` replaces the sortable package.
- **Pointer drags:** columns and tiles register as droppables. A custom collision detection turns their rectangles into `ColumnBox`es and calls `targetAtPoint` with the visible rectangle of the board area and the pointer position. dnd-kit's auto-scroll is off, because it gets faster the further the pointer is past the edge. `hooks/useAutoScroll.ts` scrolls the board area once per animation frame by `autoScrollSpeed` per axis while a pointer drag runs. It multiplies the speed by the time since the last frame in units of 1/60 s, limited to 3 units after a pause, so the speed is the same at every refresh rate.
- **Keyboard drags:** dnd-kit's keyboard sensor works with coordinates, which is unreliable across columns of different heights and can't be tested in jsdom. So the sensor only starts, ends and cancels the drag. Its `coordinateGetter` calls `targetForKey`, scrolls the target column into view with `scrollIntoView({ block: 'nearest', inline: 'nearest' })`, prevents the default of arrow keys and Tab, and returns nothing. The tilted copy therefore stays at the old place and the drop line shows the target.
- **Space and the tile:** the tile prevents the default of Space on key up, so browsers that click a button on key up don't open the card.
- **Announcements:** dnd-kit's own live region and role texts are off. `CardDragArea` renders a visually hidden `role="status"` with `aria-live="assertive"` and `data-testid="card-move-announcer"`, which gets the texts of D16. Announcements are made for keyboard drags only; a press of a key that changes nothing announces nothing. Each tile has `aria-describedby` pointing to one hidden instruction element. The tile's role and name don't change. `restoreFocus` is off; focus goes through `FocusTarget`.
- **During a drag:** the original tile stays mounted as `isPlaceholder`, so it keeps keyboard focus. `DragOverlay` shows `Card` with `isDragging` and no drop animation of its own, see Motion. The placeholder tile has `data-testid="card-gap"`. The copy is `aria-hidden` and has `data-testid="drag-copy"`. `DropIndicator` gets `data-testid="drop-indicator"` and renders in the target column at `index`, unless the target equals `targetOfCard`.
- **Card removed during a drag:** when the lifted card leaves the visible columns, the hook ends the drag by dispatching an Escape key press on the document, which every dnd-kit sensor treats as cancel. It drops the result without an announcement. Remounting `DndContext` would also work, but would remount an open quick add.
- **Board changes during a drag:** when `visibleColumns` change and the card is still visible, the hook checks the keyboard target again. An index past the column's new end becomes the end, and a missing target column is replaced by `targetOfCard`. A target with another column or index is announced with the text for a moved card. If only the number of cards changed, nothing is announced. Drop and cancel read the place and the column names from the current columns. Pointer drags get their target from the new rectangles.
- **Motion (D49):** `components/BoardMotion.tsx` wraps the columns. When cards or columns change places, it compares the rectangles from before and after the commit and animates `transform` back to zero with `element.animate` (300 ms, `cubic-bezier(0.34, 1.4, 0.64, 1)`, which overshoots by about 5 % of the distance). No library is needed. It is a class component, because only `getSnapshotBeforeUpdate` can read the old rectangles right before React changes the page. `utils/boardMotion.ts` has the pure parts: `isRearranged(before, after)`, which is true when the same columns and cards are in another order, and `moveOffsets(before, after)`, where a card's offset is relative to its column, so it isn't moved twice. "Add card" slides along with the cards above it. A pointer drop hands over the rectangle of the copy. The drop is first rendered at the old place, because the list of unsaved moves updates a tick later, and the slide to the new place then starts from wherever the card is on screen. `prefersReducedMotion()` in `src/core/ui` reads the system setting, because feature code must not call `matchMedia` itself. Nothing starts while a card is lifted, and a lift ends all slides, so dnd-kit measures final places. Focus after a drop scrolls to the final place of the card.
- **Drop line:** it sits in the gap between two cards and takes no space in the layout. It fades in with the existing `animate-fade-in`.
- **Edge hint (`components/ScrollEdgeHint.tsx`):** 56 px wide gradient with a chevron, on phones only (`useIsPhoneLayout`), over the board area, `pointer-events-none`, `aria-hidden`, `data-testid="scroll-hint-left"` and `"scroll-hint-right"`. It follows the scroll position of the board area during a drag.
- Tiles set `touch-action: manipulation` and no iOS callout or text selection, so a long-press lifts the card and a swipe still scrolls.

### 8. Filter components

| Component | Props | Notes |
|---|---|---|
| `components/BoardSearchField.tsx` | `{ text; onChange(text); onClear(); isClearAlwaysShown?: boolean; autoFocus?: boolean; className? }` | `Input` with search icon, `type="text"`, name and placeholder "Search cards", X "Clear search". Clearing keeps focus in the field. |
| `components/LabelFilter.tsx` | `{ labelList; selectedIds; matchCount; onToggle(id); onClear() }` | The button with its popover, or the icon button with its sheet, by `useHasCompactFilter`. Renders nothing when `ready` without labels. |
| `components/FilterBar.tsx` | `{ filter: BoardViewState['filter']; onAction }` | Result bar, and the chip row of the compact controls above it. |

- **Compact or wide (D45):** the compact controls show on a phone and in every other window narrower than 834 px, the wide ones otherwise. The limit is one named value, `WIDE_FILTER_MIN_WIDTH`, next to `PHONE_MEDIA_QUERY` in `src/core/ui/useIsPhoneLayout.ts`. A hook `useHasCompactFilter` there combines both with `matchMedia`, so tests can simulate a width. It needs no variant in `theme.css`, because only the choice of the controls depends on it. All filter parts use this hook. The app bar, the sidebar, the page header and the edge hint keep following the phone layout (`useIsPhoneLayout` and the `phone` variant).
- In a window with compact controls that isn't a phone, the two icon buttons sit in the page header before the refresh button.
- The search field and the label filter render once, for the current layout, so there is never a second copy in the hidden header. They show only when the board is ready.
- The search field and chip row of the compact controls are in the board's content area, below the app bar or page header and above the result bar. The field takes focus when the user opens it, not when the board starts with a text.
- The text of the result bar sits in a `role="status"` element with `data-testid="filter-result"` that is always mounted while the board is ready, and is empty without a filter. Otherwise the first result wouldn't be announced.
- "Find a label" text belongs to the popover and resets when it closes. It uses `containsFolded`.
- `BoardColumn` gets `totalCount: number` and `isFiltered: boolean`, and shows no "Add card" while filtered, and no "No matching cards" box while its quick add is open. The drop line then shows where the box would be. `BoardColumns` gets `trailing={null}` for a hidden "Add column".

Roles and names the tests use, on top of the existing ones:
- Textboxes "Search cards" and "Find a label". Button "Clear search".
- Wide label button: "Labels", or "Labels, 1 label selected" and "Labels, {n} labels selected". Compact: "Filter by label" with the same endings. The compact search button is "Search cards" with `aria-expanded`.
- The popover and the sheet are dialogs named "Filter by label". Options are checkboxes named by the label. Buttons "Clear", "Show {n} cards", "Try again", "Clear filters", "Remove “{name}” from the filter".
- The loading list has `aria-busy="true"`, and its skeleton rows are `aria-hidden`.
- Card tiles keep their names. The visible column count is plain text such as "1/4".

### 9. `core/ui` additions

- `FilterButton` gets `count?: number`: an accent badge between the label and the arrow, `aria-hidden`.
- `IconButton` gets `badge?: number`: a small accent badge in the top right corner, `aria-hidden`.
- `OptionListSkeleton({ rows?: number })`: the skeleton rows moved out of the label picker, used by both lists.
- `PageHeader`: the actions may shrink before the title does. The search field has a maximum of 240 px and a minimum of 140 px.
- `DropIndicator` passes other span props through.
- `DropIndicator` and `FilterButton` are now used by a feature. They leave `coverage.exclude` in `vitest.config.ts` and the `mutate` excludes in `stryker.config.mjs`, and get tests.

### 10. The label list (`src/features/labels`)

`hooks/useLabelList.ts`, exported from `index.ts`:

```ts
/** The user's labels for other screens. Loads on every mount. A cached list shows at once while it loads again. */
export function useLabelList(): { status: 'loading' | 'error' | 'ready'; labels: readonly Label[]; isConfirmed: boolean; onReload: () => void }
```

It reads the shared `['labels']` entry with `refetchOnMount: 'always'`, because data otherwise stays fresh for the whole session. Labels changed on the Labels page while the board is open show up without a request. `isConfirmed` is true when the latest load succeeded and none is running, so selected labels are dropped only after a successful load. `status` is `ready` as soon as data exists, `error` when the last load failed without data and none is running, and `loading` otherwise. The app layer calls it and passes the result as `labelList`. `Label` and `CardLabel` have the same fields.

### 11. Texts

New keys go into `src/features/boards/i18n/boardView.json`. The wording is in decisions D7, D8, D16, D24, D28, D32 and D35, and in Figma. `onReloadFailed` uses the existing `refreshFailed`. The move-failed toast uses curly apostrophes as in Figma ("Couldn’t", "It’s"), and the stale one a straight one like the other board toasts ("Couldn't"). `{{count, number}}` plurals as today.

### 12. Test doubles and levels

- `createInMemoryBoardViewDataAccess` gets `moveCard` (dense positions, `outOfRange`, `notFound`, the response of both columns), descriptions on cards, and `calls(method)`, which returns the argument lists of all calls so far. `failNext`, `applyThenFailNext` and `holdNext` work for `moveCard`, and can be called several times to prepare several calls in a row.
- `sampleBoardContent.ts`: cards get `description: ''`, except `CRD-112`, whose description contains "keyboard" so that the search by description has one hit.
- `renderBoardView` gets options `filter`, `labelList` and `isPhone` (installs the `matchMedia` stub, default false). The stub can also be set to a width, for the limit of 834 px. It keeps the filter in state like a host, records `onFilterChange`, uses the seven Figma labels as a `ready` and confirmed list by default, and returns `setFilter`, `setLabelList`, `leaveBoard()`, which replaces the board view with another page under the same providers, and `returnToBoard()`, which mounts it again.
- **Acceptance level:** feature level through `renderBoardView`, in `boardView/cardDragAndFilter.acceptance.test.tsx`, as there is no route (same approach as the labels change). They use only roles, names and the test IDs above. Route-level tests come with web-boards-connect.
- Keyboard drags are tested with `user-event`. The sensor starts listening one timer tick after the lift, so a test has to let that tick pass before the next key.
- The scrollable board area has `data-testid="board-content"`. Tests use it to fire `scroll` events and to stub its rectangle.
- Auto-scroll and touch aren't reliable in jsdom. `targetAtPoint`, `autoScrollSpeed` and `scrollableSides` are unit-tested, and the rest is checked by hand on the preview page in a browser. The wiring of a mouse drag is tested at the feature level with `fireEvent` mouse events and a stubbed `getBoundingClientRect` for columns, tiles and the board area.

## Risks / Trade-offs

- [`@dnd-kit/core` has had no release since December 2024] → It is used in `CardDragArea` and `useCardDrag` only. Targets, announcements and saving are our own code, so a switch to `@dnd-kit/react` stays local.
- [Touch and auto-scroll have no automated tests, and a mouse drag only with stubbed rectangles] → Manual check on the preview page in Chrome, Safari and Firefox and with touch emulation. E2E tests can cover it once the route and the real API exist.
- [After a lost response the toast says the card is back, and the reload then shows it at the new place] → Accepted in D7.
- [A move into a column is saved but its response is lost, and the user deletes that column before the reload ends: the card is deleted too, without being counted in the dialog] → Accepted by the user on 2026-12-16. The delete button is disabled only while moves are unsaved.
- [Ending the session with `queryClient.clear()` is required for dropping waiting moves] → Listed as a dependency on web-auth-connect, together with closing open toasts. A test covers `clear()`. The toast can only be tested in web-auth-connect, which connects the session to the app.
- [A board with thousands of cards and long descriptions] → Folded text is cached per card. The first search after a load folds everything once.
- [Reload while a move of another board view change is running] → Unsaved moves are replayed on whatever the cache holds, so the order of responses doesn't matter.
- [The host skips values and hands back only the newest, and that one equals an older one] → The skipped values stay in the list, so a later real change to one of them, for example with Back, is taken for an echo once. web-boards-connect has to know this.

## Migration Plan

Not needed. The board view isn't reachable in the product yet. Rollback is reverting the commits.
