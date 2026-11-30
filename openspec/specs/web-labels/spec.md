# web-labels Specification

## Purpose
Defines the web-only behavior of label management and the label picker: the Labels page and its states, the New, Edit and Delete label dialogs, and the Labels field that card detail embeds. Shared rules come from `domain-label`, `domain-card`, `text-length`, `api-errors` and `api-conventions`.

## Requirements

### Requirement: Labels page layout per size
When the viewport is not a phone, the Labels page SHALL show a header with the title "Labels", the label count and a "New label" button. On a phone it SHALL show an app bar with a Back button, the title "Labels" and a "+" (New label) button. On every size, the intro "Labels are shared across all your boards." SHALL show above the list. There SHALL be no refresh control.

#### Scenario: Desktop
- **WHEN** the Labels page loads 7 labels in a 1440 px wide viewport
- **THEN** the header shows "Labels", "7 labels" and "New label", followed by the intro and 7 label rows

#### Scenario: Phone
- **WHEN** the Labels page loads on a phone
- **THEN** the app bar shows "Back", "Labels" and "New label", and no refresh control shows

#### Scenario: Back on phone
- **WHEN** the user selects Back on a phone
- **THEN** the page asks the app to go back

### Requirement: Label rows
Each label SHALL show as a row with its color dot, its name, an Edit button and a Delete button. Rows SHALL show in the order the backend returns them (`api-conventions` › *Label list order*). Edit SHALL open the Edit label dialog and Delete the Delete label dialog for that label.

#### Scenario: Server order kept
- **WHEN** the backend returns `api`, `Bug`, `frontend`
- **THEN** the rows show `api`, `Bug`, `frontend` in that order

#### Scenario: Edit from a row
- **WHEN** the user selects Edit on the row `bug`
- **THEN** the Edit label dialog opens with the name "bug" and its color selected

### Requirement: Label count
Once labels have loaded and at least one exists, the header SHALL show "1 label" or "{n} labels", with `en-US` digit grouping. While loading, in the empty state and in the load error state, no count SHALL show.

#### Scenario: One label
- **WHEN** the user has exactly one label
- **THEN** the header shows "1 label"

#### Scenario: No count while loading
- **WHEN** the first load is running
- **THEN** the header shows "Labels" without a count

### Requirement: Labels page loading state
While the first load of the labels runs, the Labels page SHALL show skeleton rows in place of label rows. The New label button SHALL stay available.

#### Scenario: First load
- **WHEN** the Labels page opens and the load is running
- **THEN** skeleton rows show and "New label" can be selected

### Requirement: Labels page empty state
When the labels have loaded and there are none, the Labels page SHALL show the title "No labels yet", the text "Labels work across all your boards. Create one, then add it to cards from the card detail." and a "New label" button that opens the New label dialog.

#### Scenario: No labels
- **WHEN** the load returns no labels
- **THEN** "No labels yet", its text and a "New label" button show

### Requirement: Labels page load error state
When the first load fails, the Labels page SHALL show "Couldn’t load your labels" with the text "Check your connection and try again." and a "Try again" button. Try again SHALL load the labels again and show the loading state while it runs.

#### Scenario: Load fails
- **WHEN** the first load fails without a response
- **THEN** "Couldn’t load your labels", "Check your connection and try again." and "Try again" show

#### Scenario: Try again
- **WHEN** the user selects Try again and the load succeeds
- **THEN** the loading state shows, then the labels

### Requirement: Label dialog content
The New label and Edit label dialogs SHALL have a Name field, a Color field with the 20 palette swatches in palette order and the selected color's name below them, and a Preview that shows the name as a label chip and as a label. The New label dialog SHALL have the title "New label", the buttons "Cancel" and "Create label", Red selected and the Name field focused. The Edit label dialog SHALL have the title "Edit label", the buttons "Cancel" and "Save", and the label's current name and color.

#### Scenario: New label defaults
- **WHEN** the user opens the New label dialog
- **THEN** the Name field is empty and focused, Red is selected and "Red" shows below the swatches

#### Scenario: Preview follows input
- **WHEN** the user types "backend" and selects Violet
- **THEN** the preview shows "backend" with the violet color and "Violet" shows below the swatches

### Requirement: Label name checks
The name SHALL be normalized and counted as in `text-length` before it is checked or sent. An empty name SHALL show "Enter a name.". A name longer than 30 code points SHALL show "Use at most 30 characters.". A name with a control character SHALL show "Use a single line without control characters.". Nothing SHALL be sent while a name error applies.

#### Scenario: Whitespace only
- **WHEN** the user submits a name of only spaces
- **THEN** "Enter a name." shows and nothing is sent

#### Scenario: Limit reached after trimming
- **WHEN** the user submits 30 letters surrounded by spaces
- **THEN** no name error shows and the trimmed name is sent

#### Scenario: Too long
- **WHEN** the user submits a name of 31 code points
- **THEN** "Use at most 30 characters." shows and nothing is sent

#### Scenario: Pasted tab
- **WHEN** the user submits "bug\tfix" as the name
- **THEN** "Use a single line without control characters." shows and nothing is sent

### Requirement: Label validation timing
In the New label and Edit label dialogs, field errors SHALL first show when the user submits. After that, they SHALL update while the user types, including the local name clash check. A server field error SHALL disappear as soon as the name changes. The primary button SHALL be disabled while a field error shows and while a save runs, and enabled otherwise.

#### Scenario: Typing before the first submit
- **WHEN** the user clears the name before ever submitting
- **THEN** no error shows and "Create label" stays enabled

#### Scenario: Fixing an error
- **WHEN** "Enter a name." shows and the user types a letter
- **THEN** the error disappears and "Create label" becomes enabled

#### Scenario: Clash appears while typing
- **WHEN** the label `Bug` is loaded, the user submitted once, and then types "bug"
- **THEN** "You already have a label named “bug”." shows without another submit and "Create label" is disabled

#### Scenario: Server error cleared by typing
- **WHEN** "You already have a label named “infra”." shows after a 409 and the user types another letter
- **THEN** the message disappears unless the new name clashes locally

### Requirement: Local label name clash
On submit, the normalized name SHALL be compared with the names of the labels as last loaded, after full Unicode case folding. In the Edit label dialog, the label being edited SHALL be left out. If one matches, the Name field SHALL show "You already have a label named “{name}”." with the normalized entered name, and nothing SHALL be sent.

#### Scenario: Different case
- **WHEN** the label `Bug` is loaded and the user submits a new label named "bug"
- **THEN** "You already have a label named “bug”." shows and nothing is sent

#### Scenario: Case folding beyond lowercase
- **WHEN** the label `Straße` is loaded and the user submits a new label named "STRASSE"
- **THEN** "You already have a label named “STRASSE”." shows and nothing is sent

#### Scenario: Normalized name in the message
- **WHEN** the label `Café` is loaded and the user submits "  café "
- **THEN** "You already have a label named “café”." shows and nothing is sent

#### Scenario: Own name in another case
- **WHEN** the user edits the label `bug` and saves the name "Bug"
- **THEN** no clash shows and the update is sent

### Requirement: Local label name clash without current labels
While the labels haven't loaded (loading or load error), the local name comparison SHALL be skipped and the server decides.

#### Scenario: Labels not loaded yet
- **WHEN** the first load is still running and the user submits a new label named "bug"
- **THEN** the create request is sent

### Requirement: Server label name clash
A server 409 with `name`/`ALREADY_USED` SHALL show "You already have a label named “{name}”." under the Name field with the normalized name that was sent, keep the dialog open, and reload the labels in the background.

#### Scenario: Server reports the clash
- **WHEN** the create request for "infra" fails with 409 and `name`/`ALREADY_USED`
- **THEN** "You already have a label named “infra”." shows under the Name field, the dialog stays open and the labels reload

#### Scenario: Server clash quotes the normalized name
- **WHEN** the create request for "  infra " fails with 409 and `name`/`ALREADY_USED`
- **THEN** "You already have a label named “infra”." shows

### Requirement: Label server field errors
Other server field errors for `name` SHALL show under the Name field with the copy of *Label name checks*. An unknown `name` error code SHALL show "Use a single line without control characters.".

#### Scenario: Server length error
- **WHEN** the create request fails with 400 and `name`/`TOO_LONG` with `max` 30
- **THEN** "Use at most 30 characters." shows under the Name field and the dialog stays open

#### Scenario: Unknown name code
- **WHEN** the create request fails with 400 and `name`/`NEW_CODE`
- **THEN** "Use a single line without control characters." shows under the Name field and the dialog stays open

### Requirement: Label requests send the normalized name once
Create and update requests SHALL send the name normalized as in `text-length`, not the raw input. While a create, update or delete request runs, no second request for the same dialog SHALL be sent, however often the primary button is activated.

#### Scenario: Trimmed name sent
- **WHEN** the user submits "  backend " in the New label dialog
- **THEN** the create request has the name "backend"

#### Scenario: Double submit
- **WHEN** the user activates "Create label" twice in quick succession
- **THEN** exactly one create request is sent

### Requirement: Session end during a label request
When a label request fails because the session ended, the dialog or picker SHALL show no toast and no field error and stay as it is while the app goes to log in.

#### Scenario: Session ends while creating
- **WHEN** the create request fails because the session ended
- **THEN** no toast and no field error show

### Requirement: Create label result
When the create request succeeds, the dialog SHALL close and the new label SHALL show in the list at the position of its case-folded name, without reloading the list. No toast SHALL show. Labels SHALL show the name as entered after normalization. Case folding SHALL only be used to compare, order and search names, never to change the name that is sent or shown.

#### Scenario: Created
- **WHEN** the labels `api` and `web` are loaded and "backend" is created
- **THEN** the dialog closes and the rows show `api`, `backend`, `web`

#### Scenario: Name keeps its case
- **WHEN** "Straße" is created
- **THEN** the create request has the name "Straße" and the row shows `Straße`

### Requirement: Edit label result
When the update request succeeds, the dialog SHALL close and the row SHALL show the returned name and color at the position of its case-folded name, without reloading the list. Saving when the normalized name and the color equal the label's current values SHALL close the dialog without a request. A 404 SHALL close the dialog, show the toast "“{name}” no longer exists." with the label's previous name, and reload the labels.

#### Scenario: Renamed
- **WHEN** the labels `api`, `bug` and `web` are loaded and `bug` is renamed to "zeta"
- **THEN** the dialog closes and the rows show `api`, `web`, `zeta`

#### Scenario: Unchanged
- **WHEN** the user opens Edit for `bug` and selects Save without changes
- **THEN** the dialog closes and no request is sent

#### Scenario: Only spaces added
- **WHEN** the user changes the name of `bug` to "bug " and selects Save
- **THEN** the dialog closes and no request is sent

#### Scenario: Label deleted elsewhere
- **WHEN** saving `bug` fails with 404
- **THEN** the dialog closes, the toast "“bug” no longer exists." shows and the labels reload

### Requirement: Delete label dialog
The Delete label dialog SHALL have the title "Delete label “{name}”?", the text "It will be removed from every card that uses it, on all boards. This can’t be undone." and the buttons "Cancel" and "Delete label". When the delete succeeds or fails with 404, the dialog SHALL close and the row SHALL disappear without reloading the list. No toast SHALL show.

#### Scenario: Deleted
- **WHEN** the user confirms deleting `bug`
- **THEN** the dialog closes and the row `bug` disappears

#### Scenario: Already deleted
- **WHEN** deleting `bug` fails with 404
- **THEN** the dialog closes and the row `bug` disappears

### Requirement: Saving in label dialogs
While a create, update or delete request runs, the dialog's primary button SHALL show its loading state, its fields and Cancel SHALL be disabled, and Escape or a click outside SHALL NOT close the dialog. The request SHALL NOT be repeated automatically.

#### Scenario: Escape while creating
- **WHEN** the create request is running and the user presses Escape
- **THEN** the dialog stays open and the request continues

#### Scenario: No automatic repeat
- **WHEN** the create request fails without a response
- **THEN** it was sent exactly once

### Requirement: Label dialog failures
When a create, update or delete request fails without a response, with a 5xx, or with an error that can't be shown under the Name field, the dialog SHALL stay open with the user's input, and an error toast SHALL show: "Couldn’t create the label.", "Couldn’t save “{name}”." or "Couldn’t delete “{name}”.", each followed by " Check your connection and try again.". `{name}` is the label's name before the change.

#### Scenario: Create fails offline
- **WHEN** the create request fails without a response
- **THEN** the dialog stays open with its input and the toast "Couldn’t create the label. Check your connection and try again." shows

#### Scenario: Error without a field
- **WHEN** the create request fails with 400 and no field error for the name
- **THEN** the dialog stays open and the toast "Couldn’t create the label. Check your connection and try again." shows

#### Scenario: Save fails with 500
- **WHEN** saving `bug` with the new name "defect" fails with 500
- **THEN** the dialog stays open and the toast "Couldn’t save “bug”. Check your connection and try again." shows

#### Scenario: Delete fails with 500
- **WHEN** deleting `bug` fails with 500
- **THEN** the dialog stays open and the toast "Couldn’t delete “bug”. Check your connection and try again." shows

### Requirement: Reload after a failed create
After a create fails without a response, with a 5xx, or with an error that can't be shown under the Name field, the labels SHALL reload in the background, and "Create label" SHALL stay disabled until that reload finishes, whether it succeeds or fails.

#### Scenario: Reload after a failed create
- **WHEN** the create request fails without a response
- **THEN** the labels reload and "Create label" stays disabled until the reload finishes

#### Scenario: Reload after a failed create also fails
- **WHEN** the create request fails without a response and the background reload also fails
- **THEN** "Create label" becomes enabled again and the dialog keeps its input

#### Scenario: Label created despite a lost response
- **WHEN** the create of "infra" reaches the server but its response is lost, and the user submits "infra" again after the reload
- **THEN** "You already have a label named “infra”." shows and nothing is sent

### Requirement: Labels field
The Labels field SHALL show the selected labels as chips sorted as defined in `domain-card` › *Card labels are a set sorted by name*, or "No labels" when none are selected, followed by an "Edit labels" button. Chips SHALL have no remove control. The selected labels SHALL come from the host as id, name and color, and the field SHALL load nothing until the picker opens.

#### Scenario: Chips sorted
- **WHEN** the host passes the labels `frontend`, `Bug` and `api`
- **THEN** the chips show `api`, `Bug`, `frontend` and no labels request is made

#### Scenario: No labels
- **WHEN** the host passes no labels
- **THEN** the field shows "No labels" and "Edit labels"

### Requirement: Labels field disabled
When the host disables the Labels field, "Edit labels" SHALL be disabled and the picker SHALL NOT open. The chips SHALL stay visible.

#### Scenario: Disabled while the card saves
- **WHEN** the host disables the field
- **THEN** "Edit labels" is disabled and the chips still show

### Requirement: Label picker presentation
"Edit labels" SHALL open the label picker. When the viewport is not a phone, the picker SHALL be a popover anchored to the button, with a search field, the label list, and a footer with "Labels are shared across boards" and "Manage labels". On a phone it SHALL be a bottom sheet with the title "Labels", "Manage labels", the search field, the label list and a "Done" button.

#### Scenario: Desktop popover
- **WHEN** the user selects "Edit labels" in a 1440 px wide viewport
- **THEN** a popover opens with "Find a label", the label list and "Manage labels", and no "Done" button

#### Scenario: Phone sheet
- **WHEN** the user selects "Edit labels" on a phone
- **THEN** a bottom sheet opens with "Labels", "Manage labels", "Find a label", the label list and "Done"

### Requirement: Picker toggles change the selection
Each label in the picker SHALL show a checkbox that is checked when the label is selected. Toggling a label SHALL call the host's change handler at once with the new selection, as id, name and color, each label at most once. Closing the picker by "Done", Escape or a click or tap outside SHALL only close it and SHALL NOT change the selection.

#### Scenario: Check a label
- **WHEN** `api` is selected and the user checks `bug`
- **THEN** the host receives `api` and `bug` at once and the chips update while the picker stays open

#### Scenario: Close by Done
- **WHEN** the user checks `bug` on a phone and selects "Done"
- **THEN** the sheet closes and `bug` stays selected

#### Scenario: Close by outside click
- **WHEN** the user unchecks `api` in the popover and clicks outside
- **THEN** the popover closes and `api` stays unselected

### Requirement: Picker loads on every open
Each time the picker opens, it SHALL load the label list. While it loads, the picker SHALL show the labels from the last successful load while the app's query cache still holds them (unused data is dropped after 5 minutes, `createQueryClient`), and skeleton option rows otherwise. The Labels page and the picker SHALL share that last loaded list.

#### Scenario: First open
- **WHEN** no labels were loaded before and the picker opens
- **THEN** skeleton option rows show until the load finishes

#### Scenario: Second open
- **WHEN** the picker opens again after an earlier successful load
- **THEN** the earlier labels show at once and are replaced by the new load when it finishes

#### Scenario: Label created on the Labels page
- **WHEN** the user created `infra` on the Labels page and then opens the picker
- **THEN** `infra` shows in the picker

### Requirement: Picker load failure
When the picker's load fails and no earlier list exists, the picker SHALL show "Couldn't load your labels" (straight apostrophe, unlike the Labels page) with "Try again", which loads again. When the load fails while an earlier list shows, the earlier list SHALL stay and no error SHALL show.

#### Scenario: Fails without an earlier list
- **WHEN** the picker opens for the first time and the load fails
- **THEN** "Couldn't load your labels" and "Try again" show

#### Scenario: Fails with an earlier list
- **WHEN** the picker opens again and the reload fails
- **THEN** the earlier labels stay and no error shows

### Requirement: Gone labels leave the selection
When a picker load succeeds and selected labels are missing from the loaded list, the picker SHALL call the host's change handler with those labels removed. A failed load SHALL NOT change the selection.

#### Scenario: Label deleted elsewhere
- **WHEN** `api` and `old` are selected and the loaded list has no `old`
- **THEN** the host receives only `api`

#### Scenario: Failed load
- **WHEN** `old` is selected and the picker's load fails
- **THEN** the selection is not changed

### Requirement: Picker search
The search field SHALL have the accessible name "Find a label" and show it as placeholder while empty. It SHALL filter the list to labels whose name contains the search text, both normalized as in `text-length` and compared ignoring case. A blank or spaces-only search SHALL show all labels. When no label matches, the picker SHALL show "No labels match “{query}”." with the trimmed query. Labels SHALL show in the loaded list's order.

#### Scenario: Case-insensitive match
- **WHEN** the labels `api`, `Bug` and `debug` are loaded and the user types "BUG"
- **THEN** `Bug` and `debug` show

#### Scenario: Surrounding spaces
- **WHEN** the labels `api` and `Bug` are loaded and the user types "  bug "
- **THEN** only `Bug` shows

#### Scenario: Spaces only
- **WHEN** the user types three spaces
- **THEN** all loaded labels show

#### Scenario: No match
- **WHEN** the user types " zzz " and no label contains it
- **THEN** "No labels match “zzz”." shows

#### Scenario: Decomposed accent
- **WHEN** the label `Café` is loaded and the user types "cafe" followed by a combining acute accent
- **THEN** `Café` shows

### Requirement: Picker without labels
When the load succeeds with no labels, the picker SHALL show "You don’t have any labels yet", the text "Create labels on the Labels page, then come back to add them to this card." and a "Go to Labels" button, without a search field.

#### Scenario: No labels at all
- **WHEN** the picker opens and the load returns no labels
- **THEN** "You don’t have any labels yet", its text and "Go to Labels" show, and no search field shows

### Requirement: Manage labels
"Manage labels" and "Go to Labels" SHALL close the picker and ask the host to open the Labels page. Labels SHALL NOT be created from the picker.

#### Scenario: Manage labels
- **WHEN** the user selects "Manage labels"
- **THEN** the picker closes and the host is asked to open the Labels page

### Requirement: Labels accessible names
Controls without visible text SHALL have these accessible names: "Back" (phone back button), "New label" (phone + button), "Edit “{name}”" and "Delete “{name}”" (row buttons). Each swatch SHALL be named by its color name ("Red") and expose whether it is selected. Each picker row SHALL be named by the label name and expose whether it is checked. Each chip in the Labels field SHALL be named "Label {name}".

#### Scenario: Row buttons
- **WHEN** a screen reader reaches the row buttons of `bug`
- **THEN** they are announced as "Edit “bug”" and "Delete “bug”"

#### Scenario: Selected swatch
- **WHEN** a screen reader reaches the Red swatch in the New label dialog
- **THEN** it is announced as "Red" and selected

#### Scenario: Chip
- **WHEN** a screen reader reaches the chip of `api` in the Labels field
- **THEN** it is announced as "Label api"

### Requirement: Labels sizes without their own frame
Tablet SHALL use the desktop layout of every Labels page state and dialog. On a phone, the loading state SHALL show skeleton rows, and the Edit label dialog SHALL use the phone layout of the New label dialog.

#### Scenario: Tablet loading
- **WHEN** the Labels page loads in an 834 px wide viewport
- **THEN** the desktop loading layout shows

#### Scenario: Phone edit
- **WHEN** the user opens Edit label on a phone
- **THEN** the dialog has full-width buttons as in the phone New label dialog
