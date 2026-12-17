# web-board-filter Specification

## Purpose
Defines the text search and the label filter on the web board: which cards match, the controls per screen size, the label list and its states, and what the board shows while a filter is active.

## Requirements

### Requirement: Text search
A card SHALL match the search when its title, its description or its display ID contains the whole search text. Both sides SHALL be normalized as in shared `text-length` and compared ignoring case. The text SHALL NOT match across two fields. A blank or spaces-only text SHALL count as no search.

#### Scenario: Title
- **WHEN** the user types "TOKEN REF"
- **THEN** `CRD-109` "Single-flight token refresh in the Ktor client" shows

#### Scenario: Description
- **WHEN** only the description of `CRD-112` contains "keyboard" and the user types "keyboard"
- **THEN** only `CRD-112` shows

#### Scenario: Card ID
- **WHEN** the user types "crd-11"
- **THEN** exactly the cards whose display ID contains `CRD-11` or whose title or description contains the text show

#### Scenario: Words in another order
- **WHEN** a card's title is "Refresh token transport" and the user types "token refresh"
- **THEN** that title doesn't match

#### Scenario: Accents count
- **WHEN** a card's title is "Café menu" and the user types "cafe"
- **THEN** that title doesn't match

#### Scenario: Only spaces
- **WHEN** the user types three spaces
- **THEN** all cards show and no result bar shows

### Requirement: Label filter
A card SHALL match the label filter when it has at least one of the selected labels. When a search text and labels are both set, a card SHALL match both.

#### Scenario: Two labels
- **WHEN** `bug` and `docs` are selected
- **THEN** the cards with `bug`, with `docs` or with both show

#### Scenario: Text and label
- **WHEN** the text is "token" and `api` is selected
- **THEN** only cards that contain "token" and have the label `api` show

### Requirement: Filtering works without requests
Results SHALL update with every typed letter and every label choice, at once and without a request.

#### Scenario: Typing
- **WHEN** the user types "token" into the search field
- **THEN** the cards narrow after each letter and no request is sent

### Requirement: Compact and wide filter controls
The filter SHALL have compact controls on a phone and in any other viewport narrower than 834 px, else wide ones. With compact controls off a phone, the sidebar, page header and refresh button SHALL stay, the header SHALL show "Search cards" and "Filter by label" before refresh, and the search field SHALL have its own row below. The header SHALL NOT make the page scroll sideways, and controls SHALL NOT overlap. A switch between the two SHALL keep the search text and selected labels.

#### Scenario: Narrow window
- **WHEN** the board is shown at 700 px, not a phone, without a filter
- **THEN** the page header has the buttons "Search cards", "Filter by label", "Refresh" and "Board actions" in this order, and neither a search field nor a "Labels" button shows

#### Scenario: Just below the limit
- **WHEN** the board is shown at 833 px, not a phone
- **THEN** the compact controls show

#### Scenario: At the limit
- **WHEN** the board is shown at 834 px, not a phone
- **THEN** the wide controls show

#### Scenario: Labels in a narrow window
- **WHEN** the user presses "Filter by label" at 700 px and checks `api`
- **THEN** the bottom sheet shows with "Show {n} cards", and the chip `api` shows above the result bar with the button "Remove “api” from the filter"

#### Scenario: Window gets narrower with a filter
- **WHEN** the text is "token", `api` is selected, and the window shrinks from 1440 px to 700 px
- **THEN** the search field is open and contains "token", `api` is still selected, and the same cards show

### Requirement: Wide filter controls
With wide controls, once the board has loaded, the header SHALL show a search field with the placeholder "Search cards" and a "Labels" button before the refresh button. With text, the field SHALL show an X named "Clear search" that clears it and keeps focus in the field. With selected labels, the "Labels" button SHALL be highlighted and show their count.

#### Scenario: Clear the text
- **WHEN** the field contains "token" and the user presses "Clear search"
- **THEN** the field is empty and focused, the X is gone, and the text no longer filters

#### Scenario: One label selected
- **WHEN** `api` is selected
- **THEN** the "Labels" button is highlighted and shows 1

### Requirement: Narrow header with wide controls
With wide controls, when the header is too narrow, the search field SHALL shrink first, from 240 px down to 140 px. Only then SHALL the board name be cut off with an ellipsis. The controls SHALL NOT overlap.

#### Scenario: Tablet
- **WHEN** the board is shown at 834 px
- **THEN** the search field, "Labels", refresh and the board menu show side by side without overlapping

#### Scenario: Name cut off last
- **WHEN** the header is so narrow that the board name is cut off with an ellipsis
- **THEN** the search field is 140 px wide, and no controls overlap

### Requirement: Compact filter controls
With compact controls, once the board has loaded, the app bar on a phone, and the page header otherwise, SHALL show a "Search cards" button and a "Filter by label" button before the board menu. The filter button's name SHALL add "1 label selected" or "{n} labels selected" and it SHALL show the count when labels are selected.

#### Scenario: Nothing selected
- **WHEN** the board is shown on a phone without a filter
- **THEN** the app bar has the buttons "Search cards", "Filter by label" and "Board actions"

#### Scenario: Two labels selected
- **WHEN** `api` and `bug` are selected with compact controls
- **THEN** the filter button is named "Filter by label, 2 labels selected" and shows 2

### Requirement: Compact search field
With compact controls, the "Search cards" button SHALL open a search field below the app bar or page header with focus. Pressing it again SHALL close the field and clear the text. The field's X "Clear search" SHALL always show, SHALL clear the text and SHALL NOT close the field. Selected labels SHALL stay in both cases. A board shown with a search text SHALL start with the field open.

#### Scenario: X on an empty field
- **WHEN** the open field is empty and the user presses "Clear search"
- **THEN** the field stays open

#### Scenario: Closing
- **WHEN** the field contains "token", `api` is selected, and the user presses the "Search cards" button
- **THEN** the field closes, the text no longer filters, and `api` still filters

#### Scenario: Shrinking a wide window
- **WHEN** the user types "token" at 1440 px, clears it, and the window then shrinks until the compact controls show
- **THEN** the search field is closed

#### Scenario: Starting with a text
- **WHEN** the board opens with compact controls and the search text "token"
- **THEN** the field is open and contains "token"

### Requirement: Label list in a popover
With wide controls, "Labels" SHALL open a popover "Filter by label" with a "Find a label" field, the user's labels as checkboxes in the loaded order, the text "Shows cards with any selected label" and "Clear". "Find a label" SHALL work as in `web-labels` *Picker search*, including its no-match text, and SHALL be empty each time the popover opens. "Clear" SHALL unselect all labels and keep the popover open.

#### Scenario: Select a label
- **WHEN** the user opens the popover and checks `api`
- **THEN** the board filters at once and the popover stays open

#### Scenario: Find a label
- **WHEN** the user types "zzz" into "Find a label" and no label contains it
- **THEN** "No labels match “zzz”." shows

#### Scenario: Clear
- **WHEN** `api` and `bug` are selected, the search text is "token", and the user presses "Clear" in the popover
- **THEN** no label is selected, "token" still filters, and the popover stays open

### Requirement: Label list in a sheet
With compact controls, "Filter by label" SHALL open a bottom sheet with that title, the text "Any selected label", the user's labels as checkboxes, "Clear" and "Show {n} cards", where {n} is the number of matching cards, or of all cards without a filter. Choices SHALL apply at once. "Show {n} cards" SHALL only close the sheet. "Clear" SHALL unselect all labels and keep the sheet open.

#### Scenario: Count on the button
- **WHEN** the user checks a label that matches exactly one card
- **THEN** the button reads "Show 1 card" and the board behind shows that card

#### Scenario: No match
- **WHEN** the selected labels match no card
- **THEN** the button reads "Show 0 cards" and still closes the sheet

#### Scenario: Nothing selected
- **WHEN** the board has 12 cards, no filter is active, and the user opens the sheet
- **THEN** the button reads "Show 12 cards"

#### Scenario: Escape
- **WHEN** the user checks `api` and closes the sheet with Escape
- **THEN** `api` stays selected

### Requirement: Label list loading and failure
The label list SHALL load with the board and again with a refresh, also when it was loaded before. A list loaded before SHALL show at once meanwhile. While the first load runs, the open list SHALL show skeleton rows. When it fails, the open list SHALL show "Couldn't load your labels" with "Try again", which loads again. While this failure shows, the popover SHALL NOT show "Find a label". When a later load fails, the earlier list SHALL stay and no message SHALL show.

#### Scenario: Still loading
- **WHEN** the user opens the label list before the labels have loaded
- **THEN** skeleton rows show until the load finishes

#### Scenario: First load failed
- **WHEN** loading the labels failed and the user opens the label list
- **THEN** "Couldn't load your labels" and "Try again" show

#### Scenario: Reload failed
- **WHEN** labels are loaded, the user refreshes and only the label load fails
- **THEN** the earlier labels stay in the list and no error shows

#### Scenario: Loaded before on another page
- **WHEN** the label list was loaded on the Labels page, another device then created `bug`, and the user opens a board
- **THEN** the earlier labels show at once, and `bug` shows once the list has loaded again

#### Scenario: Nothing to search after a failure
- **WHEN** the first load of the labels failed and the user opens the popover
- **THEN** "Find a label" doesn't show, and it shows after "Try again" has loaded the labels

### Requirement: No labels
When the label list loaded and the user has no labels, the label filter button SHALL NOT show at any size. While the list loads or after a failed first load, the button SHALL show.

#### Scenario: User without labels
- **WHEN** the labels load successfully and the list is empty
- **THEN** no label filter button shows and the search stays available

#### Scenario: Loading
- **WHEN** the board has loaded and the labels are still loading
- **THEN** the label filter button shows

### Requirement: Selected label was deleted
After a successful load of the label list, selected labels that are not in it SHALL leave the filter. A failed or unfinished load SHALL NOT change the filter.

#### Scenario: Deleted on another device
- **WHEN** `api` and `bug` are selected, another device deleted `bug`, and the user refreshes
- **THEN** only `api` is selected

#### Scenario: List not loaded yet
- **WHEN** the board opens with a selected label and the label list is still loading
- **THEN** the cards are filtered by that label right away

### Requirement: Result bar
While a filter is active, a bar SHALL show "{n} of {total} cards match", "{total}" being all cards of the board. Without a match it SHALL show "No cards match your search" with wide controls when a search text is set, and "No cards match" otherwise. Changes of this text SHALL be announced to screen readers. Without a filter, the bar SHALL NOT show.

#### Scenario: One match
- **WHEN** one of 12 cards matches
- **THEN** the bar reads "1 of 12 cards match"

#### Scenario: No match for a text with wide controls
- **WHEN** the text "websocket" matches no card at 1440 px
- **THEN** the bar reads "No cards match your search"

#### Scenario: No match for labels with wide controls
- **WHEN** only labels are selected and no card matches at 1440 px
- **THEN** the bar reads "No cards match"

#### Scenario: No match with compact controls
- **WHEN** the text "websocket" matches no card with compact controls
- **THEN** the bar reads "No cards match"

### Requirement: Active filters
The selected labels SHALL show as chips sorted as in shared `api-conventions` *Label list order*, in a row that scrolls sideways when it is too long. With wide controls, the chips SHALL be in the result bar after the search text in quotes (“token”), without a remove button. With compact controls, they SHALL be above the result bar, each with a button "Remove “{name}” from the filter".

#### Scenario: Chips with wide controls
- **WHEN** the text is "token" and `web` and `api` are selected at 1440 px
- **THEN** the bar shows “token”, then the chips `api` and `web`

#### Scenario: Remove a chip with compact controls
- **WHEN** `api` and `web` are selected with compact controls and the user presses "Remove “api” from the filter"
- **THEN** only `web` is selected

### Requirement: Clear filters
"Clear filters" in the result bar SHALL clear the search text and all selected labels. With compact controls, an open search field SHALL stay open.

#### Scenario: Clear with compact controls
- **WHEN** the text is "token", `api` is selected, the search field of the compact controls is open, and the user presses "Clear filters"
- **THEN** all cards show, the bar is gone, and the empty search field is still open

### Requirement: Columns while filtered
While a filter is active, every column SHALL stay visible with only its matching cards and the count "{matching}/{total}". A column without matching cards SHALL show "No matching cards", also when it has no cards at all, unless its quick add form is open. The card count in the header and the numbers in the delete column dialog SHALL still count all cards.

#### Scenario: Some match
- **WHEN** one of the four cards in "To do" matches
- **THEN** "To do" shows that card and the count "1/4"

#### Scenario: Empty column
- **WHEN** "Done" has no cards and a filter is active
- **THEN** "Done" shows "0/0" and "No matching cards"

#### Scenario: No match with an open quick add
- **WHEN** the quick add in "To do" contains "Write docs" and the filter matches no card of "To do"
- **THEN** "To do" shows the form without "No matching cards"

#### Scenario: Delete a filtered column
- **WHEN** one of the four cards in "To do" matches and the user chooses "Delete column" on it
- **THEN** the dialog says that its 4 cards will be deleted too

### Requirement: Adding while filtered
While a filter is active, "Add card" and "Add column" SHALL NOT show. A quick add or add column form that is already open SHALL stay open and usable until it is closed. A card added this way SHALL show only when it matches the filter.

#### Scenario: Buttons hidden
- **WHEN** the user types "token"
- **THEN** no column shows "Add card" and "Add column" is gone

#### Scenario: Open quick add
- **WHEN** the quick add in "To do" contains "Write docs", the user filters by "token" and then adds the card
- **THEN** the card is created, it doesn't show, "To do" counts it in its total, and the form is still open and empty

### Requirement: Board without columns while filtered
A board without columns SHALL show its empty state with "Add column" from `web-board-view` *Board without columns*, also while a filter is active.

#### Scenario: Last column deleted while filtered
- **WHEN** a filter is active and the user deletes the only column
- **THEN** "This board has no columns" shows with "Add column"

### Requirement: Filter lifetime
The board view SHALL start with the filter the app gives it and SHALL report every change of the text or the labels to the app, so the app can keep it in the page's address. A different filter given later SHALL replace the current one. The exception is in *Filter handed back by the app*. Without a given filter, the board SHALL start unfiltered.

#### Scenario: Started with a filter
- **WHEN** the app opens the board with the text "token" and the label `api`
- **THEN** the board shows that text, that label and only the matching cards

#### Scenario: Reported changes
- **WHEN** the user types "to" and checks `api`
- **THEN** the app is told "t", then "to", then "to" with `api`

#### Scenario: Opened again without a filter
- **WHEN** the user filtered the board and the app then gives it an empty filter
- **THEN** the board shows all cards

### Requirement: Filter handed back by the app
A filter that the board view reported itself and that the app hands back late, after a newer change, SHALL NOT change the filter. The app SHALL give a reported filter back unchanged, including spaces in the text and the order of the labels. It MAY skip values that a newer one has replaced, but SHALL give back the newest.

#### Scenario: App hands a change back late
- **WHEN** the user has typed "tok" and the app then gives back the earlier reported text "t"
- **THEN** the field still contains "tok" and the cards are filtered by "tok"

#### Scenario: The newest text equals an older one
- **WHEN** the user types "t", "to" and deletes back to "t", and the app then gives back "t", "to" and "t" in this order
- **THEN** the field contains "t" and the cards are filtered by "t" the whole time
