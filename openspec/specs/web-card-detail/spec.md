# web-card-detail Specification

## Purpose
Lets a user view, edit and delete one card on web, in a side panel on tablet and desktop or full screen on a phone, with unsaved changes protected. Field rules come from shared `domain-card` and `text-length`.

## Requirements

### Requirement: Presentation per size
The card detail SHALL show as a side panel beside the board on tablet and desktop widths and SHALL cover the whole screen on phone widths, as on the Figma Card detail page. On tablet and desktop the header SHALL show the display ID and "in {column}". On a phone the app bar SHALL show the display ID and the body SHALL start with "{column} · {board}".

#### Scenario: Desktop header
- **WHEN** card 109 of board `CRD` in column "In progress" is open at a width of 1440
- **THEN** a side panel shows "CRD-109" and "in In progress" next to a close button

#### Scenario: Phone layout
- **WHEN** the same card is open at a width of 390 in the board "Cardigan v1"
- **THEN** the card detail covers the screen, the app bar shows "CRD-109", and the body starts with "In progress · Cardigan v1"

### Requirement: Loading the card
On open, the card detail SHALL load the card by its identifier. While it loads, the title, labels and description fields SHALL show as skeletons, and "Save", "Delete" and the Labels field SHALL NOT show. The same holds after a load failure.

#### Scenario: Loading
- **WHEN** the card detail opens and the card has not loaded yet
- **THEN** skeleton fields show and no "Save" or "Delete" button and no Labels field show

### Requirement: Leaving before the card loaded
While the card loads or after loading failed, the close button, Escape, "Cancel" and a leave request from the host SHALL leave at once without asking.

#### Scenario: Close while loading
- **WHEN** the card is still loading and the user presses "Close card"
- **THEN** the card detail closes

### Requirement: Load error
When loading fails for any reason other than the card not existing, the card detail SHALL show "Couldn’t load this card", "Check your connection and try again." and a "Try again" button that loads the card again.

#### Scenario: Retry after a failed load
- **WHEN** loading fails without a response and the user presses "Try again" and the second load succeeds
- **THEN** the card's fields show

### Requirement: Card no longer exists
When loading or saving reports that the card does not exist, the card detail SHALL close and a toast SHALL show "This card no longer exists.". The host SHALL be told so it can refresh the board.

#### Scenario: Card gone on open
- **WHEN** the card detail opens and loading reports that the card does not exist
- **THEN** the card detail closes, "This card no longer exists." shows and "Couldn’t load this card" does not show

#### Scenario: Card deleted elsewhere before save
- **WHEN** the user saves changes and the save reports that the card does not exist
- **THEN** the card detail closes and "This card no longer exists." shows

### Requirement: Card fields
The loaded card SHALL show an editable "Title" field, the Labels field, an editable "Description" field with the hint "Plain text", and the lines "Created {time}" and "Updated {time}". The description SHALL be shown and edited as plain text; markup SHALL NOT be rendered.

#### Scenario: Markup in the description
- **WHEN** a card's description is `**bold**`
- **THEN** the Description field contains the literal text `**bold**`

### Requirement: Timestamps
Created and updated times SHALL be shown in the device's time zone as `MMM d, yyyy, HH:mm` with a 24-hour clock. When the date is the current day, the date part SHALL read "today"; when it is the previous day, "yesterday". Every other day, future days included, SHALL use the full date. Months SHALL be abbreviated as Jan to Dec.

#### Scenario: Older date
- **WHEN** a card was created on 12 Oct 2026 at 14:03 local time and today is 30 Nov 2026
- **THEN** the card detail shows "Created Oct 12, 2026, 14:03"

#### Scenario: Today and yesterday
- **WHEN** a card was created yesterday at 09:15 and updated today at 11:20 local time
- **THEN** the card detail shows "Created yesterday, 09:15" and "Updated today, 11:20"

#### Scenario: Future day
- **WHEN** a card was updated on 2 Dec 2026 at 08:00 local time and today is 30 Nov 2026
- **THEN** the card detail shows "Updated Dec 2, 2026, 08:00"

### Requirement: Edit draft
Title, description and labels SHALL form one draft that starts as the loaded card. The draft SHALL have unsaved changes when its normalized title, normalized description or set of label identifiers differs from the loaded card. The Save button SHALL read "Save changes" while the draft has unsaved changes and "Save" otherwise.

#### Scenario: Typing marks changes
- **WHEN** the user adds a word to the description
- **THEN** the button reads "Save changes"

#### Scenario: Changing back
- **WHEN** the user adds a word to the title and then deletes it again
- **THEN** the button reads "Save"

#### Scenario: Trailing spaces only
- **WHEN** the user adds two spaces at the end of the title
- **THEN** the button reads "Save"

### Requirement: Label field slot
The card detail SHALL render the Labels field supplied by the host, giving it the draft's labels (identifier, name, color) sorted as in shared `domain-card`. A label set the field hands back SHALL replace the draft's labels and SHALL count toward unsaved changes, including a label removed because it no longer exists. Labels SHALL be saved only with "Save".

#### Scenario: Toggle a label
- **WHEN** the Labels field hands back the labels `api`, `mobile` and `web` for a card that had `api` and `mobile`
- **THEN** the draft holds the three labels and the button reads "Save changes"

#### Scenario: Cancel reverts labels
- **WHEN** the user adds the label `web`, presses "Cancel" and chooses "Discard"
- **THEN** the card is not changed

### Requirement: Title validation
The title SHALL be checked as a single-line text of 1 to 200 per shared `domain-card` and `text-length`. Messages: "Enter a title." (empty after normalization), "Use at most 200 characters." (over 200), "Use a single line without control characters." (line breaks or control characters, including pasted line breaks). Enter in the title field SHALL NOT save or insert a line break.

#### Scenario: Empty title
- **WHEN** the user clears the title and presses "Save changes"
- **THEN** "Enter a title." shows under the title and no request is sent

#### Scenario: Pasted line break
- **WHEN** the user pastes "Fix\nlogin" into the title and presses "Save changes"
- **THEN** "Use a single line without control characters." shows under the title

#### Scenario: Enter in the title
- **WHEN** the title field has focus and the user presses Enter
- **THEN** nothing is saved and the title has no line break

### Requirement: Description validation
The description SHALL be checked as a multi-line text of 0 to 10,000 per shared `domain-card` and `text-length`. Messages: "Use at most 10,000 characters." (over 10,000) and "Remove control characters." (control characters other than tab and line breaks, or unpaired surrogates). Line breaks and tabs SHALL be allowed.

#### Scenario: Description too long
- **WHEN** the description has a normalized length of 10,001 and the user presses "Save changes"
- **THEN** "Use at most 10,000 characters." shows under the description

#### Scenario: Line breaks allowed
- **WHEN** the description has three paragraphs separated by blank lines
- **THEN** no error shows and the card can be saved

### Requirement: When validation errors show
Field errors SHALL show only after the first press of Save in this card detail and SHALL then update while the user types. While any field error shows, the Save button SHALL be disabled.

#### Scenario: Error clears while typing
- **WHEN** "Enter a title." shows and the user types "Fix login"
- **THEN** the error disappears and Save is enabled again

#### Scenario: No error before Save
- **WHEN** the user clears the title without pressing Save
- **THEN** no error shows

### Requirement: Saving
Save with unsaved changes and no field errors SHALL send the normalized title, the normalized description and the set of label identifiers in one update. While it saves, the button SHALL read "Saving…" with a spinner and the fields, "Delete", "Cancel" and the close button SHALL be disabled. On success the card detail SHALL close and the host SHALL be told the card changed.

#### Scenario: Save succeeds
- **WHEN** the user changes the title to "Fix login" and presses "Save changes" and the update succeeds
- **THEN** the card detail closes and the host gets the updated card

#### Scenario: Save without changes
- **WHEN** the draft has no unsaved changes and the user presses "Save"
- **THEN** no request is sent and the card detail closes

### Requirement: Save failure
When saving fails for any reason other than the card not existing or field errors from the server, a toast SHALL show "Couldn’t save {displayId}. Check your connection and try again.", the draft SHALL be kept and the form SHALL be enabled again.

#### Scenario: Network failure
- **WHEN** saving card `CRD-109` fails without a response
- **THEN** "Couldn’t save CRD-109. Check your connection and try again." shows, the card detail stays open and the changed text is still in the fields

### Requirement: Field errors from the server
Field errors the server returns on save SHALL show under their fields with the client-side messages, using the server's maximum when it gives one. A server error SHALL clear on the next change to that field. When any returned code is unknown, the save failed toast SHALL also show.

#### Scenario: Server rejects the title
- **WHEN** a save returns `TOO_LONG` for the title with a maximum of 200
- **THEN** "Use at most 200 characters." shows under the title and Save is disabled

#### Scenario: Server error clears on edit
- **WHEN** a server error shows under the title and the user types in the title
- **THEN** the server error disappears and the client check decides

#### Scenario: Unknown code
- **WHEN** a save returns a field error with a code the web app doesn't know
- **THEN** "Couldn’t save CRD-109. Check your connection and try again." shows

### Requirement: No double submit
While a save runs, Save, the fields and the Labels field SHALL be disabled. While a delete runs, "Delete card" SHALL be disabled.

#### Scenario: Second click on Save
- **WHEN** a save is running and the user clicks Save again
- **THEN** no second update is sent

### Requirement: Discarding unsaved changes
While the draft has unsaved changes and nothing is saving or deleting, the close button, Escape, "Cancel", a click outside the side panel and a leave request from the host SHALL first ask "Discard changes?" with "Your changes to {displayId} haven’t been saved.", "Keep editing" and "Discard". "Discard" SHALL drop the draft and leave; "Keep editing" and Escape on the dialog SHALL keep the card detail open with the draft. Without unsaved changes these actions SHALL leave without asking.

#### Scenario: Close with changes
- **WHEN** the description was changed and the user presses "Close card"
- **THEN** "Discard changes?" shows with "Your changes to CRD-109 haven’t been saved."

#### Scenario: Keep editing
- **WHEN** the dialog shows and the user chooses "Keep editing"
- **THEN** the dialog closes and the changed description is still in the field

#### Scenario: Host asks to open another card
- **WHEN** the draft has changes and the host asks the card detail whether it may leave to open another card, and the user chooses "Discard"
- **THEN** the host is told it may leave

#### Scenario: Close without changes
- **WHEN** the draft has no unsaved changes and the user presses Escape
- **THEN** the card detail closes without asking

### Requirement: Toasts are not outside clicks
A pointer down on a toast, including its close button, SHALL NOT count as a click outside the side panel.

#### Scenario: Closing a toast with changes
- **WHEN** the draft has unsaved changes, a toast shows, and the user closes the toast with its close button
- **THEN** no dialog shows, the card detail stays open, and the draft is kept

### Requirement: Leaving while busy
While a save or delete runs, the close button, Escape, "Cancel" and a click outside the side panel SHALL do nothing, and a leave request from the host SHALL be refused without asking.

#### Scenario: Escape while saving
- **WHEN** a save with changes is running and the user presses Escape
- **THEN** no dialog shows and the card detail stays open

### Requirement: Browser leave prompt
While the draft has unsaved changes, reloading or closing the browser tab SHALL trigger the browser's native leave prompt. Without unsaved changes it SHALL NOT.

#### Scenario: Reload with changes
- **WHEN** the title was changed and the user reloads the page
- **THEN** the browser asks whether to leave the page

### Requirement: Leaving for the Labels page
Leaving the card detail from the Labels field to manage labels SHALL drop the draft without asking "Discard changes?".

#### Scenario: Manage labels with changes
- **WHEN** the title was changed and the user chooses "Manage labels" in the Labels field
- **THEN** the card detail closes without the "Discard changes?" dialog

### Requirement: Deleting a card
"Delete" SHALL ask "Delete card {displayId}?" with "“{title}” will be deleted. This can’t be undone.", "Cancel" and "Delete card", quoting the saved title. While deleting, "Delete card" SHALL show a spinner and the dialog SHALL NOT close by Escape, a click outside or "Cancel". On success, or when the card no longer exists, the card detail SHALL close without a toast and the host SHALL be told the card was deleted.

#### Scenario: Delete succeeds
- **WHEN** the user presses "Delete", then "Delete card", and the delete succeeds
- **THEN** the card detail closes, no toast shows, and the host is told the card was deleted

#### Scenario: Unsaved title change
- **WHEN** the saved title is "Fix login", the user changed it to "Fix logout" without saving, and presses "Delete"
- **THEN** the dialog says "“Fix login” will be deleted. This can’t be undone."

#### Scenario: Already deleted
- **WHEN** the delete reports that the card does not exist
- **THEN** the card detail closes without a toast

### Requirement: Delete failure
When deleting fails for any other reason, the dialog SHALL stay open, "Delete card" SHALL be enabled again and a toast SHALL show "Couldn’t delete {displayId}. Check your connection and try again.".

#### Scenario: Network failure on delete
- **WHEN** deleting `CRD-109` fails without a response
- **THEN** the dialog stays open and "Couldn’t delete CRD-109. Check your connection and try again." shows

### Requirement: Accessible names
The close button SHALL be named "Close card", the delete button "Delete card {displayId}", and the fields "Title" and "Description".

#### Scenario: Delete button name
- **WHEN** card `CRD-109` is open
- **THEN** a button named "Delete card CRD-109" is present
