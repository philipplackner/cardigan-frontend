# Test plan: web-card-detail-ui

<!-- Written by the tdd-test-designer agent from the change's planning
     artifacts only. Every test states where its expected result comes from.
     A test that asserts something no artifact states is a bug in this plan. -->

Scope: the whole change is test-first (decisions.md › Workflow, D1).

Acceptance level: project.md names the route level (`renderAppAt`), but no
route hosts the card detail in this change (design.md › 12). Acceptance tests
therefore run at the feature level through `renderCardDetail` from
`src/features/cards/testing/renderCardDetail.tsx` (design.md › 11), which
renders `CardDetailRoot` in `AppLayout`'s panel slot with Query, Toast and the
in-memory `CardsDataAccess`, spy callbacks and a `leaveGuardRef`. They use only
that helper, the in-memory fake, `FakeLabelsField`, `sampleCard` /
`samplePlace`, roles, accessible names and visible text.

Conventions for every test below:

- "The card detail closes" means: exactly one of `onClose`, `onSaved`,
  `onDeleted`, `onGone` was called, the named one, and the other three were
  not (design.md › 1, "Exactly one of the four callbacks is called per close").
- "Stays open" means: none of the four callbacks was called.
- The sample card is `CRD-109` in "In progress" of "Cardigan v1" with the labels
  `api` and `mobile` unless a test says otherwise (decisions.md › D3, spec ›
  Label field slot › Toggle a label).
- Texts use the typographic apostrophe (’) and the ellipsis character (…)
  exactly as the artifacts write them.
- Time-based tests run with fake time, time zone `Europe/Berlin` (project.md).
- "Toasts" are found by their visible text (`findByText`), since the
  artifacts don't name the toast's role.

## Coverage

| Spec > Requirement > Scenario | Tests |
|---|---|
| `web-card-detail` > Presentation per size > Desktop header | A01, C40 |
| `web-card-detail` > Presentation per size > Phone layout | A02, C40 |
| `web-card-detail` > Loading the card > Loading | A03, C30 |
| `web-card-detail` > Loading the card (load by identifier; same after a load failure) | A34, A04, C31 |
| `web-card-detail` > Leaving before the card loaded > Close while loading | A48 |
| `web-card-detail` > Leaving before the card loaded (Escape, Cancel, after failure, host leave request) | A48, C34 |
| `web-card-detail` > Load error > Retry after a failed load | A04, C31, C45 |
| `web-card-detail` > Card no longer exists > Card deleted elsewhere before save | A05 |
| `web-card-detail` > Card no longer exists > Card gone on open | A35, C32 |
| `web-card-detail` > Card fields > Markup in the description | A06 |
| `web-card-detail` > Card fields (Title, Labels, Description with hint "Plain text") | A36 |
| `web-card-detail` > Timestamps > Older date | A07, C01, C02 |
| `web-card-detail` > Timestamps > Today and yesterday | A08, C03, C04, C05 |
| `web-card-detail` > Timestamps > Future day | A49, C06 |
| `web-card-detail` > Timestamps (months Jan to Dec) | C43 |
| `web-card-detail` > Edit draft > Typing marks changes | A09, C12 |
| `web-card-detail` > Edit draft > Changing back | A10 |
| `web-card-detail` > Edit draft > Trailing spaces only | A11, C11 |
| `web-card-detail` > Label field slot > Toggle a label | A12, C13, C20 |
| `web-card-detail` > Label field slot > Cancel reverts labels | A13 |
| `web-card-detail` > Label field slot (sorted labels, dropped label counts, saved only with Save) | A37, C08, C09, C13, C45 |
| `web-card-detail` > Title validation > Empty title | A14, C14 |
| `web-card-detail` > Title validation > Pasted line break | A15, C15 |
| `web-card-detail` > Title validation > Enter in the title | A16 |
| `web-card-detail` > Title validation (over 200) | A38, C14, C26 |
| `web-card-detail` > Description validation > Description too long | A17, C16 |
| `web-card-detail` > Description validation > Line breaks allowed | A18, C16 |
| `web-card-detail` > Description validation (control characters, empty allowed) | A39, C16 |
| `web-card-detail` > When validation errors show > Error clears while typing | A19, C22 |
| `web-card-detail` > When validation errors show > No error before Save | A20, C18, C21 |
| `web-card-detail` > Saving > Save succeeds | A21, C17 |
| `web-card-detail` > Saving > Save without changes | A22 |
| `web-card-detail` > Saving (sent update, "Saving…", disabled controls) | A40, A41, C23 |
| `web-card-detail` > Save failure > Network failure | A23, C44 |
| `web-card-detail` > Field errors from the server > Server rejects the title | A51 |
| `web-card-detail` > Field errors from the server > Server error clears on edit | A52, C44 |
| `web-card-detail` > Field errors from the server > Unknown code | A53 |
| `web-card-detail` > Field errors from the server (client messages, server max, client limit fallback) | A42 |
| `web-card-detail` > No double submit > Second click on Save | A41 |
| `web-card-detail` > No double submit ("Delete card" disabled while deleting) | A47 |
| `web-card-detail` > Discarding unsaved changes > Close with changes | A24, C24 |
| `web-card-detail` > Discarding unsaved changes > Keep editing | A25, C24 |
| `web-card-detail` > Discarding unsaved changes > Host asks to open another card | A26 |
| `web-card-detail` > Discarding unsaved changes > Close without changes | A27 |
| `web-card-detail` > Discarding unsaved changes (Escape on the dialog, "Keep editing" on a leave request, outside click) | A43, A44, A45, C35 |
| `web-card-detail` > Toasts are not outside clicks > Closing a toast with changes | A54, C48 |
| `web-card-detail` > Leaving while busy > Escape while saving | A41, C38 |
| `web-card-detail` > Leaving while busy (outside click, leave request while saving or deleting) | C34, C38 |
| `web-card-detail` > Browser leave prompt > Reload with changes | A28 |
| `web-card-detail` > Browser leave prompt (no prompt without changes) | A46, C39 |
| `web-card-detail` > Leaving for the Labels page > Manage labels with changes | A29 |
| `web-card-detail` > Deleting a card > Delete succeeds | A30 |
| `web-card-detail` > Deleting a card > Unsaved title change | A50 |
| `web-card-detail` > Deleting a card > Already deleted | A31 |
| `web-card-detail` > Deleting a card (dialog texts, Cancel/Escape when idle, not dismissable while deleting) | A47, C36, C24 |
| `web-card-detail` > Delete failure > Network failure on delete | A32, C33 |
| `web-card-detail` > Accessible names > Delete button name | A33 |
| `web-card-detail` > Accessible names (Close card, Title, Description) | A36 |
| design.md › 1 Pure helpers (`displayId`) | C07 |
| design.md › 1 Pure helpers (`sortCardLabels`) | C08, C09 |
| design.md › 1 Pure helpers (`hasUnsavedChanges`, `draftFromCard`) | C10, C11, C12, C13 |
| design.md › 1 Pure helpers (`fieldErrors`, `checkCardDescription`) | C14, C15, C16 |
| design.md › 1 Pure helpers (`toCardUpdate`) | C17 |
| design.md › 1 Pure helpers (`formatCardTime`) | C01 – C06, C43 |
| design.md › 1 State, reducer and internal actions, `serverErrors` | C18 – C25, C44, C45 |
| design.md › 2 Move the card title check to core | C26 |
| design.md › 3 Server state (`retry: false` for `notFound`) | C32 |
| design.md › 3 Server state (load on every mount, cache never seeds the draft) | C47 |
| design.md › 4 Leave guard (busy, not loaded, dialogs already open, overlapping calls) | C34, C46 |
| design.md › 5 Close triggers (outside click exceptions, Escape scope, ignored while busy) | C35, C37, C38 |
| design.md › 5 Close triggers (toast viewport is not outside; no listener while `useIsPhoneLayout` is true) | A54, C48, C49 |
| design.md › 6 Browser leave prompt (removed on unmount) | C39 |
| design.md › 7 Phone header (`Panel` `phoneContext`, per-width visibility) | C40, A01, A02 |
| design.md › 7 `Panel` `isCloseDisabled`, both layouts without `phoneContext` | C50, C51 |
| design.md › 8 Focus | C41, C42 |
| design.md › 9 Error mapping (load and delete `invalid`) | C33 |
| design.md › 11 Test doubles (`createInMemoryCardsDataAccess`) | C27, C28, C29 |

## Acceptance tests

### A01: Desktop header shows display ID, column and close button
- Source: specs/web-card-detail/spec.md > Presentation per size > Desktop header; design.md › 8 (header)
- Level: feature (`renderCardDetail`; design.md › 12)
- Arrange: sample card number 109, place `{ boardKey: 'CRD', boardName: 'Cardigan v1', columnName: 'In progress' }`.
- Arrange: inject a stylesheet standing in for the wide layout: `.hidden { display: none }` (design.md › 7, D19; as `AppLayout.test.tsx` does).
- Act: render and wait for the title field.
- Expect: "CRD-109" and "in In progress" are visible; a button named "Close card" is present; "In progress · Cardigan v1" is in the DOM but not visible.
- Must fail when: the header shows the card UUID or `#109` instead of `CRD-109`, the context reads "In progress" without "in ", or the phone line lacks `hidden` and shows on desktop.

### A02: Phone layout shows display ID and body line, hides the inline context
- Source: spec > Presentation per size > Phone layout; design.md › 7, 8
- Level: feature
- Arrange: as A01, but inject the phone stylesheet: `.hidden { display: none } .phone\:hidden { display: none } .phone\:block { display: block }` (in that order, so `phone:block` wins over `hidden`).
- Act: render and wait for the title field.
- Expect: "CRD-109" visible; "In progress · Cardigan v1" visible, inside the card detail, before the "Title" field in document order; "in In progress" not visible.
- Must fail when: `phoneContext` is not passed to `Panel`, is built as "Cardigan v1 · In progress" or with a hyphen, or the inline context lacks `phone:hidden`.

### A03: Loading shows the status skeleton, only Cancel, no Labels field
- Source: spec > Loading the card > Loading; design.md › 8 (Loading), D19 (a)
- Level: feature
- Arrange: `holdNext('loadCard')` before render.
- Act: render.
- Expect: an element with role `status` named "Loading card" with `aria-busy="true"`; no textbox named "Title" or "Description"; no button named "Save" or "Delete card CRD-109"; a "Cancel" button and "Close card" are present; `FakeLabelsField` is not rendered (no "Manage labels").
- Must fail when: the Save/Delete footer or the Labels slot renders before the card has loaded, or empty fields render instead of skeletons.

### A04: Try again loads the card after a failed load
- Source: spec > Load error > Retry after a failed load; design.md › 8 (Load error), 9 (load › other)
- Level: feature
- Arrange: `failNext('loadCard', { kind: 'other' })`.
- Act: render; wait for heading "Couldn’t load this card"; check text "Check your connection and try again." and that "Save", "Delete card CRD-109" and the Labels field are absent while "Cancel" is present (spec > Loading the card: "The same holds after a load failure"); click "Try again".
- Expect: the textbox "Title" shows the sample card's title; the load-error heading is gone; `calls('loadCard')` has length 2; no callback called.
- Must fail when: "Try again" does nothing (no refetch), or the error state stays after a successful second load.

### A05: Card gone on save closes with toast
- Source: spec > Card no longer exists > Card deleted elsewhere before save; design.md › 9 (update › notFound)
- Level: feature
- Arrange: loaded sample card; change the title to "Fix login"; `removeCard(sampleCard.id)` on the fake.
- Act: click "Save changes".
- Expect: the text "This card no longer exists." shows; `onGone` called once with the card ID; `onSaved`, `onClose`, `onDeleted` not called; no "Couldn’t save" text.
- Must fail when: `notFound` on update is treated like `other` (save-failed toast, stays open).

### A06: Description markup stays literal text
- Source: spec > Card fields > Markup in the description; shared `domain-card` › Card description › Markup is kept as text
- Level: feature
- Technique: parameterized over `**bold**` and `<b>x</b>`.
- Arrange: stored card with that description.
- Act: render and wait.
- Expect: the "Description" textbox's value equals the literal string; no `strong` or `b` element in the card detail.
- Must fail when: the description is rendered through a Markdown or HTML renderer.

### A07: Older created date in full format
- Source: spec > Timestamps > Older date
- Level: feature
- Arrange: fake time now 2026-11-30T12:00 Berlin; card `createdAt` 2026-10-12T12:03:00Z (14:03 CEST).
- Act: render and wait.
- Expect: the text "Created Oct 12, 2026, 14:03".
- Must fail when: the time is shown in UTC ("12:03") or 12-hour ("2:03 PM").

### A08: "today" and "yesterday" on both lines
- Source: spec > Timestamps > Today and yesterday
- Level: feature
- Arrange: now 2026-11-30T12:00 Berlin; `createdAt` 2026-11-29T08:15:00Z; `updatedAt` 2026-11-30T10:20:00Z.
- Act: render and wait.
- Expect: "Created yesterday, 09:15" and "Updated today, 11:20".
- Must fail when: "today"/"yesterday" is applied to only one of the two lines, or the updated line shows `createdAt`.

### A09: Typing in the description marks changes
- Source: spec > Edit draft > Typing marks changes
- Level: feature
- Arrange: loaded sample card; the button reads "Save".
- Act: type " more" at the end of the description.
- Expect: a button named "Save changes"; no button named "Save" (exact).
- Must fail when: only title changes are tracked as unsaved.

### A10: Undoing a title change reads "Save" again
- Source: spec > Edit draft > Changing back
- Level: feature
- Act: type " x" at the end of the title, then press Backspace twice.
- Expect: the button reads "Save".
- Must fail when: "dirty" is a flag set on the first change and never cleared.

### A11: Trailing spaces only do not count as a change
- Source: spec > Edit draft > Trailing spaces only
- Level: feature
- Act: type two spaces at the end of the title.
- Expect: the button reads "Save".
- Must fail when: the raw draft title is compared to the loaded title without normalizing.

### A12: Labels handed back by the field go into the draft
- Source: spec > Label field slot > Toggle a label
- Level: feature
- Arrange: card with labels `api`, `mobile`; `FakeLabelsField` with a control that adds `web`.
- Act: add `web` through the fake field.
- Expect: the fake field lists "Label api", "Label mobile", "Label web"; the button reads "Save changes"; `calls('updateCard')` is empty.
- Must fail when: the slot's `onChange` is ignored, or label changes are saved immediately.

### A13: Cancel and Discard revert labels
- Source: spec > Label field slot > Cancel reverts labels
- Level: feature
- Act: add `web`, click "Cancel", click "Discard".
- Expect: `onClose` called once; `calls('updateCard')` is empty; `stored(sampleCard.id).labels` still `api`, `mobile`.
- Must fail when: Cancel saves the draft or the labels are written on toggle.

### A14: Empty title shows "Enter a title." and sends nothing
- Source: spec > Title validation > Empty title
- Level: feature
- Act: clear the title; click "Save changes".
- Expect: "Enter a title." shows; the "Title" textbox is `aria-invalid="true"` and described by that text (design.md › 8 field errors); `calls('updateCard')` is empty; stays open.
- Must fail when: the request is sent and the server's error is relied on, or the message is attached to the wrong field.

### A15: Pasted line break in the title is rejected
- Source: spec > Title validation > Pasted line break
- Level: feature
- Act: clear the title; paste "Fix\nlogin" with `user.paste`; click "Save changes".
- Expect: "Use a single line without control characters." under the title; no request.
- Must fail when: the title is checked as multi-line text, or the paste is silently stripped of the line break and saved.

### A16: Enter in the title neither saves nor breaks the line
- Source: spec > Title validation > Enter in the title; decisions.md › D7
- Level: feature
- Arrange: change the title to "Fix login" (so a save would send).
- Act: focus the title; press Enter.
- Expect: title value "Fix login" (no "\n"); `calls('updateCard')` is empty; no callback called.
- Must fail when: Enter submits a form or inserts a line break.

### A17: Description over 10,000 is rejected with a formatted limit
- Source: spec > Description validation > Description too long; design.md › 10 (thousands separator)
- Level: feature
- Act: set the description to 10,001 characters (`fireEvent`-free: `user.clear` then `user.paste`); click "Save changes".
- Expect: "Use at most 10,000 characters." under the description; no request.
- Must fail when: the max is formatted without a separator ("10000") or the description has no limit.

### A18: Paragraphs in the description are allowed and saved
- Source: spec > Description validation > Line breaks allowed
- Level: feature
- Act: paste "One\n\nTwo\n\nThree" into the description; click "Save changes".
- Expect: no error text shows; `onSaved` called once; `stored(...).description` is "One\n\nTwo\n\nThree".
- Must fail when: the description uses the single-line rule.

### A19: Error clears live and Save is enabled again
- Source: spec > When validation errors show > Error clears while typing
- Level: feature
- Arrange: clear title, click "Save changes"; "Enter a title." shows; the save button is disabled.
- Act: type "Fix login" into the title.
- Expect: "Enter a title." is gone; the "Save changes" button is enabled.
- Must fail when: errors are only recomputed on Save, or Save stays disabled after the error is gone.

### A20: No error before the first Save
- Source: spec > When validation errors show > No error before Save
- Level: feature
- Act: clear the title.
- Expect: no "Enter a title." text; the "Title" textbox is not `aria-invalid`; the "Save changes" button is enabled.
- Must fail when: errors show from the first keystroke.

### A21: Successful save closes and hands the updated card to the host
- Source: spec > Saving > Save succeeds
- Level: feature
- Act: change the title to "Fix login"; click "Save changes".
- Expect: `onSaved` called once with a card whose `title` is "Fix login" and which equals `stored(sampleCard.id)`; `onClose`, `onDeleted`, `onGone` not called; no toast.
- Must fail when: `onSaved` gets the draft instead of the returned card, or `onClose` is called too.

### A22: Save without changes closes without a request
- Source: spec > Saving > Save without changes; design.md › 1 (`onClose` after Save without changes)
- Level: feature
- Act: click "Save".
- Expect: `calls('updateCard')` is empty; `onClose` called once; `onSaved` not called.
- Must fail when: Save always sends, or calls `onSaved` without a request.

### A23: Save network failure keeps the edits and shows a toast
- Source: spec > Save failure > Network failure; design.md › 9 (update › other)
- Level: feature
- Arrange: change the title to "Fix login"; `failNext('updateCard', { kind: 'other' })`.
- Act: click "Save changes".
- Expect: "Couldn’t save CRD-109. Check your connection and try again." shows; title value still "Fix login"; title textbox and "Save changes" button enabled; no callback called.
- Must fail when: the draft is reset to the loaded card on failure, or the form stays disabled.

### A24: Close with changes asks to discard
- Source: spec > Discarding unsaved changes > Close with changes
- Level: feature
- Act: change the description; click "Close card".
- Expect: a dialog named "Discard changes?" with the text "Your changes to CRD-109 haven’t been saved." and buttons "Keep editing" and "Discard"; no callback called.
- Must fail when: close closes immediately with unsaved changes.

### A25: Keep editing keeps the draft
- Source: spec > Discarding unsaved changes > Keep editing
- Level: feature
- Act: change the description to "New text"; click "Close card"; click "Keep editing".
- Expect: no dialog; description value "New text"; no callback called.
- Must fail when: "Keep editing" resets the draft or closes the card detail.

### A26: Leave guard resolves true after Discard
- Source: spec > Discarding unsaved changes > Host asks to open another card; design.md › 4
- Level: feature
- Act: change the title; call `guard.requestLeave()` (not awaited); click "Discard" in the "Discard changes?" dialog.
- Expect: the promise resolves `true`; `onClose` not called (design.md › 4: no `onClose` on a leave request).
- Must fail when: the guard resolves before the user chooses, or Discard on a leave request also calls `onClose`.

### A27: Escape without changes closes without asking
- Source: spec > Discarding unsaved changes > Close without changes; design.md › 5
- Level: feature
- Act: with focus on the title field (focused on load), press Escape.
- Expect: no dialog; `onClose` called once.
- Must fail when: Escape is not handled, or the dialog opens with no changes.

### A28: Reload with changes triggers the native prompt
- Source: spec > Browser leave prompt > Reload with changes; design.md › 6
- Level: feature
- Act: change the title; dispatch a cancelable `beforeunload` event on `window`.
- Expect: the event's `defaultPrevented` is `true`.
- Must fail when: no `beforeunload` listener is registered.

### A29: Manage labels leaves without the discard dialog
- Source: spec > Leaving for the Labels page > Manage labels with changes; design.md › 1 (`onLeaveWithoutSaving`)
- Level: feature
- Act: change the title; click "Manage labels" in `FakeLabelsField`.
- Expect: `onClose` called once; no "Discard changes?" dialog; `calls('updateCard')` is empty.
- Must fail when: `onLeaveWithoutSaving` goes through the normal `close` path.

### A30: Delete succeeds and closes without a toast
- Source: spec > Deleting a card > Delete succeeds
- Level: feature
- Act: click "Delete card CRD-109"; click "Delete card" in the dialog.
- Expect: `onDeleted` called once with the card ID; `stored(sampleCard.id)` is undefined; no "Couldn’t" or "no longer exists" text; `onClose` not called.
- Must fail when: success shows a toast or calls `onClose` instead.

### A31: Delete of a gone card counts as deleted
- Source: spec > Deleting a card > Already deleted; design.md › 9 (delete › notFound)
- Level: feature
- Arrange: loaded; `removeCard(sampleCard.id)`.
- Act: delete and confirm.
- Expect: `onDeleted` called once; `onGone` not called; no toast text.
- Must fail when: `notFound` on delete is routed to the load/save gone handling (toast, `onGone`).

### A32: Delete network failure keeps the dialog
- Source: spec > Delete failure > Network failure on delete
- Level: feature
- Arrange: `failNext('deleteCard', { kind: 'other' })`.
- Act: delete and confirm.
- Expect: "Couldn’t delete CRD-109. Check your connection and try again." shows; the dialog "Delete card CRD-109?" is still open; its "Delete card" button is enabled; no callback called.
- Must fail when: the dialog closes on failure or the confirm button stays disabled.

### A33: Delete button carries the display ID in its name
- Source: spec > Accessible names > Delete button name; design.md › 8 (footer)
- Level: feature
- Expect: a button named "Delete card CRD-109" with the visible text "Delete".
- Must fail when: the button is named just "Delete".

### A34: The card is loaded by board and card ID
- Source: spec > Loading the card; design.md › 1 (`loadCard(boardId, cardId)`)
- Level: feature
- Expect: after load, `calls('loadCard')` equals `[[boardId, cardId]]` as passed to the Root.
- Must fail when: the arguments are swapped or the board ID is not passed.

### A35: Card gone on load closes with toast
- Source: spec > Card no longer exists; design.md › 9 (load › notFound)
- Level: feature
- Arrange: render with a `cardId` the fake doesn't have.
- Act: render.
- Expect: "This card no longer exists." shows; `onGone` called once with that card ID; no "Couldn’t load this card".
- Must fail when: `notFound` on load shows the load-error state.

### A36: Loaded card shows its named fields, hint and close button
- Source: spec > Card fields; spec > Accessible names; design.md › 8 (Loaded)
- Level: feature
- Expect: textboxes named "Title" and "Description" with the card's values; the text "Plain text"; the `FakeLabelsField` with "Label api" and "Label mobile"; "Created …" and "Updated …" lines; a button "Close card".
- Must fail when: a field lacks its label, the hint is missing, or the Labels slot is not rendered.

### A37: Dropped label counts as a change and saves the remaining set
- Source: spec > Label field slot (label removed because it no longer exists; saved only with Save)
- Level: feature
- Act: drop `mobile` through `FakeLabelsField`; check the button; click "Save changes".
- Expect: button reads "Save changes" before saving; `calls('updateCard')[0][2].labelIds` equals `[apiId]`.
- Must fail when: removals are not counted, or `labelIds` is built from the loaded card.

### A38: Title of 201 characters is rejected
- Source: spec > Title validation ("Use at most 200 characters.")
- Level: feature
- Act: set the title to 201 × "a"; click "Save changes".
- Expect: "Use at most 200 characters." under the title; no request.
- Must fail when: the title has no upper limit or uses another max.

### A39: Control character in the description is rejected
- Source: spec > Description validation ("Remove control characters.")
- Level: feature
- Act: paste "a\u0000b" into the description; click "Save changes".
- Expect: "Remove control characters." under the description; no request.
- Must fail when: the description character check is missing or uses the title's message.

### A40: Save sends normalized text and the label ID set
- Source: spec > Saving (sends normalized title, normalized description, label IDs in one update)
- Level: feature
- Act: set title to "  Fix login  ", description to "a\r\nb  "; click "Save changes".
- Expect: `calls('updateCard')` has length 1 with `[boardId, cardId, { title: 'Fix login', description: 'a\nb', labelIds }]`, `labelIds` holding the IDs of `api` and `mobile` in any order.
- Must fail when: raw text is sent, or two requests are made.

### A41: While saving, the form is locked and shows "Saving…"
- Source: spec > Saving; spec > No double submit > Second click on Save; decisions.md › D8, D18
- Level: feature
- Arrange: change the title; `holdNext('updateCard')`.
- Act: click "Save changes"; then click the save button again; press Escape.
- Expect: the save button reads "Saving…" and is disabled; "Title" and "Description" textboxes, "Delete card CRD-109", "Cancel" and "Close card" are disabled; `FakeLabelsField` reports `disabled`; `calls('updateCard')` has length 1; no callback and no dialog after Escape. Release the hold: `onSaved` called once.
- Must fail when: double-clicking Save sends twice, or a close trigger works during the save.

### A42: Each known server code shows the client message under its field
- Source: spec > Field errors from the server; design.md › 9 (update › invalid); D16
- Level: feature
- Technique: parameterized: `{ field: 'title', code: 'REQUIRED' }` → "Enter a title." under Title; `{ field: 'description', code: 'INVALID_CHARACTER' }` → "Remove control characters." under Description; `{ field: 'title', code: 'INVALID_CHARACTER' }` → "Use a single line without control characters." under Title; `{ field: 'description', code: 'TOO_LONG' }` (no `max`) → "Use at most 10,000 characters." under Description; `{ field: 'title', code: 'TOO_LONG', max: 150 }` → "Use at most 150 characters." under Title.
- Arrange: valid change to the title; `failNext('updateCard', { kind: 'invalid', fields: [...] })`.
- Act: click "Save changes".
- Expect: the message under that field; no "Couldn’t save" toast; stays open; draft kept.
- Must fail when: `invalid` is treated as `other`, a code maps to the other field's message, the client limit is used although the server gave `max`, or a missing `max` prints "undefined".

### A51: Server rejects the title and Save is disabled
- Source: spec > Field errors from the server > Server rejects the title
- Level: feature
- Arrange: valid change to the title; `failNext('updateCard', { kind: 'invalid', fields: [{ field: 'title', code: 'TOO_LONG', max: 200 }] })`.
- Act: click "Save changes".
- Expect: "Use at most 200 characters." under the title, the title textbox `aria-invalid="true"`; the "Save changes" button is disabled.
- Must fail when: server errors are shown but don't count as "a field error shows" for disabling Save.

### A52: Server error clears on the next change to its field
- Source: spec > Field errors from the server > Server error clears on edit; D16
- Level: feature
- Technique: state transition
- Arrange: as A51 (title "Fix login", server error shown).
- Act 1: type "!" into the description. Expect: the title error still shows (a change to another field does not clear it).
- Act 2: type "x" into the title. Expect: the title error is gone, Save is enabled (client check passes).
- Act 3: clear the title. Expect: "Enter a title." shows (the client check decides; `showErrors` stays on).
- Must fail when: any edit clears all server errors, a server error never clears, or `showErrors` is turned off when the server error clears.

### A53: Unknown server code also shows the save-failed toast
- Source: spec > Field errors from the server > Unknown code; D16
- Level: feature
- Technique: equivalence class: only unknown / known plus unknown.
- Arrange: valid title change; case 1 `fields: [{ field: 'title', code: 'SOMETHING_NEW' }]`; case 2 `fields: [{ field: 'title', code: 'REQUIRED' }, { field: 'description', code: 'SOMETHING_NEW' }]`.
- Act: click "Save changes".
- Expect: "Couldn’t save CRD-109. Check your connection and try again." in both cases; case 1 shows no field message; case 2 also shows "Enter a title." under the title; draft kept; stays open.
- Must fail when: unknown codes are silently dropped, or one unknown code suppresses the known field messages.

### A43: Escape on the discard dialog keeps editing
- Source: spec > Discarding unsaved changes ("Keep editing" and Escape on the dialog)
- Level: feature
- Act: change the description; click "Close card"; press Escape.
- Expect: the dialog is gone; description still changed; no callback called (Escape does not also reach the card detail's own Escape handling).
- Must fail when: Escape on the dialog bubbles to the card detail and triggers `close` again or closes it.

### A44: Leave guard resolves false on Keep editing and on Escape
- Source: spec > Discarding unsaved changes; design.md › 4
- Level: feature
- Technique: parameterized: click "Keep editing" / press Escape.
- Act: change the title; call `requestLeave()`; choose.
- Expect: resolves `false`; draft kept; no callback called.
- Must fail when: the guard resolves `true` for every choice.

### A45: Outside click with changes asks; without changes closes
- Source: spec > Discarding unsaved changes (click outside the side panel); design.md › 5
- Level: feature
- Technique: decision table: changes yes/no.
- Act: `user.pointer` down on an element outside the card detail (in `AppLayout`'s content area).
- Expect: with changes: "Discard changes?" dialog, no callback; without changes: `onClose` called once.
- Must fail when: there's no outside listener, or it closes without asking.

### A46: No native prompt without changes
- Source: spec > Browser leave prompt ("Without unsaved changes it SHALL NOT")
- Level: feature
- Technique: state transition: clean → dirty → clean again.
- Act: dispatch `beforeunload` when clean; after a title change; after undoing it.
- Expect: `defaultPrevented` false, true, false.
- Must fail when: the listener is added on first change and never removed.

### A47: Delete dialog texts and no dismissal while deleting
- Source: spec > Deleting a card; design.md › 8 (Delete dialog)
- Level: feature
- Arrange: `holdNext('deleteCard')`.
- Act: click "Delete card CRD-109"; check the dialog; click "Delete card"; press Escape; try to click "Cancel".
- Expect: dialog named "Delete card CRD-109?" with "“{sample title}” will be deleted. This can’t be undone." and buttons "Cancel", "Delete card"; after confirm the dialog stays after Escape, "Cancel" is disabled, `calls('deleteCard')` has length 1. Release: `onDeleted` called.
- Must fail when: Escape or Cancel closes the dialog during the delete, or "Delete card" can be clicked twice and sends two deletes.

### A48: Close, Escape and Cancel leave at once while loading or after a load failure
- Source: spec > Leaving before the card loaded > Close while loading; design.md › 5; D18
- Level: feature
- Technique: decision table: state (held load / failed load `other`) × trigger ("Close card", Escape with focus inside the card detail, "Cancel").
- Act: trigger it.
- Expect: `onClose` called once; no "Discard changes?" dialog.
- Must fail when: closing while the draft is `null` throws, asks to discard, or does nothing because the close button only works once loaded.

### A49: Future day uses the full date
- Source: spec > Timestamps > Future day; D17
- Level: feature
- Arrange: now 2026-11-30T12:00 Berlin; `updatedAt` 2026-12-02T07:00:00Z (08:00 CET).
- Act: render and wait.
- Expect: "Updated Dec 2, 2026, 08:00".
- Must fail when: any time not "today" and not older is clamped to "today", or "tomorrow" is shown.

### A50: Delete dialog quotes the saved title, not the draft
- Source: spec > Deleting a card > Unsaved title change; D15
- Level: feature
- Arrange: stored card title "Fix login".
- Act: change the title to "Fix logout"; click "Delete card CRD-109".
- Expect: the dialog shows "“Fix login” will be deleted. This can’t be undone."; no "Discard changes?" dialog.
- Must fail when: the dialog reads the draft title.

### A54: Closing a toast with changes keeps the card detail and the draft
- Source: spec > Toasts are not outside clicks > Closing a toast with changes; design.md › 5 (toast viewport is not outside)
- Level: feature (`renderCardDetail`); file `features/cards/components/CardDetailRoot.test.tsx` (tasks.md › 12.1)
- Arrange: loaded sample card; type " x" at the end of the title; `failNext('updateCard', { kind: 'other' })`; click "Save changes"; wait for the text "Couldn’t save CRD-109. Check your connection and try again." (an error toast stays until closed: `web-design-system` › Toasts).
- Act: click the toast's close button, the button named exactly "Close" (the `closeLabel` `renderCardDetail` passes to `ToastProvider`; not "Close card"), with `user.click`, so a `pointerdown` reaches the document listener.
- Expect: the toast text is gone; no dialog named "Discard changes?"; stays open; the title value still ends with " x"; the save button reads "Save changes".
- Must fail when: the outside-click check only exempts the `Panel` element, `[role="dialog"]` and `[data-radix-popper-content-wrapper]`, so the pointer down on the toast's close button dispatches `close` and opens the discard dialog.

## Component tests

### C01: Full date format, 24-hour, no leading zero on the day
- Source: decisions.md › D13; design.md › 1 (`formatCardTime`)
- Level: unit
- Unit under test: `formatCardTime(time, now)`
- Technique: equivalence class
- Arrange: now 2026-11-30T12:00 Berlin.
- Act/Expect (it.each): 2026-10-12T12:03Z → "Oct 12, 2026, 14:03"; 2026-09-05T06:07Z → "Sep 5, 2026, 08:07"; 2026-05-01T22:00Z → "May 2, 2026, 00:00".
- Must fail when: the day is zero-padded ("Sep 05"), a locale such as en-GB yields "Sept", hours are 12-hour, or midnight renders as "24:00".

### C02: Date part uses the local time zone, not UTC
- Source: decisions.md › D13 (device time zone); spec > Timestamps
- Level: unit
- Unit under test: `formatCardTime`
- Technique: break vector: time zone
- Arrange: now 2026-11-30T12:00 Berlin; time 2026-11-29T23:30:00Z (00:30 on Nov 30 in Berlin).
- Expect: "today, 00:30".
- Must fail when: the calendar day is taken from `getUTCDate` (would print "yesterday, 00:30" or "yesterday, 23:30").

### C03: Midnight boundaries for today and yesterday
- Source: spec > Timestamps; design.md › 1 ("today"/"yesterday" compare local calendar dates)
- Level: unit
- Unit under test: `formatCardTime`
- Technique: boundary
- Arrange: now 2026-11-30T00:05 Berlin.
- Expect (it.each): 2026-11-30T00:00 local → "today, 00:00"; 2026-11-29T23:59 local → "yesterday, 23:59"; 2026-11-29T00:00 local → "yesterday, 00:00"; 2026-11-28T23:59 local → "Nov 28, 2026, 23:59".
- Must fail when: "today" means "within 24 hours" (23:59 yesterday would be "today").

### C04: Yesterday across a daylight-saving day
- Source: design.md › 1 (local calendar dates)
- Level: unit
- Unit under test: `formatCardTime`
- Technique: break vector: daylight saving
- Arrange: now 2026-03-30T00:10 Berlin; the day before, Mar 29, has 23 hours (spring-forward).
- Expect: time 2026-03-29T00:30 local → "yesterday, 00:30".
- Must fail when: "yesterday" is found by subtracting 86,400,000 ms from now and taking that date: it lands on Mar 28, 23:10, so Mar 29 is neither today nor "yesterday" and the full date prints.

### C05: Yesterday across a year boundary
- Source: design.md › 1
- Level: unit
- Unit under test: `formatCardTime`
- Technique: boundary
- Arrange: now 2027-01-01T00:30 Berlin; time 2026-12-31T23:50 local.
- Expect: "yesterday, 23:50".
- Must fail when: yesterday is found by comparing only day-of-month or day-of-year with the same year.

### C06: Other years and future days use the full date
- Source: decisions.md › D13, D17; spec > Timestamps
- Level: unit
- Unit under test: `formatCardTime`
- Technique: equivalence class
- Arrange: now 2026-11-30T12:00; time 2025-11-30T10:00 local.
- Expect: "Nov 30, 2025, 10:00".
- Also (D17, future days): now 2026-11-30T12:00; time 2026-12-01T09:00 local → "Dec 1, 2026, 09:00" (tomorrow is not "today" or "yesterday"); time 2027-11-30T10:00 local → "Nov 30, 2027, 10:00".
- Must fail when: "today" ignores the year, or "yesterday" is any day with a difference of one in either direction.

### C07: Display ID format
- Source: shared `domain-card` › Card display ID; design.md › 1 (`displayId`)
- Level: unit
- Unit under test: `displayId(boardKey, number)`
- Technique: equivalence class, break vector: number formatting
- Expect (it.each): ('CRD', 109) → "CRD-109"; ('CRD', 1) → "CRD-1"; ('CRD', 10000) → "CRD-10000".
- Must fail when: the number is formatted with `toLocaleString` ("CRD-10,000") or padded.

### C08: Labels sort by code points of the case-folded name
- Source: shared `domain-card` › Card labels are a set sorted by name; design.md › 1 (`sortCardLabels`)
- Level: unit
- Unit under test: `sortCardLabels(labels)`
- Technique: break vector: case folding and locale independence
- Expect (it.each):
  - `frontend`, `Bug`, `api` → `api`, `Bug`, `frontend`;
  - `Éclair`, `zebra` → `zebra`, `Éclair` (é U+00E9 > z; a locale collator puts Éclair first);
  - `😀`, `Ａ` (U+FF21) → `Ａ`, `😀` (U+FF41 < U+1F600; UTF-16 code-unit order puts the emoji first);
  - `st`, `ßa` → `ßa`, `st` (full folding: ß → ss, and "ssa" < "st"; `toLowerCase()` keeps ß, U+00DF, which sorts after "st").
  - empty list → empty list; one label → that label.
- Must fail when: it uses `localeCompare`/`Intl.Collator`, sorts case-sensitively (`Bug` before `api`), compares UTF-16 code units, or folds with `toLowerCase()` instead of `compareFoldedNames`.

### C09: Sorting does not mutate its input
- Source: design.md › 1 (`sortCardLabels` returns `CardLabel[]`); react-unit-testing (mutating sort)
- Level: unit
- Unit under test: `sortCardLabels`
- Technique: break vector: mutation
- Arrange: a frozen array `[frontend, api]`.
- Expect: returns `[api, frontend]`; no throw; input order unchanged.
- Must fail when: it calls `labels.sort()` in place.

### C10: hasUnsavedChanges is false for the untouched draft
- Source: design.md › 1 (`draftFromCard`, `hasUnsavedChanges`); spec > Edit draft
- Level: unit
- Unit under test: `hasUnsavedChanges(card, draftFromCard(card))`
- Expect: `false`.
- Must fail when: `draftFromCard` copies a field wrongly (for example description from title) or compares label arrays by reference.

### C11: Normalization-only differences are not changes
- Source: spec > Edit draft (normalized title and description); shared `text-length` › Text is normalized before validation
- Level: unit
- Unit under test: `hasUnsavedChanges`
- Technique: equivalence class (it.each over draft edits on a card with title "Release", description "a\nb")
- Expect `false` for: title "  Release  "; title "Release　" (ideographic space); description "a\r\nb"; description "a\rb"; and for a card title "é" (NFC) with draft "é".
- Must fail when: it compares raw strings, uses only `trim()` without CR/LF or NFC normalization.

### C12: Real text and case differences are changes
- Source: spec > Edit draft
- Level: unit
- Unit under test: `hasUnsavedChanges`
- Technique: equivalence class
- Expect `true` for: title "release" (case); description "a\nb more"; title "" (invalid but changed).
- Must fail when: comparison is case-insensitive, or invalid drafts are treated as unchanged.

### C13: Labels compared as a set of IDs
- Source: spec > Edit draft (set of label identifiers); spec > Label field slot
- Level: unit
- Unit under test: `hasUnsavedChanges`
- Technique: decision table
- Expect: same IDs in another order → `false`; same IDs with a renamed/recolored label object → `false`; one ID added → `true`; one removed → `true`; one swapped for another (same count) → `true`.
- Must fail when: it compares lengths only, compares by name, or compares arrays positionally.

### C14: Title errors at every boundary
- Source: spec > Title validation; shared `text-length`; design.md › 1 (`fieldErrors`)
- Level: unit
- Unit under test: `fieldErrors(draft).title`
- Technique: boundary, break vector: whitespace-only, emoji
- Expect (it.each): "" → empty error; " 　 " → empty error; "a" → null; 200 × "a" → null; 201 × "a" → too-long error; 200 × "😀" → null; 201 × "😀" → too-long; "  " + 200 × "a" + "  " → null; "Fix\tlogin" → invalid-character error.
- Must fail when: length uses `.length` (200 emoji counted as 400), whitespace is not trimmed before counting, or tabs inside a title are allowed.

### C15: Title invalid-character cases
- Source: spec > Title validation (line breaks or control characters, pasted line breaks)
- Level: unit
- Unit under test: `fieldErrors(draft).title`
- Technique: break vector: control characters
- Expect invalid-character error for: "Fix\nlogin", "Fix\r\nlogin", "a\u0000b", "a\uD83Db" (unpaired surrogate). No error for "a\u007Fb".
- Must fail when: only `\n` is checked, or U+007F is wrongly rejected.

### C16: Description limits and allowed characters
- Source: spec > Description validation; shared `domain-card` › Card description; design.md › 1 (`checkCardDescription`, `CARD_DESCRIPTION_MAX`)
- Level: unit
- Unit under test: `checkCardDescription`, `fieldErrors(draft).description`, `CARD_DESCRIPTION_MAX`
- Technique: boundary, equivalence class
- Expect: `checkCardDescription('')` and `checkCardDescription(' \n ')` return `error: null` (design.md › 1, D19 f); `CARD_DESCRIPTION_MAX === 10000`; "" → null; " \n " → null; 10,000 × "a" → null; 10,001 × "a" → too-long; 10,000 × "a" + "\n\n" → null; "One\n\nTwo\tthree\r\nfour" → null; "a\u0000b" → invalid-character; "a\uDC00b" → invalid-character.
- Must fail when: an empty description is reported as an error, line breaks or tabs are rejected, or the max is off by one.

### C17: toCardUpdate normalizes and maps label IDs
- Source: design.md › 1 (`CardUpdate`: normalized `title`, `description`; `toCardUpdate`); spec > Saving
- Level: unit
- Unit under test: `toCardUpdate(draft)`
- Arrange: draft `{ title: '  Fix login ', description: '\n a\r\nb \n', labels: [api, mobile] }`.
- Expect: `{ title: 'Fix login', description: 'a\nb', labelIds: [api.id, mobile.id] }` (label ID order not asserted).
- Must fail when: it sends raw text, or label objects instead of IDs.

### C18: Reducer starts loading and ignores edits before load
- Source: design.md › 1 (State: `draft` null until loaded)
- Level: unit
- Unit under test: `initialCardDetailState`, `cardDetailReducer`
- Technique: state transition (forbidden)
- Expect: initial state `{ load: { status: 'loading' }, draft: null, showErrors: false, saving: false, dialog: null, serverErrors: { title: null, description: null } }`; `titleChange`, `labelsChange`, `save`, `deleteClick` on it return a state equal to it (no throw).
- Must fail when: an edit before load creates a partial draft or throws on `null`.

### C19: Edits replace only their field
- Source: design.md › 1 (`titleChange`, `descriptionChange`)
- Level: unit
- Unit under test: `cardDetailReducer`
- Technique: equivalence class
- Arrange: frozen loaded state.
- Expect: `titleChange 'X'` sets `draft.title` to "X" (raw, not trimmed) and leaves description and labels; `descriptionChange` likewise; input state unchanged.
- Must fail when: the reducer mutates the frozen state, normalizes while typing (spaces vanish under the cursor), or resets other fields.

### C20: labelsChange replaces and sorts the draft's labels
- Source: design.md › 1 (`sortCardLabels` applied to `labelsChange`); spec > Label field slot
- Level: unit
- Unit under test: `cardDetailReducer`
- Expect: `labelsChange [web, Api, mobile]` → `draft.labels` `[Api, mobile, web]`; `labelsChange []` → `[]`.
- Must fail when: labels are appended instead of replaced, or left unsorted.

### C21: save with field errors only turns on showErrors
- Source: spec > When validation errors show; design.md › 1 (`showErrors` true after the first Save)
- Level: unit
- Unit under test: `cardDetailReducer`
- Technique: decision table (errors × changes)
- Expect: loaded state with draft title "" → after `save`: `showErrors: true`, `saving: false`. Loaded state with a valid changed title → after `save`: `showErrors: true`, `saving: true`.
- Must fail when: `saving` turns on despite an invalid draft, or `showErrors` stays false after the first Save.

### C22: showErrors persists after a successful edit
- Source: spec > When validation errors show (errors then update while typing)
- Level: unit
- Unit under test: `cardDetailReducer`
- Technique: state transition
- Expect: state with `showErrors: true`, `titleChange 'Fix login'` → `showErrors` still `true`.
- Must fail when: `showErrors` is reset on edit, so a later empty title shows no error until the next Save.

### C23: Busy state ignores edits and close
- Source: design.md › 5 (during saving or deleting all close triggers are ignored); spec > Saving (fields disabled)
- Level: unit
- Unit under test: `cardDetailReducer`
- Technique: state transition (forbidden)
- Expect: with `saving: true`, `titleChange`, `close`, `deleteClick` and `save` return an equal state; with `dialog: { kind: 'delete', deleting: true }`, `deleteCancel` and `close` return an equal state.
- Must fail when: a second `save` or a `close` changes state during a save, or the delete dialog can be cancelled while deleting.

### C24: Dialog transitions
- Source: design.md › 1 (`dialog` shapes and actions)
- Level: unit
- Unit under test: `cardDetailReducer`
- Technique: state transition
- Expect: loaded with changes, `close` → `dialog: { kind: 'discard', reason: 'close' }`; then `discardCancel` → `dialog: null` with the draft unchanged; `deleteClick` → `{ kind: 'delete', deleting: false }`; `deleteConfirm` → `deleting: true`; `deleteCancel` (not deleting) → `null`.
- Must fail when: `discardCancel` resets the draft, or `deleteConfirm` doesn't set `deleting`.

### C25: Dialog actions without a matching dialog do nothing
- Source: design.md › 1 (dialog actions); react-unit-testing (actions from states where they make no sense)
- Level: unit
- Unit under test: `cardDetailReducer`
- Technique: state transition (forbidden), duplicates
- Expect: on a loaded state with `dialog: null`, `deleteConfirm`, `discardConfirm`, `discardCancel` return an equal state; `deleteConfirm` twice yields the same state as once.
- Must fail when: `deleteConfirm` without an open delete dialog starts a delete.

### C26: Card title check in core
- Source: design.md › 2
- Level: unit
- Unit under test: `CARD_TITLE_MAX`, `checkCardTitle` from `src/core/utils/cardText.ts`
- Technique: boundary
- Expect: `CARD_TITLE_MAX === 200`; 200 × "a" → error null; 201 × "a" → `TOO_LONG`; "Fix\nlogin" → `INVALID_CHARACTER`; "  " → `EMPTY`.
- Must fail when: the move changes the limit or the single-line rule.
- Note: `limits.test.ts` imports `checkCardTitle` from the core path after the move (design.md › 2, D19 e); its title cases may move into this test instead. `limits.ts` does not re-export.

### C27: In-memory fake loads, normalizes, validates and bumps updatedAt
- Source: design.md › 11 (`createInMemoryCardsDataAccess`)
- Level: unit
- Unit under test: `createInMemoryCardsDataAccess`
- Technique: equivalence class
- Expect: `loadCard` of the sample returns it; `updateCard` with title "  New " resolves with title "New" and an `updatedAt` later than before (fake time advanced) and unchanged `createdAt`; `updateCard` with title "" rejects with `CardsError` `{ kind: 'invalid', fields: [{ field: 'title', code: 'REQUIRED' }] }`; `stored(id)` reflects the update.
- Must fail when: the fake stores raw text, so acceptance tests pass against a server that never normalizes.

### C28: In-memory fake rejects unknown and deleted cards with notFound
- Source: design.md › 11
- Level: unit
- Unit under test: `createInMemoryCardsDataAccess`
- Technique: state transition (after delete)
- Expect: `loadCard`, `updateCard`, `deleteCard` with an unknown ID reject with `notFound`; after `deleteCard(id)` resolves, `loadCard(id)` rejects with `notFound` and `stored(id)` is undefined.
- Must fail when: unknown IDs resolve with `undefined`.

### C29: failNext, holdNext and calls
- Source: design.md › 11
- Level: unit
- Unit under test: `createInMemoryCardsDataAccess`
- Technique: state transition
- Expect: `failNext('updateCard', { kind: 'other' })` fails only the next `updateCard`, the one after succeeds; `holdNext('deleteCard')` keeps the promise pending until the returned release is called; `calls('loadCard')` records the argument lists in order.
- Must fail when: `failNext` sticks for every later call, so retry tests pass for the wrong reason.

### C30: Screen in loading state
- Source: spec > Loading the card; design.md › 8 (Loading)
- Level: screen
- Unit under test: `CardDetailScreen({ state, place, onAction, renderLabelsField })`
- Arrange: `initialCardDetailState`.
- Act: click "Cancel".
- Expect: `renderLabelsField` is not called; a `status` named "Loading card" with `aria-busy="true"`; no "Title"/"Description" textbox; the footer has only "Cancel" (no "Save", no "Delete card CRD-109"); "Close card" present; `onAction` called with `{ type: 'close' }`.
- Must fail when: the Screen renders the slot, Save or Delete with a `null` draft, or Cancel is missing while loading.

### C31: Screen in load error state sends retryLoad
- Source: spec > Load error; design.md › 1 (`retryLoad`), 8
- Level: screen
- Unit under test: `CardDetailScreen`
- Arrange: `load: { status: 'error' }`.
- Act: click "Try again".
- Expect: heading "Couldn’t load this card", text "Check your connection and try again."; footer has only "Cancel"; `renderLabelsField` not called; `onAction` called with `{ type: 'retryLoad' }`.
- Must fail when: "Try again" sends another action, or Save, Delete or the Labels slot show in the error state.

### C32: notFound on load is not retried
- Source: design.md › 3 (`retry: false` for `notFound`)
- Level: feature
- Unit under test: `CardDetailRoot` via `renderCardDetail({ queryClient: new QueryClient({ defaultOptions: { queries: { retry: 3, retryDelay: 0 } } }) })`, a client that retries by default, so only `cardQueryOptions` can stop the retry (design.md › 3, 11, D19 d)
- Arrange: unknown card ID.
- Expect: after `onGone`, `calls('loadCard')` has length 1.
- Must fail when: `cardQueryOptions` has no `retry` rule of its own, so `notFound` is retried, delaying the toast and calling the API several times.

### C33: Server error mapping edge cases
- Source: design.md › 9 (load › invalid treated as other; delete › invalid treated as other)
- Level: feature
- Unit under test: `CardDetailRoot`
- Technique: decision table
- Expect (it.each):
  - load `invalid` → load error state ("Couldn’t load this card"), no `onGone`;
  - delete `invalid` → dialog stays, "Couldn’t delete CRD-109. …" toast.
- Must fail when: `invalid` on load or delete is unhandled (no error state, no toast).

### C34: Leave guard while busy and without changes
- Source: design.md › 4
- Level: feature
- Unit under test: `CardDetailLeaveGuard.requestLeave` via `leaveGuardRef`
- Technique: decision table
- Expect: no changes → `true` without a dialog; while loading (held load) → `true`; after a load failure → `true` (D18); while saving (held update, with changes) → `false` without a dialog; while deleting (held delete) → `false`.
- Must fail when: the guard opens the discard dialog during a save, or resolves `true` during a save and the host navigates away mid-request.

### C35: Outside pointer downs that must not close
- Source: design.md › 5 (dialogs, Radix popper content), Risks (`data-card-detail-ignore-outside`)
- Level: feature
- Unit under test: `CardDetailRoot` outside-click listener
- Technique: equivalence class
- Arrange: no unsaved changes (so any `close` would call `onClose` at once).
- Act (it.each): pointer down on: an element inside the card detail; an element inside an open `[role="dialog"]` in a portal; an element inside `[data-radix-popper-content-wrapper]`; an element with `data-card-detail-ignore-outside`.
- Expect: `onClose` not called in every case.
- Must fail when: any pointer down outside the `Panel` element closes it, including clicks in the label picker popover.

### C36: Delete Cancel and Escape when idle close only the dialog
- Source: spec > Deleting a card ("Cancel"); decisions.md › D10 (not dismissable only while deleting)
- Level: feature
- Unit under test: `CardDetailRoot`
- Technique: equivalence class (Cancel / Escape)
- Expect: the delete dialog closes; `calls('deleteCard')` is empty; no callback called; the card detail still shows the title field.
- Must fail when: Escape on the delete dialog also reaches the card detail and calls `onClose`.

### C37: Escape with focus outside the card detail does nothing
- Source: design.md › 5 (Escape while focus is inside the card detail), Risks
- Level: feature
- Unit under test: `CardDetailRoot`
- Act: move focus to an element outside the panel (or `document.body`); press Escape.
- Expect: `onClose` not called.
- Must fail when: the Escape listener is on `document` without a focus check, which would break inline-form Escape in the board view.

### C38: Close triggers are ignored while saving
- Source: design.md › 5 (during saving or deleting all close triggers are ignored)
- Level: feature
- Unit under test: `CardDetailRoot`
- Arrange: changes; held `updateCard`; click "Save changes".
- Act: outside pointer down.
- Expect: no "Discard changes?" dialog; no callback until the hold is released.
- Must fail when: the outside listener stays active during a save.

### C39: beforeunload listener is removed on unmount and kept after a failed save
- Source: design.md › 6
- Level: feature
- Unit under test: `CardDetailRoot`
- Technique: state transition
- Expect: with changes and a failed save (`other`), `beforeunload` is still prevented; after `unmount()` with changes, a `beforeunload` event is not prevented.
- Must fail when: the listener leaks after unmount, prompting on every reload after the panel closed.

### C40: Panel phoneContext is optional
- Source: design.md › 7; Risks (`Panel` tests cover both layouts)
- Level: screen
- Unit under test: `Panel` (`core/ui`) with and without `phoneContext`
- Technique: equivalence class
- Arrange: inject the wide or the phone stylesheet as in A01/A02 (design.md › 7, D19).
- Expect: without `phoneContext`, the panel renders `cardId`, `context`, the close button named by `closeLabel`, and no extra body line; with `phoneContext="In progress · Cardigan v1"`, that text is the first element of the body; wide stylesheet: `context` visible, `phoneContext` not visible; phone stylesheet: `phoneContext` visible, `context` not visible, `cardId` and the close button visible.
- Must fail when: `phoneContext` replaces `context` in the DOM (desktop loses "in In progress"), the visibility classes are swapped, or `Panel` requires the new prop.

### C41: Title field gets focus after load
- Source: design.md › 8 (Focus)
- Level: feature
- Unit under test: `CardDetailRoot`
- Expect: after the card loads, the "Title" textbox has focus; after a failed load and "Try again", it has focus once loaded.
- Must fail when: focus is set on mount (while skeletons show) and is lost when the field appears.

### C42: Dialogs return focus to the control that opened them
- Source: design.md › 8 (dialogs return focus with `useReturnFocus`)
- Level: feature
- Unit under test: `CardDetailRoot`
- Technique: equivalence class
- Expect (it.each): "Close card" → discard dialog → "Keep editing" → focus on "Close card"; "Delete card CRD-109" → delete dialog → "Cancel" → focus on "Delete card CRD-109".
- Must fail when: focus drops to `document.body` after the dialog closes.

### C43: Every month abbreviation
- Source: spec > Timestamps (Jan to Dec); D19
- Level: unit
- Unit under test: `formatCardTime`
- Technique: equivalence class (it.each over 12 months)
- Arrange: now 2027-06-15T12:00 Berlin; time the 10th of each month of 2026 at 12:00 local.
- Expect: "Jan 10, 2026, 12:00", "Feb 10, …", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec".
- Must fail when: months come from a locale that gives "Sept" or "June", or the month index is off by one.

### C44: Server errors in the reducer
- Source: design.md › 1 (`serverErrors`, `saveFailed{error}`), 9; D16
- Level: unit
- Unit under test: `cardDetailReducer`
- Technique: state transition
- Arrange: frozen loaded state with `saving: true`.
- Expect:
  - `saveFailed { kind: 'invalid', fields: [{ field: 'title', code: 'TOO_LONG', max: 150 }, { field: 'description', code: 'INVALID_CHARACTER' }] }` → `saving: false`, `showErrors: true`, `serverErrors` holds both entries, draft unchanged;
  - then `titleChange` → `serverErrors.title` null, `serverErrors.description` kept; then `descriptionChange` → both null;
  - `labelsChange` clears neither;
  - `saveFailed { kind: 'other' }` → `saving: false`, draft unchanged, `serverErrors` unchanged.
- Must fail when: one field's change clears the other's server error, or `saveFailed` leaves `saving` on.

### C45: Load results in the reducer
- Source: design.md › 1 (internal actions `loaded{card}`, `loadFailed`; `retryLoad`; `sortCardLabels` applied to loaded cards)
- Level: unit
- Unit under test: `cardDetailReducer`
- Technique: state transition
- Expect: `loaded { card }` with labels `[web, Api]` → `load: { status: 'loaded', card }`, `draft` equal to `{ title, description, labels: [Api, web] }`; `loadFailed` from loading → `load: { status: 'error' }`, draft null; `retryLoad` from error → `load: { status: 'loading' }`; `retryLoad` from loaded → state unchanged.
- Must fail when: the draft keeps the server's label order, or `retryLoad` throws away a loaded draft.

### C46: Leave guard with dialogs already open
- Source: design.md › 4; D19 (b)
- Level: feature
- Unit under test: `CardDetailLeaveGuard.requestLeave`
- Technique: state transition, duplicates
- Expect:
  - no changes, delete dialog open (not deleting) → `requestLeave()` resolves `true`;
  - changes, discard dialog opened by "Close card", then `requestLeave()` twice; click "Discard" → both promises resolve `true`, `onClose` is not called (the dialog switched to the leave reason);
  - same, but click "Keep editing" → both resolve `false`, draft kept, no callback.
- Must fail when: a second call replaces the first one's resolver (first promise never settles), or Discard after the switch still calls `onClose`.

### C47: Every mount loads the card, even with it in the cache
- Source: spec > Loading the card ("On open, the card detail SHALL load the card"); design.md › 3 (`staleTime: 0`, `refetchOnMount: 'always'`, first fetch after mount seeds the draft)
- Level: feature
- Unit under test: `CardDetailRoot` via `renderCardDetail({ queryClient: createQueryClient() })`, the production client with `staleTime: Infinity` and `refetchOnMount: false`
- Technique: state transition
- Arrange: render with a shared `queryClient`; wait for the title; unmount. Change the stored card's title in the fake to "Changed elsewhere"; `holdNext('loadCard')`.
- Act: render again with the same `queryClient`.
- Expect: the "Loading card" status shows and no "Title" textbox; `calls('loadCard')` has length 2; after release, the "Title" textbox has the value "Changed elsewhere".
- Must fail when: `cardQueryOptions` inherits the app defaults, so the cached card shows at once without a request, or cached data seeds the draft before the fetch finishes.

### C48: Any pointer down inside the toast is exempt, other outside clicks still count
- Source: design.md › 5 ("anything inside the toast viewport of `ToastProvider`" is not an outside click; the rest of the outside-click rule is unchanged); spec > Toasts are not outside clicks
- Level: feature; file `features/cards/components/CardDetailRoot.test.tsx` (tasks.md › 12.1)
- Unit under test: `CardDetailRoot` outside-click listener
- Technique: equivalence class (toast body vs. toast close button vs. real outside), state transition
- Arrange: loaded sample card; change the title; fail the next update with `other`; click "Save changes"; wait for the save-failed toast text.
- Act 1: `user.pointer({ keys: '[MouseLeft>]', target })` on the toast's message text (not its close button).
- Expect 1: no "Discard changes?" dialog; stays open; the toast text still shows.
- Act 2: with the toast still showing, the same pointer down on the "Board content" button (`outside()`).
- Expect 2: the "Discard changes?" dialog shows; no callback called.
- Must fail when: only the toast's close button is exempt (for example a check on the close label or on `closest('button')` inside the toast), or every outside click is ignored while a toast is visible.

### C49: No outside-click close in the phone layout, and the listener follows layout changes
- Source: design.md › 5 ("Not active on phone … registers no listener while [`useIsPhoneLayout`] returns `true`"); `useIsPhoneLayout` follows `matchMedia` changes (web-labels-ui C24, existing hook test)
- Level: feature; file `features/cards/components/CardDetailRoot.test.tsx` (tasks.md › 13.1)
- Unit under test: `CardDetailRoot` outside-click listener with `useIsPhoneLayout`
- Technique: decision table (phone × unsaved changes), state transition (layout switch while open)
- Arrange: a `matchMedia` stub that answers `PHONE_MEDIA_QUERY` from `core/ui` with a switchable value and every other query with `false`, fires `change` on switch, and is restored after each test. `cards` must not import `features/labels/testing/matchMediaStub.ts`, so copy it into `features/cards/testing/` or the test file (tasks.md › 13.1). Every other card detail test that clicks outside (A45, A54, C35, C38, C48) needs the not-phone answer: install the stub with `false` for them (for example in `renderCardDetail` by default or in a `beforeEach`), since jsdom has no `matchMedia`.
- Act/Expect (it.each, pointer down on an element outside the card detail; use the "Board content" button found by text, or an element appended to `document.body`, since `AppLayout` may hide the content area from the accessibility tree on phone):
  - phone, no changes → `onClose` not called;
  - phone, title changed → no "Discard changes?" dialog, no callback, title value kept;
  - starts phone, then `setPhone(false)` (inside `act`), no changes → `onClose` called once;
  - starts not phone, then `setPhone(true)`, no changes → `onClose` not called.
- Must fail when: the Root keeps the listener on phone, reads the layout once on mount instead of through `useIsPhoneLayout` (the switch cases fail), or checks a media query other than `PHONE_MEDIA_QUERY`.

### C50: Panel close button and isCloseDisabled in both layouts
- Source: design.md › 7 (`isCloseDisabled?: boolean`, default `false`, disables the close button; tests cover both layouts and `isCloseDisabled`)
- Level: screen (component); file `core/ui/Panel.test.tsx` (tasks.md › 14.1)
- Unit under test: `Panel` with `closeLabel="Close card"` and a spy `onClose`
- Technique: decision table (`isCloseDisabled` omitted / `false` / `true` × layout stylesheet none / wide / phone, as `applyLayout` in the existing `Panel.test.tsx`)
- Act: click the button named "Close card" (the single accessible one in each layout).
- Expect: omitted or `false` → the button is enabled and `onClose` is called once; `true` → the button is disabled and `onClose` is not called. The same in all three stylesheet cases.
- Must fail when: `onClose` is not wired to the close button, the prop is ignored, its default is `true`, it is applied only to one of the layout-specific header parts, or the button only looks disabled and still calls `onClose`.

### C51: Panel without phoneContext in each layout
- Source: design.md › 7 (on phone: close button and display ID in the app bar, no inline `context`, `phoneContext` is the only extra body line; on tablet and desktop `context` shows as today); C40 covers the same with `phoneContext`
- Level: screen (component); file `core/ui/Panel.test.tsx` (tasks.md › 14.1)
- Unit under test: `Panel` without `phoneContext`
- Technique: equivalence class (layout wide / phone)
- Act/Expect (it.each):
  - wide stylesheet → "CRD-109", "in In progress" and the "Close card" button are visible;
  - phone stylesheet → "CRD-109" and the "Close card" button are visible; "in In progress" is not visible; the visible text below the header is only the body content.
- Must fail when: on phone `context` is shown as a fallback when `phoneContext` is missing, or the display ID or close button carry a phone-only or wide-only class and vanish in one layout.
