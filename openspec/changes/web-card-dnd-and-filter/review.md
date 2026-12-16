# Artifact review: web-card-dnd-and-filter

**Verdict:** Ready
**Reviewed:** 2026-12-16, schema `careful-planning-tdd`, repo kind `code`

| Reviewer | Blocker | Major | Minor |
|---|---|---|---|
| Testability | 0 | 8 | 4 |
| Security | 0 | 2 | 2 |
| Hidden assumptions | 1 | 5 | 3 |
| Design contract | 0 | 2 | 5 |

After merging two duplicates, 30 findings remain: 1 blocker, 16 major, 13 minor.

The findings were merged in the session that wrote this change. The four reviewers started without that history.

## Conflicts between reviewers

### A1 and D1: when a waiting column delete is called off
Both let the column delete wait until no moves of the board are unsaved. They differ in what stops it afterwards:

- **A1:** the delete isn't sent when the column's card IDs differ in any way from those at the confirmation, for example after a failed move into or out of the column, or a card added by another device.
- **D1:** the delete isn't sent only when a move out of that column failed while the delete waited.

Both rules can't apply: after a failed move into the column, A1 keeps the dialog open and D1 sends the delete.

**User's decision:** neither. The delete button is disabled while moves are unsaved, so no delete waits and the conflict is gone.

## Findings

### A1 / D1: Deleting a column while a move out of it is unsaved deletes the moved card
**Status:** applied with edits

**Applied as:** The user chose the alternative: the delete button in the dialog is disabled while a move of the board is unsaved. The delete never waits.

**Merge note:** Merged with D1, which describes the same defect and rates it major. The higher severity applies. The two fixes differ in one point, see "Conflicts between reviewers".

- Severity: blocker - permanent data loss. The dialog's card count is also wrong, and no artifact covers the case.
- Location: specs/web-card-drag-drop/spec.md > *Board deleted on this device* (no counterpart for columns); design.md > 3. The move queue
- Current text: "When the user deletes a board, its waiting moves SHALL NOT be sent while the delete runs."
- Assumption: No other change that depends on where cards are stored, above all a column delete, is sent while moves wait.
- Problem: Moves show at once but are sent one after another. Column deletes go out at once and aren't in the queue's scope (`useDeleteColumn` in `boardViewQueries.ts` has no `scope`). The dialog counts cards from `status.board`, which already has the unsaved moves applied.
- Failure scenario: "Review" holds 104 and 106. The network is slow and another move is running. The user drags 104 to "Done", so its move waits, then deletes "Review". The dialog says 1 card will be deleted. The delete reaches the server first, while 104 is still stored in "Review", so 104 is deleted too. Its move then fails as stale and blames "another device". The same can happen with a single running move if the delete overtakes it.
- Proposed fix: The user has to choose. I recommend that the delete waits for the moves. The alternative is to disable the dialog's delete button while moves are unsaved.

  Add to specs/web-card-drag-drop/spec.md:
  ```
  ### Requirement: Column deleted while moves are unsaved
  When the user confirms deleting a column while moves of the board are unsaved, the delete SHALL be sent only after those moves have ended. The dialog SHALL show its saving state meanwhile. When the column then holds other cards than at the confirmation, the delete SHALL NOT be sent, and the dialog SHALL stay open with the new card count.

  #### Scenario: Card moved out before the delete
  - **WHEN** the move of `CRD-104` from "Review" to "Done" is unsaved and the user confirms deleting "Review"
  - **THEN** the delete is sent only after the move has succeeded, and `CRD-104` stays in "Done"

  #### Scenario: The move out fails
  - **WHEN** the move of `CRD-104` out of "Review" fails while the delete of "Review" waits for it
  - **THEN** no delete is sent, and the dialog stays open and counts `CRD-104` again
  ```
  Add to design.md section 3: "**Column delete:** `submitDelete` waits until the board has no pending moves, then compares the column's card IDs with those at the confirmation. It sends the delete only when they are the same." Add a matching acceptance test to tests.md.
- Upstream: no

**As reported by D1: Deleting a column while a card's move out of it is unsaved permanently deletes that card**

- Severity: major - unrecoverable data loss that contradicts the dialog, but only while a move is unsaved.
- Location: design.md > 3. The move queue; specs/web-card-drag-drop/spec.md (no requirement covers it)
- Current text: "**Running board delete:** `useDeleteBoard` gets the mutation key `boardsKeys.delete` (`['boards', 'delete']`). Before it sends, the mutation function waits until no delete of its board is pending."
- Problem: The design orders moves against a board delete, but not against a column delete. `useDeleteColumn` (`boardView/api/boardViewQueries.ts`) sends at once, outside the move scope. `status.board` has unsaved moves applied, so the delete dialog no longer counts a card that the server still has in that column. Shared `domain-column` › *Deleting a column removes its cards* makes the delete permanent.
- Failure scenario: On a slow network the user drags `CRD-118`, then `CRD-121`, from "To do" to "Review". While the first move is being saved, they delete "To do". The dialog says "Its 2 cards will be deleted too". The server still has `CRD-121` in "To do" and deletes three cards. `CRD-121` is gone, and the user sees the "changed on another device" toast.
- Proposed fix (user choice; I recommend waiting, as in D40):
  - design.md section 3, new bullet after "Running board delete":
    > **Column delete:** `useDeleteColumn` waits until no move of the board is pending before it sends. The dialog shows its saving state meanwhile. If a move out of this column failed while it waited, the delete isn't sent and the dialog stays open with the new card count.
  - specs/web-card-drag-drop/spec.md, new requirement:
    > ### Requirement: Column deleted with unsaved moves
    > When the user confirms deleting a column while moves of the board are unsaved, the delete SHALL be sent only after those moves have ended. The dialog SHALL show its saving state meanwhile. If a move out of that column fails before the delete is sent, the delete SHALL NOT be sent, and the dialog SHALL stay open with the updated card count.
    >
    > #### Scenario: Card moved out before the delete
    > - **WHEN** the move of `CRD-121` from "To do" to "Review" is unsaved and the user deletes "To do"
    > - **THEN** the delete is sent only after the move has ended, and `CRD-121` is in "Review"
    >
    > #### Scenario: Move out of the column fails
    > - **WHEN** that move fails without a response while the delete waits
    > - **THEN** no delete is sent, and the dialog stays open and counts `CRD-121`
  - Add the behavior to task 5.3 and both scenarios to tests.md.
  - Alternative: disable "Delete column" in the menu while moves are unsaved. This is simpler, but it blocks the user.
- Upstream: no

### S1: A move waiting for a board delete can be sent after the session has ended
**Status:** applied

**Merge note:** Citation fix: the sentence "If the board isn't cached, it sends `index`" is in the **Sending** bullet, not in the rule after the quoted one.

- Severity: major - it breaks the change's only security requirement and can send Ann's move with Bob's token. It needs a board delete, a waiting move and a session change at the same time.
- Location: design.md > 3. The move queue > "Running board delete"
- Current text: "Before it sends, the mutation function waits until no delete of its board is pending. After a successful delete the move is no longer in the cache, so nothing is sent. After a failed one it goes on."
- Problem: `queryClient.clear()` also removes the delete mutation from the cache. "No delete is pending" then becomes true, and the waiting mutation function goes on. The design only requires the "still in the cache" check at the end of a running move, not before sending. The next rule even covers the empty cache: "If the board isn't cached, it sends `index`."
- Failure scenario: Ann moves two cards and deletes the board. The first move ends, so the second is now waiting for the delete. Bob logs in from another tab, and Ann's tab switches to his session and clears the cache. The second move is sent as a new request with Bob's token. `fetchWithAuth` can't catch this, because the request only starts after the switch. If the code waits on the delete's promise instead, Ann can log out and back in, the delete fails late, and her dropped move is applied. C25 tests the delete wait without `clear()`, and C24 tests `clear()` without a delete.
- Proposed fix:
  1. In design.md, replace the last two quoted sentences with: "After the wait, and directly before every request it makes, the mutation function checks that its mutation is still in the mutation cache. If not, it sends nothing and ends silently. This covers a successful delete and the end of the session, because `queryClient.clear()` removes the delete mutation too and so also ends the wait. After a failed delete the move is still in the cache and goes on."
  2. In tests.md, add to C25: "(d) the delete is held, the running move ends, then `queryClient.clear()` runs, and the delete then fails or succeeds → the waiting move is never sent, the board isn't loaded, and no message shows".
  3. In specs/web-card-drag-drop/spec.md, add under *Session end drops moves*: "#### Scenario: Session ends during a board delete / - **WHEN** a move waits for a running delete of its board and the session ends / - **THEN** the move isn't sent, whatever the delete returns"
- Upstream: no

### S2: A reload cut off by logout or a board delete shows a toast about a move
**Status:** applied with edits

**Applied as:** Only a forgotten board makes a reload silent. If another load replaces the reload, the message comes after that load.

**Merge note:** Overlaps with S3 (the reload record must be cleared) and A7 (the order of clearing). All three fixes can apply together.

- Severity: major - it breaks "no toast about a move shows" in the production clearing order, and the tests can't see it. The exposed data is only a card ID.
- Location: design.md > 3. The move queue > "Reload" and "Forgotten moves are silent"
- Current text: "If a stale move is remembered, it then calls `onStale` after a successful load, or `onReloadFailed` when the load failed with anything but `notFound`."
- Problem: the reload runs after the last move has left the queue, so the "still in the cache" check doesn't cover it. Clearing cancels the load, and the design doesn't say what a cancelled load means. In query-core 5.108.2, `cancelQueries()` makes a running `fetchQuery` resolve with the old data, which looks like a successful load. `clear()` or `removeQueries()` alone rejects it with a `CancelledError`, which counts as "anything but `notFound`".
- Failure scenario: a move returns 404 and the reload starts. Ann logs out. web-auth-connect calls `cancelQueries()` and then `clear()`. The login page shows "Couldn't move CRD-115. The board changed on another device, so it was reloaded." Error toasts stay until closed, so the next user sees it. If Ann deletes the board during the reload instead, "Couldn't refresh the board…" shows, against D12.
- Proposed fix:
  1. In design.md, add after the quoted sentence: "A reload that was cancelled or whose board was forgotten reports nothing and writes nothing. `dropCardMoves` and the end of the session invalidate the board's reload record, and the queue compares the record after the load before it calls any message. It doesn't rely on the result of the load, because `cancelQueries()` makes a running `fetchQuery` resolve with the old data."
  2. In tests.md, add to C24: "Third case: a stale move has ended and the reload is held. Then (a) `queryClient.cancelQueries()` followed by `queryClient.clear()`, (b) `clear()` alone, (c) `dropCardMoves` with `removeQueries` of the board. Release the load → no message, and the board isn't back in the cache."
  3. In tests.md, change the Act of A38 from "`queryClient.clear()`" to "`queryClient.cancelQueries()` and `queryClient.clear()`, as web-auth-connect does".
- Upstream: no

### A2: Only the lifted card is expected to change during a drag
**Status:** applied with edits

**Applied as:** Added to design.md that a change of the card count alone isn't announced.

- Severity: major - a refresh or a failed move during a drag is normal, and the result is undefined.
- Location: specs/web-card-drag-drop/spec.md > *Dragged card disappears*; design.md > 7, "Card removed during a drag"
- Current text: "When the lifted card is no longer on the board after a refresh, the drag SHALL end without a move and without an announcement or toast."
- Assumption: Apart from the lifted card disappearing, the board stays the same while a card is lifted.
- Problem: A keyboard target is stored as `{ columnId, index }`. Nothing says what happens when a refresh removes the target column or changes its cards. Nothing covers an earlier move of the lifted card being undone mid-drag either. `planCardMove` returns `null` for a missing column, so nothing is sent, but Space is still specified to announce "dropped in …".
- Failure scenario: A keyboard user lifts 115 and presses Right to "Review". A running refresh finishes without "Review", so the drop line disappears. The user presses Space. No move is sent, and there is either no correct column name to announce or a drop that didn't happen is announced. Another arrow key calls `targetForKey` with a column that doesn't exist.
- Proposed fix: Add to specs/web-card-drag-drop/spec.md:
  ```
  ### Requirement: Board changes during a drag
  When the board changes while a card is lifted and the card is still visible, the drag SHALL go on. In a keyboard move, a target past the new end of its column SHALL become that column's end. When the target column is gone, the target SHALL become the card's current place. The new place SHALL be announced with the text for a moved card when it changed. Drop and cancel SHALL use the card's place and column names at that moment.

  #### Scenario: Target column deleted on another device
  - **WHEN** the user lifts `CRD-115` with Space, presses Right to "Review", and a running refresh finishes without "Review"
  - **THEN** no drop line shows, "CRD-115, position 3 of 3 in In progress." is announced, and pressing Space sends no move
  ```
  Alternative: end the drag silently, as for a missing card.
- Upstream: no

### A3: Nothing says what happens to unsaved moves when the tab is reloaded or closed
**Status:** applied with edits

**Applied as:** Added a scenario that no prompt shows once all moves have ended. The listener belongs to the queue, so it also works after leaving the board.

- Severity: major - the moves are lost silently after the user saw them applied, and the card detail treats unsaved work differently.
- Location: specs/web-card-drag-drop/spec.md > *Leaving the board with waiting moves*
- Current text: "Moves SHALL still be sent after the user leaves the board for another page of the app."
- Assumption: The page lives until the queue is empty.
- Problem: Waiting moves exist only in memory. D10 covers in-app navigation and D13 covers logout, but nothing covers a reload, a closed tab or a discarded tab. `web-card-detail` uses the browser's native leave prompt for unsaved changes, so one implementer could add it here and another not.
- Failure scenario: On a slow connection the user drops five cards and closes the tab. One move is saved and four are lost. The next visit shows the old order without any message.
- Proposed fix: Append to the requirement: "While moves are unsaved, reloading or closing the browser tab SHALL trigger the browser's native leave prompt. If the user leaves anyway, or the browser ends the page without asking, waiting moves are lost and a running one may still be applied." Add the scenario:
  ```
  #### Scenario: Closing the tab
  - **WHEN** a move is unsaved and the user closes the browser tab
  - **THEN** the browser's native leave prompt shows
  ```
  Alternative: specify that the moves are lost without a prompt.
- Upstream: no

### A4: The host must hand the filter back exactly as reported
**Status:** applied with edits

**Applied as:** The new rule is in a requirement of its own, because the old one would have passed the 500-character limit of strict validation.

**Merge note:** Touches the same requirement as T4. Both fixes can apply together.

- Severity: major - web-boards-connect builds the other half of this contract, and normal URL parsing breaks it.
- Location: design.md > 5. Filter state; specs/web-board-filter/spec.md > *Filter lifetime*
- Current text: "A value the hook reported and the host hasn't handed back yet is only a late echo, so it is ignored, also while the user types on. Once the host has handed back the newest reported value, every different value replaces the copy"
- Assumption: The URL round trip keeps the text and the label IDs unchanged, including spaces and order, and the newest value always comes back.
- Problem: A route that trims the text, drops blank text, or sorts or dedupes label IDs never hands back the newest value. The hook then treats earlier values as late echoes for good, or takes a changed value over the user's input. "Compared by value" also doesn't say whether label order counts.
- Failure scenario: The route trims the text. The user types "token " and the route hands back "token", which was reported earlier, so it is ignored. The hook now waits forever for "token ". The user then goes Back to an entry whose filter was also reported earlier. It is ignored, and the board doesn't match the URL.
- Proposed fix: Add to specs/web-board-filter/spec.md > *Filter lifetime*: "The app SHALL give a reported filter back unchanged, including spaces in the text and the order of the labels. It MAY skip values that a newer one has replaced, but SHALL give back the newest." Add to design.md section 5: "Two filters are equal when their texts are identical and they have the same set of label IDs, in any order. The host must not trim or otherwise change a reported filter." Add both rules to the web-boards-connect line in tasks.md > Workflow follow-up.
- Upstream: no

### A5: A cached label list is treated as fresh when a board opens
**Status:** applied with edits

**Applied as:** The new field is `isConfirmed`, not `isReloading`, so a failed background load doesn't change the filter either.

**Merge note:** The alternative (load only when nothing is cached) would contradict decisions.md D24: "It loads with the board and again with refresh." The recommended fix follows D24.

- Severity: major - the spec and the design disagree, and phones have no refresh button to fix an old list.
- Location: design.md > 10. The label list; specs/web-board-filter/spec.md > *Label list loading and failure*; tests.md > C41
- Current text: "Loads on mount when nothing is cached." (design) and "The label list SHALL load with the board and again with a refresh." (spec)
- Assumption: A label list cached earlier in the session is still current when a board opens.
- Problem: Data stays fresh forever (`staleTime: Infinity`). If the list is cached, opening a board loads the board but not the labels. That contradicts the spec and D24. C41 fixes the design's version in a test.
- Failure scenario: On a phone browser the user opens the Labels page with no labels yet. They then create `bug` on another device and attach it to cards. They open a board in the phone browser. The cards show `bug`, but the cached empty list hides the filter button. The phone has no refresh, so it stays hidden until a page reload.
- Proposed fix: In design.md section 10, replace "Loads on mount when nothing is cached." with "Loads on every mount. A cached list shows at once while it loads again. Selected labels are dropped only after that load succeeds." `BoardLabelList` then needs a way to say that the list isn't confirmed yet, for example `isReloading: boolean`. In tests.md C41, change "`ready` at once without a request" to "`ready` at once, and one request runs in the background". Alternative: keep the cache behavior and change the spec to "SHALL load with the board when it isn't cached yet", accepting the scenario above.
- Upstream: no

### A6: Space and the arrow keys are assumed to reach the page with a screen reader on
**Status:** applied with edits

**Applied as:** The new rule is in a requirement of its own, because the old one would have passed the 500-character limit of strict validation.

- Severity: major - the announced instruction can do the opposite of what it says, and no check uses a real screen reader.
- Location: specs/web-card-drag-drop/spec.md > *Moving a card with the keyboard*, *Announcements*; tests.md > Not automated
- Current text: "Each tile SHALL have the description \"Press Space to pick up the card, Enter to open it.\""
- Assumption: The browser gets real key events, meaning the screen reader is in focus mode.
- Problem: In browse mode, NVDA and JAWS use the arrow keys themselves and turn Space on a button into a click. The tile stays a plain button, so that click opens the card. AGENTS.md names screen reader users as the reason for keyboard moves.
- Failure scenario: An NVDA user in browse mode hears "Press Space to pick up the card" and presses Space. NVDA clicks the tile, and the card opens instead of being lifted.
- Proposed fix: Add to specs/web-card-drag-drop/spec.md > *Moving a card with the keyboard*: "These keys apply when the browser receives them. When a screen reader handles the keys itself (browse mode) and activates the tile with a click, the card opens." Add to tests.md > Not automated: "**M9** Screen readers: with NVDA in Chrome or Firefox (focus mode) and VoiceOver in Safari, lift, move, drop and cancel a card, and check that all texts are read. Note what Space does in browse mode." Change "M1–M8" to "M1–M9" in tasks.md 11.2. The approved copy (D16) stays. If M9 shows users get stuck, raise a wording change with the user.
- Upstream: no

### D2: `targetAtPoint` can't tell a hidden part of a column from a visible one
**Status:** applied with edits

**Applied as:** Added a sentence and a scenario to *Drop target* in the spec.

- Severity: major - drops on the header, app bar or sidebar can move cards, which the spec forbids. It only happens when the board is scrolled.
- Location: design.md > 7. Dragging; tests.md > C13
- Current text: "export function targetAtPoint(columns: readonly ColumnBox[], bottom: number, point: { x: number; y: number }, draggedId: string): DropTarget | null" and "`null` outside all columns. `bottom` is the lower edge of the board area. Edges count as inside."
- Problem: The scroll area is the `board-content` div (`overflow-auto`, both axes) in `BoardViewScreen.tsx`. Once it is scrolled, column rectangles extend behind the board header and the sidebar. The function only gets the lower edge, so a pointer over the header or sidebar can still be inside a column's rectangle. *Drop target* › *Outside all columns* says a drop on the header changes nothing.
- Failure scenario: The board is scrolled right, so "To do" lies behind the sidebar. The user drags a card onto the sidebar to give up the move and releases. The card moves to "To do" and a request is sent. The same happens on the board header after scrolling down.
- Proposed fix:
  - design.md section 7:
    > `/** null outside the board area or outside all columns. area is the visible board area. A column reaches down to area.bottom. Edges count as inside. */`
    > `export function targetAtPoint(columns: readonly ColumnBox[], area: { left: number; right: number; top: number; bottom: number }, point: { x: number; y: number }, draggedId: string): DropTarget | null`
  - tests.md C12 and C13: pass an area instead of the lower edge. Add to C13:
    > A column box from x -200 to 100 and top -300, with the area from x 0 and y 50: the points (-10, 100) and (50, 40) → `null`; (50, 100) → that column.
  - tests.md M4: add "Repeat the header and sidebar drops with the board scrolled right and down."
- Upstream: no

### T1: No test that a 404 for a card or column keeps the other waiting moves
**Status:** applied with edits

**Applied as:** The new rule is in a requirement of its own, because the old one would have passed the 500-character limit of strict validation.

- Severity: major - a very easy wrong implementation loses the user's moves silently, and no planned test sees it.
- Location: specs/web-card-drag-drop/spec.md > Stale card move; tests.md > A31, C22
- Current text: "When a move returns 404 or `OUT_OF_RANGE`, the move SHALL be undone and the board SHALL load again once no moves are waiting."
- Problem: A missing card, column or board all give the same 404. The spec says waiting moves are dropped when the board is gone. It has no negative case for a board that still exists. C22 avoids `notFound` on purpose, A31 has only one move, and A33 and A36 cover a deleted board.
- Failure scenario: The queue drops all waiting moves on any 404. `CRD-115` was deleted elsewhere and the user also moved `CRD-118`. 118's move is never sent and 118 jumps back without a message. All planned tests pass.
- Proposed fix:
  - In specs/web-card-drag-drop/spec.md, add to *Stale card move* after the first sentence: "While the board still exists, the other waiting moves SHALL still be sent." Add the scenario:
    ```
    #### Scenario: Other moves go on after a 404
    - **WHEN** another device deleted `CRD-115`, and the user moves `CRD-115` and then `CRD-118` before the first answer arrives
    - **THEN** the move of `CRD-118` is still sent and stays, and after the load only "Couldn't move CRD-115. The board changed on another device, so it was reloaded." shows
    ```
  - In tests.md, add:
    ```
    ### A82: A 404 for one card doesn't drop the other moves
    - Source: specs/web-card-drag-drop > Stale card move > Other moves go on after a 404
    - Level: feature
    - Arrange: after the load, `changeBoard` removes 115. Hold the next `moveCard`.
    - Act: 115→Review, 118→down. Release.
    - Expect: two moves are sent. At the end "To do" shows 121, 118, 124, 127, no tile of 115 remains, and the stale toast for `CRD-115` shows.
    - Must fail when: every 404 is treated as a missing board.
    ```
- Test sketch:
  - Level: integration (feature)
  - Arrange and act: as in A82.
  - Passes when: the second move is sent and 118 stays second.
  - Fails when: `dropCardMoves` runs on every `notFound`. Only one move is sent and 118 is first again.
- Upstream: no

### T2: A running move that fails during a board delete has two valid outcomes
**Status:** applied

**Merge note:** decisions.md D12 says "After the delete succeeds, waiting moves are dropped silently. A failure of a running move shows nothing." The last sentence can be read with or without "after the delete succeeds". The recommended fix takes the first reading, the alternative the second.

- Severity: major - the spec and the design give different results for the same test.
- Location: specs/web-card-drag-drop/spec.md > Board deleted on this device
- Current text: "A move that is still running SHALL show nothing when it fails."
- Problem: The sentence doesn't say whether the delete has succeeded, is still running or has failed. In design.md section 3, a move is silent only after `dropCardMoves`, which runs after a successful delete. A move that fails while the delete runs would call `onFailed` and show a toast. A37 tests only the case after success. The scenario "Delete with unsaved moves" doesn't set the delete's state either.
- Failure scenario: The running move fails while the delete is pending, and then the delete fails too. A test written from the spec expects no toast. The design shows one. If the app stays silent, the card jumps back on a board that still exists, with no explanation.
- Proposed fix: In specs/web-card-drag-drop/spec.md:
  - Replace the sentence with: "Once the delete has succeeded, a move that is still running SHALL show nothing when it fails. A move that fails before that SHALL be handled as in *Failed move* and *Stale card move*."
  - Replace the WHEN of "Delete with unsaved moves" with: "**WHEN** one move is running, one is waiting, the user deletes the board, the delete succeeds, and the running move then fails".
  - Add the scenario:
    ```
    #### Scenario: Running move fails while the delete runs
    - **WHEN** the move of `CRD-115` is running, the user deletes the board, and the move fails without a response before the delete has ended
    - **THEN** "Couldn’t move CRD-115. It’s back in In progress." shows
    ```
  - In tests.md, add case (d) to C25: "the delete is held, the running move fails with `other` → the move-failed toast shows while the delete is still held".
  - Alternative for the user to choose: stay silent as soon as the delete starts. design.md section 3 then has to change, and a failed delete leaves an undone move without a message.
- Test sketch:
  - Level: integration (feature)
  - Arrange and act: hold `moveCard` and `deleteBoard`, confirm the delete, then fail the move.
  - Passes when: the move-failed toast shows while the delete is still held.
  - Fails when: moves are silenced at the start of the delete. No toast appears.
- Upstream: no

### T3: The spec doesn't say where a waiting move lands when the column changed
**Status:** applied with edits

**Applied as:** The new rule is in a requirement of its own, because the old one would have passed the 500-character limit of strict validation. It also covers a column without visible cards.

- Severity: major - two implementations that both follow the spec put the card in different places, and A20 accepts any of them.
- Location: specs/web-card-drag-drop/spec.md > Moves are sent in order, and scenario "Earlier move failed"; tests.md > A20, A21
- Current text: "worked out from the board as saved when the move is sent" and "B's move is still sent with a valid position in "Review", and B shows there"
- Problem: The rule "stay after the card above, else use the index from the drop" is only in design.md section 2. *Dropping while filtered* states the neighbor rule only while a filter is active. "A valid position" has no exact value, so A20 checks "a position from 0 to 2". A21 expects position 2, which no spec sentence supports.
- Failure scenario: An implementation sends 0, or always the end, when the neighbor is gone. A20 passes, although the card lands somewhere the user didn't drop it.
- Proposed fix:
  - In specs/web-card-drag-drop/spec.md, add to *Moves are sent in order*: "The card SHALL land directly after the card that was above it at the drop, or directly before the card below when none was above, also when other cards of the column changed meanwhile. When that card is no longer in the column, the card SHALL land at the index it had at the drop, or at the end when the column is now shorter."
  - Replace the scenario "Earlier move failed" with:
    ```
    - **WHEN** "Review" has C and D, A is dropped at its top, B is dropped directly after A, and A's move fails
    - **THEN** B's move is sent with position 1, and "Review" shows C, B, D
    ```
  - In tests.md, replace the Expect of A20 with: "115 is back in "In progress". The second call names "Review" with position 1, and "Review" shows 104, 118, 106 after it succeeds."
- Test sketch:
  - Level: integration (feature)
  - Arrange and act: as in A20.
  - Passes when: position 1 is sent and the order is 104, 118, 106.
  - Fails when: a missing neighbor falls back to 0 or to the end. The test sees 0 or 2.
- Upstream: no

### T4: "A different filter given later" contradicts the late-echo rule
**Status:** applied with edits

**Applied as:** The new rule is in a requirement of its own, because the old one would have passed the 500-character limit of strict validation.

**Merge note:** Touches the same requirement as A4. Both fixes can apply together.

- Severity: major - a test taken from the spec fails against an implementation that passes C29.
- Location: specs/web-board-filter/spec.md > Filter lifetime
- Current text: "A different filter given later SHALL replace the current one."
- Problem: design.md section 5 and C29 ignore a given filter that is only a late echo of a reported change. In C29 the host gives "t" while the text is "tok", and the text stays "tok". The spec has no such exception.
- Failure scenario: Someone follows the spec. In web-boards-connect the URL updates a moment late, the older value replaces the field, and typed letters disappear. Someone who follows the design breaks the spec's SHALL.
- Proposed fix: In specs/web-board-filter/spec.md, replace the sentence with: "A different filter given later SHALL replace the current one. The only exception is a value that the board view reported itself and that the app hands back late, after a newer change: it SHALL NOT change the filter." Add the scenario:
  ```
  #### Scenario: App hands a change back late
  - **WHEN** the user has typed "tok" and the app then gives back the earlier reported text "t"
  - **THEN** the field still contains "tok" and the cards are filtered by "tok"
  ```
  In tests.md, add a Coverage row for this scenario that points to C29.
- Test sketch:
  - Level: integration (`renderHook`, C29)
  - Arrange and act: report "t", "to", "tok" with a host that doesn't answer, then give "t".
  - Passes when: the returned text is "tok".
  - Fails when: the hook copies every new prop value. The text becomes "t".
- Upstream: no

### T5: The edge hint is never tested while the board scrolls during a drag
**Status:** applied

- Severity: major - the hint's main promise has no test and no manual check.
- Location: specs/web-card-drag-drop/spec.md > Edge hint on phones; tests.md > A06, M1 to M8
- Current text: "each only while the board can still scroll to that side"
- Problem: A06 sets `scrollLeft` before the lift and never changes it during the drag. C16 tests the pure function only. No M check mentions the hint.
- Failure scenario: The component computes the sides once at the lift. The board auto-scrolls to the end and the right arrow stays. A06, A07 and C16 pass.
- Proposed fix:
  - In specs/web-card-drag-drop/spec.md, add:
    ```
    #### Scenario: Scrolled to the end during a drag
    - **WHEN** a card is lifted on a phone at the far left of the board, and the board then scrolls to its right end during the drag
    - **THEN** the hint at the right edge disappears and the hint at the left edge shows
    ```
  - In tests.md, append to the Act of A06: "In one more case, lift at `scrollLeft` 0, then set it to 850 and fire a `scroll` event on `board-content`." Append to its Expect: "In that case `scroll-hint-right` goes away and `scroll-hint-left` shows, without a new lift." Append to its Must fail when: "or the sides are worked out only at the lift".
- Test sketch:
  - Level: integration (feature)
  - Arrange and act: lift at 0, change the stub to 850, fire `scroll`.
  - Passes when: only the left hint shows.
  - Fails when: the sides are read once at the lift. The right hint stays.
- Upstream: no

### T6: Returning to the board with unsaved moves, and a stale move after leaving, have no test
**Status:** applied

- Severity: major - both are normal paths of the "moves survive leaving" decision, and plausible wrong implementations pass every test.
- Location: specs/web-card-drag-drop/spec.md > Leaving the board with waiting moves
- Current text: "Moves SHALL still be sent after the user leaves the board for another page of the app. A failure SHALL show the same toast there, and SHALL NOT change the page."
- Problem: The scenarios cover only a network failure and sending. (1) Nothing says or tests what the board shows when the user comes back while a move is unsaved. (2) "The same toast" includes the stale toast, which needs a reload with no board view mounted. A34 uses only `other`. C44 has a case without an observer, but there the board is deleted.
- Failure scenario: (1) The unsaved list lives in the board view's state. After coming back, the card shows at its old place until the save ends. (2) The reload only refetches active queries. After leaving, it does nothing and the stale toast never shows.
- Proposed fix:
  - In specs/web-card-drag-drop/spec.md, add to the requirement: "When the user opens the board again, cards with unsaved moves SHALL show at their new places." Add the scenarios:
    ```
    #### Scenario: Coming back before the move is saved
    - **WHEN** the user moves `CRD-115` to "Review", opens another page and opens the board again while the move is still running
    - **THEN** `CRD-115` shows in "Review"

    #### Scenario: Stale move after leaving
    - **WHEN** the user moves `CRD-115`, opens another page, and the move then returns `OUT_OF_RANGE`
    - **THEN** the board is loaded again in the background, and "Couldn't move CRD-115. The board changed on another device, so it was reloaded." shows on that page
    ```
  - In design.md section 12, replace "and returns `setFilter`, `setLabelList` and `leaveBoard()`, which replaces the board view with another page under the same providers" with "and returns `setFilter`, `setLabelList`, `leaveBoard()`, which replaces the board view with another page under the same providers, and `returnToBoard()`, which mounts it again".
  - In tests.md, add:
    ```
    ### A83: Unsaved moves still show after coming back
    - Source: specs/web-card-drag-drop > Leaving the board with waiting moves > Coming back before the move is saved
    - Level: feature
    - Arrange: hold the next `moveCard`, which fails without a response.
    - Act: 115→Review, `leaveBoard()`, `returnToBoard()`. Check, then release.
    - Expect: while held, "Review" shows 104, 106, 115. After the failure "In progress" shows 109, 112, 115 and the move-failed toast shows.
    - Must fail when: the unsaved moves are kept in the unmounted view.

    ### A84: A stale move after leaving reloads the board and shows its toast
    - Source: specs/web-card-drag-drop > Leaving the board with waiting moves > Stale move after leaving
    - Level: feature
    - Arrange: hold the next `moveCard`, which fails with `outOfRange`.
    - Act: 115→Review, `leaveBoard()`, release.
    - Expect: loads are 2, the stale toast for `CRD-115` shows, and the other page stays.
    - Must fail when: the reload only refetches active queries.
    ```
- Test sketch:
  - Level: integration (feature)
  - Arrange and act: as in A83 and A84.
  - Passes when: 115 is in "Review" after coming back, and the stale toast shows after a second load.
  - Fails when: the pending list is component state (115 is back in "In progress"), or inactive queries aren't loaded (loads stay at 1, no toast).
- Upstream: no

### T7: When a response triggers another load is worded against the planned test
**Status:** applied

- Severity: major - read literally, the spec gives the opposite result of A23 and C08.
- Location: specs/web-card-drag-drop/spec.md > Saved moves apply the response
- Current text: "When the response doesn't contain the cards the board expected, the board SHALL also load again in the background once no moves are waiting."
- Problem: A response with an additional card does contain every expected card, so the literal result is no load. A23 expects two loads and C08 expects `isStale` true for an extra card. The scenario "Card added on another device" doesn't mention the load. The spec also doesn't say that a different order alone causes no load, which A22 checks.
- Failure scenario: The implementer checks only that expected cards are present. The spec is met and A23 fails. Or a tester writes "loads stay at 1" from the spec.
- Proposed fix: In specs/web-card-drag-drop/spec.md, replace the sentence with: "When a column in the response has an additional card or lacks a card compared with what the board expected, or when the response names an unknown column or leaves out a column that should still have cards, the board SHALL also load again in the background once no moves are waiting. A different order alone SHALL NOT cause a load." Replace the THEN of "Card added on another device" with: "**THEN** the other device's card shows in "Review" after the response, and the board loads again once". Add the scenario:
  ```
  #### Scenario: Order changed on another device
  - **WHEN** another device changed only the order in "Review" and the user moves `CRD-115` there
  - **THEN** "Review" shows the server's order and the board isn't loaded again
  ```
- Test sketch:
  - Level: integration (A22, A23) and unit (C08)
  - Arrange and act: move 115 into a "Review" that has an extra card on the server.
  - Passes when: `loadBoard` was called twice, and once in the order-only case.
  - Fails when: only missing cards count as stale. Loads stay at 1.
- Upstream: no

### T8: Mouse dragging has no automated test of its wiring
**Status:** applied with edits

**Applied as:** The test became A89 and A90, and the 2 px click is in A01.

- Severity: major - the main way to move a card can break in any later change without a failing test. M1 only catches it during this implementation.
- Location: design.md > 12. Test doubles and levels; tests.md > Not automated; specs/web-card-drag-drop/spec.md > Dragging with a mouse
- Current text: "Pointer drags, auto-scroll and touch aren't reliable in jsdom."
- Problem: `targetAtPoint` is unit-tested. Nothing tests that real rectangles are turned into `ColumnBox`es, that the pointer position reaches it, that a drop outside the columns sends nothing, or that a drag doesn't open the card. All acceptance tests use the keyboard, which skips this code. E2E can't fill the gap yet, because there is no route and no real move API. What jsdom lacks is layout, and a test can supply that by stubbing `getBoundingClientRect`.
- Failure scenario: A later change passes viewport coordinates where scrolled ones are needed, or loses the click suppression after a drag. Every test passes, and mouse drags land in the wrong place or open the card.
- Proposed fix:
  - In design.md section 12, replace the last bullet with: "Auto-scroll and touch aren't reliable in jsdom. `targetAtPoint`, `autoScrollSpeed` and `scrollableSides` are unit-tested, and the rest is checked by hand on the preview page in a browser. The wiring of a mouse drag is tested at the feature level with `fireEvent` mouse events and a stubbed `getBoundingClientRect` for columns, tiles and the board area."
  - In tests.md, add:
    ```
    ### C49: A mouse drag reaches the drop target
    - Source: specs/web-card-drag-drop > Dragging with a mouse > Move to another column; Drop target > Outside all columns
    - Level: feature (through `renderBoardView`)
    - Unit under test: `CardDragArea`
    - Technique: equivalence classes
    - Arrange: stub `getBoundingClientRect` so that each column is 300 px wide with 100 px high tiles below each other.
    - Act: mouse down on 115, move in two steps, mouse up and click. (a) Between 104 and 106. (b) Above the board area.
    - Expect: (a) sent once with "Review" and position 1, and `onOpenCard` isn't called. (b) Nothing is sent, no toast shows, and 115 is in its old place.
    - Must fail when: the pointer position or the rectangles don't reach `targetAtPoint`, a drop without a target uses the last one, or the click after a drag opens the card.
    ```
  - Alternative: keep the manual check only, and record the missing regression test as accepted in decisions.md.
- Test sketch:
  - Level: integration (feature)
  - Arrange and act: as in C49.
  - Passes when: one move with position 1 is sent and no card opens.
  - Fails when: the last target is kept outside the columns. Case (b) sends a move.
- I couldn't run this test, so its stability with dnd-kit in jsdom is unconfirmed.
- Upstream: no

### S3: The remembered stale move survives the end of the session
**Status:** applied with edits

**Applied as:** The record is deleted when the running move is removed while pending, so dropping only waiting moves keeps it.

**Merge note:** Overlaps with S2. Both fixes can apply together.

- Severity: minor - it needs the same user to sign in again without a page reload and open the same board. The result is a wrong toast and an extra load.
- Location: design.md > 3. The move queue > "Reload" and "Forgotten moves are silent"
- Current text: "`queryClient.clear()` empties the same cache, so the end of a session needs no extra code."
- Problem: the reload mark and the remembered stale move live in a `WeakMap` keyed by `QueryClient`. The app uses one `QueryClient` for the life of the page, and `clear()` doesn't touch the `WeakMap`. The quoted sentence is therefore wrong.
- Failure scenario: move A returns `OUT_OF_RANGE` while move B is running, so A is remembered. The session expires and B is forgotten silently, so the record is never used up. The user logs in again in the same tab and moves a card on that board. After that successful move the board reloads and "Couldn't move {A}…" shows for a move from the ended session. C24 stops right after `clear()` and doesn't see it.
- Proposed fix:
  1. In design.md, replace the quoted sentence with: "`queryClient.clear()` empties the same cache but not the reload records. The queue therefore also deletes a board's record when a move of that board is removed from the mutation cache while pending, and `dropCardMoves` deletes it directly."
  2. In tests.md, add to C24: "Fourth case: a stale move has ended while another is running. Forget the moves in both ways and release. Then load the board again and make a successful move → no message and no further load."
- Upstream: no

### S4: A move toast that already shows stays for the next user
**Status:** applied with edits

**Applied as:** The requirement is in this change. web-auth-connect has to build and test it, and its plan doesn't include it yet.

**Merge note:** The user has to choose which change closes the toast, this one or web-auth-connect.

- Severity: minor - it shows one card ID and one column name to someone using the same browser. Other board toasts already have this problem, but this change adds toasts that follow the user to other pages.
- Location: specs/web-card-drag-drop/spec.md > *Session end drops moves*
- Current text: "When the session ends by logout or a rejected refresh, waiting moves SHALL be dropped, and a running move SHALL show nothing when it ends."
- Problem: error toasts have no time limit (`duration` is `Infinity` in `src/core/ui/Toast.tsx`), and the provider sits above the router. `ToastApi` has only `show`, and neither this change nor web-auth-connect removes a toast when the session ends. The text contains server data (the column name), which `web-session` > *Nothing of an ended session stays* says must be dropped before another user can see it.
- Failure scenario: a move fails and "Couldn’t move CRD-115. It’s back in Layoffs Q3." shows. Ann logs out without closing it. Bob logs in in the same tab and still sees it.
- Proposed fix:
  1. In the spec, add to the requirement: "A toast about a move that already shows SHALL disappear when the session ends."
  2. In the spec, add: "#### Scenario: Toast showing at logout / - **WHEN** the toast of a failed move shows and the session ends / - **THEN** the toast is gone on the log in page"
  3. In proposal.md, under the web-auth-connect dependency, add: "It also has to close an open toast when a session ends, because error toasts stay until closed and can name a column."

  I recommend closing every toast in web-auth-connect's `connectSession`, through a new `dismiss` on `ToastApi`, because that also covers the existing board toasts. The alternative is to close only move toasts in this change. The user has to choose which change does it.
- Upstream: no

### A7: The session is assumed to be cleared before the failing move ends
**Status:** applied

**Merge note:** Overlaps with S2. Both fixes can apply together.

- Severity: minor - it needs the move's own 401 to end the session, and the effect is a wrong toast on the log in page.
- Location: proposal.md > Impact > Dependencies on other changes; tests.md > A38
- Current text: "ending the session must clear the whole query client, including its mutations. That is what drops waiting moves."
- Assumption: `queryClient.clear()` runs before the rejected request reaches the mutation's failure handling.
- Problem: A move is silent only if it is already out of the mutation cache when it ends. web-auth-connect clears with "`queryClient.cancelQueries()` followed by `queryClient.clear()`". `cancelQueries()` returns a promise. If it is awaited, the move that got the 401 can fail first. A38 only tests `clear()` well before the failure.
- Failure scenario: The refresh token is no longer valid and the user drops a card. The move gets a 401 and the refresh is rejected. The move fails before the cache is cleared, so "Couldn’t move CRD-115. It’s back in In progress." shows on the log in page. The next waiting move may be started too.
- Proposed fix: Append to the web-auth-connect bullet in proposal.md and to the matching line in tasks.md > Workflow follow-up: "The clear has to happen synchronously when the session ends, before the request that caused it rejects, so `clear()` must not wait for `cancelQueries()`."
- Upstream: no

### A8 / D6: A card being added is assumed not to arrive through a move response first
**Status:** applied with edits

**Applied as:** Added that the replaced card keeps its current column and position.

**Merge note:** Merged with D6, which describes the same defect. Both propose that `addCard` replaces a card with the same ID. D6 adds a case to `applyChanges.test.ts`.

- Severity: minor - it needs two responses to overtake each other, but the duplicate tile can stay.
- Location: design.md > 3. The move queue, "Success"
- Current text: "`applyMovedCards` goes into the cache, then the existing `afterChange` runs"
- Assumption: The responses of a quick add and a move in the same column arrive in the order the server handled them.
- Problem: The move response holds all cards of the target column, including one just created there. `addCard` in `utils/applyChanges.ts` appends without checking the ID.
- Failure scenario: The user adds "Write docs" to "Review" and drops 115 there right away. The server creates the card first, but the move response arrives first and already contains it. The create response then appends it again. Two tiles have the same ID, React key and drag ID. If the reload for `isStale` finished before the create response, nothing removes the duplicate.
- Proposed fix: Add to design.md section 3 after "Success": "A move response or a reload can contain a card whose create response is still on its way. `addCard` therefore replaces a card with the same ID, in whatever column it is, instead of appending a second one." Add a unit test for it to tests.md and the change to task 5.3.
- Upstream: no

**As reported by D6: `addCard` duplicates a card that a move response already delivered**

- Severity: minor - needs reordered responses, and a later reload repairs it.
- Location: design.md > 3. The move queue > Success
- Current text: "`applyMovedCards` goes into the cache, then the existing `afterChange` runs"
- Problem: A move response is the first change response that can contain cards other requests created. The existing `addCard` (`utils/applyChanges.ts`) appends without checking the ID.
- Failure scenario: The user adds a card to "Review" and at once drags another card there. The server handles the add first, but the move response arrives first and already has the new card. The add response then appends it again. The column shows it twice, with a duplicate React key and `data-card-id`, until the reload. That reload waits for all pending moves.
- Proposed fix: design.md section 3, add after **Success**:
  > A move response can contain a card whose create response is still on its way. `addCard` in `utils/applyChanges.ts` therefore replaces a card with the same ID instead of adding a second one.

  Add it to task 5.3 and a case to `applyChanges.test.ts`.
- Upstream: no

### A9: Auto-scroll speed assumes a 60 Hz display
**Status:** applied

- Severity: minor - usable but twice as fast on common hardware, and the manual checks would miss it on a 60 Hz screen.
- Location: design.md > 7, `autoScrollSpeed` and "Pointer drags"
- Current text: "Pixels per frame: 0 in the middle, rising to ±12 from 20 % of the length before an edge up to the edge, and ±12 past it."
- Assumption: `requestAnimationFrame` runs 60 times per second.
- Problem: The speed is per frame, but the frame rate follows the display.
- Failure scenario: In a browser that renders at 120 Hz, the board scrolls at 1440 px/s instead of 720 px/s, and the user overshoots the target column.
- Proposed fix: In design.md section 7, replace "Pixels per frame:" with "Pixels per 1/60 second:", and add to the pointer drags bullet: "`useAutoScroll` multiplies the speed by the time since the last frame in units of 1/60 s, limited to 3 units after a pause, so the speed is the same at every refresh rate." C45 stays valid.
- Upstream: no

### D3: A running board load isn't restarted after the user has left the board
**Status:** applied

- Severity: minor - wrong data stays visible, but only with a refresh, a move and leaving close together.
- Location: design.md > 3. The move queue > Success
- Current text: "`applyMovedCards` goes into the cache, then the existing `afterChange` runs (board list reload, restart of a running board load)."
- Problem: `afterChange` restarts the load through `invalidateQueries`, which by default refetches only active queries. After leaving, the only observer is the queue's disabled one, so the query isn't active. The old load continues, because its query function doesn't use the abort signal.
- Failure scenario: The user presses refresh, moves `CRD-115` and opens the board list. The move is saved, then the older load finishes and overwrites the cached board. `staleTime` is `Infinity` and `refetchOnMount` is off. If the user returns before the cache entry is dropped, `CRD-115` is at its old place until a manual refresh.
- Proposed fix: design.md section 3, add to **Success**:
  > `afterChange` restarts a running load only while the board view is mounted. If a load runs and the board's query isn't active, the queue marks the board for a reload, which cancels that load.

  Add a case to C23: "no mounted view, a load started before the move is held, the move succeeds, then the load is released → the cached board has the move."
- Upstream: no

### D4: `removeBoard` calling `dropCardMoves` creates an import cycle between `boards/api` and `boardView/api`
**Status:** applied with edits

**Applied as:** Added `dropWaitingCardMoves`, because `dropCardMoves` would also have silenced the running move when a board is found missing.

- Severity: minor - it would run, but it reverses today's dependency direction and no lint rule would catch it.
- Location: design.md > 3. The move queue
- Current text: "`removeBoard` in `src/features/boards/api/boardsQueries.ts` (used by delete, and by a rename that finds no board) and the view model's `boardGone` call `dropCardMoves`."
- Problem: Today only `boardView` imports from the parent `boards` code; the sole exception is the feature's `index.ts`. With this design, `boardsQueries.ts` imports `boardView/api/cardMoveQueue.ts`, which needs `boardsKeys` and `boardViewQueries.ts`, and that file imports `boardsQueries.ts`. The queue also has to remove a board from the list, but `removeBoard` isn't exported, and the design doesn't say so.
- Failure scenario: The board list, sidebar and dialogs now load the queue and the board view's query code. A later module-level use of `boardsKeys` in either file can fail on import order. An implementer may also copy the list update instead of exporting `removeBoard`.
- Proposed fix: design.md section 3, replace the quoted sentence with:
  > `cardMoveKeys`, `dropCardMoves` and the reload marks live in `src/features/boards/api/cardMoves.ts`, which imports nothing from `boardView`. `boardsQueries.ts` and `cardMoveQueue.ts` both import it, so `boards/api` never depends on `boardView`. `removeBoard` in `boardsQueries.ts` calls `dropCardMoves` and is exported, so the queue uses it for a missing board. The view model's `boardGone` also calls `dropCardMoves`.

  Update tasks 5.1 and 5.3 to match.
- Upstream: no

### D5: Two main requirements of `web-board-view` will contradict the new specs
**Status:** applied

- Severity: minor - the new specs are clear, but the main specs would disagree after archiving.
- Location: specs/web-board-view/spec.md (missing MODIFIED entries for *Stale data recovery* and *Adding a card*)
- Current text (main spec, *Stale data recovery*): "When a change returns 404 for a column or `OUT_OF_RANGE` for a move, the web app SHALL load the board again and show an error toast. A missing column SHALL show "“{name}” no longer exists. The board was reloaded.""
- Problem: A card move to a deleted column is also "a change" that returns 404, but D8 and *Stale card move* require another toast. *Adding a card* says a created card "SHALL appear at the end of the column", while *Adding while filtered* hides it when it doesn't match.
- Failure scenario: After archiving, someone changes the error handling and follows *Stale data recovery* for all changes. Card moves then show the column toast.
- Proposed fix: In specs/web-board-view/spec.md, add both requirements under MODIFIED with their full current text and scenarios, changed as follows:
  - *Stale data recovery*, first sentence: "When a change other than a card move returns 404 for a column, or a column move returns `OUT_OF_RANGE`, the web app SHALL load the board again and show an error toast. Card moves follow `web-card-drag-drop` *Stale card move*."
  - *Adding a card*, second sentence: "When the card is created, it SHALL appear at the end of the column, unless a filter hides it as in `web-board-filter` *Adding while filtered*, and the field SHALL stay open, empty and focused."
  - Name both in proposal.md › Modified Capabilities.
- Upstream: no

### D7: The `moveCard` action has no `focus` field
**Status:** applied

- Severity: minor - the typecheck would show it, but the test writer and implementer work from this text.
- Location: design.md > 6. View model and screen state
- Current text: "New actions: all of `BoardFilterAction`, and `{ type: 'moveCard' } & CardDrop`. [...] It also asks for focus on the card when the action has `focus: true` (keyboard drops)."
- Problem: `CardDrop` is `{ cardId; columnId; index }`, so the declared type has no `focus`.
- Failure scenario: The scaffold of 10.1 follows the declared type. The drag area then can't request focus, or someone adds `focus` to `CardDrop`, where `planCardMove` doesn't need it.
- Proposed fix: "New actions: all of `BoardFilterAction`, and `{ type: 'moveCard'; focus?: boolean } & CardDrop`."
- Upstream: no

### T9: Announcements aren't limited to keyboard moves in the spec
**Status:** applied with edits

**Applied as:** The new rule is in a requirement of its own, because the old one would have passed the 500-character limit of strict validation.

- Severity: minor - the design is clear, but a test from the spec for a mouse drag would disagree with it.
- Location: specs/web-card-drag-drop/spec.md > Announcements
- Current text: "Screen readers SHALL get these texts, where positions count the visible cards including the moved one"
- Problem: design.md section 7 says "Announcements are made for keyboard drags only; a press of a key that changes nothing announces nothing." The spec has neither limit, so A13 relies on the design alone.
- Failure scenario: A mouse drag announces "Picked up …, Use the arrow keys to move" and every target change. That meets the spec and breaks the design, and no test notices.
- Proposed fix: In specs/web-card-drag-drop/spec.md, replace "Screen readers SHALL get these texts, where" with "During a keyboard move, screen readers SHALL get these texts, where". Add after the list of texts: "A key that doesn't change the target SHALL announce nothing. Mouse and touch drags SHALL announce nothing." In tests.md, add to the Expect of C49: "`card-move-announcer` stays empty."
- Test sketch:
  - Level: integration (feature)
  - Arrange and act: the mouse drag of C49.
  - Passes when: the announcer is empty throughout.
  - Fails when: dnd-kit events announce for every sensor. The announcer has "Picked up CRD-115."
- Upstream: no

### T10: Mouse and touch lift thresholds are missing from the spec
**Status:** applied with edits

**Applied as:** Uses "more than 5 px".

**Merge note:** Citation fix: `@dnd-kit/core` 6.3.1 lifts when the distance is greater than 5 px, not from exactly 5 px. Use "by more than 5 px" instead of "by at least 5 px" in the proposed text.

- Severity: minor - the design has the values, but the spec's literal wording contradicts them.
- Location: specs/web-card-drag-drop/spec.md > Dragging with a mouse, Dragging by touch
- Current text: "Pressing the mouse button on a card tile and moving the pointer SHALL lift the card" and "A touch held on a card tile for 250 ms without moving SHALL lift the card."
- Problem: By the spec, a mouse movement of 1 px is a drag and a finger that shakes by 1 px isn't a long-press. design.md section 7 uses 5 px and 8 px. Manual checks M1 and M2 have no boundary to check.
- Failure scenario: A click with a 2 px movement must lift by the spec and must open the card by the design. Two testers record opposite results.
- Proposed fix: In specs/web-card-drag-drop/spec.md:
  - Replace the first sentence of *Dragging with a mouse* with: "Pressing the mouse button on a card tile and moving the pointer by at least 5 px SHALL lift the card, and releasing SHALL drop it. With less movement, releasing SHALL count as a click."
  - Replace the text of *Dragging by touch* with: "A touch held on a card tile for 250 ms while moving by at most 8 px SHALL lift the card. A touch that moves further before that SHALL scroll the board or column instead and SHALL NOT lift the card."
  - Replace the WHEN of "Plain click" with: "**WHEN** the user presses on a card tile, moves the pointer by 2 px and releases".
- Test sketch:
  - Level: integration (feature)
  - Arrange and act: mouse down on 115, move 2 px, mouse up and click.
  - Passes when: `onOpenCard` is called once and no `drag-copy` appears.
  - Fails when: the sensor has no distance limit. The card lifts.
- Upstream: no

### T11: "Near an edge" and "full speed" have no bounds
**Status:** applied with edits

**Applied as:** The new rule is in a requirement of its own, because the old one would have passed the 500-character limit of strict validation. It also covers A9.

- Severity: minor - C45 tests the function with the design's numbers, but M5 can't be judged from the spec.
- Location: specs/web-card-drag-drop/spec.md > Auto-scroll
- Current text: "the board SHALL scroll on its own when the pointer is near an edge of the board area that can still scroll" and "the board SHALL keep scrolling at full speed"
- Problem: Neither the size of the edge zone nor the meaning of full speed is stated. The numbers are only in design.md section 7 (20 % of the length, 12 px per frame).
- Failure scenario: With a 5 px zone, or a speed that grows past the edge, a tester can't tell from the spec whether M5 passed.
- Proposed fix: In specs/web-card-drag-drop/spec.md, add to the requirement: "The zone at each edge SHALL be 20 % of the board area's width or height. The speed SHALL rise from 0 at the inner end of the zone to its highest value, the full speed, at the edge, and SHALL NOT rise further past it."
- Test sketch:
  - Level: unit (C45)
  - Arrange and act: call `autoScrollSpeed` for an area from 300 to 1300 at 500, 400, 300 and -5000.
  - Passes when: the results are 0, between -12 and 0, -12 and -12.
  - Fails when: the speed grows with the distance past the edge. The value at -5000 is below -12.
- Upstream: no

### T12: The header's shrink order has no measurable bound and no scenario
**Status:** applied

- Severity: minor - layout is checked by hand, and M6 covers it roughly.
- Location: specs/web-board-filter/spec.md > Header on narrow widths
- Current text: "the search field SHALL shrink first, down to a minimum width. Only then SHALL the board name be cut off with an ellipsis."
- Problem: "A minimum width" has no value in the spec (design.md section 9 says 140 px). The only scenario checks that nothing overlaps at 834 px, not the order.
- Failure scenario: The name is cut off while the search field is still 240 px wide. The scenario passes and the requirement is broken.
- Proposed fix: In specs/web-board-filter/spec.md, replace "down to a minimum width" with "from 240 px down to 140 px". Add the scenario:
  ```
  #### Scenario: Name cut off last
  - **WHEN** the header is so narrow that the board name is cut off with an ellipsis
  - **THEN** the search field is 140 px wide, and no controls overlap
  ```
  In tests.md, append to M6: "Wherever the name is cut off, the search field measures 140 px in the browser's inspector."
- Test sketch:
  - Level: UI (manual, because jsdom has no layout)
  - Arrange and act: narrow the window on the preview page from 1440 px to 640 px with a long board name.
  - Passes when: the field reaches 140 px before the ellipsis appears.
  - Fails when: the title shrinks first. The ellipsis shows next to a wider field.
- Upstream: no

## Security analysis

### Trust boundaries

The change states one security requirement: `web-card-drag-drop` > *Session end drops moves* (D13). It also relies on `web-session` > *Nothing of an ended session stays*, from the open change web-auth-connect.

#### Boundary: Session change in a tab (Ann logs out, or Bob logs in from another tab)
- Attacker position: the next user of the same browser, or the same user signing in again. No special access.
- Attack path: Ann has unsaved moves. Her session ends while the queue is waiting for a board delete or a background reload. The tab, its `QueryClient` and the toast provider all live on.
- What they gain: a request from Ann's session sent with Bob's token (the backend should refuse it). A move applied after logout. Ann's card ID or column name in a toast that Bob sees.
- What stops it: for moves queued behind a running one, and for a running request, `queryClient.clear()` plus the "still in the cache" check at the end. I checked this in query-core 5.108.2: `clear()` empties the scopes, so queued moves never continue. Nothing stops the other paths, see S1 to S4.

#### Boundary: Client to move endpoint (authorization)
- Attacker position: a signed-in user who edits `boardId`, `cardId`, `columnId` or `position`.
- Attack path: send IDs from another user's board.
- What they gain: nothing on the client side.
- What stops it: the backend. The client handles 404 and `OUT_OF_RANGE` (*Stale card move*). The real request is out of scope (D4).

#### Boundary: Move and board responses to the cache
- Attacker position: another device of the same user, or a malformed response.
- Attack path: the response names an unknown column or different cards.
- What they gain: nothing. The view is briefly wrong.
- What stops it: `applyMovedCards` sets `isStale` for unknown columns and differing card sets, which triggers a reload. Parsing the response belongs to web-cards-connect.

#### Boundary: Filter from the URL or a shared link
- Attacker position: someone who sends a crafted link with search text and label IDs.
- Attack path: the victim opens it. The text appears in the field, the result bar and "No labels match".
- What they gain: a filtered view of the victim's own board. Opening the link changes nothing on the server.
- What stops it: React escapes the text. i18next runs with `escapeValue: false`, but `skipOnVariables` defaults to true, so placeholders inside values aren't expanded. Unknown label IDs show no name (`selectedLabels`) and drop out after the list loads. Keeping the filter in the URL is settled (D27), and parsing it belongs to web-boards-connect.

#### Boundary: Card, column and label text in toasts, announcements and chips
- Attacker position: the author of an imported board file.
- Attack path: markup or translation placeholders in names.
- What they gain: nothing.
- What stops it: all of it renders as React text, and the i18next default above applies.

#### Boundary: New dependency `@dnd-kit/core`
- Attacker position: the package supply chain.
- Attack path: a compromised release.
- What they gain: script access to the app, including the in-memory token.
- What stops it: the user chose the package (D3), and npm's lockfile pins the resolved version. I have no change-specific gap to report.

### Test versus production

#### Invariant: Session end drops moves
- What a test would do: A38 and C24 hold a `moveCard` request, call `queryClient.clear()` directly, then release the request.
- What differs in production: web-auth-connect calls `cancelQueries()` and then `clear()`. The queue can also be in states no test covers: a move waiting for a board delete, the reload after a failed move, or a remembered stale move.
- How it fails: see S1, S2 and S3. All three pass A38 and C24.
- What would close the gap: the spec, design and test text in S1 to S3.

#### Invariant: Board deleted on this device (waiting moves dropped, nothing shown)
- What a test would do: A37 and C25 (a) hold a move or a delete and release it.
- What differs in production: the delete can succeed while the queue's reload is running.
- How it fails: removing the query cancels that reload. The design reports any load failure other than `notFound`, so a refresh error shows for a board the user just deleted. Same cause as S2.
- What would close the gap: the fix in S2.

#### Invariant: Board gone, so other waiting moves are not sent
- What a test would do: A33, A36 and C44 delete the board in the fake and release a move.
- What differs in production: nothing that matters to an attacker. The backend refuses moves on a missing board anyway.
- How it fails: I found no realistic gap.
- What would close the gap: nothing needed.

## Assumptions safe to leave implicit

| Assumption | Where it is implied | Why it is safe |
|---|---|---|
| A move request always ends, so the queue can't hang | design.md 3 | `web-api-client` gives every request a 30 s timeout. A timeout counts as "without a response" and takes the specified failure path. |
| Waiting moves are also sent while the tab is in the background | design.md 3 | In the installed `query-core` 5.108.2, a mutation waiting behind its scope only needs `canStart`, which doesn't check focus. |
| The host remounts the board view per board, so filter, open search field and drag state don't carry over | design.md 5 and 6 | The archived board view design already requires `key={boardId}` on the route, and the existing inline form state needs it too. |
| Two tabs of the same user don't share unsaved moves | design.md 3 | Another tab behaves like another device, which the stale move and reload rules cover. |
| Reporting every letter doesn't hit browser limits on history changes | specs/web-board-filter > *Filter lifetime* | The hook keeps its own copy and ignores late echoes, so the host can write only the latest value (see A4). |
| Half-composed IME text also filters | specs/web-board-filter > *Filtering works without requests* | Filtering has no side effects, and the result corrects itself when the composition ends. |
| Column names can repeat, so an announcement can be ambiguous | specs/web-card-drag-drop > *Announcements* | Columns may share a name by spec. Moves use column IDs, so the card still lands correctly. |
| Search text containing a line break can't match across description lines | design.md 4 | The search field is a single-line text input, which can't hold line breaks. |

## New abstractions

| Abstraction | Verdict |
|---|---|
| `moveCard` on `BoardViewDataAccess`, `MovedCard` | Fine as is. Follows the existing data-access pattern and shared *Move responses contain all affected items*. |
| `CardAnchor`, `CardMove`, `CardDrop`, `utils/cardMoves.ts` | Fine as is. The reason for anchors is documented. `applyMovedCards` mirrors `applyColumnPositions`. |
| `api/cardMoveQueue.ts` (`useMoveCard`, `usePendingCardMoves`, `dropCardMoves`, `cardMoveKeys`) | Fine as is, apart from placement (D4). It relies on scoped mutations instead of its own queue, and alternatives are documented. |
| `CardMoveMessages` | Fine as is. Keeps toasts out of `api/`. `handleBoardViewError` isn't a substitute, because it maps a 404 to the column toast. |
| Reload mark (`WeakMap` per `QueryClient`) | Fine as is. Documented: the view may be gone. |
| Disabled `QueryObserver` while a move runs | Fine as is. Documented (D43). `isActive()` ignores disabled observers in the installed version, as the design assumes. |
| `boardsKeys.delete` | Fine as is. Used only as a mutation key, so invalidating `['boards']` queries doesn't touch it. |
| `BoardFilter`, `EMPTY_BOARD_FILTER`, `useBoardFilter`, `BoardFilterAction` | Fine as is. The local copy and echo rule are explained. |
| `utils/filterBoard.ts` | Fine as is. `dropGoneLabelIds` resembles `dropGoneLabels` in the labels feature, but works on IDs, and features can't import each other. |
| `containsFolded` in `core/utils` | Fine as is. Two features use it and it replaces the private logic in `filterLabels`. |
| `BoardLabelList` and `useLabelList` | Fine as is. The same shape in two features follows D25 and the import boundary. |
| `DropTarget`, `ColumnBox`, `utils/dropTarget.ts` | Keep, with the signature change of D2. |
| `CardDragArea`, `useCardDrag`, `useAutoScroll`, `ScrollEdgeHint` | Fine as is. They keep dnd-kit in one place, and the reason for own auto-scroll is documented. |
| `BoardSearchField`, `LabelFilter`, `FilterBar` | Fine as is. `LabelFilter` looks like `LabelPicker`, but its selection model and footer differ. `npm run duplication` in 13.1 would show too much overlap. |
| `OptionListSkeleton`, `FilterButton.count`, `IconButton.badge` | Fine as is. Small additions to existing components. |

## Coverage
- Artifacts reviewed: proposal.md, the three delta specs, design.md, tasks.md, tests.md, decisions.md
- Missing artifacts: none
- Testability: I checked all 50 requirements and 126 scenarios one by one: `web-card-drag-drop` 23 and 56, `web-board-filter` 19 and 49, `web-board-view` 8 and 21. The findings touch 13 requirements: 11 in `web-card-drag-drop`, 2 in `web-board-filter`, none in `web-board-view`. I compared them with all of tests.md (A01 to A81, C01 to C48, M1 to M8), design.md, tasks.md and decisions.md. I recalculated the expected card orders, positions and match counts against `sampleBoardContent.ts` and found no wrong values. I also checked that web-auth-connect's design does call `queryClient.clear()`, which A38 relies on. For the "Existing" rows in the Coverage table, I checked that matching test names exist in the named files, but didn't read every assertion. I didn't look at Figma and didn't run any tests.
- Security: 6 trust boundaries and 3 invariants. tests.md was read in part. Not checked: the backend's authorization of the move endpoint (not built yet), URL parsing of the filter (web-boards-connect), and the source of `@dnd-kit/core`.
- Hidden assumptions: wall-clock time, time zones, granted permissions, feature flags, disk space and battery don't apply. Not checked: the behavior of `@dnd-kit/core`, Figma and the backend repo. A6 rests on general knowledge of NVDA and JAWS, not a test.
- Design contract: code mode. All 8 artifacts, the project rules, the affected code and the other active changes. Not checked: `@dnd-kit/core`, Figma and the backend repo.
- Reviewers that did not complete: none
- Findings dropped because their evidence did not exist: 0
- Findings dropped because they challenged decisions.md: 0
- Nothing was run. All findings come from reading the artifacts, the code and the library source.

## Applied changes
- Files changed: proposal.md, design.md, tasks.md, the three delta specs, and tests.md (by the `tdd-test-designer` agent, confirmed by the user)
- Stale non-standard artifacts the user chose not to update: none
- Contradictions with decisions.md: none. D12 can be read in two ways for T2. The specs now say that a move that fails before the board delete has succeeded shows its toast.
- Accepted risks: lost response before a column delete, see "Open after the fixes"
- Validation: `openspec validate web-card-dnd-and-filter --strict` passes. All 156 scenarios have one row in the Coverage table of tests.md.
- The new wording itself hasn't been reviewed.

### Open after the fixes
- **Lost response before a column delete:** when a move into a column is saved but its response is lost, the card shows at its old place until the board has loaded again. The delete button is enabled in that time, so deleting the column would also delete that card without counting it. Keeping the button disabled until the load has ended would close most of this gap. **User's decision (2026-12-16):** risk accepted, recorded in design.md > Risks / Trade-offs.
- **web-auth-connect:** its plan has to add closing open toasts when a session ends (S4), and must not wait for `cancelQueries()` before `clear()` (A7).
- **Reload replaced by another load:** design.md now covers it, but tests.md has no test for it.
