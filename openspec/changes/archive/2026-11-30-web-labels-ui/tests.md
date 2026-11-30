# Test plan: web-labels-ui

<!-- Written by the tdd-test-designer agent from the change's planning
     artifacts only. Every test states where its expected result comes from.
     A test that asserts something no artifact states is a bug in this plan. -->

Scope: the Workflow line in decisions.md makes the whole change test-first, so every scenario has tests.

Shared conventions for the tests below. They use only the helpers that design.md section 8 names, plus the test-only additions noted here.

- **Acceptance level.** project.md names route tests, but `/labels` only arrives in chunk 36. design.md section 9 sets this change's acceptance level to **feature**: `LabelsPageRoot` through `renderLabelsPage` and a `LabelsField` host through `renderLabelsField`, both over `createInMemoryLabelsDataAccess`. Tests query only the roles and names in design.md section 6. They live in `src/features/labels/labels.acceptance.test.tsx`.
- **Field host.** `renderLabelsField({ labels, disabled })` keeps `labels` in state, passes `disabled` (required boolean, default `false` in the helper) and records each `onChange` and `onManageLabels` call.
- **Shared cache.** Tests that use both the page and the field render `LabelsPageRoot` and the field host inside one `LabelsTestProviders` with one data access, so they share one QueryClient (design.md section 4, D7).
- **Server failures** map to the fake's `failNext(method, error)`. "Without a response", "5xx" and "500" use `{ kind: 'other' }`. "409 `name`/`ALREADY_USED`" and "400 with field errors" use `{ kind: 'invalid', fields: [...] }`. "404" uses `{ kind: 'notFound' }` (design.md section 1).
- **Running requests** use `holdNext(method)`, which returns a release function. "Sent", "sent exactly once" and "nothing sent" use `calls(method)`. "The labels reload" means `calls('listLabels')` goes up by one, and, where the plan says so, server data changed behind the page's back with `reset(...)` becomes visible.
- **Phone or not** for the picker: a `matchMedia` stub in `features/labels/testing/` (domStubs style, design.md section 7) answers `PHONE_MEDIA_QUERY` with `true` (phone) or `false` (1440 px or 834 px wide). The page switches by CSS only, so page tests use both scopes that design.md section 6 and section 8 name (D23): the phone app bar is the element `data-testid="app-bar"` (the `AppBarSlotTarget` inside `LabelsTestProviders`), and the wide header is the "Labels" heading outside it.
- **Request arguments.** The fake counts calls only. Tests that check what was sent wrap the in-memory data access in an object that records each method's arguments and forwards the call.
- **Saving state.** A primary button whose request runs is disabled and has `aria-busy="true"` (D23, design.md section 6).
- **Toasts** are found by their text.

## Coverage

| Spec > Requirement > Scenario | Tests |
|---|---|
| `web-labels` > Labels page layout per size > Desktop | A01 |
| `web-labels` > Labels page layout per size > Phone | A02, C33 |
| `web-labels` > Labels page layout per size > Back on phone | A03 |
| `web-labels` > Labels page layout per size > (no refresh control in any state) | C33 |
| `web-labels` > Label rows > Server order kept | A04, C65 |
| `web-labels` > Label rows > Edit from a row | A05 |
| `web-labels` > Label rows > (Delete opens the Delete label dialog for that label) | A31 |
| `web-labels` > Label count > One label | A06 |
| `web-labels` > Label count > No count while loading | A07 |
| `web-labels` > Label count > (no count in empty and error states, `en-US` digit grouping) | C31 |
| `web-labels` > Labels page loading state > First load | A08 |
| `web-labels` > Labels page empty state > No labels | A09, C32, C35 |
| `web-labels` > Labels page load error state > Load fails | A10 |
| `web-labels` > Labels page load error state > Try again | A11 |
| `web-labels` > Label dialog content > New label defaults | A12, C38, C39 |
| `web-labels` > Label dialog content > Preview follows input | A13 |
| `web-labels` > Label dialog content > (Edit dialog title, buttons, current values) | A05 |
| `web-labels` > Label name checks > Whitespace only | A14 |
| `web-labels` > Label name checks > Limit reached after trimming | A15 |
| `web-labels` > Label name checks > Too long | A16 |
| `web-labels` > Label name checks > Pasted tab | A17 |
| `web-labels` > Label name checks > (normalized and counted as in `text-length`) | C09, C10, C11, C12, C13 |
| `web-labels` > Label validation timing > Typing before the first submit | A18 |
| `web-labels` > Label validation timing > Fixing an error | A19 |
| `web-labels` > Label validation timing > Clash appears while typing | A67, C69 |
| `web-labels` > Label validation timing > Server error cleared by typing | A68, C68 |
| `web-labels` > Local label name clash > Different case | A20 |
| `web-labels` > Local label name clash > Case folding beyond lowercase | A21, C01, C18 |
| `web-labels` > Local label name clash > Normalized name in the message | A69, C46 |
| `web-labels` > Local label name clash > Own name in another case | A22 |
| `web-labels` > Local label name clash without current labels > Labels not loaded yet | A23, C36 |
| `web-labels` > Local label name clash without current labels > (load error state) | C37 |
| `web-labels` > Server label name clash > Server reports the clash | A24, C45 |
| `web-labels` > Server label name clash > Server clash quotes the normalized name | A75 |
| `web-labels` > Label server field errors > Server length error | A25, C13, C14 |
| `web-labels` > Label server field errors > Unknown name code | A26, C15 |
| `web-labels` > Label requests send the normalized name once > Trimmed name sent | A70, C66 |
| `web-labels` > Label requests send the normalized name once > Double submit | A71, C41, C49 |
| `web-labels` > Session end during a label request > Session ends while creating | A72, C67 |
| `web-labels` > Create label result > Created | A27, C40 |
| `web-labels` > Edit label result > Renamed | A28, C44 |
| `web-labels` > Edit label result > Unchanged | A29 |
| `web-labels` > Edit label result > Only spaces added | A73 |
| `web-labels` > Edit label result > Label deleted elsewhere | A30 |
| `web-labels` > Edit label result > (only changed fields sent) | C43 |
| `web-labels` > Delete label dialog > Deleted | A31, C34 |
| `web-labels` > Delete label dialog > Already deleted | A32 |
| `web-labels` > Saving in label dialogs > Escape while creating | A33 |
| `web-labels` > Saving in label dialogs > No automatic repeat | A34 |
| `web-labels` > Saving in label dialogs > (loading state, fields and Cancel disabled, outside click; update and delete) | C42, C49 |
| `web-labels` > Label dialog failures > Create fails offline | A35 |
| `web-labels` > Label dialog failures > Error without a field | A38, C47 |
| `web-labels` > Label dialog failures > Save fails with 500 | A39 |
| `web-labels` > Label dialog failures > Delete fails with 500 | A40 |
| `web-labels` > Reload after a failed create > Reload after a failed create | A36, C48 |
| `web-labels` > Reload after a failed create > Label created despite a lost response | A37 |
| `web-labels` > Reload after a failed create > Reload after a failed create also fails | A76 |
| `web-labels` > Labels field > Chips sorted | A41, C07, C17 |
| `web-labels` > Labels field > No labels | A42 |
| `web-labels` > Labels field disabled > Disabled while the card saves | A43 |
| `web-labels` > Label picker presentation > Desktop popover | A44, C23 |
| `web-labels` > Label picker presentation > Phone sheet | A45, C24, C58 |
| `web-labels` > Picker toggles change the selection > Check a label | A46, C50 |
| `web-labels` > Picker toggles change the selection > Close by Done | A47 |
| `web-labels` > Picker toggles change the selection > Close by outside click | A48 |
| `web-labels` > Picker toggles change the selection > (Escape only closes) | C51 |
| `web-labels` > Picker loads on every open > First open | A49 |
| `web-labels` > Picker loads on every open > Second open | A50 |
| `web-labels` > Picker loads on every open > Label created on the Labels page | A51 |
| `web-labels` > Picker load failure > Fails without an earlier list | A52, C55 |
| `web-labels` > Picker load failure > Fails with an earlier list | A53 |
| `web-labels` > Gone labels leave the selection > Label deleted elsewhere | A54, C21, C54 |
| `web-labels` > Gone labels leave the selection > Failed load | A55, C53 |
| `web-labels` > Picker search > Case-insensitive match | A56, C19 |
| `web-labels` > Picker search > Surrounding spaces | A57 |
| `web-labels` > Picker search > Spaces only | A58, C20 |
| `web-labels` > Picker search > No match | A59 |
| `web-labels` > Picker search > Decomposed accent | A74, C19 |
| `web-labels` > Picker search > (accessible name and placeholder "Find a label", D25) | A44 |
| `web-labels` > Picker search > (query resets on close, design 5) | C52 |
| `web-labels` > Picker without labels > No labels at all | A60 |
| `web-labels` > Manage labels > Manage labels | A61, C56, C57 |
| `web-labels` > Labels accessible names > Row buttons | A62, C64 |
| `web-labels` > Labels accessible names > Selected swatch | A63, C61 |
| `web-labels` > Labels accessible names > Chip | A64 |
| `web-labels` > Labels sizes without their own frame > Tablet loading | A65, C25 |
| `web-labels` > Labels sizes without their own frame > Phone edit | A66 |
| D12 / design 2: board view `sortLabels` uses full case folding | C07, C08 |
| design 2: `foldCase` and `compareFoldedNames` (full, locale-independent folding; code point order) | C01, C02, C03, C04, C05, C06 |
| design 3: `sortLabelsByName` returns a copy and keeps extra fields | C16 |
| design 4: `labelsErrorOf`, `useLabelsDataAccess` | C22, C30 |
| design 8: in-memory data access behaves like the backend | C26, C27, C28, C29 |
| design 11 / D23: core/ui components lose their preview-only exclusion; `data-color` | C59, C60, C61, C62, C63, C64 |
| D25: picker load error uses a straight apostrophe, page keeps the curly one | A10, A52 |
| D26: the page doesn't sort the server list | C65 |

## Acceptance tests

### A01: Desktop header shows title, count and New label, then intro and rows
- Source: specs/web-labels/spec.md > Labels page layout per size > Desktop
- Level: feature (design.md section 9)
- Arrange: in-memory data access with `sampleLabels` (7 labels); `renderLabelsPage`; picker stub says not phone.
- Act: wait for the rows.
- Expect: in the wide header, a heading "Labels", the text "7 labels" and a button "New label"; the text "Labels are shared across all your boards."; 7 label rows (one "Edit “{name}”" button per sample label).
- Must fail when: the count is missing or reads "7 label"; the intro text is missing; a row is dropped.

### A02: Phone app bar shows Back, Labels and New label, no refresh
- Source: specs/web-labels/spec.md > Labels page layout per size > Phone
- Level: feature
- Arrange: `sampleLabels`; `renderLabelsPage`.
- Act: wait for the rows.
- Expect: within the phone app bar: buttons "Back" and "New label", the text "Labels"; no button named "Refresh" anywhere on the page.
- Must fail when: the phone app bar has no "New label" (icon button without the accessible name), or a refresh control was copied from the board list.

### A03: Back on phone calls onBack
- Source: specs/web-labels/spec.md > Labels page layout per size > Back on phone
- Level: feature
- Arrange: `sampleLabels`; `renderLabelsPage` with a spy `onBack`.
- Act: click "Back" in the phone app bar.
- Expect: `onBack` was called once.
- Must fail when: Back is rendered but not wired to `onBack`.

### A04: Rows keep the server order
- Source: specs/web-labels/spec.md > Label rows > Server order kept
- Level: feature
- Arrange: wrap the in-memory data access so `listLabels` returns exactly `api`, `Bug`, `frontend` in that order.
- Act: render the page and wait for rows.
- Expect: the "Edit “…”" buttons appear in the order `api`, `Bug`, `frontend`.
- Must fail when: the page sorts case-sensitively (`Bug` first) or reverses the list.

### A05: Edit from a row opens the Edit label dialog with the label's values
- Source: specs/web-labels/spec.md > Label rows > Edit from a row; > Label dialog content
- Level: feature
- Arrange: `reset` the fake to labels including `bug` with color `teal` (not red, so a red default can't pass).
- Act: click "Edit “bug”".
- Expect: a dialog named "Edit label"; textbox "Name" has the value "bug"; radio "Teal" is checked and "Red" is not; buttons "Cancel" and "Save" exist and "Create label" does not.
- Must fail when: Edit opens with New label defaults, opens the dialog for another row, or shows the New label buttons.

### A06: One label reads "1 label"
- Source: specs/web-labels/spec.md > Label count > One label
- Level: feature
- Arrange: `reset([api])`.
- Act: render and wait for the row.
- Expect: the wide header shows "1 label" and no "1 labels".
- Must fail when: the plural is not chosen by count.

### A07: No count while the first load runs
- Source: specs/web-labels/spec.md > Label count > No count while loading
- Level: feature
- Arrange: `holdNext('listLabels')`.
- Act: render the page.
- Expect: heading "Labels" shows; no text matching `/\d+ labels?$/`.
- Must fail when: the count shows "0 labels" while loading.

### A08: First load shows skeleton rows and New label stays usable
- Source: specs/web-labels/spec.md > Labels page loading state > First load
- Level: feature
- Arrange: `holdNext('listLabels')`.
- Act: render; click "New label" in the wide header.
- Expect: before the click, the list container has `aria-busy="true"` and no "Edit “…”" buttons; after the click, the dialog "New label" is open.
- Must fail when: New label is disabled while loading, or real rows/empty state show instead of skeletons.

### A09: Empty load shows the empty state
- Source: specs/web-labels/spec.md > Labels page empty state > No labels
- Level: feature
- Arrange: `reset([])`.
- Act: render and wait.
- Expect: "No labels yet", "Labels work across all your boards. Create one, then add it to cards from the card detail." and a "New label" button in the empty state; clicking it opens the dialog "New label".
- Must fail when: the empty state is missing, or its button does nothing.

### A10: Failed first load shows the load error state
- Source: specs/web-labels/spec.md > Labels page load error state > Load fails
- Level: feature
- Arrange: `failNext('listLabels', { kind: 'other' })`.
- Act: render.
- Expect: "Couldn’t load your labels" (curly apostrophe U+2019, D25), "Check your connection and try again." and a button "Try again".
- Must fail when: the error renders as the empty state, or the page uses the picker's straight-apostrophe string.

### A11: Try again shows loading, then the labels
- Source: specs/web-labels/spec.md > Labels page load error state > Try again
- Level: feature
- Arrange: `failNext('listLabels', { kind: 'other' })`; render and wait for the error.
- Act: `holdNext('listLabels')`; click "Try again"; check; release; wait.
- Expect: while held, the list is `aria-busy="true"` and the error text is gone; after release, the 7 sample rows show; `calls('listLabels')` is 2.
- Must fail when: Try again keeps the error text showing during the reload, or doesn't refetch.

### A12: New label dialog defaults
- Source: specs/web-labels/spec.md > Label dialog content > New label defaults; decisions.md D10
- Level: feature
- Arrange: loaded page.
- Act: click "New label".
- Expect: dialog "New label"; textbox "Name" is empty and has focus; radio "Red" is checked; the text "Red" shows in the dialog outside the radio; buttons "Cancel" and "Create label".
- Must fail when: no swatch is preselected, the first swatch isn't Red, or focus stays on the trigger.

### A13: Preview follows name and color
- Source: specs/web-labels/spec.md > Label dialog content > Preview follows input
- Level: feature
- Arrange: New label dialog open.
- Act: type "backend"; click radio "Violet".
- Expect: radio "Violet" is checked; the text "Violet" shows below the swatches; within the group "Preview" the text "backend" shows twice (chip and label) and every element with `data-color` inside the group has `data-color="violet"` (D23).
- Must fail when: the preview keeps the initial color (`data-color="red"`), shows the old name, or the color name stays "Red".

### A14: Whitespace-only name shows "Enter a name." and sends nothing
- Source: specs/web-labels/spec.md > Label name checks > Whitespace only
- Level: feature
- Arrange: New label dialog open.
- Act: type "   "; click "Create label".
- Expect: "Enter a name." under Name; dialog stays open; `calls('createLabel')` is 0.
- Must fail when: the check runs on the untrimmed value and sends "   ".

### A15: 30 letters with surrounding spaces are accepted and sent trimmed
- Source: specs/web-labels/spec.md > Label name checks > Limit reached after trimming
- Level: feature
- Arrange: New label dialog open.
- Act: type `"  " + "a".repeat(30) + " "`; click "Create label".
- Expect: no name error; dialog closes; the fake's `labels()` contains a label named `"a".repeat(30)`; `calls('createLabel')` is 1.
- Must fail when: length is counted before trimming (32 > 30), or the untrimmed name is sent.

### A16: 31 code points show "Use at most 30 characters."
- Source: specs/web-labels/spec.md > Label name checks > Too long
- Level: feature
- Arrange: New label dialog open.
- Act: type "a".repeat(31); click "Create label".
- Expect: "Use at most 30 characters." under Name; `calls('createLabel')` is 0.
- Must fail when: the limit is off by one (`> 31`) or the request is sent.

### A17: A pasted tab shows the control-character message
- Source: specs/web-labels/spec.md > Label name checks > Pasted tab
- Level: feature
- Arrange: New label dialog open.
- Act: paste "bug\tfix" into Name (`user.paste`); click "Create label".
- Expect: "Use a single line without control characters."; `calls('createLabel')` is 0.
- Must fail when: the field strips the tab silently and sends "bugfix", or sends "bug\tfix".

### A18: No error before the first submit
- Source: specs/web-labels/spec.md > Label validation timing > Typing before the first submit
- Level: feature
- Arrange: New label dialog open.
- Act: type "a", then clear the field.
- Expect: no "Enter a name."; "Create label" is enabled.
- Must fail when: errors are validated on every keystroke from the start.

### A19: After the first submit, the error clears while typing
- Source: specs/web-labels/spec.md > Label validation timing > Fixing an error
- Level: feature
- Arrange: New label dialog open; click "Create label" with an empty name; "Enter a name." shows and "Create label" is disabled.
- Act: type "x".
- Expect: "Enter a name." is gone; "Create label" is enabled; nothing was sent yet.
- Must fail when: the error only updates on the next submit, or the button stays disabled.

### A20: Local clash ignoring case
- Source: specs/web-labels/spec.md > Local label name clash > Different case
- Level: feature
- Arrange: `reset([Bug])`; loaded; New label dialog open.
- Act: type "bug"; click "Create label".
- Expect: "You already have a label named “bug”." under Name; `calls('createLabel')` is 0.
- Must fail when: the comparison is case-sensitive, or the message quotes the stored name "Bug".

### A21: Local clash with full case folding
- Source: specs/web-labels/spec.md > Local label name clash > Case folding beyond lowercase
- Level: feature
- Arrange: `reset([Straße])`; loaded; New label dialog open.
- Act: type "STRASSE"; submit.
- Expect: "You already have a label named “STRASSE”."; `calls('createLabel')` is 0.
- Must fail when: the check uses `toLowerCase` (`straße` ≠ `strasse`).

### A22: Own name in another case is not a clash
- Source: specs/web-labels/spec.md > Local label name clash > Own name in another case
- Level: feature
- Arrange: `reset([bug])`; loaded.
- Act: Edit “bug”; set Name to "Bug"; click "Save".
- Expect: no clash message; dialog closes; `calls('updateLabel')` is 1; the row shows "Bug".
- Must fail when: the edited label is not left out of the clash check.

### A23: Clash check skipped while loading
- Source: specs/web-labels/spec.md > Local label name clash without current labels > Labels not loaded yet
- Level: feature
- Arrange: `sampleLabels` (contains `bug`); `holdNext('listLabels')`; render.
- Act: open New label; type "bug"; submit.
- Expect: `calls('createLabel')` is 1 (the server decides); the server's ALREADY_USED then shows "You already have a label named “bug”.".
- Must fail when: the dialog blocks the submit while the list is unloaded, or checks against stale or placeholder data instead of letting the server decide.

### A24: Server clash shows the message, keeps the dialog and reloads
- Source: specs/web-labels/spec.md > Server label name clash > Server reports the clash
- Level: feature
- Arrange: `reset` without `infra`; render and wait; then `reset` the fake to include `infra` behind the page's back.
- Act: New label; type "infra"; submit.
- Expect: "You already have a label named “infra”." under Name; dialog "New label" stays open; `calls('listLabels')` goes from 1 to 2 and the row `infra` appears behind the dialog.
- Must fail when: the 409 shows a toast instead, closes the dialog, or doesn't invalidate the list.

### A25: Server TOO_LONG maps to the length message
- Source: specs/web-labels/spec.md > Label server field errors > Server length error
- Level: feature
- Arrange: `failNext('createLabel', { kind: 'invalid', fields: [{ field: 'name', code: 'TOO_LONG', max: 30 }] })`.
- Act: New label; type "ok"; submit.
- Expect: "Use at most 30 characters." under Name; dialog open; no toast.
- Must fail when: server field errors are shown as a toast or ignored.

### A26: Unknown name code shows the control-character message
- Source: specs/web-labels/spec.md > Label server field errors > Unknown name code
- Level: feature
- Arrange: `failNext('createLabel', { kind: 'invalid', fields: [{ field: 'name', code: 'NEW_CODE' }] })`.
- Act: New label; type "ok"; submit.
- Expect: "Use a single line without control characters." under Name; dialog open.
- Must fail when: unknown codes show nothing, show the raw code, or fall back to the toast.

### A27: Created label appears at its folded-name position without reload or toast
- Source: specs/web-labels/spec.md > Create label result > Created
- Level: feature
- Arrange: `reset([api, web])`; loaded.
- Act: New label; type "backend"; submit.
- Expect: dialog closed; rows `api`, `backend`, `web`; `calls('listLabels')` stays 1; no toast text; header reads "3 labels".
- Must fail when: the new label is appended at the end, the list is refetched, or a success toast shows.

### A28: Renamed label moves to its new position without reload
- Source: specs/web-labels/spec.md > Edit label result > Renamed
- Level: feature
- Arrange: `reset([api, bug, web])`; loaded.
- Act: Edit “bug”; set Name to "zeta"; Save.
- Expect: dialog closed; rows `api`, `web`, `zeta`; `calls('listLabels')` stays 1.
- Must fail when: the row is replaced in place without re-sorting, or the list is refetched.

### A29: Unchanged Edit closes without a request
- Source: specs/web-labels/spec.md > Edit label result > Unchanged
- Level: feature
- Arrange: loaded `sampleLabels`.
- Act: Edit “bug”; click Save without changes.
- Expect: dialog closed; `calls('updateLabel')` is 0.
- Must fail when: Save always sends a PATCH.

### A30: Edit 404 closes, toasts with the previous name and reloads
- Source: specs/web-labels/spec.md > Edit label result > Label deleted elsewhere
- Level: feature
- Arrange: loaded `sampleLabels`; `failNext('updateLabel', { kind: 'notFound' })`.
- Act: Edit “bug”; set Name to "defect"; Save.
- Expect: dialog closed; toast "“bug” no longer exists."; the row `bug` is gone; `calls('listLabels')` is 2.
- Must fail when: the toast uses the typed name "defect", the dialog stays open, or the list isn't reloaded.

### A31: Delete removes the row without reload or toast
- Source: specs/web-labels/spec.md > Delete label dialog > Deleted
- Level: feature
- Arrange: loaded `sampleLabels`.
- Act: click "Delete “bug”"; in dialog "Delete label “bug”?" check the text "It will be removed from every card that uses it, on all boards. This can’t be undone."; click "Delete label".
- Expect: dialog closed; no "Edit “bug”" button; `calls('listLabels')` stays 1; no toast; "6 labels".
- Must fail when: the delete dialog targets another label, copy differs, or the list is refetched.

### A32: Delete 404 counts as deleted
- Source: specs/web-labels/spec.md > Delete label dialog > Already deleted; shared `api-conventions` › Deleting a missing resource is not found
- Level: feature
- Arrange: loaded; `failNext('deleteLabel', { kind: 'notFound' })`.
- Act: Delete “bug” → "Delete label".
- Expect: dialog closed; row `bug` gone; no toast.
- Must fail when: 404 is handled like any failure (dialog stays, error toast).

### A33: Escape while creating keeps the dialog open
- Source: specs/web-labels/spec.md > Saving in label dialogs > Escape while creating
- Level: feature
- Arrange: loaded; `const release = holdNext('createLabel')`.
- Act: New label; type "backend"; submit; press Escape; release.
- Expect: after Escape, dialog "New label" still open; after release, dialog closes and row `backend` shows; `calls('createLabel')` is 1.
- Must fail when: Escape closes the dialog during the save (and the result is lost or applied invisibly).

### A34: A failed create is sent exactly once
- Source: specs/web-labels/spec.md > Saving in label dialogs > No automatic repeat; shared `api-conventions` › Retries after a lost response
- Level: feature
- Arrange: `failNext('createLabel', { kind: 'other' })`.
- Act: New label; type "backend"; submit; wait for the toast.
- Expect: `calls('createLabel')` is 1.
- Must fail when: the mutation has `retry` on (Query's default retry for mutations is off, but a configured retry would show 2+).

### A35: Create fails offline: dialog keeps input and toasts
- Source: specs/web-labels/spec.md > Label dialog failures > Create fails offline
- Level: feature
- Arrange: `failNext('createLabel', { kind: 'other' })`.
- Act: New label; type "backend"; click "Violet"; submit.
- Expect: toast "Couldn’t create the label. Check your connection and try again."; dialog open; Name is "backend"; "Violet" checked.
- Must fail when: the dialog closes or resets its fields on failure.

### A36: After a failed create, Create label waits for the reload
- Source: specs/web-labels/spec.md > Reload after a failed create > Reload after a failed create
- Level: feature
- Arrange: loaded; `failNext('createLabel', { kind: 'other' })`; then `const release = holdNext('listLabels')`.
- Act: New label; type "backend"; submit; wait for the toast; check button; release; wait.
- Expect: while the reload is held, "Create label" is disabled; after release, it is enabled; `calls('listLabels')` is 2.
- Must fail when: no reload is triggered, or the button enables before the reload finishes.

### A37: Create that reached the server is caught on retry
- Source: specs/web-labels/spec.md > Reload after a failed create > Label created despite a lost response
- Level: feature
- Arrange: `reset` without `infra`; loaded; `applyThenFailNextCreate()`.
- Act: New label; type "infra"; submit; wait for the toast and for "Create label" to enable; submit again.
- Expect: "You already have a label named “infra”."; `calls('createLabel')` is 1.
- Must fail when: the failed create doesn't reload the list, so the second submit sends a duplicate.

### A38: Error without a field shows the create toast
- Source: specs/web-labels/spec.md > Label dialog failures > Error without a field
- Level: feature
- Arrange: `failNext('createLabel', { kind: 'invalid', fields: [] })`.
- Act: New label; type "backend"; submit.
- Expect: dialog open; toast "Couldn’t create the label. Check your connection and try again."; no message under Name.
- Must fail when: an `invalid` without a name error shows nothing at all.

### A39: Edit fails with 500: toast uses the old name, input kept
- Source: specs/web-labels/spec.md > Label dialog failures > Save fails with 500
- Level: feature
- Arrange: loaded; `failNext('updateLabel', { kind: 'other' })`.
- Act: Edit “bug”; set Name to "defect"; Save.
- Expect: toast "Couldn’t save “bug”. Check your connection and try again."; dialog "Edit label" open with Name "defect".
- Must fail when: the toast uses "defect", or the dialog resets to "bug".

### A40: Delete fails with 500
- Source: specs/web-labels/spec.md > Label dialog failures > Delete fails with 500
- Level: feature
- Arrange: loaded; `failNext('deleteLabel', { kind: 'other' })`.
- Act: Delete “bug” → "Delete label".
- Expect: dialog "Delete label “bug”?" stays open; toast "Couldn’t delete “bug”. Check your connection and try again."; row `bug` still present.
- Must fail when: the row is removed optimistically, or the dialog closes.

### A41: Chips are sorted by folded name and need no request
- Source: specs/web-labels/spec.md > Labels field > Chips sorted
- Level: feature
- Arrange: `renderLabelsField({ labels: [frontend, Bug, api] })`.
- Act: none.
- Expect: elements named "Label api", "Label Bug", "Label frontend" in that DOM order; `calls('listLabels')` is 0; no remove button inside any chip.
- Must fail when: chips render in the host's order, or the field loads labels on mount.

### A42: No labels
- Source: specs/web-labels/spec.md > Labels field > No labels
- Level: feature
- Arrange: `renderLabelsField({ labels: [] })`.
- Expect: the text "No labels" and a button "Edit labels".
- Must fail when: an empty field renders nothing.

### A43: Disabled field
- Source: specs/web-labels/spec.md > Labels field disabled > Disabled while the card saves
- Level: feature
- Arrange: `renderLabelsField({ labels: [api], disabled: true })`.
- Act: click "Edit labels".
- Expect: "Edit labels" is disabled; "Label api" shows; no dialog "Labels" opens; `calls('listLabels')` is 0.
- Must fail when: `disabled` hides the chips, or only styles the button while it still opens the picker.

### A44: Desktop popover
- Source: specs/web-labels/spec.md > Label picker presentation > Desktop popover
- Level: feature
- Arrange: stub not phone; `renderLabelsField({ labels: [] })` over `sampleLabels`.
- Act: click "Edit labels"; wait for options.
- Expect: dialog "Labels" with textbox "Find a label" that has the placeholder "Find a label" (D25), 7 checkboxes, the text "Labels are shared across boards", button "Manage labels", and no button "Done".
- Must fail when: the sheet is used on desktop, or the footer is missing.

### A45: Phone sheet
- Source: specs/web-labels/spec.md > Label picker presentation > Phone sheet
- Level: feature
- Arrange: stub phone; same field.
- Act: click "Edit labels"; wait.
- Expect: dialog "Labels" containing the title text "Labels", "Manage labels", "Find a label", 7 checkboxes and a button "Done"; the footer text "Labels are shared across boards" is not shown.
- Must fail when: the popover is used on phone (no "Done").

### A46: Checking a label changes the selection at once
- Source: specs/web-labels/spec.md > Picker toggles change the selection > Check a label
- Level: feature
- Arrange: `renderLabelsField({ labels: [api] })`; open the picker (desktop).
- Act: check "bug".
- Expect: the last `onChange` has exactly the labels with ids of `api` and `bug` (any order) as `{id, name, color}`; the picker is still open; chips "Label api" and "Label bug" show; checkbox "bug" is checked.
- Must fail when: toggles are staged until close, or `onChange` gets IDs only.

### A47: Done only closes the sheet
- Source: specs/web-labels/spec.md > Picker toggles change the selection > Close by Done
- Level: feature
- Arrange: stub phone; `labels: []`; open.
- Act: check "bug"; click "Done".
- Expect: dialog "Labels" closed; chip "Label bug" shows; `onChange` was called once in total.
- Must fail when: Done commits or reverts staged changes (an extra `onChange`).

### A48: Outside click only closes the popover
- Source: specs/web-labels/spec.md > Picker toggles change the selection > Close by outside click
- Level: feature
- Arrange: desktop; `labels: [api]`; open.
- Act: uncheck "api"; click outside the popover (on `document.body`).
- Expect: popover closed; "No labels" shows; `onChange` called once with `[]`.
- Must fail when: outside click reverts to the selection at open time.

### A49: First open shows skeleton option rows
- Source: specs/web-labels/spec.md > Picker loads on every open > First open
- Level: feature
- Arrange: `holdNext('listLabels')`; field with nothing cached.
- Act: open; check; release.
- Expect: while held, the option list has `aria-busy="true"` and no checkboxes; after release, 7 checkboxes.
- Must fail when: the empty state "You don’t have any labels yet" shows while loading.

### A50: Second open shows the cached list, then the new one
- Source: specs/web-labels/spec.md > Picker loads on every open > Second open
- Level: feature
- Arrange: field over `sampleLabels`; open, wait, close. `reset` the fake to `sampleLabels` plus `zeta`; `const release = holdNext('listLabels')`.
- Act: open again; check; release; wait.
- Expect: while held, the 7 earlier checkboxes show at once (no `aria-busy`); after release, checkbox "zeta" also shows; `calls('listLabels')` is 2.
- Must fail when: the picker skeletons on every open, or doesn't refetch on reopen.

### A51: A label created on the page shows in the picker
- Source: specs/web-labels/spec.md > Picker loads on every open > Label created on the Labels page
- Level: feature
- Arrange: one `LabelsTestProviders` with `LabelsPageRoot` and the field host; `reset` without `infra`; page loaded.
- Act: create "infra" on the page; `holdNext('listLabels')`; open the picker.
- Expect: checkbox "infra" shows while the picker's reload is still held (from the shared cache).
- Must fail when: page and picker use different query keys or clients.

### A52: Picker load fails with nothing cached
- Source: specs/web-labels/spec.md > Picker load failure > Fails without an earlier list
- Level: feature
- Arrange: `failNext('listLabels', { kind: 'other' })`.
- Act: open the picker.
- Expect: "Couldn't load your labels" (straight apostrophe U+0027, D25) and button "Try again" inside dialog "Labels"; clicking "Try again" shows the 7 checkboxes.
- Must fail when: a failed load shows the no-labels state, or the picker reuses the page's string with the curly apostrophe.

### A53: Reload fails while a list is cached
- Source: specs/web-labels/spec.md > Picker load failure > Fails with an earlier list
- Level: feature
- Arrange: open once, wait, close; `failNext('listLabels', { kind: 'other' })`.
- Act: open again; wait until `calls('listLabels')` is 2 and the request settled.
- Expect: the 7 checkboxes still show; no "Couldn’t load your labels".
- Must fail when: the picker reads `isError` instead of "error and no data".

### A54: Labels missing from a successful load leave the selection
- Source: specs/web-labels/spec.md > Gone labels leave the selection > Label deleted elsewhere
- Level: feature
- Arrange: fake has `api` but not `old`; `renderLabelsField({ labels: [api, old] })`.
- Act: open the picker; wait.
- Expect: `onChange` called with exactly `[api]` (same object as passed); chip "Label old" disappears.
- Must fail when: gone labels are kept until save.

### A55: A failed load changes nothing
- Source: specs/web-labels/spec.md > Gone labels leave the selection > Failed load
- Level: feature
- Arrange: `labels: [old]`; `failNext('listLabels', { kind: 'other' })`.
- Act: open; wait for the error.
- Expect: `onChange` not called; chip "Label old" still shows.
- Must fail when: a failed load is treated as an empty list and drops everything.

### A56: Search is case-insensitive contains
- Source: specs/web-labels/spec.md > Picker search > Case-insensitive match
- Level: feature
- Arrange: fake `reset([api, Bug, debug])`; open.
- Act: type "BUG" in "Find a label".
- Expect: checkboxes exactly "Bug", "debug" in that order.
- Must fail when: matching is case-sensitive or prefix-only.

### A57: Search trims the query
- Source: specs/web-labels/spec.md > Picker search > Surrounding spaces
- Level: feature
- Arrange: `reset([api, Bug])`; open.
- Act: type "  bug ".
- Expect: only checkbox "Bug".
- Must fail when: the untrimmed query is used (no match).

### A58: Spaces-only search shows all
- Source: specs/web-labels/spec.md > Picker search > Spaces only
- Level: feature
- Arrange: `sampleLabels`; open.
- Act: type "   ".
- Expect: all 7 checkboxes; no "No labels match".
- Must fail when: a blank query is matched literally.

### A59: No match message
- Source: specs/web-labels/spec.md > Picker search > No match
- Level: feature
- Arrange: `sampleLabels`; open.
- Act: type " zzz ".
- Expect: "No labels match “zzz”." (trimmed query, D21); no checkboxes.
- Must fail when: no-match shows the no-labels-yet state or nothing, or the message quotes the raw " zzz ".

### A60: Picker with no labels at all
- Source: specs/web-labels/spec.md > Picker without labels > No labels at all
- Level: feature
- Arrange: `reset([])`; `labels: []`.
- Act: open.
- Expect: "You don’t have any labels yet", "Create labels on the Labels page, then come back to add them to this card.", button "Go to Labels"; no textbox "Find a label".
- Must fail when: the search field still renders.

### A61: Manage labels closes the picker and asks the host
- Source: specs/web-labels/spec.md > Manage labels > Manage labels
- Level: feature
- Arrange: desktop; open the picker.
- Act: click "Manage labels".
- Expect: dialog "Labels" closed; `onManageLabels` called once; `calls('createLabel')` is 0.
- Must fail when: the button navigates without closing the popover, or isn't wired.

### A62: Row buttons are named
- Source: specs/web-labels/spec.md > Labels accessible names > Row buttons
- Level: feature
- Arrange: loaded `sampleLabels`.
- Expect: buttons "Edit “bug”" and "Delete “bug”" exist (curly quotes U+201C/U+201D).
- Must fail when: the buttons are icon-only without a name or use straight quotes.

### A63: Red swatch is announced as selected
- Source: specs/web-labels/spec.md > Labels accessible names > Selected swatch
- Level: feature
- Arrange: New label dialog open.
- Expect: in radiogroup "Color", radio "Red" is checked (`aria-checked` true / `toBeChecked`).
- Must fail when: swatches are buttons without a radio role or name.

### A64: Chip is named "Label {name}"
- Source: specs/web-labels/spec.md > Labels accessible names > Chip
- Level: feature
- Arrange: field with `labels: [api]`.
- Expect: an element with accessible name "Label api".
- Must fail when: the chip is named "api" only.

### A65: Tablet loading uses the desktop loading layout
- Source: specs/web-labels/spec.md > Labels sizes without their own frame > Tablet loading
- Level: feature (plus C25)
- Arrange: `holdNext('listLabels')`; 834 px is not phone by `PHONE_MEDIA_QUERY` (see C25).
- Act: render.
- Expect: in the wide header, heading "Labels" and "New label", no count; the list is `aria-busy="true"` with skeleton rows. The visual size switch itself is CSS; besides C25, it is checked by hand on the preview page (D24, a plain task, not part of this plan).
- Must fail when: the wide header doesn't render a loading layout (for example it shows only after load).

### A66: Phone Edit dialog uses the New label dialog layout
- Source: specs/web-labels/spec.md > Labels sizes without their own frame > Phone edit
- Level: feature
- Arrange: loaded.
- Act: open New label, read the class lists of "Cancel" and "Create label" and of the button row; close; open Edit “bug”, read "Cancel" and "Save".
- Expect: Edit's buttons and button row have the same layout classes as New label's (D24 keeps this class-level test; the visual check is a manual preview task).
- Must fail when: the Edit dialog uses a different footer without the phone full-width variant.

### A67: A clash appears while typing after the first submit
- Source: specs/web-labels/spec.md > Label validation timing > Clash appears while typing; decisions.md D20
- Level: feature
- Arrange: `reset([Bug])`; loaded; New label dialog open; click "Create label" with an empty name ("Enter a name." shows).
- Act: type "bug" (no submit).
- Expect: "You already have a label named “bug”." shows; "Enter a name." is gone; "Create label" is disabled; `calls('createLabel')` 0.
- Must fail when: the clash check runs only on submit, so the button turns enabled with a clashing name.

### A68: Typing clears a server clash error
- Source: specs/web-labels/spec.md > Label validation timing > Server error cleared by typing; decisions.md D20
- Level: feature
- Arrange: `reset` without `infra`; loaded; then `reset` the fake to include `infra` behind the page's back; New label; type "infra"; submit; "You already have a label named “infra”." shows and the reload has finished.
- Act: type "2" (name "infra2").
- Expect: the message is gone; "Create label" is enabled.
- Must fail when: a server field error stays until the next submit.

### A69: The clash message quotes the normalized name
- Source: specs/web-labels/spec.md > Local label name clash > Normalized name in the message; decisions.md D21
- Level: feature
- Arrange: `reset([Café])`; loaded; New label dialog open.
- Act: type "  café "; submit.
- Expect: "You already have a label named “café”." (no surrounding spaces); `calls('createLabel')` 0.
- Must fail when: the message quotes the raw input ("“  café ”"), or the untrimmed name is compared and the clash is missed.

### A70: Create sends the trimmed name
- Source: specs/web-labels/spec.md > Label requests send the normalized name once > Trimmed name sent; decisions.md D21
- Level: feature
- Arrange: data access wrapped to record `createLabel` arguments; loaded.
- Act: New label; type "  backend "; submit.
- Expect: `createLabel` was called once with `{ name: 'backend', color: 'red' }`.
- Must fail when: the dialog checks the normalized name but sends the raw input (the fake would hide this by normalizing on its own, which is why the arguments are recorded).

### A71: Activating Create label twice sends one request
- Source: specs/web-labels/spec.md > Label requests send the normalized name once > Double submit
- Level: feature
- Arrange: `const release = holdNext('createLabel')`; New label; type "backend".
- Act: double-click "Create label" (`user.dblClick`); release.
- Expect: `calls('createLabel')` is 1; one row `backend`.
- Must fail when: the second click goes out before the disabled state renders and the VM doesn't ignore a submit while pending.

### A72: Session end while creating shows nothing
- Source: specs/web-labels/spec.md > Session end during a label request > Session ends while creating; decisions.md D22
- Level: feature
- Arrange: `failNext('createLabel', { kind: 'sessionEnded' })`; New label; type "backend".
- Act: submit; wait until "Create label" no longer has `aria-busy`.
- Expect: no toast text ("Couldn’t create the label…" absent); nothing under Name; dialog "New label" still open with "backend".
- Must fail when: `sessionEnded` falls into the `other` branch and shows the failure toast, or closes the dialog.

### A73: Adding only spaces is not a change
- Source: specs/web-labels/spec.md > Edit label result > Only spaces added; decisions.md D21
- Level: feature
- Arrange: loaded `sampleLabels`.
- Act: Edit “bug”; type " " at the end (name "bug "); Save.
- Expect: dialog closed; `calls('updateLabel')` 0.
- Must fail when: the unchanged check compares the raw input with the stored name.

### A74: Search finds a composed name from a decomposed query
- Source: specs/web-labels/spec.md > Picker search > Decomposed accent; decisions.md D21
- Level: feature
- Arrange: `reset([api, Café])` (composed `é`); open the picker.
- Act: type "cafe\u0301" (e + U+0301).
- Expect: only checkbox "Café".
- Must fail when: the query is folded without NFC, so "café" (decomposed) never contains-matches "café" (composed).

### A75: Server clash quotes the normalized name
- Source: specs/web-labels/spec.md > Server label name clash > Server clash quotes the normalized name; decisions.md D21
- Level: feature
- Arrange: `reset` without `infra`; render and wait; then `reset` the fake to include `infra` behind the page's back.
- Act: New label; type "  infra "; submit.
- Expect: "You already have a label named “infra”." under Name; no message containing "  infra ".
- Must fail when: the message interpolates the raw field value instead of the normalized name that was sent.

### A76: Create label enables again when the reload after a failed create fails
- Source: specs/web-labels/spec.md > Reload after a failed create > Reload after a failed create also fails
- Level: feature
- Arrange: loaded; `failNext('createLabel', { kind: 'other' })`; `failNext('listLabels', { kind: 'other' })`.
- Act: New label; type "backend"; submit; wait for the toast and for `calls('listLabels')` to reach 2.
- Expect: "Create label" is enabled; Name still has "backend"; dialog "New label" is open; the rows from the first load still show.
- Must fail when: the button waits for a successful reload, so it stays disabled after the reload fails.

## Component tests

### C01: foldCase applies full folding, beyond lowercase
- Source: design.md section 2; decisions.md D12; shared `domain-label` › Label names are unique per user ignoring case
- Level: unit (`src/core/utils/foldCase.test.ts`)
- Unit under test: `foldCase(value)`
- Technique: break vector: case folding
- Arrange / Act: `it.each` over `["Straße", "strasse"]`, `["ΣΑΣ", "σασ"]`, `["ς", "σ"]`, `["ﬁ", "fi"]`, `["İ", "i̇"]` (i + U+0307).
- Expect: each folds to the given value.
- Must fail when: `foldCase` uses `toLowerCase()` (keeps `ß`, `ς`, `ﬁ`).

### C02: foldCase is locale-independent
- Source: design.md section 2 ("locale-independent"); shared `domain-label`
- Level: unit
- Unit under test: `foldCase`
- Technique: break vector: locale case (Turkish I)
- Act: `foldCase("I")`, `foldCase("BUG")`.
- Expect: `"i"`, `"bug"` (never `"ı"`).
- Must fail when: it uses `toLocaleLowerCase('tr')` or the runtime locale.

### C03: foldCase leaves already-folded and non-cased text unchanged
- Source: design.md section 2
- Level: unit
- Unit under test: `foldCase`
- Technique: equivalence class
- Act: `foldCase("看板 👍 a_1")`, `foldCase("")`.
- Expect: unchanged input; `""`.
- Must fail when: the wrapper strips or normalizes characters (for example trims or removes emoji).

### C04: compareFoldedNames orders as shared Label list order
- Source: design.md section 2; shared `api-conventions` › Label list order (both scenarios)
- Level: unit
- Unit under test: `compareFoldedNames`
- Technique: equivalence classes
- Act: sort `["frontend", "Bug", "api"]` and `["Zebra", "Äpfel", "apple"]` with it; compare `"a"` with `"ab"`; compare `"Straße"` with `"STRASSE"`.
- Expect: `api, Bug, frontend`; `apple, Zebra, Äpfel`; negative; `0`.
- Must fail when: it uses `localeCompare` (puts `Äpfel` first) or compares unfolded.

### C05: compareFoldedNames compares code points, not UTF-16 units
- Source: design.md section 2 ("code point by code point"); shared `domain-card` › Card labels are a set sorted by name
- Level: unit
- Unit under test: `compareFoldedNames`
- Technique: break vector: astral characters
- Act: `compareFoldedNames("\u{1D538}", "～")` and the reverse.
- Expect: positive, then negative (U+FF5E < U+1D538).
- Must fail when: it uses `<` on strings (surrogate 0xD835 sorts before 0xFF5E).

### C06: compareFoldedNames is antisymmetric for equal prefixes
- Source: design.md section 2
- Level: unit
- Unit under test: `compareFoldedNames`
- Technique: boundary (one string a prefix of the other, after folding)
- Act: `compareFoldedNames("STRASSEN", "straße")`.
- Expect: positive (`strassen` is longer than `strasse`).
- Must fail when: comparison stops at the shorter length and returns 0.

### C07: Board view sortLabels keeps the given order of fold-equal names
- Source: design.md section 2 (new `Straße`/`STRASSE` test); decisions.md D12
- Level: unit (`sortLabels.test.ts`, existing tests stay)
- Unit under test: `sortLabels`
- Technique: break vector: case folding + stability
- Act: `it.each` given orders `["Straße", "STRASSE"]` and `["STRASSE", "Straße"]`.
- Expect: the output equals the given order.
- Must fail when: `sortLabels` still uses `toLocaleLowerCase('en-US')` (`straße` > `strasse`, so one order flips).

### C08: Board view sortLabels orders by folded code points
- Source: decisions.md D12; shared `domain-card` › Card labels are a set sorted by name
- Level: unit
- Unit under test: `sortLabels`
- Technique: break vector: folding changes the order
- Act: `sortLabels` of `["st", "ßa"]`.
- Expect: `["ßa", "st"]` (`ssa` < `st`).
- Must fail when: it compares lowercased names (`ß` U+00DF > `s`).

### C09: checkLabelName length boundaries
- Source: design.md section 3; shared `domain-label` › Label name; specs > Label name checks
- Level: unit (`labelName.test.ts`)
- Unit under test: `checkLabelName`, `LABEL_NAME_MAX`
- Technique: boundary
- Act: `it.each` lengths 0, 1, 30, 31 of `"a"`.
- Expect: 0 → empty error; 1 and 30 → no error; 31 → too-long error; `LABEL_NAME_MAX` is 30.
- Must fail when: the max is 29 or 31, or empty passes.

### C10: checkLabelName counts code points
- Source: shared `text-length` › Length is counted in Unicode code points
- Level: unit
- Unit under test: `checkLabelName`
- Technique: break vector: UTF-16 length
- Act: `"👍".repeat(30)` (60 UTF-16 units); `"a" + "👨‍👩‍👧".repeat(6)` (31 code points).
- Expect: no error; too-long error.
- Must fail when: it uses `.length` (first fails) or counts graphemes (second passes).

### C11: checkLabelName normalizes before checking
- Source: shared `text-length` › Text is normalized before validation; specs > Label name checks
- Level: unit
- Unit under test: `checkLabelName`
- Technique: break vector: combining marks, Unicode whitespace
- Act: `"é".repeat(30)`; `"　bug\u0085"`.
- Expect: no error and normalized value `"é".repeat(30)`; no error and value `"bug"`.
- Must fail when: it counts before NFC (60 > 30) or trims with `String.trim` only (keeps U+0085).

### C12: checkLabelName rejects control characters inside, accepts them at the edges
- Source: shared `text-length` › Invalid characters are rejected; specs > Label name checks > Pasted tab
- Level: unit
- Unit under test: `checkLabelName`
- Technique: equivalence classes
- Act: `it.each` `"bug\tfix"`, `"bug\nfix"`, `"bug\r\nfix"`, `"a\u0000b"`, `"a\uD83Db"`; separately `"\tbug\n"`.
- Expect: control-character error for each; `"\tbug\n"` has no error and value `"bug"`.
- Must fail when: the multi-line rule is used for the name, or edge whitespace is rejected instead of trimmed.

### C13: labelNameErrorKey gives local errors and their server codes the same key
- Source: design.md section 3 ("shared by local checks and server codes"); decisions.md D13
- Level: unit
- Unit under test: `labelNameErrorKey`
- Technique: decision table
- Act: pair each local error from `checkLabelName` ("" → empty, 31 chars → too long, "a\tb" → control) with `"REQUIRED"`, `"TOO_LONG"`, `"INVALID_CHARACTER"`.
- Expect: each pair gives the same key, and the three keys differ from each other.
- Must fail when: a server code maps to a different message than the matching local error, or two errors share a key.

### C14: Server TOO_LONG and REQUIRED map at feature level
- Source: specs > Label server field errors; decisions.md D13
- Level: feature (`LabelDialog` through `renderLabelsPage`)
- Unit under test: `useLabelDialogViewModel` with `labelNameErrorKey`
- Technique: equivalence class
- Arrange: `it.each` `failNext('createLabel', invalid name/REQUIRED)` and `invalid name/INVALID_CHARACTER`.
- Act: submit "ok".
- Expect: "Enter a name." and "Use a single line without control characters." respectively, under Name.
- Must fail when: only TOO_LONG is wired from the server and others fall to the toast.

### C15: labelNameErrorKey falls back for unknown codes
- Source: design.md section 3; specs > Label server field errors > Unknown name code; shared `api-errors` › Clients handle unknown error codes by status
- Level: unit
- Unit under test: `labelNameErrorKey`
- Technique: break vector: unknown values, prototype keys
- Act: `it.each` `"NEW_CODE"`, `""`, `"too_long"`, `"__proto__"`, `"toString"`.
- Expect: each equals `labelNameErrorKey("INVALID_CHARACTER")`.
- Must fail when: lookup uses a plain object (`"toString"` returns a function), or matching ignores case.

### C16: sortLabelsByName returns a sorted copy
- Source: design.md section 3
- Level: unit (`labelList.test.ts`)
- Unit under test: `sortLabelsByName`
- Technique: break vector: mutating sort
- Arrange: `Object.freeze` an array of `{ name, extra }` objects `b`, `a`.
- Act: sort.
- Expect: new array `a`, `b` with the same objects (`extra` kept); input still `b`, `a`.
- Must fail when: it calls `.sort()` on the input (throws on frozen) or maps to `Label` and drops fields.

### C17: sortLabelsByName uses folded code point order and is stable
- Source: design.md section 3; shared `domain-card` › Sorted by name
- Level: unit
- Unit under test: `sortLabelsByName`
- Technique: equivalence class + stability
- Act: `["frontend", "Bug", "api"]`; `["STRASSE", "Straße"]`.
- Expect: `api, Bug, frontend`; `STRASSE, Straße`.
- Must fail when: it sorts by raw string or isn't stable for fold-equal names.

### C18: findNameClash decision table
- Source: design.md section 3; specs > Local label name clash
- Level: unit
- Unit under test: `findNameClash(labels, name, exceptId?)`
- Technique: decision table (folded match × exceptId)
- Arrange: labels `Bug` (id b), `Straße` (id s).
- Act / Expect:
  - `"bug"` → `Bug` (same object)
  - `"STRASSE"` → `Straße`
  - `"bug"`, exceptId `b` → `undefined`
  - `"bug"`, exceptId `s` → `Bug`
  - `"bu"` → `undefined` (equality, not contains)
  - `[]`, `"bug"` → `undefined`
- Must fail when: exceptId is ignored, matching uses contains, or the wrong label is returned.

### C19: filterLabels folded contains, literal, order kept
- Source: design.md section 3; decisions.md D8; specs > Picker search
- Level: unit
- Unit under test: `filterLabels`
- Technique: equivalence classes, break vector: regex characters
- Arrange: labels `api`, `Bug`, `debug`, `Straße`, `a.b`.
- Act / Expect: `"BUG"` → `Bug, debug`; `"SS"` → `Straße`; `"."` → `a.b` only; `"a.b"` → `a.b`; with `Café` (composed) added, `"cafe\u0301"` → `Café` (design.md section 3: query normalized before folding).
- Must fail when: it builds a `RegExp` from the query (`.` matches everything) or lowercases instead of folding.

### C20: filterLabels returns all for blank queries
- Source: decisions.md D8; specs > Picker search > Spaces only
- Level: unit
- Unit under test: `filterLabels`
- Technique: boundary (empty, whitespace-only)
- Act: `it.each` `""`, `"   "`, `"\t"`, `"　"`; plus `"​"`.
- Expect: first four return all labels in input order (input not mutated); `"​"` returns `[]` (not whitespace, matches nothing in the set).
- Must fail when: blank queries return `[]`, or every non-ASCII character is stripped.

### C21: dropGoneLabels by ID, keeping order and identity
- Source: design.md section 3; decisions.md D9
- Level: unit
- Unit under test: `dropGoneLabels`
- Technique: equivalence classes
- Arrange: selected `[z(id 1, name "zeta"), a(id 2), old(id 3)]`; loaded has ids 1 (renamed "omega") and 2, and a label named "old" with id 9.
- Act / Expect: result is `[z, a]` (the same objects, same order). With loaded `[]` → `[]`. With selected `[]` → `[]`.
- Must fail when: matching is by name (keeps old, drops z), or the result takes loaded objects or re-sorts.

### C22: labelsErrorOf
- Source: design.md section 4
- Level: unit
- Unit under test: `labelsErrorOf`
- Technique: equivalence classes
- Act: `new LabelsError({ kind: 'notFound' })`; `new Error('x')`; `"x"`; `undefined`; `{ error: { kind: 'notFound' } }`.
- Expect: `{ kind: 'notFound' }`; then `{ kind: 'other' }` for each of the rest.
- Must fail when: it duck-types the plain object as a `LabelsError`, or throws on `undefined`.

### C23: useIsPhoneLayout reads matchMedia with PHONE_MEDIA_QUERY
- Source: design.md section 7
- Level: screen (`renderHook`, `core/ui/useIsPhoneLayout.test.tsx`)
- Unit under test: `useIsPhoneLayout`, `PHONE_MEDIA_QUERY`
- Technique: equivalence classes
- Arrange: `matchMedia` stub recording queries, `matches` true, then false in a second render.
- Expect: returns `true` and `false`; the queried string equals `PHONE_MEDIA_QUERY`, which is `"(width < 640px), (height < 480px)"`.
- Must fail when: the hook checks `innerWidth` only (ignores the height clause) or queries another string.

### C24: useIsPhoneLayout follows changes and unsubscribes
- Source: design.md section 7 ("Updates on resize")
- Level: screen (`renderHook`)
- Unit under test: `useIsPhoneLayout`
- Technique: state transition
- Arrange: stub whose listeners the test can fire.
- Act: fire `change` with `matches: true`, then `false`; unmount.
- Expect: `false → true → false`; after unmount the stub has no listeners.
- Must fail when: the value is read once on mount, or the listener leaks.

### C25: theme.css phone variant uses PHONE_MEDIA_QUERY
- Source: design.md section 7 (theme test); AGENTS.md breakpoints in one place
- Level: unit (node, reads `src/**/theme.css` as text)
- Unit under test: `PHONE_MEDIA_QUERY`
- Technique: drift check
- Act: extract the `phone` custom variant's media query from `theme.css`.
- Expect: equals `PHONE_MEDIA_QUERY`.
- Must fail when: one of the two breakpoints changes alone.

### C26: In-memory data access lists in folded-name order
- Source: design.md section 8; shared `api-conventions` › Label list order
- Level: unit (`createInMemoryLabelsDataAccess.test.ts`)
- Unit under test: `createInMemoryLabelsDataAccess`
- Technique: equivalence class
- Arrange: seed `Zebra`, `Äpfel`, `apple`. Also default seed.
- Expect: `listLabels()` → `apple, Zebra, Äpfel`; default seed returns the 7 `sampleLabels` names `api, bug, design, docs, infra, mobile, web`.
- Must fail when: the fake keeps insertion order, making acceptance order tests vacuous.

### C27: In-memory create follows the backend rules
- Source: design.md section 8; shared `domain-label`, `text-length`, `api-errors`
- Level: unit
- Unit under test: `createLabel` of the fake
- Technique: decision table
- Act / Expect:
  - `"  backend "` → stored and returned as `"backend"`, appears in `listLabels` at its sorted position.
  - `"STRASSE"` with `Straße` seeded → rejects `LabelsError` `invalid` with `name`/`ALREADY_USED`; nothing stored.
  - 31 chars → `invalid` `name`/`TOO_LONG` with `max` 30; `"   "` → `REQUIRED`; `"a\tb"` → `INVALID_CHARACTER`.
- Must fail when: the fake accepts duplicates or invalid names, so local-check tests can't be told from server tests.

### C28: In-memory update and delete handle not found and own case variant
- Source: design.md section 8; shared `api-errors` › Uniqueness clashes are conflicts
- Level: unit
- Unit under test: fake `updateLabel`, `deleteLabel`
- Technique: state transition (after delete)
- Act / Expect: update `bug` to `"Bug"` → succeeds; update to `"API"` → `ALREADY_USED`; update with `{ color: 'teal' }` only keeps the name; delete `bug` twice → second rejects `notFound`; update unknown id → `notFound`.
- Must fail when: the own label counts as a clash, or a missing id silently succeeds.

### C29: In-memory controls
- Source: design.md section 8
- Level: unit
- Unit under test: `failNext`, `holdNext`, `applyThenFailNextCreate`, `calls`, `reset`, `labels`
- Technique: state transition
- Act / Expect: `failNext('listLabels', other)` fails only the next list call; `holdNext('createLabel')` keeps the promise pending until release; `applyThenFailNextCreate()` stores the label and rejects `other`; `calls` counts each method separately including failed calls; returned objects are copies (mutating them doesn't change `labels()`).
- Must fail when: a failure sticks for all calls, or failed calls are not counted (breaking "sent exactly once").

### C30: useLabelsDataAccess outside its provider throws
- Source: design.md section 4
- Level: screen (`renderHook` without provider)
- Unit under test: `useLabelsDataAccess`
- Technique: forbidden state
- Expect: throws.
- Must fail when: it returns `undefined` and the failure appears later as a confusing load error.

### C31: Count hidden outside ready and uses en-US grouping
- Source: specs > Label count (requirement text)
- Level: screen (`LabelsPageScreen` with props)
- Unit under test: `LabelsPageScreen`
- Technique: equivalence classes + boundary (999 / 1,000)
- Act: `it.each` states loading, empty, error → no text matching `/\d[\d,]* labels?$/`; ready with 999 and 1,000 labels.
- Expect: "999 labels"; "1,000 labels".
- Must fail when: the count is shown in the empty state ("0 labels") or formatted without grouping ("1000 labels").

### C32: Empty state New label sends openNew
- Source: specs > Labels page empty state; design.md section 5
- Level: screen
- Unit under test: `LabelsPageScreen`
- Technique: equivalence class
- Arrange: state empty; spy `onAction`.
- Act: click the empty state's "New label".
- Expect: `onAction({ type: 'openNew' })`.
- Must fail when: the empty-state button sends another action or nothing.

### C33: No refresh control in any page state
- Source: specs > Labels page layout per size; decisions.md D16
- Level: screen
- Unit under test: `LabelsPageScreen`
- Technique: equivalence classes
- Act: `it.each` loading, error, empty, ready.
- Expect: no button whose name matches `/refresh/i`, in header or app bar.
- Must fail when: a refresh button appears in any one state.

### C34: Deleting the last label shows the empty state
- Source: specs > Delete label dialog; > Labels page empty state; > Label count
- Level: feature
- Unit under test: `LabelsPageRoot`, `useDeleteLabel`
- Technique: state transition (ready → empty)
- Arrange: `reset([api])`.
- Act: delete `api`.
- Expect: "No labels yet" shows; no count text; `calls('listLabels')` stays 1.
- Must fail when: the page derives `empty` only from the first load and keeps a ready list with no rows.

### C35: Creating the first label leaves the empty state
- Source: specs > Create label result; > Label count
- Level: feature
- Unit under test: `LabelsPageRoot`, `useCreateLabel`
- Technique: state transition (empty → ready)
- Arrange: `reset([])`.
- Act: empty state "New label"; create "api".
- Expect: row `api`; "1 label"; "No labels yet" gone.
- Must fail when: the cache insert doesn't change the status.

### C36: Create while the first load runs gives exactly one row
- Source: specs > Local label name clash without current labels; design.md section 4 (cache insert)
- Level: feature
- Unit under test: `useCreateLabel` with an unloaded cache
- Technique: break vector: ordering (mutation finishes before the query)
- Arrange: `reset([api])`; `const release = holdNext('listLabels')`.
- Act: create "backend" (resolves); then release the list.
- Expect: rows `api`, `backend`, each exactly once.
- Must fail when: inserting into an `undefined` cache throws, or the insert and the loaded list both add `backend`.

### C37: Clash check is skipped in the load error state
- Source: specs > Local label name clash without current labels ("loading or load error"); decisions.md D19
- Level: feature
- Unit under test: `useLabelDialogViewModel`
- Technique: state (error)
- Arrange: fake has `bug`; `failNext('listLabels', other)`; page shows the error.
- Act: phone or wide "New label"; submit "bug".
- Expect: `calls('createLabel')` is 1; then the server clash message "You already have a label named “bug”.".
- Must fail when: the check uses stale data or `[]` from an errored query to decide.

### C38: Swatches: 20 radios in palette order
- Source: specs > Label dialog content; decisions.md D10; design.md section 6
- Level: feature (or screen of `LabelDialog` inside providers)
- Unit under test: `LabelDialog`
- Technique: boundary (first, last, count)
- Act: open New label.
- Expect: radiogroup "Color" has 20 radios; their names lowercased equal `LABEL_COLORS` from `@/core/ui` in order; first "Red", last "Slate".
- Must fail when: the palette is sorted alphabetically or a color is missing.

### C39: Cancel discards input; reopening shows defaults
- Source: specs > Label dialog content > New label defaults
- Level: feature
- Unit under test: `LabelDialog`, page dialog state
- Technique: state transition (reopen)
- Act: New label; type "x"; click "Violet"; Cancel; New label again.
- Expect: Name empty, "Red" checked, no error; `calls('createLabel')` 0.
- Must fail when: dialog state survives closing.

### C40: Create sends the chosen color
- Source: specs > Create label result; design.md section 1
- Level: feature
- Unit under test: `useLabelDialogViewModel` submit
- Technique: equivalence class
- Act: create "backend" with "Violet".
- Expect: the fake's `labels()` has `{ name: 'backend', color: 'violet' }`.
- Must fail when: the default red is always sent.

### C41: Enter submits, and a second Enter while saving sends nothing
- Source: specs > Label requests send the normalized name once; design.md section 5 (the VM ignores `submit` while its mutation is pending)
- Level: feature
- Unit under test: `useLabelDialogViewModel`
- Technique: break vector: duplicate action by keyboard
- Arrange: `const release = holdNext('createLabel')`.
- Act: type "backend"; press Enter; press Enter again in the Name field; release.
- Expect: `calls('createLabel')` is 1; one row `backend`; dialog closed.
- Must fail when: Enter doesn't submit, or the form's submit handler bypasses the pending guard (the button is disabled, but the form still submits on Enter).

### C42: While saving, fields and Cancel are disabled and outside click doesn't close
- Source: specs > Saving in label dialogs; decisions.md D14
- Level: feature
- Unit under test: `LabelDialog`
- Technique: state (saving)
- Arrange: `holdNext('createLabel')`; submit "backend".
- Act: inspect; click outside the dialog.
- Expect: textbox "Name", all radios and "Cancel" are disabled; "Create label" is disabled and has `aria-busy="true"` (D23); dialog still open. After release it no longer has `aria-busy`.
- Must fail when: only Escape is blocked, or the Name field stays editable during the save.

### C43: Edit with color only sends only the color
- Source: design.md section 1 (`updateLabel` "Sends only the fields that changed"); shared `api-conventions` › Updates are partial
- Level: feature
- Unit under test: `useLabelDialogViewModel`, `useUpdateLabel`
- Technique: equivalence class
- Arrange: wrap the fake so the test records `updateLabel` arguments.
- Act: Edit “bug”; click "Teal"; Save.
- Expect: called with `('<bug id>', { color: 'teal' })`; row `bug` keeps its position.
- Must fail when: the dialog always sends both fields.

### C44: Rename sorts by code point, not by locale
- Source: specs > Edit label result; shared `api-conventions` › Label list order
- Level: feature
- Unit under test: `useUpdateLabel` cache re-sort
- Technique: break vector: non-ASCII ordering
- Arrange: `reset([api, bug, web])`.
- Act: rename `api` to "Äpfel".
- Expect: rows `bug`, `web`, `Äpfel`.
- Must fail when: the re-sort uses `localeCompare`.

### C45: Server clash on edit shows the message and reloads
- Source: specs > Server label name clash; design.md section 4 (`useUpdateLabel` invalidates on ALREADY_USED)
- Level: feature
- Unit under test: `useUpdateLabel`
- Technique: equivalence class (update vs create)
- Arrange: loaded without `infra`; `reset` the fake to add `infra`.
- Act: Edit “bug”; rename to "infra"; Save.
- Expect: "You already have a label named “infra”." under Name; dialog "Edit label" open; `calls('listLabels')` 2.
- Must fail when: only the create mutation handles ALREADY_USED.

### C46: Clash check composes a decomposed name, and the message shows the composed name
- Source: specs > Local label name clash ("normalized name", "normalized entered name"); decisions.md D21; shared `text-length` › Decomposed text is composed
- Level: feature
- Unit under test: `useLabelDialogViewModel`
- Technique: break vector: combining marks
- Arrange: `reset([Café])` with a composed `é` (U+00E9).
- Act: submit `"cafe\u0301"` (e + U+0301).
- Expect: "You already have a label named “café”." with a composed `é` (U+00E9); `calls('createLabel')` 0.
- Must fail when: the comparison skips NFC (no clash, request sent), or the message quotes the decomposed raw input.

### C47: Field-less invalid with a color error shows the toast
- Source: specs > Label dialog failures ("error that can't be shown under the Name field"); decisions.md D19
- Level: feature
- Unit under test: `useLabelDialogViewModel` error mapping
- Technique: equivalence class
- Arrange: `failNext('createLabel', { kind: 'invalid', fields: [{ field: 'color', code: 'INVALID_VALUE' }] })`.
- Act: submit "backend".
- Expect: toast "Couldn’t create the label. Check your connection and try again."; nothing under Name; dialog open.
- Must fail when: any `invalid` is mapped onto the Name field.

### C48: Create label re-enables even when the post-failure reload fails
- Source: specs > Label dialog failures ("until that reload finishes")
- Level: feature
- Unit under test: `useLabelDialogViewModel.canSubmit`
- Technique: state transition (reload failure)
- Arrange: `failNext('createLabel', other)`; after the create fails, `failNext('listLabels', other)` is already queued.
- Act: submit; wait for the reload to settle.
- Expect: "Create label" enabled again; dialog open with input.
- Must fail when: the button waits for a successful reload and stays disabled for good.

### C49: Delete dialog: Cancel, double confirm, saving state
- Source: specs > Delete label dialog; > Saving in label dialogs
- Level: feature
- Unit under test: `DeleteLabelDialog`, `useDeleteLabelDialogViewModel`
- Technique: state transitions
- Act / Expect: Cancel → closed, `calls('deleteLabel')` 0. With `holdNext('deleteLabel')`: double-click "Delete label" → `calls` 1; "Cancel" disabled; Escape keeps the dialog open; release → closed.
- Must fail when: delete has no saving guard.

### C50: Unchecking and re-checking never duplicates
- Source: specs > Picker toggles change the selection ("each label at most once"); shared `domain-card` › No duplicate labels
- Level: feature
- Unit under test: `useLabelPickerViewModel` toggle
- Technique: break vector: duplicates, stale objects
- Arrange: field with `labels: [{ ...bug }]` (a copy, not the loaded object).
- Act: open; checkbox "bug" is checked; uncheck; check; check "api".
- Expect: `onChange` calls: `[]`, `[bug]`, then `bug` and `api` each once.
- Must fail when: checked state or toggling compares by object identity.

### C51: Escape closes the picker without a change
- Source: specs > Picker toggles change the selection; decisions.md D6
- Level: feature
- Unit under test: `LabelPicker`
- Technique: equivalence classes (popover, sheet)
- Act: `it.each` phone/desktop: open, check "bug", press Escape.
- Expect: dialog "Labels" closed; `onChange` called once (the toggle); chip "Label bug" shows.
- Must fail when: Escape reverts the draft.

### C52: Query resets when the picker closes
- Source: design.md section 5 ("The query resets when the picker closes")
- Level: feature
- Unit under test: `useLabelPickerViewModel`
- Technique: state transition (close, reopen)
- Act: open; type "bug"; close by Escape; open.
- Expect: "Find a label" is empty; 7 checkboxes.
- Must fail when: the query survives a close.

### C53: No onChange when a successful load drops nothing
- Source: design.md section 5 ("when that drops something"); decisions.md D9
- Level: feature
- Unit under test: `useLabelPickerViewModel`
- Technique: break vector: spurious draft change
- Arrange: `labels: [api]` (present on the server).
- Act: open; wait; close; open; wait.
- Expect: `onChange` never called.
- Must fail when: the VM calls `onChange(dropGoneLabels(...))` after every fetch, which marks the card draft dirty.

### C54: All selected labels gone with an empty load
- Source: specs > Gone labels leave the selection; > Picker without labels
- Level: feature
- Unit under test: `useLabelPickerViewModel`
- Technique: boundary (empty loaded list)
- Arrange: `reset([])`; `labels: [old]`.
- Act: open.
- Expect: `onChange([])`; "You don’t have any labels yet"; "No labels" in the field.
- Must fail when: the drop is skipped for the empty status.

### C55: Picker Try again reloads with skeletons
- Source: specs > Picker load failure
- Level: feature
- Unit under test: `useLabelPickerViewModel` retry
- Technique: state transition (error → loading → ready)
- Arrange: `failNext('listLabels', other)`; open; error shows; `const release = holdNext('listLabels')`.
- Act: click "Try again"; check; release.
- Expect: while held, the option list is `aria-busy="true"` and "Couldn't load your labels" is gone; after release, 7 checkboxes; `calls('listLabels')` 2.
- Must fail when: Try again is not wired, or the error stays during the retry.

### C56: Go to Labels closes the picker and asks the host
- Source: specs > Manage labels; decisions.md D4
- Level: feature
- Unit under test: `LabelPicker`
- Technique: equivalence class (second entry point)
- Arrange: `reset([])`; open.
- Act: click "Go to Labels".
- Expect: dialog "Labels" closed; `onManageLabels` called once.
- Must fail when: only "Manage labels" is wired.

### C57: Phone Manage labels closes the sheet
- Source: specs > Manage labels; > Label picker presentation > Phone sheet
- Level: feature
- Unit under test: `LabelPicker` (sheet)
- Technique: equivalence class (sheet vs popover)
- Arrange: stub phone; open.
- Act: click "Manage labels".
- Expect: sheet closed; `onManageLabels` called once.
- Must fail when: the sheet's header button isn't wired the same way as the popover footer.

### C58: Picker switches presentation when the layout changes between opens
- Source: design.md section 7; specs > Label picker presentation
- Level: feature
- Unit under test: `LabelPicker` with `useIsPhoneLayout`
- Technique: state transition
- Act: stub not phone, open/close (no "Done"); fire stub change to phone; open.
- Expect: second open has "Done".
- Must fail when: the layout is read once at mount.

### C59–C64: core/ui components that leave the preview-only lists
- Source: design.md section 11 (props table, D23); design.md section 6 (`data-color`)
- Level: screen (`core/ui/<Name>.test.tsx`)

#### C59: BottomSheet is a dialog named by its title that closes on Escape and scrim click
- Unit under test: `BottomSheet({ open, onOpenChange, title, children })`
- Technique: equivalence classes
- Arrange: `open` true, `title` "Labels", a button "Inside" as child, spy `onOpenChange`.
- Act: press Escape; rerender open; click the scrim (the overlay outside the content); rerender open; click "Inside".
- Expect: a dialog named "Labels"; `onOpenChange(false)` after Escape and after the scrim click; no call after clicking "Inside"; with `open` false, no dialog renders.
- Must fail when: the title isn't the dialog's accessible name, the scrim isn't wired, or every click closes.

#### C60: Popover opens from its trigger, is named by `label`, and dismisses
- Unit under test: `Popover({ trigger, children, open?, onOpenChange?, label? })`
- Technique: state transitions (uncontrolled and controlled)
- Act: uncontrolled with trigger button "Open" and `label` "Labels": click "Open"; press Escape; open again; click outside. Controlled with `open` true and spy `onOpenChange`: click outside.
- Expect: a dialog named "Labels" after the trigger click; gone after Escape and after the outside click; focus back on "Open" after Escape; controlled: `onOpenChange(false)`.
- Must fail when: `label` isn't applied as the accessible name, or a dismiss path is missing.

#### C61: SwatchGroup and Swatch form a radiogroup with keyboard selection
- Unit under test: `SwatchGroup({ value?, defaultValue?, onValueChange? })`, `Swatch({ color, label })`
- Technique: state transition
- Arrange: group labelled "Color" with swatches red/"Red", violet/"Violet", slate/"Slate"; `value` "violet"; spy `onValueChange`.
- Act: focus the checked radio; press ArrowRight; click "Red".
- Expect: three radios named "Red", "Violet", "Slate"; "Violet" checked; ArrowRight → `onValueChange('slate')`; click → `onValueChange('red')`.
- Must fail when: swatches are plain buttons, `label` isn't the accessible name, or the callback gets a label text instead of the palette name.

#### C62: Option is one checkbox named by its content
- Unit under test: `Option({ checked, onCheckedChange, disabled, children })`
- Technique: equivalence classes
- Arrange: children: a dot plus the text "bug"; `checked` false; spy.
- Act: click the row; focus it and press Space; rerender `checked` true.
- Expect: exactly one checkbox, named "bug"; `onCheckedChange(true)` for the click and for Space; checked after rerender.
- Must fail when: the row and an inner checkbox are two controls, or the name includes extra text.

#### C63: Checkbox exposes checked and disabled
- Unit under test: `Checkbox({ checked, onCheckedChange, disabled })`
- Technique: decision table (checked × disabled)
- Expect: `toBeChecked` follows `checked`; clicking an enabled checkbox calls `onCheckedChange` with the inverse; a disabled checkbox is `toBeDisabled` and clicking it calls nothing.
- Must fail when: disabled is visual only.

#### C64: LabelChip, LabelRow and LabelDot expose name, color and row actions
- Unit under test: `LabelChip({ name, color })`, `LabelRow({ name, color, editLabel, deleteLabel, onEdit, onDelete })`, `LabelDot({ color })`, `Label`
- Technique: equivalence classes
- Act / Expect:
  - `LabelChip` name "api", color "blue": text "api"; an element with `data-color="blue"`; no remove button when the remove props are absent.
  - `LabelDot` color "teal": `data-color="teal"` and `aria-hidden="true"`.
  - `Label` with color "violet": `data-color="violet"`.
  - `LabelRow` with `editLabel` "Edit “bug”", `deleteLabel` "Delete “bug”": text "bug"; buttons with exactly those names; clicking each calls only its own callback once.
- Must fail when: `data-color` is missing or holds another color, the row swaps the callbacks, or the icon buttons are unnamed.

### C65: The page keeps an unsorted server order
- Source: decisions.md D26; specs > Label rows ("in the order the backend returns them")
- Level: feature
- Unit under test: `LabelsPageRoot`, `useLabels`
- Technique: equivalence class (order not equal to folded order)
- Arrange: wrap the fake so `listLabels` returns `web`, `api`, `Bug`.
- Act: render; wait.
- Expect: rows `web`, `api`, `Bug` in that order.
- Must fail when: the page or the query's `select` sorts the list (A04's server order is already sorted, so it can't see this).

### C66: Update sends the normalized name
- Source: specs > Label requests send the normalized name once ("Create and update requests"); decisions.md D21
- Level: feature
- Unit under test: `useLabelDialogViewModel`, `useUpdateLabel`
- Technique: equivalence class (update path)
- Arrange: wrap the fake to record `updateLabel` arguments; loaded.
- Act: Edit “bug”; set Name to "  zeta "; Save.
- Expect: `updateLabel('<bug id>', { name: 'zeta' })`.
- Must fail when: only the create path normalizes.

### C67: Session end on update and delete shows nothing
- Source: specs > Session end during a label request; decisions.md D22
- Level: feature
- Unit under test: `useLabelDialogViewModel`, `useDeleteLabelDialogViewModel`
- Technique: equivalence classes (`it.each` update, delete)
- Arrange: `failNext('updateLabel' | 'deleteLabel', { kind: 'sessionEnded' })`.
- Act: Edit “bug” → rename to "defect" → Save; or Delete “bug” → "Delete label".
- Expect: no toast; dialog still open; Name still "defect" (update); row `bug` still there (delete).
- Must fail when: update or delete maps `sessionEnded` to the failure toast or to the 404 handling.

### C68: After a server clash and reload, typing back to the name shows the local clash
- Source: specs > Label validation timing > Server error cleared by typing ("unless the new name clashes locally"); decisions.md D20, D19
- Level: feature
- Unit under test: `useLabelDialogViewModel`
- Technique: state transition (server error → cleared → local clash)
- Arrange: as in A68 up to the server clash and finished reload; type "2".
- Act: press Backspace (name "infra" again).
- Expect: "You already have a label named “infra”." shows again (now from the reloaded list); "Create label" disabled.
- Must fail when: the reloaded list isn't used for the live clash check, or a cleared server error suppresses later local checks.

### C69: Live clash in the Edit dialog leaves the edited label out
- Source: specs > Label validation timing; > Local label name clash ("the label being edited SHALL be left out"); decisions.md D20
- Level: feature
- Unit under test: `useLabelDialogViewModel` (edit)
- Technique: decision table (live check × exceptId)
- Arrange: loaded `sampleLabels`; Edit “bug”; clear the name; Save ("Enter a name." shows).
- Act: type "API"; then select all and type "BUG".
- Expect: after "API": "You already have a label named “API”." and "Save" disabled; after "BUG": no error and "Save" enabled.
- Must fail when: the live check forgets `exceptId` (flags the own name) or doesn't run in the Edit dialog.
