# Spec Delta

## MODIFIED Requirements

### Requirement: Board header on tablet and desktop
When the viewport is not a phone, the header SHALL show the board name, the key and the card count, followed by the search and label filter controls of `web-board-filter`, a refresh button and a board menu button. The count SHALL use real plurals ("1 card", "12 cards") and SHALL be left out when the board has no cards.

#### Scenario: Board with cards
- **WHEN** the board "Cardigan v1" with the key `CRD` and 12 cards is shown at 1440 px
- **THEN** the header shows "Cardigan v1", `CRD`, "12 cards", the search field, "Labels", the refresh button and the board menu button

#### Scenario: One card
- **WHEN** the board has exactly one card
- **THEN** the count reads "1 card"

#### Scenario: No cards
- **WHEN** the board has no cards
- **THEN** the header shows the name and key without a count

### Requirement: Board app bar on phones
On a phone, the app bar SHALL show a back button that goes to the board list, the board name, a subtitle with the key and the card count ("CRD · 12 cards"), the search and label filter buttons of `web-board-filter`, and the board menu button. The count SHALL be left out of the subtitle when the board has no cards. The phone app bar content SHALL contain the back button, the name, the subtitle, the search and label filter buttons and the board menu button, and SHALL NOT contain a refresh control.

#### Scenario: Phone app bar
- **WHEN** the phone app bar content is rendered for "Cardigan v1" with 12 cards
- **THEN** it contains "Back", "Cardigan v1", "CRD · 12 cards", "Search cards", "Filter by label" and "Board actions", and no button named "Refresh"

#### Scenario: Back
- **WHEN** the user taps back in the app bar
- **THEN** the board list opens

### Requirement: Columns layout
Columns SHALL be shown side by side in ascending position order, each with its name, its card count and a column menu button. While a filter is active, the count SHALL be as in `web-board-filter` *Columns while filtered*. The column row SHALL scroll horizontally when it is wider than the content area. On a phone, columns SHALL be 300 px wide and scroll freely without snapping.

#### Scenario: Column order
- **WHEN** a board has the columns "Done", "To do" and "In progress" at positions 2, 0 and 1
- **THEN** they are shown as "To do", "In progress", "Done" from left to right

#### Scenario: Phone swipe
- **WHEN** a board with four columns is shown on a phone and the user swipes sideways
- **THEN** the column row scrolls horizontally and has no scroll snapping

### Requirement: Opening a card
Activating a card tile with a click, a tap or Enter SHALL hand the card's identifier to the app layer to open the card. The board view itself SHALL NOT change. Space SHALL NOT open the card; it lifts it, as in `web-card-drag-drop` *Moving a card with the keyboard*.

#### Scenario: Keyboard
- **WHEN** a card tile has focus and the user presses Enter
- **THEN** the app layer is asked to open that card

#### Scenario: Space
- **WHEN** a card tile has focus and the user presses Space
- **THEN** the app layer is not asked to open the card

### Requirement: Loading state
While the board loads for the first time, the content area SHALL show skeleton columns and cards. The header SHALL show the board name and key from the board list data when that board is in it, and no title otherwise. The refresh button SHALL show; the board menu, the card count and the search and label filter controls SHALL NOT.

#### Scenario: Board known from the list
- **WHEN** the user opens "Cardigan v1" from the sidebar and the board is still loading
- **THEN** the header shows "Cardigan v1", `CRD` and the refresh button, no board menu button, no card count, no search field and no "Labels" button, and the content area shows skeleton columns

#### Scenario: Deep link before the list loads
- **WHEN** the user opens a board URL directly and neither the board nor the board list has loaded yet
- **THEN** the header shows no title and the content area shows skeleton columns

### Requirement: Empty column
A column without cards SHALL show the placeholder "No cards yet" above its "Add card" button. While a filter is active, it SHALL show the text of `web-board-filter` *Columns while filtered* instead.

#### Scenario: New board
- **WHEN** a new board with the default columns "To do", "In progress" and "Done" is shown
- **THEN** each column shows "No cards yet" and "Add card"

### Requirement: Adding a card
Pressing Enter in the title field or the form's "Add card" button SHALL create a card with the normalized title at the end of the column. When the card is created, it SHALL appear at the end of the column, unless a filter hides it as in `web-board-filter` *Adding while filtered*, and the field SHALL stay open, empty and focused. Enter or the form's "Add card" button on an empty or whitespace-only title SHALL do nothing and show no error. "Enter a name." applies to column names only.

#### Scenario: Add two cards in a row
- **WHEN** the user types "Write docs", presses Enter, then types "Fix login" and presses Enter
- **THEN** both cards appear at the end of the column in that order, and the field is open and empty

#### Scenario: Whitespace only
- **WHEN** the title field contains only spaces and the user presses Enter
- **THEN** no card is created and no error shows

#### Scenario: Empty title with the button
- **WHEN** the title field is empty and the user presses the form's "Add card" button
- **THEN** no card is created and no error shows

### Requirement: Adding a column
"Add column" after the last column SHALL open an inline form with a "Name" field, an "Add column" button and "Cancel". Submitting a valid name SHALL create the column at the end. The form SHALL then close, the new column SHALL scroll into view and focus SHALL move to its "Add card", or to its column menu button while a filter is active. Escape and "Cancel" SHALL close the form.

#### Scenario: Add a column
- **WHEN** the user opens the add column form, types "Review" and presses Enter
- **THEN** a column "Review" appears after the last column, is scrolled into view, and its "Add card" has focus

#### Scenario: Duplicate name
- **WHEN** the board has a column "Review" and the user adds another column "Review"
- **THEN** both columns exist

#### Scenario: Add a column while filtered
- **WHEN** the add column form contains "Review", a filter is active, and the user presses Enter in the form
- **THEN** a column "Review" appears after the last column, is scrolled into view, and its column menu button has focus

### Requirement: Refresh
On tablet and desktop, the refresh button SHALL load the board and the label list of `web-board-filter` again, and spin and set `aria-busy` while the board loads. The current board SHALL stay visible, and an open quick add or add column form SHALL keep its text. A quick add form whose column no longer exists after the refresh SHALL close. If the refresh fails, the board SHALL stay and the error toast "Couldn't refresh the board. Check your connection and try again." SHALL show.

#### Scenario: Refresh shows changes from another device
- **WHEN** another device added a card and the user presses refresh
- **THEN** the new card appears at the end of its column and all other columns and cards are unchanged

#### Scenario: Refresh running
- **WHEN** a refresh is running
- **THEN** the refresh button has `aria-busy="true"` and the columns stay visible

#### Scenario: Refresh with an open quick add
- **WHEN** the quick add field contains "Write docs" and the user presses refresh
- **THEN** after the refresh the field still contains "Write docs"

#### Scenario: Column of the open quick add was deleted elsewhere
- **WHEN** the quick add in "Review" is open, another device deleted "Review", and the user presses refresh
- **THEN** "Review" and its quick add form are gone after the refresh

#### Scenario: Refresh fails
- **WHEN** the refresh fails without a response
- **THEN** the board stays as it was and the refresh error toast shows

#### Scenario: Refresh reloads the labels
- **WHEN** another device created the label `infra` and the user presses refresh
- **THEN** `infra` shows in the label filter's list

### Requirement: Stale data recovery
When a change other than a card move returns 404 for a column, or a column move returns `OUT_OF_RANGE`, the web app SHALL load the board again and show an error toast. A missing column SHALL show "“{name}” no longer exists. The board was reloaded." A stale column move SHALL show "Couldn't move “{name}”. The board changed on another device, so it was reloaded." Card moves follow `web-card-drag-drop` *Stale card move*.

#### Scenario: Card added to a deleted column
- **WHEN** the user adds a card to "Review", which another device deleted, and the request returns 404
- **THEN** the board loads again without "Review" and the toast "“Review” no longer exists. The board was reloaded." shows

#### Scenario: Stale column move
- **WHEN** the board shows "To do", "In progress", "Review", "Done", another device deleted "To do", and the user chooses "Move right" on "Review", which returns `OUT_OF_RANGE`
- **THEN** the board loads again without "To do" and the toast "Couldn't move “Review”. The board changed on another device, so it was reloaded." shows

#### Scenario: Board gone during recovery
- **WHEN** the reload after a stale change returns 404 for the board
- **THEN** the board list opens, the toast "This board no longer exists." shows, and the "no longer exists. The board was reloaded." toast does not show

### Requirement: Moving a column
"Move left" and "Move right" SHALL move the column one position and SHALL wait for the server. The columns SHALL show the new order only when the move succeeds. They SHALL then slide to their new places within 300 ms, going slightly too far and settling back, or change at once when the user prefers reduced motion. While a column move runs, the move items of every column menu on the board SHALL be disabled.

#### Scenario: Move right
- **WHEN** the board has "To do", "In progress", "Done" and the user chooses "Move right" on "To do"
- **THEN** after the move succeeds the columns are "In progress", "To do", "Done"

#### Scenario: Move fails
- **WHEN** the move of "To do" fails without a response
- **THEN** the columns keep their order and the error toast "Couldn't move “To do”. Check your connection and try again." shows

#### Scenario: Move running
- **WHEN** the move of "To do" is still running and the user opens the menu of "Done"
- **THEN** "Move left" and "Move right" are disabled and "Rename" and "Delete column" are enabled

#### Scenario: Columns slide
- **WHEN** "Move right" on "To do" succeeds
- **THEN** "To do" and "In progress" slide past each other, each with its cards
