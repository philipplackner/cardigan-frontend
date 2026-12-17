# Decisions: web-card-dnd-and-filter

Confirmed with Philipp Lackner on 2026-12-16, through the orchestrating session "OpenSpec Wave 4 cross-session proposals".

**Workflow**: Test-first (careful-planning-tdd) — move positions, rollback, keyboard moves, announcements and filter rules are observable in tests, confirmed by the user.

## Summary

Cards on the web board can be dragged within and across columns by mouse, touch and keyboard. Moves show at once, are saved one after another, and are undone alone when they fail. A text search and a label filter narrow the visible cards of the open board without backend calls. Decisions marked (shared) also apply to the mobile app.

## Decisions

### D1 — Workflow
- **Question**: Test-first or plain?
- **Decision**: Test-first.
- **Alternatives**: Plain.
- **Why**: The move and filter rules have many observable cases. Decided once for all five sessions of this wave.
- **Depends on**: —

### D2 — One change
- **Question**: One change for drag & drop and search & filter, or two?
- **Decision**: One change, on web and on mobile. This replaces D1 of the archived change `2026-11-23-add-board-view-ui`, which planned two.
- **Alternatives**: Two changes.
- **Why**: User decision.
- **Depends on**: —

### D3 — Drag library
- **Question**: Which dnd-kit package?
- **Decision**: `@dnd-kit/core` (6.x).
- **Alternatives**: `@dnd-kit/react` (pre-1.0).
- **Why**: Stable API with mouse, touch and keyboard sensors.
- **Depends on**: —

### D4 — Scope of the data
- **Question**: Which data does this change work on?
- **Decision**: The in-memory data access and the preview page. The real move request comes with web-cards-connect. The board route, the URL wiring and the real label list wiring come with web-boards-connect.
- **Alternatives**: —
- **Why**: Chunk scope.
- **Depends on**: —

### D5 — Dragging while filtered (shared)
- **Question**: Can cards be dragged while a filter is active, and where do they land?
- **Decision**: Yes. The card lands directly after the visible card above the drop point. If there is none, directly before the visible card below. In a column without matches, at the end. Hidden cards keep their order.
- **Alternatives**: Anchored to the card below first; dragging disabled.
- **Why**: User decision.
- **Depends on**: —

### D6 — Moves show immediately (shared)
- **Question**: What happens while moves are being saved?
- **Decision**: A move shows at once, with no loading state. Dragging stays possible. Moves are sent one after another in the order of the drops. A failed move is undone alone, and later moves stay.
- **Alternatives**: Block dragging until saved.
- **Why**: User: like the like button on social platforms.
- **Depends on**: —

### D7 — Failed move
- **Question**: What happens after a move fails without a response or with a server error?
- **Decision**: The card returns to its old place and the toast "Couldn’t move CRD-115. It’s back in In progress." shows. The board reloads in the background once all waiting moves are sent.
- **Alternatives**: No reload.
- **Why**: Figma, and shared `api-conventions` › Retries after a lost response.
- **Depends on**: D6

### D8 — Stale move (shared)
- **Question**: Which message shows when the board changed on another device (404 or `OUT_OF_RANGE`)?
- **Decision**: One message for all cases, after the reload: "Couldn't move CRD-115. The board changed on another device, so it was reloaded." If the open board is gone, only "This board no longer exists." shows.
- **Alternatives**: Separate messages for a deleted card and a deleted column.
- **Why**: The 404 doesn't say what is missing.
- **Depends on**: D7

### D9 — Card moved twice (shared)
- **Question**: What if a card's first move fails while a later move of the same card waits?
- **Decision**: No toast, the last move decides. If the last one fails too, the card goes back to where it was before, with the toast.
- **Alternatives**: Undo both moves.
- **Why**: The user already chose a newer place.
- **Depends on**: D6

### D10 — Leaving the board (shared)
- **Question**: What happens to unsaved moves when the user leaves the board?
- **Decision**: They are still sent. A failure shows its toast on the page the user is on.
- **Alternatives**: Keep sending, but stay silent.
- **Why**: The user already saw the card in its new place.
- **Depends on**: D6

### D11 — Board gone after leaving (shared)
- **Question**: The user left the board while a move waits, and the server says the board no longer exists. What happens?
- **Decision**: The user stays on the page and sees the stale-move message of D8. The board disappears from the board list. Other waiting moves of that board are dropped without more messages.
- **Alternatives**: —
- **Why**: User decision.
- **Depends on**: D8, D10

### D12 — Board deleted here (shared)
- **Question**: The user deletes the board on this device while moves wait. What happens?
- **Decision**: After the delete succeeds, waiting moves are dropped silently. A failure of a running move shows nothing.
- **Alternatives**: —
- **Why**: User decision.
- **Depends on**: D6

### D13 — Logout (shared)
- **Question**: What happens to waiting moves when the session ends?
- **Decision**: They are dropped silently. A running request may still be applied.
- **Alternatives**: Send first, then log out.
- **Why**: Logout stays immediate. Same as mobile.
- **Depends on**: D10

### D14 — Keys
- **Question**: Which keys open and lift a card?
- **Decision**: Enter opens, Space lifts. This changes `web-board-view` › Opening a card.
- **Alternatives**: Both open and another key lifts.
- **Why**: Common pattern.
- **Depends on**: —

### D15 — Keyboard moves
- **Question**: How does a lifted card move?
- **Decision**: Up and Down move by one place. Left and Right go to the neighboring column at the same index, or to its end if it is shorter. Space or Enter drops, Escape cancels. Focus stays on the card. While filtered, positions count visible cards only.
- **Alternatives**: Always to the top of the next column.
- **Why**: User decision.
- **Depends on**: D14

### D16 — Announcements
- **Question**: Which texts do screen readers get?
- **Decision**: Instructions "Press Space to pick up the card, Enter to open it." Lifted "Picked up CRD-115. Position 3 of 3 in In progress. Use the arrow keys to move, Space to drop, Escape to cancel." Moved "CRD-115, position 2 of 3 in Review." Dropped "CRD-115 dropped in Review, position 2 of 3." Canceled "Move canceled. CRD-115 is back in In progress."
- **Alternatives**: Shorter texts.
- **Why**: User approved the copy.
- **Depends on**: D15

### D17 — Pointer drags
- **Question**: How do mouse and touch drags start and end?
- **Decision**: Mouse drag, or a 250 ms long-press on touch. A drop in the empty space below a column's cards counts as the end of that column. A drop outside all columns or at the old place changes nothing and sends nothing. If a refresh removes the dragged card, the drag is canceled.
- **Alternatives**: —
- **Why**: Figma annotation, plus details the user accepted in the final summary.
- **Depends on**: —

### D18 — Edge hint (shared)
- **Question**: Where does the blue scroll hint show while dragging?
- **Decision**: On phones only, on each side that can still scroll. Auto-scroll itself works at every size.
- **Alternatives**: All sizes.
- **Why**: Figma shows it on the phone frame only.
- **Depends on**: D17

### D19 — Empty target (shared)
- **Question**: What shows in a column without visible cards while a card is over it?
- **Decision**: The blue line above the dashed box, which stays.
- **Alternatives**: The line replaces the box.
- **Why**: User decision.
- **Depends on**: —

### D20 — Searched fields (shared)
- **Question**: What does search match?
- **Decision**: Title, description and card ID. The board response contains every card's full description.
- **Alternatives**: Without the description.
- **Why**: docs/design/DECISIONS.md and the Figma annotation. Agreed with backend-cards.
- **Depends on**: —

### D21 — Text match (shared)
- **Question**: How does the text match?
- **Decision**: The whole text must be contained in one field, after `text-length` normalization and ignoring case. Accents count. Only spaces count as no search. Results update with every letter.
- **Alternatives**: Every word in any field.
- **Why**: Same rule as the label picker search.
- **Depends on**: D20

### D22 — Combination (shared)
- **Question**: How do text and labels combine?
- **Decision**: A card must match the text AND have at least one selected label. Several labels combine with OR.
- **Alternatives**: —
- **Why**: Figma's frame and DECISIONS.md.
- **Depends on**: D21

### D23 — Label list (shared)
- **Question**: Which labels does the filter offer?
- **Decision**: All of the user's labels.
- **Alternatives**: Only labels on this board's cards.
- **Why**: User decision.
- **Depends on**: —

### D24 — Label list loading
- **Question**: When does the label list load, and what does the button do meanwhile?
- **Decision**: It loads with the board and again with refresh. The button is hidden only after a successful load returned no labels. The open list shows skeleton rows while loading and "Couldn't load your labels" with "Try again" after a failure. If only a reload fails, the old list stays and no message shows.
- **Alternatives**: Load on every open; hide or disable the button until loaded.
- **Why**: Same states as the label picker.
- **Depends on**: D23

### D25 — Label list source
- **Question**: How does the board view get the label list in code?
- **Decision**: The labels feature exports a hook and the app layer passes its result to the board view.
- **Alternatives**: Move label loading to core; a second copy in boards.
- **Why**: Features never import each other. Same approach as the card detail's label slot.
- **Depends on**: D23

### D26 — Filter lifetime (shared)
- **Question**: How long does the filter stay?
- **Decision**: Until the board is left. Opening the board from the list or sidebar starts unfiltered. A selected label that was deleted elsewhere drops out after the label list reloads.
- **Alternatives**: —
- **Why**: User decision.
- **Depends on**: —

### D27 — URL
- **Question**: Where does the web keep the filter?
- **Decision**: In the URL, replacing the history entry. A reload, a shared link, or Back to the same entry restores it. Labels from the URL filter the cards right away, before the label list has loaded. In this change the board view takes the filter from outside and reports changes.
- **Alternatives**: Only inside the board view.
- **Why**: Project rule: shareable state lives in the URL.
- **Depends on**: D26

### D28 — Result bar (shared)
- **Question**: What does the bar say?
- **Decision**: "{n} of {total} cards match", also "1 of 12 cards match". With zero matches: "No cards match your search" on wide screens with search text, otherwise "No cards match". Selected labels are sorted by name, and the chip row scrolls sideways. "Clear filters" clears text and labels.
- **Alternatives**: —
- **Why**: Figma, plus details the user accepted.
- **Depends on**: D22

### D29 — Columns while filtered (shared)
- **Question**: What do columns show while filtered?
- **Decision**: "{matches}/{total}" as count and "No matching cards" without matches, also "0/0" for a column without cards. "Add card" and "Add column" are hidden. The delete column dialog still counts all cards.
- **Alternatives**: —
- **Why**: Figma, plus details the user accepted.
- **Depends on**: —

### D30 — Open form (shared)
- **Question**: What happens to an open quick add or add column form when a filter starts?
- **Decision**: It stays open and usable until closed. A new card that doesn't match disappears right after being added.
- **Alternatives**: Hide it and keep the text; drop the text.
- **Why**: User decision.
- **Depends on**: D29

### D31 — Phone search field (shared)
- **Question**: How does the phone search field open and close?
- **Decision**: The icon opens it. X clears the text and never closes the field. Tapping the icon again closes the field and clears the text. Selected labels stay. "Clear filters" keeps it open. A board opened with search text starts with it open.
- **Alternatives**: X closes an empty field.
- **Why**: User decision.
- **Depends on**: —

### D32 — Phone sheet (shared)
- **Question**: When does a choice in the filter sheet apply?
- **Decision**: Immediately. "Show {n} cards" ("Show 1 card", "Show 0 cards") only closes the sheet. "Clear" unchecks all labels and keeps the sheet open.
- **Alternatives**: Apply on "Show n cards".
- **Why**: Same as desktop. Figma's numbers contradict each other.
- **Depends on**: —

### D33 — Tablet header
- **Question**: How do the controls fit on tablets?
- **Decision**: The search field shrinks first to a minimum width, then the board name is cut off. D45 narrows this to windows of 834 px and wider.
- **Alternatives**: Phone-style icons.
- **Why**: Figma's tablet frame overlaps the two controls.
- **Depends on**: —

### D45 — Header below 834 px
- **Question**: What happens where the wide header doesn't fit? In a check, the refresh and board menu buttons were cut off below about 740 px.
- **Decision**: (a) Search and label filter become the icon buttons from the phone design, with the search field in its own row below. (b) The rest of the filter follows the phone design there too: the labels open in the bottom sheet, the chips sit above the result bar with a remove button, and the bar says "No cards match". The sidebar, the page header and the refresh button stay. (c) This applies below a window width of 834 px. At 834 px and wider, a window that isn't a phone keeps the wide controls. This replaces D33 below 834 px.
- **Alternatives**: Hide the card count and key; also shorten "Labels"; accept the overflow; only the icons with the desktop popover; 768 px as the limit.
- **Why**: User decision on 2026-12-16, after check M6 failed at 640 px.
- **Depends on**: D33

### D34 — Board without columns
- **Question**: What shows on a board without columns while filtered?
- **Decision**: The "This board has no columns" state with "Add column" stays.
- **Alternatives**: —
- **Why**: Accepted in the final summary.
- **Depends on**: D29

### D35 — Names
- **Question**: Which accessible names do the controls have?
- **Decision**: Search field and phone icon "Search cards", X "Clear search", phone filter icon "Filter by label" plus "1 label selected" or "2 labels selected", X on a phone chip "Remove “api” from the filter". The result text is read out when it changes. On desktop the X shows only with text.
- **Alternatives**: —
- **Why**: User approved the copy.
- **Depends on**: —

### D36 — Failed move on a deleted board (shared)
- **Question**: The open board was deleted elsewhere, a move fails without a response, and the reload finds no board. Which messages show?
- **Decision**: Both, one after the other: the move-failed toast at once, then "This board no longer exists." If the user has left the board, no second message shows and the board only disappears from the board list.
- **Alternatives**: Only the second message; a second message also after leaving.
- **Why**: The first toast shows before the app can know that the board is gone.
- **Depends on**: D7, D11

### D37 — Reload fails (shared)
- **Question**: A move is stale and the reload after it fails too. Which message shows?
- **Decision**: "Couldn't refresh the board. Check your connection and try again."
- **Alternatives**: The stale-move message anyway.
- **Why**: No reload happened.
- **Depends on**: D8

### D38 — Keyboard drop at the old place
- **Question**: What is announced?
- **Decision**: The normal drop text. No move is sent.
- **Alternatives**: The cancel text.
- **Why**: User decision.
- **Depends on**: D16

### D39 — Keyboard visuals
- **Question**: What shows during a keyboard move?
- **Decision**: The tilted copy stays at the old place and the drop line moves to each target.
- **Alternatives**: The copy jumps to the target.
- **Why**: User decision.
- **Depends on**: D15

### D40 — Moves during a board delete (shared)
- **Question**: What happens to waiting moves while the user's delete of the board runs?
- **Decision**: They aren't sent. They continue if the delete fails.
- **Alternatives**: —
- **Why**: User decision.
- **Depends on**: D12

### D41 — Several failures (shared)
- **Question**: What shows after several failed moves?
- **Decision**: Only one toast shows at a time, so the last message stays visible.
- **Alternatives**: —
- **Why**: User decision. The web toast already works this way.
- **Depends on**: D7

### D42 — Auto-scroll past the edge (shared)
- **Question**: What if the pointer leaves the board area during a drag?
- **Decision**: Auto-scroll goes on at full speed until the drag ends or the pointer returns.
- **Alternatives**: —
- **Why**: User decision.
- **Depends on**: D17

### D43 — Renamed column (shared)
- **Question**: Which column name does the move-failed toast use?
- **Decision**: The current name. If the board isn't loaded anymore, the last known name.
- **Alternatives**: —
- **Why**: User decision.
- **Depends on**: D7

### D44 — More filter details (shared)
- **Question**: How do the remaining filter cases behave?
- **Decision**: (a) Without text and labels, the sheet button counts all cards: "Show 12 cards". (b) The "No matching cards" box is hidden in a column whose quick add form is open. (c) "Find a label" is empty each time the list opens. (d) If a text was typed and cleared on a wide window that then shrinks to phone size, the search field is closed there.
- **Alternatives**: —
- **Why**: User decision.
- **Depends on**: D30, D31, D32

### D46 — Holding Space
- **Question**: What happens when the user holds Space on a card, so that the key repeats?
- **Decision**: The card stays lifted. Repeated key presses of a held Space do nothing.
- **Alternatives**: Leave it unspecified.
- **Why**: User decision on 2026-12-16. Otherwise the card drops right after the lift.
- **Depends on**: D15

### D47 — Failed label list
- **Question**: Does "Find a label" show while the labels couldn't be loaded?
- **Decision**: No. It is hidden while the popover shows "Couldn't load your labels".
- **Alternatives**: Show it.
- **Why**: User decision on 2026-12-16.
- **Depends on**: D24

### D48 — Late filter values
- **Question**: What happens when the app hands back an older filter late, and the newest text equals an older one?
- **Decision**: A late value never overwrites what the user typed, also when the newest text equals an older one.
- **Alternatives**: Keep the old rule of design.md section 5.
- **Why**: User decision on 2026-12-16.
- **Depends on**: D27

### D49 — Motion on the board
- **Question**: The drop line pushes the cards apart, and cards and columns jump to their new place. Should this be animated?
- **Decision**: (a) The drop line fades in within 150 ms, in the space between the cards, so nothing moves during a drag. (b) A dropped card slides within 300 ms from where it was let go to its place, and the other cards slide to make room or close the gap. (c) Columns slide past each other within 300 ms when one is moved. (d) A card whose move is undone slides back. (e) Slides go about 5 % of the distance too far and settle back. (f) With the system's reduced motion setting on, everything changes at once. This replaces the non-goal "a drop animation".
- **Alternatives**: Keep the instant changes; only fix the drop line.
- **Why**: User decision on 2026-12-17, after trying the preview. The first version took 200 ms without the overshoot and felt too rigid. Figma has no motion for the board.
- **Depends on**: D7

## Facts

- Figma page `9:6` has frames for dragging (desktop, phone), move failed, search with label filter, the label filter popover and sheet, and no results. Search and filter have no tablet frame, and the default tablet frame overlaps the search field and the label button — source: Figma `get_metadata` and screenshots.
- Figma annotations: "Desktop: drag with the mouse. Touch: long-press to lift. Near the edge the board scrolls to the next column.", "The card returns to its old place.", "Search matches title, description and card ID. Several labels match any of them." — source: Plugin API read of page `9:6`.
- Figma's filter frames hide "Add card" and "Add column", and chips can be removed on the phone only — source: Figma frames `37:8826`, `38:9613`.
- The loading and error frames on desktop show no search field and no label button — source: Figma `get_metadata 9:6`.
- `BoardCard` has no description today — source: `src/features/boards/boardView/types.ts`.
- The backend has no card endpoints yet. Agreed in backend-cards: `POST /api/v1/boards/{boardId}/cards/{cardId}/move` with `{ columnId, position }`. A success returns `{ cards: [...] }` with all cards of the source and target column in the full shape, sorted by position within each column — source: orchestrator answers of rounds 1 and 2.
- A move's `position` is the index after the move — source: shared `api-conventions` › Move target is the final position.
- A missing card, column or board gives the same 404 `NOT_FOUND` — source: shared `api-errors`.
- There is no board route yet. The board view runs on the preview page and in tests — source: `src/app/routes`, `src/preview/BoardViewPlayground.tsx`.
- `@dnd-kit/core` is 6.3.1 and allows React 19 — source: `npm view`.
- Mutations with the same `scope.id` run one after another, and requests made offline fail at once — source: `@tanstack/query-core` 5.108.2, `src/core/api/queryClient.ts`.

## Out of scope

- The real move request and its mapping (web-cards-connect).
- The board route, the URL parameters and the wiring of the real label list (web-boards-connect).
- Dragging columns.
- Any other way to move a card, such as a "Move to…" menu.
- Search across boards and any search endpoint.

## Deferred

- Names and format of the URL parameters — settle before: design of web-boards-connect
