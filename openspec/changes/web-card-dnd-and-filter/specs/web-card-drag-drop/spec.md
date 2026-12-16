# Spec Delta

## Purpose

Defines how cards are moved on the web board by mouse, touch and keyboard: how a drag starts and ends, what shows and is announced meanwhile, where the card lands, and how moves are saved, undone and dropped.

## ADDED Requirements

### Requirement: Dragging with a mouse
Pressing the mouse button on a card tile and moving the pointer SHALL lift the card, and releasing SHALL drop it. A click without a drag SHALL still open the card, and a drag SHALL NOT open it.

#### Scenario: Move to another column
- **WHEN** the user drags `CRD-115` from "In progress" between `CRD-104` and `CRD-106` in "Review" and releases the mouse
- **THEN** "Review" shows `CRD-104`, `CRD-115`, `CRD-106`, "In progress" no longer shows `CRD-115`, and no card opens

#### Scenario: Plain click
- **WHEN** the user clicks a card tile without moving the pointer
- **THEN** the app layer is asked to open that card and no move is sent

### Requirement: Dragging by touch
A touch held on a card tile for 250 ms without moving SHALL lift the card. A touch that moves earlier SHALL scroll the board or column instead and SHALL NOT lift the card.

#### Scenario: Long-press
- **WHEN** the user holds a card for 250 ms and then moves the finger to another column and lets go
- **THEN** the card moves to that column

#### Scenario: Swipe
- **WHEN** the user touches a card and swipes sideways at once
- **THEN** the column row scrolls and no card is lifted

### Requirement: What shows during a drag
While a card is lifted, a tilted copy SHALL follow the pointer, the card's old place SHALL show a dashed gap of the same size, and a drop line SHALL show where the card would land. No drop line SHALL show when a drop would change nothing. In a keyboard move the tilted copy SHALL stay at the old place.

#### Scenario: Over another column
- **WHEN** `CRD-115` is lifted and is over the gap between two cards of "Review"
- **THEN** its old place in "In progress" shows the dashed gap and the drop line shows between those two cards

#### Scenario: Keyboard move
- **WHEN** the user lifts `CRD-115` with Space and presses Right
- **THEN** the tilted copy stays at the old place and the drop line shows at the target in the next column

#### Scenario: Over the old place
- **WHEN** the lifted card is over its old place
- **THEN** no drop line shows

### Requirement: Drop line in a column without visible cards
While a lifted card is over a column without visible cards, the drop line SHALL show above the column's dashed box, and the box SHALL stay.

#### Scenario: Empty column
- **WHEN** a card is lifted and is over the empty column "Done"
- **THEN** the drop line shows above "No cards yet"

### Requirement: Drop target
The card SHALL land before the first visible card whose vertical middle is below the pointer, or at the end when there is none. The space below a column's cards, down to the bottom of the board area, SHALL count as the end of that column. A drop outside all columns or at the old place SHALL change nothing and send nothing.

#### Scenario: Below a short column
- **WHEN** the user drops `CRD-118` far below the last card of "Review"
- **THEN** `CRD-118` is the last card of "Review"

#### Scenario: Outside all columns
- **WHEN** the user drops a card on the board header
- **THEN** the card returns to its old place, and no move is sent and no toast shows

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

### Requirement: Edge hint on phones
On a phone, while a card is lifted, a scroll hint with an arrow SHALL show at the left and right edge of the board area, each only while the board can still scroll to that side. Tablet and desktop SHALL NOT show it.

#### Scenario: At the start of the board
- **WHEN** a card is lifted on a phone and the board is scrolled to the far left with more columns to the right
- **THEN** the hint shows at the right edge only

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
Space on a focused card tile SHALL lift the card. Up and Down SHALL move the target by one place among the visible cards. Left and Right SHALL move it to the neighboring column at the same index, or to its end when it is shorter. Space or Enter SHALL drop, Escape SHALL cancel. At the first or last place or column, the key SHALL do nothing.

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

### Requirement: Focus after a keyboard drop
After a keyboard drop or cancel, focus SHALL be on the moved card's tile, also when the card is in another column.

#### Scenario: Dropped in another column
- **WHEN** the user moves `CRD-115` from "In progress" to "Review" with the keyboard
- **THEN** the tile of `CRD-115` in "Review" has focus

### Requirement: Announcements
Screen readers SHALL get these texts, where positions count the visible cards including the moved one: "Picked up {id}. Position {p} of {n} in {column}. Use the arrow keys to move, Space to drop, Escape to cancel.", "{id}, position {p} of {n} in {column}.", "{id} dropped in {column}, position {p} of {n}." and "Move canceled. {id} is back in {column}." Each tile SHALL have the description "Press Space to pick up the card, Enter to open it."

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

### Requirement: Dragged card disappears
When the lifted card is no longer on the board after a refresh, the drag SHALL end without a move and without an announcement or toast.

#### Scenario: Deleted on another device
- **WHEN** the user holds a lifted card and a running refresh finishes without that card
- **THEN** the drag ends, the card is gone and no move is sent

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
- **WHEN** A is dropped at the top of "Review", B is dropped directly after A, and A's move fails
- **THEN** B's move is still sent with a valid position in "Review", and B shows there

### Requirement: Saved moves apply the response
After a successful move, the source and target column SHALL show the cards in the order the server returned. When the response doesn't contain the cards the board expected, the board SHALL also load again in the background once no moves are waiting.

#### Scenario: Normal move
- **WHEN** a move succeeds and nothing changed on another device
- **THEN** the board isn't loaded again

#### Scenario: Card added on another device
- **WHEN** another device added a card to "Review" and the user moves `CRD-115` there
- **THEN** the other device's card shows in "Review" after the response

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

### Requirement: Board gone during a move
When the server says during a move or the load after it that the open board no longer exists, the other waiting moves SHALL be dropped, and the behavior of `web-board-view` *Board no longer exists* SHALL follow. The toast of *Stale card move* SHALL NOT show. A toast of *Failed move* that already shows SHALL be replaced.

#### Scenario: Open board deleted elsewhere
- **WHEN** another device deleted the open board and the user moves two cards quickly
- **THEN** the second move isn't sent, the board list opens, and only "This board no longer exists." shows

#### Scenario: Move failed before the board was found missing
- **WHEN** another device deleted the open board, and a move of `CRD-115` fails without a response
- **THEN** "Couldn’t move CRD-115. It’s back in In progress." shows at once, and after the load the board list opens with "This board no longer exists." instead

### Requirement: Leaving the board with waiting moves
Moves SHALL still be sent after the user leaves the board for another page of the app. A failure SHALL show the same toast there, and SHALL NOT change the page.

#### Scenario: Move fails after leaving
- **WHEN** the user moves `CRD-115`, opens another page, and the move then fails without a response
- **THEN** "Couldn’t move CRD-115. It’s back in In progress." shows on that page

#### Scenario: Waiting move is sent after leaving
- **WHEN** two moves are unsaved and the user leaves the board
- **THEN** both are sent, one after the other

### Requirement: Board gone after leaving
When the user has left the board and the server says during a move that the board no longer exists, the page SHALL stay and the toast of *Stale card move* SHALL show once. The board SHALL disappear from the board list, and its other waiting moves SHALL be dropped without more messages.

#### Scenario: Two moves on a deleted board
- **WHEN** two moves of a board are unsaved, the user opened the board list, and another device deleted that board
- **THEN** the second move isn't sent, the board leaves the list, the list stays open, and one toast for the first card shows

#### Scenario: Move failed before the board was found missing
- **WHEN** the user has left the board, a move fails without a response, and the load after it finds no board
- **THEN** the toast of *Failed move* shows, no second toast follows, and the board leaves the board list

### Requirement: Board deleted on this device
When the user deletes a board, its waiting moves SHALL NOT be sent while the delete runs. They SHALL be dropped when it succeeds and sent when it fails. A move that is still running SHALL show nothing when it fails.

#### Scenario: Delete with unsaved moves
- **WHEN** one move is running, one is waiting, and the user deletes the board
- **THEN** the waiting move isn't sent, and no toast shows when the running one fails

#### Scenario: Delete fails
- **WHEN** one move is running, one is waiting, the user deletes the board, the running move ends, and the delete then fails
- **THEN** the waiting move is sent only after the delete has failed

### Requirement: Session end drops moves
When the session ends by logout or a rejected refresh, waiting moves SHALL be dropped, and a running move SHALL show nothing when it ends.

#### Scenario: Logout
- **WHEN** one move is running, one is waiting, and the session ends
- **THEN** the waiting move isn't sent and no toast about a move shows
