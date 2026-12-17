# web-card-drag-drop Specification

## Purpose
Defines how cards are moved on the web board by mouse, touch and keyboard: how a drag starts and ends, what shows and is announced meanwhile, where the card lands, and how moves are saved, undone and dropped.

## Requirements

### Requirement: Dragging with a mouse
Pressing the mouse button on a card tile and moving the pointer by more than 5 px SHALL lift the card, and releasing SHALL drop it. With less movement, releasing SHALL count as a click. A click without a drag SHALL still open the card, and a drag SHALL NOT open it.

#### Scenario: Move to another column
- **WHEN** the user drags `CRD-115` from "In progress" between `CRD-104` and `CRD-106` in "Review" and releases the mouse
- **THEN** "Review" shows `CRD-104`, `CRD-115`, `CRD-106`, "In progress" no longer shows `CRD-115`, and no card opens

#### Scenario: Plain click
- **WHEN** the user presses on a card tile, moves the pointer by 2 px and releases
- **THEN** the app layer is asked to open that card and no move is sent

### Requirement: Dragging by touch
A touch held on a card tile for 250 ms while moving by at most 8 px SHALL lift the card. A touch that moves further before that SHALL scroll the board or column instead and SHALL NOT lift the card.

#### Scenario: Long-press
- **WHEN** the user holds a card for 250 ms and then moves the finger to another column and lets go
- **THEN** the card moves to that column

#### Scenario: Swipe
- **WHEN** the user touches a card and swipes sideways at once
- **THEN** the column row scrolls and no card is lifted

### Requirement: What shows during a drag
While a card is lifted, a tilted copy SHALL follow the pointer, the card's old place SHALL show a dashed gap of the same size, and a drop line SHALL show where the card would land. No drop line SHALL show when a drop would change nothing. The drop line SHALL fade in and SHALL NOT move any card. In a keyboard move the tilted copy SHALL stay at the old place.

#### Scenario: Over another column
- **WHEN** `CRD-115` is lifted and is over the gap between two cards of "Review"
- **THEN** its old place in "In progress" shows the dashed gap and the drop line shows between those two cards

#### Scenario: Keyboard move
- **WHEN** the user lifts `CRD-115` with Space and presses Right
- **THEN** the tilted copy stays at the old place and the drop line shows at the target in the next column

#### Scenario: Over the old place
- **WHEN** the lifted card is over its old place
- **THEN** no drop line shows

### Requirement: Cards slide to their new place
When cards change places on the board, they SHALL slide from their old to their new place within 300 ms, going slightly too far and settling back. This covers a dropped card, the cards that make room or close the gap, and a move that is undone. A card dropped with a pointer SHALL start where it was let go, also when it returns to its old place.

#### Scenario: Pointer drop
- **WHEN** the user drops `CRD-115` between two cards of "Review"
- **THEN** it slides from where it was let go to its new place, and the card below it slides down

#### Scenario: Keyboard drop
- **WHEN** the user moves `CRD-115` to "Review" with the keyboard
- **THEN** it slides there from its old place

#### Scenario: Undone move
- **WHEN** a move of `CRD-115` fails
- **THEN** it slides back to its old place

### Requirement: Limits of the board's motion
Cards SHALL NOT slide when cards appear or disappear, as with a filter, an added or a deleted card, or while a card is lifted. A card SHALL be liftable while others still slide. When the user prefers reduced motion, cards SHALL change places and the drop line SHALL show at once.

#### Scenario: Filter
- **WHEN** the user types a search text that hides cards
- **THEN** the other cards show at their new places at once

#### Scenario: Next card
- **WHEN** the user lifts a card while others still slide
- **THEN** the slide ends at once and the card is lifted

#### Scenario: Reduced motion
- **WHEN** the operating system's reduced motion setting is on and the user drops a card
- **THEN** it shows at its new place at once

### Requirement: Drop line in a column without visible cards
While a lifted card is over a column without visible cards, the drop line SHALL show above the column's dashed box, and the box SHALL stay.

#### Scenario: Empty column
- **WHEN** a card is lifted and is over the empty column "Done"
- **THEN** the drop line shows above "No cards yet"

### Requirement: Drop target
The card SHALL land before the first visible card whose vertical middle is below the pointer, or at the end when there is none. The space below a column's cards, down to the bottom of the board area, SHALL count as the end of that column. A drop outside all columns, outside the visible board area or at the old place SHALL change nothing and send nothing.

#### Scenario: Below a short column
- **WHEN** the user drops `CRD-118` far below the last card of "Review"
- **THEN** `CRD-118` is the last card of "Review"

#### Scenario: Outside all columns
- **WHEN** the user drops a card on the board header
- **THEN** the card returns to its old place, and no move is sent and no toast shows

#### Scenario: Column scrolled behind the header or sidebar
- **WHEN** the board is scrolled so that a column lies behind the sidebar, and the user drops a card on the sidebar
- **THEN** the card returns to its old place and no move is sent

#### Scenario: Same place
- **WHEN** the user lifts a card and drops it at its old place
- **THEN** no move is sent

#### Scenario: Within a column
- **WHEN** "To do" shows `CRD-118`, `CRD-121`, `CRD-124`, `CRD-127` and the user drops `CRD-118` between `CRD-124` and `CRD-127`
- **THEN** "To do" shows `CRD-121`, `CRD-124`, `CRD-118`, `CRD-127`, and the move is sent with position 2

### Requirement: Auto-scroll
While a card is lifted, the board SHALL scroll on its own when the pointer is near an edge of the board area that can still scroll, at every screen size. When the pointer leaves the board area past that edge, the board SHALL keep scrolling at full speed until the pointer returns, the drag ends or the end is reached.

#### Scenario: Reaching a hidden column
- **WHEN** the user holds a lifted card near the right edge and more columns lie to the right
- **THEN** the board scrolls right until the pointer moves back to the middle or the end is reached

#### Scenario: Pointer past the edge
- **WHEN** the user drags a card over the sidebar while the board can still scroll left
- **THEN** the board keeps scrolling left at full speed

### Requirement: Auto-scroll speed
The zone at each edge SHALL be 20 % of the board area's width or height. The speed SHALL rise from 0 at the inner end of the zone to its highest value, the full speed, at the edge, and SHALL NOT rise further past it. The speed SHALL be the same on displays with different refresh rates.

#### Scenario: Faster towards the edge
- **WHEN** the board area is 1000 px wide, can still scroll left, and the pointer moves from 200 px to 50 px from the left edge
- **THEN** the scrolling starts from standstill and gets faster

#### Scenario: Far past the edge
- **WHEN** the pointer is 10 px past the edge and then 300 px past it
- **THEN** the board scrolls at the same speed

### Requirement: Edge hint on phones
On a phone, while a card is lifted, a scroll hint with an arrow SHALL show at the left and right edge of the board area, each only while the board can still scroll to that side. Tablet and desktop SHALL NOT show it.

#### Scenario: At the start of the board
- **WHEN** a card is lifted on a phone and the board is scrolled to the far left with more columns to the right
- **THEN** the hint shows at the right edge only

#### Scenario: Scrolled to the end during a drag
- **WHEN** a card is lifted on a phone at the far left of the board, and the board then scrolls to its right end during the drag
- **THEN** the hint at the right edge disappears and the hint at the left edge shows

#### Scenario: Desktop
- **WHEN** a card is lifted at 1440 px
- **THEN** no hint shows

### Requirement: Dropping while filtered
While a filter is active, the card SHALL land directly after the visible card above the drop point. Without one, it SHALL land directly before the visible card below. In a column without visible cards, it SHALL land at the end. Hidden cards SHALL keep their order.

#### Scenario: Visible card above
- **WHEN** a column holds A, B, C, D, only A and D are visible, and card X is dropped between A and D
- **THEN** the column's full order is A, X, B, C, D

#### Scenario: No visible card above
- **WHEN** a column holds A, B, C, only B is visible, and card X is dropped above B
- **THEN** the column's full order is A, X, B, C

#### Scenario: No visible cards
- **WHEN** a column holds A, B, none is visible, and card X is dropped there
- **THEN** the column's full order is A, B, X

#### Scenario: Same visible place
- **WHEN** a column holds A, B, C, only A and C are visible, and C is dropped at its old place below A
- **THEN** the order stays A, B, C and no move is sent

### Requirement: Moving a card with the keyboard
Space on a focused card tile SHALL lift the card. Up and Down SHALL move the target by one place among the visible cards. Left and Right SHALL move it to the neighboring column at the same index, or to its end when it is shorter. Space or Enter SHALL drop, Escape SHALL cancel. At the first or last place or column, the key SHALL do nothing. Key repeats of a held Space SHALL do nothing.

#### Scenario: Across columns
- **WHEN** `CRD-115` is third in "In progress", "Review" has two cards, and the user presses Space, Right, Space
- **THEN** `CRD-115` is third in "Review"

#### Scenario: Within a column
- **WHEN** `CRD-118` is first in "To do" and the user presses Space, Down, Enter
- **THEN** `CRD-118` is second in "To do" and no card opens

#### Scenario: Cancel
- **WHEN** the user lifts `CRD-115`, presses Right and then Escape
- **THEN** the card is at its old place and no move is sent

#### Scenario: At the edge
- **WHEN** a card in the first column is lifted and the user presses Left
- **THEN** the target doesn't change

#### Scenario: Holding Space
- **WHEN** the user presses Space on `CRD-115` and holds it, so that the key repeats
- **THEN** the card stays lifted at its place, and the next separate press of Space drops it

### Requirement: Keys handled by a screen reader
The keys of *Moving a card with the keyboard* apply when the browser receives them. When a screen reader handles the keys itself (browse mode) and activates the tile with a click, the card SHALL open.

#### Scenario: Space in browse mode
- **WHEN** a screen reader in browse mode turns Space on a card tile into a click
- **THEN** the card opens and isn't lifted

### Requirement: Focus after a keyboard drop
After a keyboard drop or cancel, focus SHALL be on the moved card's tile, also when the card is in another column.

#### Scenario: Dropped in another column
- **WHEN** the user moves `CRD-115` from "In progress" to "Review" with the keyboard
- **THEN** the tile of `CRD-115` in "Review" has focus

### Requirement: Announcements
During a keyboard move, screen readers SHALL get these texts, where positions count the visible cards including the moved one: "Picked up {id}. Position {p} of {n} in {column}. Use the arrow keys to move, Space to drop, Escape to cancel.", "{id}, position {p} of {n} in {column}.", "{id} dropped in {column}, position {p} of {n}." and "Move canceled. {id} is back in {column}." Each tile SHALL have the description "Press Space to pick up the card, Enter to open it."

#### Scenario: Full keyboard move
- **WHEN** `CRD-115` is third of three cards in "In progress", "Review" has two cards, and the user presses Space, Right, Up, Space
- **THEN** these are announced in order: "Picked up CRD-115. Position 3 of 3 in In progress. Use the arrow keys to move, Space to drop, Escape to cancel.", "CRD-115, position 3 of 3 in Review.", "CRD-115, position 2 of 3 in Review.", "CRD-115 dropped in Review, position 2 of 3."

#### Scenario: Canceled
- **WHEN** the user lifts `CRD-115` in "In progress" and presses Escape
- **THEN** "Move canceled. CRD-115 is back in In progress." is announced

#### Scenario: Dropped at the old place
- **WHEN** `CRD-115` is third of three cards in "In progress" and the user presses Space twice
- **THEN** "CRD-115 dropped in In progress, position 3 of 3." is announced and no move is sent

#### Scenario: While filtered
- **WHEN** "In progress" has three cards, only `CRD-115` matches the filter, and the user lifts it
- **THEN** the announcement says "Position 1 of 1 in In progress."

### Requirement: Drags without announcements
A key that doesn't change the target SHALL announce nothing. Mouse and touch drags SHALL announce nothing.

#### Scenario: Key at the edge
- **WHEN** a card in the first column is lifted with Space and the user presses Left
- **THEN** nothing is announced for that key

#### Scenario: Mouse drag
- **WHEN** the user drags a card to another column with the mouse
- **THEN** nothing is announced

### Requirement: Dragged card disappears
When the lifted card is no longer on the board after a refresh, the drag SHALL end without a move and without an announcement or toast.

#### Scenario: Deleted on another device
- **WHEN** the user holds a lifted card and a running refresh finishes without that card
- **THEN** the drag ends, the card is gone and no move is sent

### Requirement: Board changes during a drag
When the board changes while a card is lifted and the card is still visible, the drag SHALL go on. In a keyboard move, a target past the new end of its column SHALL become that column's end. When the target column is gone, the target SHALL become the card's current place. The new place SHALL be announced with the text for a moved card when it changed. Drop and cancel SHALL use the card's place and column names at that moment.

#### Scenario: Target column deleted on another device
- **WHEN** the user lifts `CRD-115` with Space, presses Right to "Review", and a running refresh finishes without "Review"
- **THEN** no drop line shows, "CRD-115, position 3 of 3 in In progress." is announced, and pressing Space sends no move

### Requirement: Moves show at once
A dropped card SHALL show at its new place immediately, without a loading state. Column counts SHALL change with it. Dragging SHALL stay possible while moves are being saved.

#### Scenario: Slow network
- **WHEN** the user drops `CRD-115` in "Review" and the server hasn't answered yet
- **THEN** `CRD-115` shows in "Review", and the counts of both columns are updated

#### Scenario: Drag during a save
- **WHEN** a move is being saved and the user drops another card in a new place
- **THEN** both cards show at their new places

### Requirement: Moves are sent in order
Moves of a board SHALL be sent one at a time in the order of the drops. Each SHALL give the target column and the card's final position there, as in shared `api-conventions`, worked out from the board as saved when the move is sent. No move SHALL be repeated automatically.

#### Scenario: Two quick moves
- **WHEN** the user moves card A and then card B while A's request is running
- **THEN** B's request is sent only after A's has ended

#### Scenario: Earlier move failed
- **WHEN** "Review" has C and D, A is dropped at its top, B is dropped directly after A, and A's move fails
- **THEN** B's move is sent with position 1, and "Review" shows C, B, D

### Requirement: Place of a waiting move
The card SHALL land directly after the visible card that was above it at the drop, or directly before the visible card below when none was above, also when other cards of the column changed meanwhile. When that card is no longer in the column, the card SHALL land at the index it had at the drop, or at the end when the column is now shorter. In a column that had no visible cards, it SHALL land at the end.

#### Scenario: Column changed while the move waited
- **WHEN** "Review" has C and D, C is moved to another column, A is then dropped directly after D, and C's move fails
- **THEN** A's move is sent with position 2, and "Review" shows C, D, A

#### Scenario: Card above is gone
- **WHEN** A is dropped directly after B, and B is no longer in that column when A's move is sent
- **THEN** A lands at the index it had at the drop, or at the end when the column is now shorter

### Requirement: Saved moves apply the response
After a successful move, the source and target column SHALL show the cards in the order the server returned. When a column in the response has an additional card or lacks a card compared with what the board expected, or when the response names an unknown column or leaves out a column that should still have cards, the board SHALL also load again in the background once no moves are waiting. A different order alone SHALL NOT cause a load.

#### Scenario: Normal move
- **WHEN** a move succeeds and nothing changed on another device
- **THEN** the board isn't loaded again

#### Scenario: Card added on another device
- **WHEN** another device added a card to "Review" and the user moves `CRD-115` there
- **THEN** the other device's card shows in "Review" after the response, and the board loads again once

#### Scenario: Order changed on another device
- **WHEN** another device changed only the order in "Review" and the user moves `CRD-115` there
- **THEN** "Review" shows the server's order and the board isn't loaded again

#### Scenario: Save during a refresh
- **WHEN** a refresh is running and a move is saved before it finishes
- **THEN** the card is still at its new place after the refresh ends

### Requirement: Failed move
When a move fails without a response, with a 5xx or with an unknown error, only that move SHALL be undone, and the error toast "Couldn’t move {id}. It’s back in {column}." SHALL show with the column's current name. Later moves SHALL stay. Once no moves are waiting, the board SHALL load again in the background.

#### Scenario: Network failure
- **WHEN** the move of `CRD-115` from "In progress" to "Review" fails without a response
- **THEN** `CRD-115` is back at its old place, and "Couldn’t move CRD-115. It’s back in In progress." shows

#### Scenario: Later move stays
- **WHEN** A and then B are moved, A's move fails and B's succeeds
- **THEN** A is back at its old place and B is at its new place

#### Scenario: Response was lost
- **WHEN** the move fails without a response but the server applied it
- **THEN** after the background load the card shows at its new place

#### Scenario: Column renamed meanwhile
- **WHEN** the user renames "In progress" to "Doing" while the move of `CRD-115` out of it is unsaved, and the move then fails without a response
- **THEN** "Couldn’t move CRD-115. It’s back in Doing." shows

#### Scenario: Reload waits
- **WHEN** a move fails while another is waiting
- **THEN** the board loads again only after the waiting move has ended

### Requirement: Card moved again before a failure
When a move fails while a later move of the same card is waiting, no toast SHALL show for it, and the card SHALL stay where the later move put it. If the later move fails too, the card SHALL return to its last saved place with the toast.

#### Scenario: Second move succeeds
- **WHEN** `CRD-115` is moved from "In progress" to "Review" and then to "Done", and only the first move fails
- **THEN** it stays in "Done" and no toast shows

#### Scenario: Both fail
- **WHEN** both moves fail without a response
- **THEN** `CRD-115` is back in "In progress" and one toast "Couldn’t move CRD-115. It’s back in In progress." shows

### Requirement: Stale card move
When a move returns 404 or `OUT_OF_RANGE`, the move SHALL be undone and the board SHALL load again once no moves are waiting. Then the error toast "Couldn't move {id}. The board changed on another device, so it was reloaded." SHALL show. Several stale moves before that load SHALL show one toast, for the last of them. If that load fails, "Couldn't refresh the board. Check your connection and try again." SHALL show instead.

#### Scenario: Column deleted elsewhere
- **WHEN** another device deleted "Review" and the user moves `CRD-115` there
- **THEN** the board loads again without "Review", `CRD-115` is in "In progress", and "Couldn't move CRD-115. The board changed on another device, so it was reloaded." shows

#### Scenario: Reload fails too
- **WHEN** a move returns `OUT_OF_RANGE` and the load after it fails without a response
- **THEN** the card is at its old place, and only "Couldn't refresh the board. Check your connection and try again." shows

#### Scenario: Card deleted elsewhere
- **WHEN** another device deleted `CRD-115` and the user moves it
- **THEN** the board loads again without it, and the same toast shows

### Requirement: Other moves after a stale move
When a move returns 404 or `OUT_OF_RANGE` and the board still exists, the other waiting moves SHALL still be sent.

#### Scenario: Other moves go on after a 404
- **WHEN** another device deleted `CRD-115`, and the user moves `CRD-115` and then `CRD-118` before the first answer arrives
- **THEN** the move of `CRD-118` is still sent and stays, and after the load only "Couldn't move CRD-115. The board changed on another device, so it was reloaded." shows

### Requirement: Board gone during a move
When the server says during a move or the load after it that the open board no longer exists, the other waiting moves SHALL be dropped, and the behavior of `web-board-view` *Board no longer exists* SHALL follow. The toast of *Stale card move* SHALL NOT show. A toast of *Failed move* that already shows SHALL be replaced.

#### Scenario: Open board deleted elsewhere
- **WHEN** another device deleted the open board and the user moves two cards quickly
- **THEN** the second move isn't sent, the board list opens, and only "This board no longer exists." shows

#### Scenario: Move failed before the board was found missing
- **WHEN** another device deleted the open board, and a move of `CRD-115` fails without a response
- **THEN** "Couldn’t move CRD-115. It’s back in In progress." shows at once, and after the load the board list opens with "This board no longer exists." instead

### Requirement: Leaving the board with waiting moves
Moves SHALL still be sent after the user leaves the board for another page of the app. A failure SHALL show the same toast there, and SHALL NOT change the page. When the user opens the board again, cards with unsaved moves SHALL show at their new places. While moves are unsaved, reloading or closing the browser tab SHALL trigger the browser's native leave prompt. If the user leaves anyway, or the browser ends the page without asking, waiting moves are lost and a running one may still be applied.

#### Scenario: Move fails after leaving
- **WHEN** the user moves `CRD-115`, opens another page, and the move then fails without a response
- **THEN** "Couldn’t move CRD-115. It’s back in In progress." shows on that page

#### Scenario: Waiting move is sent after leaving
- **WHEN** two moves are unsaved and the user leaves the board
- **THEN** both are sent, one after the other

#### Scenario: Coming back before the move is saved
- **WHEN** the user moves `CRD-115` to "Review", opens another page and opens the board again while the move is still running
- **THEN** `CRD-115` shows in "Review"

#### Scenario: Stale move after leaving
- **WHEN** the user moves `CRD-115`, opens another page, and the move then returns `OUT_OF_RANGE`
- **THEN** the board is loaded again in the background, and "Couldn't move CRD-115. The board changed on another device, so it was reloaded." shows on that page

#### Scenario: Closing the tab
- **WHEN** a move is unsaved and the user closes the browser tab
- **THEN** the browser's native leave prompt shows

#### Scenario: Closing the tab after the save
- **WHEN** all moves have ended and the user closes the browser tab
- **THEN** no leave prompt shows because of moves

### Requirement: Board gone after leaving
When the user has left the board and the server says during a move that the board no longer exists, the page SHALL stay and the toast of *Stale card move* SHALL show once. The board SHALL disappear from the board list, and its other waiting moves SHALL be dropped without more messages.

#### Scenario: Two moves on a deleted board
- **WHEN** two moves of a board are unsaved, the user opened the board list, and another device deleted that board
- **THEN** the second move isn't sent, the board leaves the list, the list stays open, and one toast for the first card shows

#### Scenario: Move failed before the board was found missing
- **WHEN** the user has left the board, a move fails without a response, and the load after it finds no board
- **THEN** the toast of *Failed move* shows, no second toast follows, and the board leaves the board list

### Requirement: Board deleted on this device
When the user deletes a board, its waiting moves SHALL NOT be sent while the delete runs. They SHALL be dropped when it succeeds and sent when it fails. Once the delete has succeeded, a move that is still running SHALL show nothing when it fails. A move that fails before that SHALL be handled as in *Failed move* and *Stale card move*.

#### Scenario: Delete with unsaved moves
- **WHEN** one move is running, one is waiting, the user deletes the board, the delete succeeds, and the running move then fails
- **THEN** the waiting move isn't sent, and no toast shows when the running one fails

#### Scenario: Delete fails
- **WHEN** one move is running, one is waiting, the user deletes the board, the running move ends, and the delete then fails
- **THEN** the waiting move is sent only after the delete has failed

#### Scenario: Running move fails while the delete runs
- **WHEN** the move of `CRD-115` is running, the user deletes the board, and the move fails without a response before the delete has ended
- **THEN** "Couldn’t move CRD-115. It’s back in In progress." shows

### Requirement: Deleting a column while moves are unsaved
While a move of the board is unsaved, the delete button in the delete column dialog SHALL be disabled, and no delete SHALL be sent. Cancel SHALL stay usable. Once no move is unsaved, the button SHALL be enabled. The dialog's card count SHALL follow the column while the dialog is open.

#### Scenario: Card moved out of the column
- **WHEN** the move of `CRD-104` from "Review" to "Done" is unsaved and the user chooses "Delete column" on "Review"
- **THEN** the dialog's delete button is disabled, and it is enabled once the move has succeeded

#### Scenario: The move out fails
- **WHEN** the dialog for "Review" is open, says that its 1 card will be deleted too, and the move of `CRD-104` out of "Review" fails
- **THEN** the dialog says that its 2 cards will be deleted too, and the button is enabled

### Requirement: Session end drops moves
When the session ends by logout or a rejected refresh, waiting moves SHALL be dropped, and a running move SHALL show nothing when it ends. A toast about a move that already shows SHALL disappear when the session ends.

#### Scenario: Logout
- **WHEN** one move is running, one is waiting, and the session ends
- **THEN** the waiting move isn't sent and no toast about a move shows

#### Scenario: Session ends during a board delete
- **WHEN** a move waits for a running delete of its board and the session ends
- **THEN** the move isn't sent, whatever the delete returns

#### Scenario: Toast showing at logout
- **WHEN** the toast of a failed move shows and the session ends
- **THEN** the toast is gone on the log in page
