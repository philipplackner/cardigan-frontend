# Test plan: web-card-dnd-and-filter

<!-- Written by the tdd-test-designer agent from the change's planning
     artifacts only. Every test states where its expected result comes from.
     A test that asserts something no artifact states is a bug in this plan.
     Updated on 2026-12-17, after the implementation, for decisions D45 to D48
     and for tests that were strengthened during the adversarial pass. -->

Scope: the whole change is test-first (decisions.md › Workflow, D1).

Acceptance level: project.md names the route level, but the board view has no
route yet (decisions.md D4). Acceptance tests run at the feature level through
`renderBoardView`, in
`src/features/boards/boardView/cardDragAndFilter.acceptance.test.tsx`
(design.md › 12). They use only that helper, the in-memory data access, roles,
accessible names, visible text and the test IDs the design names.

Conventions for every test below:

- **Board:** "Cardigan v1" from `sampleBoardContent.ts`, 12 cards:
  To do 118 `api`, 121 `api infra`, 124 `web mobile design`, 127 `web api` ·
  In progress 109 `mobile api`, 112 `web`, 115 `mobile` ·
  Review 104 `api bug`, 106 `infra` ·
  Done 101 `api docs`, 102 `mobile infra`, 103 `web`.
  The default label list must use the same label IDs as these cards.
- **"Review shows 104, 115, 106"** means the display IDs of the buttons named
  `/^CRD-/` in that column's region, in DOM order.
- **Keys:** "keys on 115: Space, Right" means: focus the tile of `CRD-115`,
  then press those keys, letting one timer tick pass after the lift
  (design.md › 12). Use key presses that set `event.code` (`[Space]`).
- **Move names:** *115→Review* is Space, Right, Space on 115 (lands at index 2).
  *118→down* is Space, Down, Space on 118 (lands at index 1 of To do).
- **"Sent"** means `boardView.calls('moveCard')`, as
  `[boardId, cardId, columnId, position]`. "Loads" means the number of
  `calls('loadBoard')`; the first load counts as 1.
- **"Fails without a response"** is the error kind `other`; a lost response is
  `applyThenFailNext`. "Held" is `holdNext`.
- **"No toast"** is asserted after the failing call has settled and the pending
  work is done, never right after the action.
- Only one toast shows at a time (decisions.md D41), so a wrong earlier toast can
  be replaced before the end. Where an earlier toast would be wrong, the test also
  checks at the step named in it.
- Tests that change the layout while the board is open use `setPhone` of the
  `matchMedia` stub that `renderBoardView` installs.
- **Phone, desktop, compact, wide:** "phone" means `isPhone: true`, which has the
  compact filter controls. "Desktop" means the default, which has the wide ones.
  The tests of 11.3 set a window width instead, with the option `width` and
  `setWidth` (decisions.md D45).
- While a modal sheet is open, the board behind is hidden from role queries. Use
  `hidden: true` there.
- **Apostrophes** follow the artifacts exactly: the move-failed toast uses ’, the
  stale-move toast uses ' (design.md › 11).
- Announcements are the text of `card-move-announcer`, read after every key.
- A `ready` label list is also confirmed (`isConfirmed: true`) unless the test says
  otherwise. `loading` and `error` lists are not confirmed.
- **"The session ends"** means `queryClient.cancelQueries()` and right after it, in
  the same tick and without waiting for it, `queryClient.clear()` (proposal.md ›
  Impact). The toast that already shows is not part of it here, see the Coverage
  table.
- **"The leave prompt"** shows when a cancelable `beforeunload` event dispatched on
  `window` is `defaultPrevented` afterwards.
- **Mouse tests** use `fireEvent` (`mouseDown` on the tile, `mouseMove` and
  `mouseUp` on the document, main button) and a stubbed `getBoundingClientRect`
  (design.md › 12). The stub finds columns by their region, tiles by their button and
  the board area by `board-content`. The rectangles: the board area is x 240–1440, y 100–900. The
  columns are 300 px wide with their left edges at 240, 556, 872 and 1188, and their
  top at 100. The tiles of a column are 100 px high with a 10 px gap, the first one
  at y 150. A test can shift the columns and tiles, which stands for a scrolled
  board; the board area stays. Let one timer tick pass after the lift.

Existing tests that render `BoardViewRoot` or build a `BoardViewState` or
`BoardCard` by hand need the new required props and fields. That is an update of
their setup only; their assertions stay.

## Not automated

Touch, auto-scroll and layout aren't reliable in jsdom, and a mouse drag is tested
only with stubbed rectangles (A89, A90). The same goes for the adversarial tests of
touch and auto-scroll. So design.md › 12 has them checked by hand
on the preview page (Chrome, Safari, Firefox, touch emulation). The Coverage table
refers to these checks:

- **M1** Mouse: drag 115 between 104 and 106. It lands there and no card opens.
- **M2** Touch: a 250 ms hold lifts and moves the card. An earlier swipe scrolls and lifts nothing.
- **M3** Visuals: the copy is tilted and follows the pointer, the gap is dashed and the size of the card. In a keyboard move the copy stays at the old place. (That both render is tested in A02.)
- **M4** Drops far below a short column, on the header, and at the old place. Repeat the drops on the header and on the sidebar with the board scrolled right and down, so that a column lies behind them: the card returns to its old place.
- **M5** Auto-scroll near each edge at 390, 834 and 1440 px. With the pointer over the sidebar or outside the window it goes on at full speed, and it stops when the pointer returns, the drag ends or the end is reached.
- **M6** Header at 640, 700, 833 and 834 px: nothing overlaps or is cut off, and the page doesn't scroll sideways. Below 834 px the compact controls show, with the search field in its own row. At 834 px the wide ones show: the search field shrinks before the name is cut off, and measures 140 px where the name is cut off.
- **M7** The "Labels" button is highlighted with a selection, and a long chip row scrolls sideways.
- **M8** On a phone, columns are 300 px wide and scroll without snapping.
- **M9** Screen readers: NVDA in Chrome or Firefox (focus mode) and VoiceOver in Safari. Lift, move, drop and cancel a card: every text is read. In browse mode, note what Space does on a tile. When the screen reader turns it into a click, the card opens and isn't lifted.
- **M10** Auto-scroll takes the same time from one end of the board to the other on a 60 Hz and on a 120 Hz display, with the pointer past the edge.
- **M11** Motion: the drop line fades in and no card moves during a drag. A dropped card, the cards around it, a moved column and an undone move slide without a jump, also on a scrolled board. A card can be lifted at once after a drop or a column move, and lands where the line shows. With reduced motion, nothing slides or fades.

## Coverage

"Existing" marks a scenario whose behavior this change doesn't alter and that a
test in the repo already covers.

| Spec > Requirement > Scenario | Tests |
|---|---|
| `web-card-drag-drop` > Dragging with a mouse > Move to another column | A89, C12, M1 |
| `web-card-drag-drop` > Dragging with a mouse > Plain click | A01 |
| `web-card-drag-drop` > Dragging by touch > Long-press | M2 |
| `web-card-drag-drop` > Dragging by touch > Swipe | M2 |
| `web-card-drag-drop` > What shows during a drag > Over another column | A02, A89, M3 |
| `web-card-drag-drop` > What shows during a drag > Keyboard move | A02, M3 |
| `web-card-drag-drop` > What shows during a drag > Over the old place | A03 |
| `web-card-drag-drop` > Cards slide to their new place > Pointer drop | 14 Pointer drop, M11 |
| `web-card-drag-drop` > Cards slide to their new place > Keyboard drop | 14 Keyboard drop, M11 |
| `web-card-drag-drop` > Cards slide to their new place > Undone move | 14 Undone move, M11 |
| `web-card-drag-drop` > Limits of the board's motion > Filter | 14 Filter |
| `web-card-drag-drop` > Limits of the board's motion > Next card | 14 Next card, M11 |
| `web-card-drag-drop` > Limits of the board's motion > Reduced motion | 14 Reduced motion, M11 |
| `web-card-drag-drop` > Drop line in a column without visible cards > Empty column | A04 |
| `web-card-drag-drop` > Drop target > Below a short column | C12, C13, M4 |
| `web-card-drag-drop` > Drop target > Outside all columns | A90, C13, M4 |
| `web-card-drag-drop` > Drop target > Column scrolled behind the header or sidebar | A90, C13, M4 |
| `web-card-drag-drop` > Drop target > Same place | A03, C02 |
| `web-card-drag-drop` > Drop target > Within a column | A05, C12 |
| `web-card-drag-drop` > Auto-scroll > Reaching a hidden column | C45, M5 |
| `web-card-drag-drop` > Auto-scroll > Pointer past the edge | C45, M5 |
| `web-card-drag-drop` > Auto-scroll speed > Faster towards the edge | C45, M5 |
| `web-card-drag-drop` > Auto-scroll speed > Far past the edge | C45, M5 |
| `web-card-drag-drop` > Auto-scroll speed (same at every refresh rate) | `useAutoScroll.adversary.test.tsx`, M10 |
| `web-card-drag-drop` > Edge hint on phones > At the start of the board | A06, C16 |
| `web-card-drag-drop` > Edge hint on phones > Scrolled to the end during a drag | A06, C16 |
| `web-card-drag-drop` > Edge hint on phones > Desktop | A07 |
| `web-card-drag-drop` > Dropping while filtered > Visible card above | A08, C01 |
| `web-card-drag-drop` > Dropping while filtered > No visible card above | A08, C01 |
| `web-card-drag-drop` > Dropping while filtered > No visible cards | A08, C01 |
| `web-card-drag-drop` > Dropping while filtered > Same visible place | A09, C02 |
| `web-card-drag-drop` > Moving a card with the keyboard > Across columns | A10 |
| `web-card-drag-drop` > Moving a card with the keyboard > Within a column | A11 |
| `web-card-drag-drop` > Moving a card with the keyboard > Cancel | A12 |
| `web-card-drag-drop` > Moving a card with the keyboard > At the edge | A13, C14 |
| `web-card-drag-drop` > Moving a card with the keyboard > Holding Space | 12.2 Holding Space |
| `web-card-drag-drop` > Keys handled by a screen reader > Space in browse mode | A01, M9 |
| `web-card-drag-drop` > Focus after a keyboard drop > Dropped in another column | A10 |
| `web-card-drag-drop` > Focus after a keyboard drop (after a cancel) | A12 |
| `web-card-drag-drop` > Announcements > Full keyboard move | A14, M9 |
| `web-card-drag-drop` > Announcements > Canceled | A12 |
| `web-card-drag-drop` > Announcements > Dropped at the old place | A03 |
| `web-card-drag-drop` > Announcements > While filtered | A15 |
| `web-card-drag-drop` > Announcements (description of each tile) | A16 |
| `web-card-drag-drop` > Drags without announcements > Key at the edge | A13 |
| `web-card-drag-drop` > Drags without announcements > Mouse drag | A89 |
| `web-card-drag-drop` > Dragged card disappears > Deleted on another device | A17, C33 |
| `web-card-drag-drop` > Board changes during a drag > Target column deleted on another device | A88, C53 |
| `web-card-drag-drop` > Moves show at once > Slow network | A18 |
| `web-card-drag-drop` > Moves show at once > Drag during a save | A19 |
| `web-card-drag-drop` > Moves are sent in order > Two quick moves | A19 |
| `web-card-drag-drop` > Moves are sent in order > Earlier move failed | A20, C04 |
| `web-card-drag-drop` > Moves are sent in order (position from the saved board, no repeat) | A21, A25 |
| `web-card-drag-drop` > Place of a waiting move > Column changed while the move waited | A21, C03 |
| `web-card-drag-drop` > Place of a waiting move > Card above is gone | A20, C04 |
| `web-card-drag-drop` > Saved moves apply the response > Normal move | A22, C08 |
| `web-card-drag-drop` > Saved moves apply the response > Card added on another device | A23, C08 |
| `web-card-drag-drop` > Saved moves apply the response > Order changed on another device | A22, C08 |
| `web-card-drag-drop` > Saved moves apply the response > Save during a refresh | A24, C23 |
| `web-card-drag-drop` > Failed move > Network failure | A26 |
| `web-card-drag-drop` > Failed move > Later move stays | A27 |
| `web-card-drag-drop` > Failed move > Response was lost | A25 |
| `web-card-drag-drop` > Failed move > Column renamed meanwhile | A78, C27, C48 |
| `web-card-drag-drop` > Failed move > Reload waits | A27 |
| `web-card-drag-drop` > Card moved again before a failure > Second move succeeds | A28 |
| `web-card-drag-drop` > Card moved again before a failure > Both fail | A29 |
| `web-card-drag-drop` > Stale card move > Column deleted elsewhere | A30 |
| `web-card-drag-drop` > Stale card move > Reload fails too | A75, C22 |
| `web-card-drag-drop` > Stale card move > Card deleted elsewhere | A31 |
| `web-card-drag-drop` > Stale card move (`OUT_OF_RANGE`, one toast for the last) | A32, C22 |
| `web-card-drag-drop` > Other moves after a stale move > Other moves go on after a 404 | A82 |
| `web-card-drag-drop` > Board gone during a move > Open board deleted elsewhere | A33, C44 |
| `web-card-drag-drop` > Board gone during a move > Move failed before the board was found missing | A76, C44 |
| `web-card-drag-drop` > Leaving the board with waiting moves > Move fails after leaving | A34 |
| `web-card-drag-drop` > Leaving the board with waiting moves > Waiting move is sent after leaving | A35 |
| `web-card-drag-drop` > Leaving the board with waiting moves > Coming back before the move is saved | A83 |
| `web-card-drag-drop` > Leaving the board with waiting moves > Stale move after leaving | A84 |
| `web-card-drag-drop` > Leaving the board with waiting moves > Closing the tab | A85, C49 |
| `web-card-drag-drop` > Leaving the board with waiting moves > Closing the tab after the save | A85, C49 |
| `web-card-drag-drop` > Board gone after leaving > Two moves on a deleted board | A36 |
| `web-card-drag-drop` > Board gone after leaving > Move failed before the board was found missing | A77, C44 |
| `web-card-drag-drop` > Board deleted on this device > Delete with unsaved moves | A37, C25 |
| `web-card-drag-drop` > Board deleted on this device > Delete fails | A79 |
| `web-card-drag-drop` > Board deleted on this device > Running move fails while the delete runs | C25 |
| `web-card-drag-drop` > Deleting a column while moves are unsaved > Card moved out of the column | A86 |
| `web-card-drag-drop` > Deleting a column while moves are unsaved > The move out fails | A87 |
| `web-card-drag-drop` > Session end drops moves > Logout | A38, C24, C50, C51 |
| `web-card-drag-drop` > Session end drops moves > Session ends during a board delete | C25 |
| `web-card-drag-drop` > Session end drops moves > Toast showing at logout | Not testable in this change: tested by web-auth-connect, which connects the session to the app (design.md › Risks, proposal.md › Impact) |
| `web-board-view` > Board header on tablet and desktop > Board with cards | A39 |
| `web-board-view` > Board header on tablet and desktop > One card | Existing: `BoardViewScreen.test.tsx` |
| `web-board-view` > Board header on tablet and desktop > No cards | Existing: `BoardViewScreen.test.tsx` |
| `web-board-view` > Board app bar on phones > Phone app bar | A40 |
| `web-board-view` > Board app bar on phones > Back | Existing: `BoardViewRoot.test.tsx` |
| `web-board-view` > Columns layout > Column order | Existing: `BoardViewScreen.test.tsx`, `applyChanges.test.ts` |
| `web-board-view` > Columns layout > Phone swipe | M8 |
| `web-board-view` > Columns layout (count while filtered) | A63 |
| `web-board-view` > Opening a card > Keyboard | Existing: `BoardViewRoot.test.tsx` |
| `web-board-view` > Opening a card > Space | A41 |
| `web-board-view` > Loading state > Board known from the list | A42 |
| `web-board-view` > Loading state > Deep link before the list loads | Existing: `BoardViewScreen.test.tsx` |
| `web-board-view` > Empty column > New board | Existing: `BoardViewScreen.test.tsx` |
| `web-board-view` > Adding a card > Add two cards in a row | Existing: `QuickAdd.test.tsx` |
| `web-board-view` > Adding a card > Whitespace only | Existing: `QuickAdd.test.tsx` |
| `web-board-view` > Adding a card > Empty title with the button | Existing: `QuickAdd.test.tsx` |
| `web-board-view` > Adding a card (unless a filter hides it) | A70 |
| `web-board-view` > Adding a column > Add a column | Existing: `AddColumn.test.tsx` |
| `web-board-view` > Adding a column > Duplicate name | Existing: `AddColumn.test.tsx` |
| `web-board-view` > Adding a column > Add a column while filtered | A43 |
| `web-board-view` > Moving a column > Move right | Existing: `ColumnMenu.test.tsx` |
| `web-board-view` > Moving a column > Move fails | Existing: `ColumnMenu.test.tsx` |
| `web-board-view` > Moving a column > Move running | Existing: `ColumnMenu.test.tsx` |
| `web-board-view` > Moving a column > Columns slide | 14 Columns slide, M11 |
| `web-board-view` > Refresh > Refresh shows changes from another device | Existing: `BoardMenuAndRefresh.test.tsx` |
| `web-board-view` > Refresh > Refresh running | Existing: `BoardMenuAndRefresh.test.tsx` |
| `web-board-view` > Refresh > Refresh with an open quick add | Existing: `BoardMenuAndRefresh.test.tsx` |
| `web-board-view` > Refresh > Column of the open quick add was deleted elsewhere | Existing: `BoardMenuAndRefresh.test.tsx` |
| `web-board-view` > Refresh > Refresh fails | Existing: `BoardMenuAndRefresh.test.tsx` |
| `web-board-view` > Refresh > Refresh reloads the labels | A44, C41 |
| `web-board-view` > Stale data recovery > Card added to a deleted column | Existing: `QuickAdd.test.tsx` |
| `web-board-view` > Stale data recovery > Stale column move | Existing: `ColumnMenu.test.tsx` |
| `web-board-view` > Stale data recovery > Board gone during recovery | Existing: `ColumnMenu.test.tsx`, `useBoardViewModel.test.tsx` |
| `web-board-filter` > Text search > Title | A45 |
| `web-board-filter` > Text search > Description | A45 |
| `web-board-filter` > Text search > Card ID | A45 |
| `web-board-filter` > Text search > Words in another order | A45 |
| `web-board-filter` > Text search > Accents count | A46, C17 |
| `web-board-filter` > Text search > Only spaces | A47, C18 |
| `web-board-filter` > Text search (no match across two fields) | C19 |
| `web-board-filter` > Label filter > Two labels | A48, C19 |
| `web-board-filter` > Label filter > Text and label | A48, C19 |
| `web-board-filter` > Filtering works without requests > Typing | A49 |
| `web-board-filter` > Compact and wide filter controls > Narrow window | 11.3 Narrow window, M6 |
| `web-board-filter` > Compact and wide filter controls > Just below the limit | 11.3 Just below the limit, M6 |
| `web-board-filter` > Compact and wide filter controls > At the limit | 11.3 At the limit, M6 |
| `web-board-filter` > Compact and wide filter controls > Labels in a narrow window | 11.3 Labels in a narrow window |
| `web-board-filter` > Compact and wide filter controls > Window gets narrower with a filter | 11.3 Window gets narrower with a filter, C39 |
| `web-board-filter` > Compact and wide filter controls (no sideways scrolling, no overlap) | M6 |
| `web-board-filter` > Wide filter controls > Clear the text | A50 |
| `web-board-filter` > Wide filter controls > One label selected | A51, M7 |
| `web-board-filter` > Narrow header with wide controls > Tablet | M6 |
| `web-board-filter` > Narrow header with wide controls > Name cut off last | M6 |
| `web-board-filter` > Compact filter controls > Nothing selected | A40 |
| `web-board-filter` > Compact filter controls > Two labels selected | A51 |
| `web-board-filter` > Compact search field > X on an empty field | A52 |
| `web-board-filter` > Compact search field > Closing | A53 |
| `web-board-filter` > Compact search field > Shrinking a wide window | A80, C30 |
| `web-board-filter` > Compact search field > Starting with a text | A54 |
| `web-board-filter` > Label list in a popover > Select a label | A55 |
| `web-board-filter` > Label list in a popover > Find a label | A56 |
| `web-board-filter` > Label list in a popover > Clear | A57 |
| `web-board-filter` > Label list in a popover ("Find a label" empty each time) | C38 |
| `web-board-filter` > Label list in a sheet > Count on the button | A58 |
| `web-board-filter` > Label list in a sheet > No match | A58 |
| `web-board-filter` > Label list in a sheet > Nothing selected | A59 |
| `web-board-filter` > Label list in a sheet > Escape | A59 |
| `web-board-filter` > Label list in a sheet ("Clear" keeps it open) | A59 |
| `web-board-filter` > Label list loading and failure > Still loading | A60 |
| `web-board-filter` > Label list loading and failure > First load failed | A60, C40 |
| `web-board-filter` > Label list loading and failure > Reload failed | C40 |
| `web-board-filter` > Label list loading and failure > Loaded before on another page | C41 |
| `web-board-filter` > Label list loading and failure > Nothing to search after a failure | 12.2 Nothing to search after a failure |
| `web-board-filter` > No labels > User without labels | A61 |
| `web-board-filter` > No labels > Loading | A60 |
| `web-board-filter` > Selected label was deleted > Deleted on another device | A44, C32 |
| `web-board-filter` > Selected label was deleted > List not loaded yet | A62, C32 |
| `web-board-filter` > Result bar > One match | A64 |
| `web-board-filter` > Result bar > No match for a text with wide controls | A64 |
| `web-board-filter` > Result bar > No match for labels with wide controls | A64 |
| `web-board-filter` > Result bar > No match with compact controls | A64 |
| `web-board-filter` > Result bar (announced, no bar without a filter) | A47, A64 |
| `web-board-filter` > Active filters > Chips with wide controls | A65 |
| `web-board-filter` > Active filters > Remove a chip with compact controls | A66 |
| `web-board-filter` > Clear filters > Clear with compact controls | A67 |
| `web-board-filter` > Columns while filtered > Some match | A63 |
| `web-board-filter` > Columns while filtered > Empty column | A63 |
| `web-board-filter` > Columns while filtered > No match with an open quick add | A81, C46 |
| `web-board-filter` > Columns while filtered > Delete a filtered column | A68 |
| `web-board-filter` > Adding while filtered > Buttons hidden | A69 |
| `web-board-filter` > Adding while filtered > Open quick add | A70 |
| `web-board-filter` > Board without columns while filtered > Last column deleted while filtered | A71 |
| `web-board-filter` > Filter lifetime > Started with a filter | A72 |
| `web-board-filter` > Filter lifetime > Reported changes | A73 |
| `web-board-filter` > Filter lifetime > Opened again without a filter | A74, C29 |
| `web-board-filter` > Filter handed back by the app > App hands a change back late | C29 |
| `web-board-filter` > Filter handed back by the app > The newest text equals an older one | 12.2 The newest text equals an older one |
| design.md › 2 Card moves | C01 – C08 |
| decisions.md › D41 Only one toast at a time | C47 |
| design.md › 3 The move queue | C21 – C28, C44, C48 – C52 |
| design.md › 4 Filter functions | C17 – C20 |
| design.md › 5 Filter state | C29 – C32, 12.2 The newest text equals an older one |
| design.md › 6 View model and screen state (focus, label reloads) | C34, C35, C36 |
| design.md › 7 Dragging | C12 – C16, C33, C37, C45, C53 |
| design.md › 8 Filter components (single copy, compact or wide, focus, drop line with an open quick add) | A40, C39, C46, 11.3 |
| design.md › 9 `core/ui` additions | C42, C43 |
| design.md › 10 The label list | C40, C41 |
| design.md › 12 Test doubles | C09, C10, C11 |

## Acceptance tests

### A01: A click opens the card and moves nothing
- Source: specs/web-card-drag-drop > Dragging with a mouse > Plain click; Keys handled by a screen reader > Space in browse mode
- Level: feature
- Arrange: board loaded.
- Act: parameterized on the tile of 115: (a) press the mouse button, move by 2 px, release, and fire the `click` that a browser sends then. (b) Only a `click` event, without any mouse or key event before it, as a screen reader in browse mode sends it.
- Expect: `onOpenCard` is called once with that card's identifier; there is no `card-gap`, the announcer is empty and nothing is sent.
- Must fail when: the sensor lifts the card with the first pixel and swallows the click, or the tile opens only for real pointer and key presses.

### A02: The gap, the copy and the drop line show during a drag
- Source: specs/web-card-drag-drop > What shows during a drag > Over another column, Keyboard move; decisions.md D39; design.md › 7
- Level: feature
- Arrange: board loaded.
- Act: keys on 115: Space, Right, Up.
- Expect: exactly one `drop-indicator`, inside "Review", after the tile of 104 and before the tile of 106 in document order. Exactly one `card-gap`, in "In progress", which is the tile of 115 and still has focus. Exactly one `drag-copy`, with the text "CRD-115" and hidden from the accessibility tree. Nothing is sent.
- Must fail when: the line renders at the end, in the source column or twice, the gap moves to the target column, or the copy is missing or read out as a second card.

### A03: A drop at the old place changes nothing, but is announced
- Source: specs/web-card-drag-drop > What shows during a drag > Over the old place; Drop target > Same place; Announcements > Dropped at the old place
- Level: feature
- Arrange: board loaded.
- Act: parameterized keys on 115: (a) Space, Space. (b) Space, Right, Left, Space.
- Expect: no `drop-indicator` after the lift, in (b) one after Right and none after Left. After the drop "CRD-115 dropped in In progress, position 3 of 3." is announced, the columns are unchanged and nothing is sent.
- Must fail when: the line shows for a drop that changes nothing, an unchanged place is still saved, or the drop is announced as canceled or not at all.

### A04: The drop line shows above the box of an empty column
- Source: specs/web-card-drag-drop > Drop line in a column without visible cards > Empty column
- Level: feature
- Arrange: `changeBoard` empties "Done" before the first load.
- Act: keys on 104: Space, Right.
- Expect: in "Done", `drop-indicator` comes before "No cards yet", which still shows.
- Must fail when: the line replaces the box, or sits below it.

### A05: A move within a column sends the final position
- Source: specs/web-card-drag-drop > Drop target > Within a column; shared `api-conventions` > Move target is the final position
- Level: feature
- Arrange: board loaded.
- Act: keys on 118: Space, Down, Down, Space.
- Expect: "To do" shows 121, 124, 118, 127. Sent once, with "To do" and position 2.
- Must fail when: the position still counts the moved card itself, which sends 3.

### A06: On a phone, the hint shows on each side that can still scroll
- Source: specs/web-card-drag-drop > Edge hint on phones > At the start of the board, Scrolled to the end during a drag; design.md › 7
- Level: feature
- Arrange: `isPhone: true`. For the test, stub `clientWidth` 390 and `scrollWidth` 1240 on `Element.prototype`, and `scrollLeft` per case.
- Act: check before the lift, then lift 118 with Space. Parameterized: `scrollLeft` 0, 400, 850. One more case: lift at 0, then set `scrollLeft` to 850 and fire a `scroll` event on the board area (test ID `board-content`).
- Expect: before the lift no hint. Lifted: 0 → only `scroll-hint-right`; 400 → both; 850 → only `scroll-hint-left`. In the last case the right hint goes and the left one shows after the event, without a new lift. After Escape no hint.
- Must fail when: both hints always show during a drag, the sides are swapped, the scroll position is read only at the lift, or a hint stays after the drag.

### A07: No hint on desktop
- Source: specs/web-card-drag-drop > Edge hint on phones > Desktop
- Level: feature
- Arrange: not a phone, with the same stubs as A06 and `scrollLeft` 400.
- Act: lift 118 with Space.
- Expect: neither hint is in the document.
- Must fail when: the hint depends on scrolling only and not on the layout.

### A08: A drop between hidden cards lands next to its visible neighbor
- Source: specs/web-card-drag-drop > Dropping while filtered > Visible card above, No visible card above, No visible cards
- Level: feature
- Arrange: start with the label filter of the case.
- Act: do the keys, wait for the save, then press "Clear filters". Cases:
  1. `api`, on 109: Space, Left, Down, Down, Space (between 121 and 127, 124 is hidden).
  2. `web`, on 112: Space, Left, Space (above 124, with 118 and 121 hidden).
  3. `bug`, on 104: Space, Right, Space ("Done" has no visible card).
- Expect: sent position and full order: (1) 2, "To do" 118, 121, 109, 124, 127. (2) 2, "To do" 118, 121, 112, 124, 127. (3) 3, "Done" 101, 102, 103, 104.
- Must fail when: the visible index is sent as the position: case 2 then sends 0 and case 3 sends 0; or the card anchors to the one below first: case 1 then sends 3.

### A09: A drop at the same visible place changes nothing while filtered
- Source: specs/web-card-drag-drop > Dropping while filtered > Same visible place
- Level: feature
- Arrange: filter `api`; "To do" shows 118, 121, 127, with 124 hidden between 121 and 127.
- Act: keys on 127: Space, Up, Down, Space. Then "Clear filters".
- Expect: nothing is sent; "To do" shows 118, 121, 124, 127.
- Must fail when: the drop is compared by full index, so 127 moves in front of the hidden 124.

### A10: Space, Right, Space moves a card to the next column and keeps focus on it
- Source: specs/web-card-drag-drop > Moving a card with the keyboard > Across columns; Focus after a keyboard drop > Dropped in another column
- Level: feature
- Arrange: board loaded.
- Act: 115→Review.
- Expect: "Review" shows 104, 106, 115 and "In progress" shows 109, 112. Sent: "Review", position 2. The tile of 115 in "Review" has focus.
- Must fail when: Left/Right always goes to the top of the column, or focus is lost when the tile remounts.

### A11: Enter drops and doesn't open the card
- Source: specs/web-card-drag-drop > Moving a card with the keyboard > Within a column
- Level: feature
- Arrange: board loaded.
- Act: keys on 118: Space, Down, Enter.
- Expect: "To do" shows 121, 118, 124, 127; `onOpenCard` isn't called; the tile of 118 has focus.
- Must fail when: the Enter that drops also activates the tile.

### A12: Escape cancels
- Source: specs/web-card-drag-drop > Moving a card with the keyboard > Cancel; Announcements > Canceled; Focus after a keyboard drop
- Level: feature
- Arrange: board loaded.
- Act: keys on 115: Space, Right, Escape.
- Expect: "In progress" shows 109, 112, 115; nothing is sent; no `drop-indicator`, `card-gap` or `drag-copy`; the tile of 115 has focus; the announcement is "Move canceled. CRD-115 is back in In progress."
- Must fail when: Escape drops at the current target, or the announcement names the target column ("Review").

### A13: A key at the edge of the board does nothing
- Source: specs/web-card-drag-drop > Moving a card with the keyboard > At the edge; design.md › 7 (announcements)
- Level: feature
- Arrange: board loaded.
- Act: keys on 118: Space, Left, Up.
- Expect: the announcer still has the "Picked up CRD-118. Position 1 of 4 in To do. …" text, and no `drop-indicator` shows.
- Must fail when: Left wraps to the last column, or an unchanged target is announced.

### A14: A full keyboard move is announced in order
- Source: specs/web-card-drag-drop > Announcements > Full keyboard move
- Level: feature
- Arrange: board loaded.
- Act: keys on 115: Space, Right, Up, Space.
- Expect: the four texts of the scenario, one after each key, word for word.
- Must fail when: the total leaves out the moved card ("3 of 2"), or positions are zero-based.

### A15: Announced positions count visible cards only
- Source: specs/web-card-drag-drop > Announcements > While filtered
- Level: feature
- Arrange: start with the text "long-press", so only 115 is visible.
- Act: lift 115 with Space, then press Left.
- Expect: the lift contains "Position 1 of 1 in In progress."; then "CRD-115, position 1 of 1 in To do."
- Must fail when: the announcement counts hidden cards ("3 of 3").

### A16: Every tile has the keyboard instruction as its description
- Source: specs/web-card-drag-drop > Announcements; design.md › 7
- Level: feature
- Arrange: board loaded.
- Act: none.
- Expect: all 12 tiles are buttons with the accessible description "Press Space to pick up the card, Enter to open it.", and the name of 118 is still "CRD-118, Decide card ordering: fractional ranks vs. integer positions, labels api".
- Must fail when: dnd-kit's default instructions stay, or the text ends up in the name.

### A17: A refresh that removes the lifted card ends the drag silently
- Source: specs/web-card-drag-drop > Dragged card disappears > Deleted on another device
- Level: feature
- Arrange: hold the next `loadBoard`, press "Refresh", lift 115 and press Right. Remove 115 with `changeBoard`.
- Act: release the load.
- Expect: no tile of 115, and no `drop-indicator`, `card-gap` or `drag-copy`; no "Move canceled" or "dropped" announcement; no toast; nothing sent. Lifting 112 afterwards is announced, so the old drag is over.
- Must fail when: the drag stays active, blocking the next one, or the forced end is handled as a user cancel.

### A18: A move shows before the server answers
- Source: specs/web-card-drag-drop > Moves show at once > Slow network
- Level: feature
- Arrange: hold the next `moveCard`.
- Act: 115→Review.
- Expect: while held, "Review" shows 104, 106, 115 with count 3, and "In progress" shows 109, 112 with count 2.
- Must fail when: the board updates only from the response, or the counts come from the saved board.

### A19: A second drag works during a save and is sent afterwards
- Source: specs/web-card-drag-drop > Moves show at once > Drag during a save; Moves are sent in order > Two quick moves
- Level: feature
- Arrange: hold the next two `moveCard` calls.
- Act: 115→Review, 118→down. Then release the first, then the second.
- Expect: before any release both cards show at their new places and only 115's move is sent. After the first release 118's move is sent. At the end both stay and no toast shows.
- Must fail when: moves run in parallel, or dragging is blocked while saving.

### A20: A move anchored to a failed one is sent with the index of the drop
- Source: specs/web-card-drag-drop > Moves are sent in order > Earlier move failed; Place of a waiting move > Card above is gone
- Level: feature
- Arrange: hold the next `moveCard` and make it fail without a response.
- Act: 115: Space, Right, Up, Up, Space (top of "Review"). 118: Space, Right, Right, Down, Space (directly after 115). Release.
- Expect: 115 is back in "In progress". 118's move is sent with "Review" and position 1, and "Review" shows 104, 118, 106.
- Must fail when: a move whose neighbor is gone is dropped, sent with -1, or put at the top or the end of the column.

### A21: The position is worked out when the move is sent
- Source: specs/web-card-drag-drop > Moves are sent in order; Place of a waiting move > Column changed while the move waited
- Level: feature
- Arrange: hold the next `moveCard` and make it fail without a response.
- Act: 104: Space, Right, Space (to "Done"). 118: Space, Right, Right, Down, Space (after 106, now the only card of "Review"). Release.
- Expect: 118's move is sent with position 2, and "Review" shows 104, 106, 118.
- Must fail when: the index from the time of the drop (1) is sent, which puts 118 before 106.

### A22: A saved move shows the server's order without another load
- Source: specs/web-card-drag-drop > Saved moves apply the response > Normal move, Order changed on another device; design.md › 2
- Level: feature
- Arrange: after the load, `changeBoard` reverses the two cards of "Review".
- Act: 115→Review.
- Expect: "Review" shows 106, 104, 115. Loads stay at 1.
- Must fail when: the local order is kept, or every save or a mere order difference triggers a reload.

### A23: A card from another device shows after the response, and the board loads again
- Source: specs/web-card-drag-drop > Saved moves apply the response > Card added on another device
- Level: feature
- Arrange: after the load, `changeBoard` adds card 200 at the end of "Review". Hold the next `loadBoard`.
- Act: 115→Review. Check, then release the load.
- Expect: with the reload still held, "Review" shows 104, 106, 115, 200. Loads are 2, also after the release. No toast shows.
- Must fail when: only the moved card is taken from the response, or the mismatch isn't followed by exactly one load.

### A24: A refresh that started earlier doesn't take a saved move back
- Source: specs/web-card-drag-drop > Saved moves apply the response > Save during a refresh
- Level: feature
- Arrange: replace the next `loadBoard` with one that resolves on demand with a board read before the move. The fake's own hold reads the board on release and would hide the bug.
- Act: press "Refresh", do 115→Review and wait for the save, then resolve the old load.
- Expect: "Review" still shows 104, 106, 115 once "Refresh" is no longer busy.
- Must fail when: the late answer of the old load overwrites the saved move.

### A25: A lost response isn't retried, and the reload shows the truth
- Source: specs/web-card-drag-drop > Failed move > Response was lost; Moves are sent in order; shared `api-conventions` > Retries after a lost response
- Level: feature
- Arrange: `applyThenFailNext('moveCard')`.
- Act: 115→Review.
- Expect: "Couldn’t move CRD-115. It’s back in In progress." shows, then "Review" shows 104, 106, 115. Exactly one move was sent.
- Must fail when: the failure isn't followed by a load, or the move is retried.

### A26: A failed move goes back with a toast
- Source: specs/web-card-drag-drop > Failed move > Network failure
- Level: feature
- Arrange: the next `moveCard` fails without a response. Hold the next `loadBoard`.
- Act: 115→Review.
- Expect: with the reload still held, "In progress" shows 109, 112, 115, "Review" shows 104, 106, and "Couldn’t move CRD-115. It’s back in In progress." shows.
- Must fail when: the undo waits for the reload, or the toast names the target column.

### A27: Only the failed move is undone, and the reload waits for the others
- Source: specs/web-card-drag-drop > Failed move > Later move stays, Reload waits
- Level: feature
- Arrange: hold two `moveCard` calls; the first fails without a response.
- Act: 115→Review, 118→down. Release the first and check, then release the second.
- Expect: after the first release, "In progress" shows 109, 112, 115, "To do" shows 121, 118, 124, 127, and loads are still 1. After the second, loads are 2 and 118 is still second.
- Must fail when: the undo restores a snapshot from before 115's move, which also undoes 118's; or the board reloads right after the failure.

### A28: A newer move of the same card hides the failure of the older one
- Source: specs/web-card-drag-drop > Card moved again before a failure > Second move succeeds
- Level: feature
- Arrange: hold two `moveCard` calls; the first fails without a response.
- Act: 115→Review, then on 115: Space, Right, Space (to "Done"). Release the first, check, then release the second.
- Expect: at both checks 115 is in "Done" and in no other column, and no toast shows.
- Must fail when: the first failure shows its toast or sends the card back.

### A29: Both moves of a card fail
- Source: specs/web-card-drag-drop > Card moved again before a failure > Both fail
- Level: feature
- Arrange: as A28, with both calls failing without a response.
- Act: as A28.
- Expect: no toast after the first failure. After the second, "In progress" shows 109, 112, 115, and "Couldn’t move CRD-115. It’s back in In progress." shows once.
- Must fail when: the first failure already shows a toast, or the toast says "Review", the place before the second move.

### A30: A move to a column deleted elsewhere
- Source: specs/web-card-drag-drop > Stale card move > Column deleted elsewhere
- Level: feature
- Arrange: after the load, `changeBoard` removes "Review". Hold the next `loadBoard`.
- Act: 115→Review. Check, then release the load.
- Expect: while the load is held, 115 is in "In progress" and no toast shows. Afterwards "Review" is gone and "Couldn't move CRD-115. The board changed on another device, so it was reloaded." shows, without the "It’s back in" toast.
- Must fail when: the toast claims the reload before it happened, or a 404 is handled like a network failure.

### A31: A move of a card deleted elsewhere
- Source: specs/web-card-drag-drop > Stale card move > Card deleted elsewhere
- Level: feature
- Arrange: after the load, `changeBoard` removes 115.
- Act: 115→Review.
- Expect: no tile of 115 remains, and the stale toast for `CRD-115` shows.
- Must fail when: the toast needs the card on the reloaded board to find its display ID.

### A32: Several stale moves show one toast, for the last
- Source: specs/web-card-drag-drop > Stale card move
- Level: feature
- Arrange: hold two `moveCard` calls, both failing with `outOfRange`.
- Act: 115→Review, 118→down. Release the first, check, release the second.
- Expect: no toast after the first failure. At the end the stale toast for `CRD-118` shows and none for `CRD-115`. Both cards are back at their old places.
- Must fail when: each stale move reports at once, the first one wins, or `OUT_OF_RANGE` shows the network toast. (C22 checks that it is reported only once.)

### A33: The open board was deleted elsewhere
- Source: specs/web-card-drag-drop > Board gone during a move > Open board deleted elsewhere
- Level: feature
- Arrange: hold the next `moveCard`.
- Act: 115→Review, 118→down. Delete the board in the `boards` fake, as another device would. Release.
- Expect: only one move is sent. `onBoardGone` is called once. "This board no longer exists." shows once, and no "Couldn't move" or "Couldn’t move" toast shows.
- Must fail when: the second move is still sent, or the stale toast replaces the right one. (C44 checks that it never shows in between.)

### A34: A failure after leaving shows its toast on the other page
- Source: specs/web-card-drag-drop > Leaving the board with waiting moves > Move fails after leaving
- Level: feature
- Arrange: hold the next `moveCard`, which fails without a response.
- Act: 115→Review, `leaveBoard()`, release.
- Expect: "Couldn’t move CRD-115. It’s back in In progress." shows, the other page is still shown, and `onBoardGone` and `onNotFound` aren't called.
- Must fail when: the toast callback dies with the unmounted board view.

### A35: Waiting moves are sent after leaving
- Source: specs/web-card-drag-drop > Leaving the board with waiting moves > Waiting move is sent after leaving
- Level: feature
- Arrange: hold two `moveCard` calls.
- Act: 115→Review, 118→down, `leaveBoard()`. Release the first, check, release the second.
- Expect: the second is sent only after the first ended. The stored board has both cards at their new places, and no toast shows.
- Must fail when: unmounting cancels the queue.

### A36: The board was deleted elsewhere after leaving
- Source: specs/web-card-drag-drop > Board gone after leaving > Two moves on a deleted board
- Level: feature
- Arrange: `withBoardList: true`. Hold the next `moveCard`.
- Act: 115→Review, 118→down, `leaveBoard()`. Delete the board in the `boards` fake. Release.
- Expect: only one move is sent. The stale toast for `CRD-115` shows exactly once, and "This board no longer exists." doesn't. The cached board list no longer has the board. The other page stays, and `onBoardGone` isn't called.
- Must fail when: the second move also reports, or the board list keeps the dead board.

### A37: Deleting the board drops its waiting moves silently
- Source: specs/web-card-drag-drop > Board deleted on this device > Delete with unsaved moves
- Level: feature
- Arrange: hold the next `moveCard`, which fails without a response.
- Act: 115→Review, 118→down. Delete the board through "Board actions" and its dialog, and wait until the delete has succeeded. Only then release the move.
- Expect: only one move is sent, and no toast shows.
- Must fail when: the queue goes on after the delete, or the running move reports its failure.

### A38: The end of the session drops moves silently
- Source: specs/web-card-drag-drop > Session end drops moves > Logout; proposal.md > Impact (the clear is synchronous and doesn't wait for `cancelQueries()`)
- Level: feature
- Arrange: hold the next `moveCard`, which fails without a response.
- Act: 115→Review, 118→down. The session ends: `queryClient.cancelQueries()` without waiting for it, then `queryClient.clear()`. Then `leaveBoard()`. Release.
- Expect: only one move is sent, and no toast shows.
- Must fail when: the waiting moves live outside the query client and survive `clear()`.

### A39: The desktop header has the filter controls in order
- Source: specs/web-board-view > Board header on tablet and desktop > Board with cards; specs/web-board-filter > Wide filter controls
- Level: feature
- Arrange: board loaded, not a phone.
- Act: none.
- Expect: the page header has "Cardigan v1", "CRD", "12 cards", then in document order the textbox "Search cards" with that placeholder, the buttons "Labels", "Refresh" and "Board actions". No "Clear search" shows without text.
- Must fail when: the controls come after "Refresh", or the X always shows on desktop.

### A40: The phone app bar has the filter buttons, and only one copy exists
- Source: specs/web-board-view > Board app bar on phones > Phone app bar; specs/web-board-filter > Compact filter controls > Nothing selected; design.md › 8
- Level: feature
- Arrange: `isPhone: true`, board loaded.
- Act: none.
- Expect: the app bar has "Back", "Cardigan v1", "CRD · 12 cards", then the buttons "Search cards" (`aria-expanded="false"`), "Filter by label" and "Board actions", and no "Refresh". The whole document has no textbox "Search cards" and no button "Labels".
- Must fail when: the desktop controls also render in the hidden header.

### A41: Space doesn't open a card
- Source: specs/web-board-view > Opening a card > Space
- Level: feature
- Arrange: board loaded.
- Act: press and release Space on the tile of 118.
- Expect: `onOpenCard` isn't called, and the announcer starts with "Picked up CRD-118."
- Must fail when: the button's click on key up still opens the card.

### A42: The filter controls don't show while the board loads
- Source: specs/web-board-view > Loading state > Board known from the list
- Level: feature
- Arrange: `withBoardList: true`, first `loadBoard` held. Parameterized: desktop and phone.
- Act: none.
- Expect: "Cardigan v1" shows. There is no textbox or button "Search cards", no "Labels", no "Filter by label" and no "Board actions". On desktop "Refresh" shows. All controls show after the release.
- Must fail when: the controls render before the board is ready.

### A43: Adding a column while filtered focuses its menu button
- Source: specs/web-board-view > Adding a column > Add a column while filtered
- Level: feature
- Arrange: `changeBoard` removes "Review" before the load. Open the add column form and type "Review", then `setFilter` to the text "token".
- Act: press Enter in the form's field.
- Expect: "Review" is the last column, a `scrollIntoView` call was made for it or an element in it, and "Actions for column “Review”" has focus.
- Must fail when: focus waits for the hidden "Add card" and goes nowhere.

### A44: A refresh reloads the labels, and a deleted label leaves the filter
- Source: specs/web-board-view > Refresh > Refresh reloads the labels; specs/web-board-filter > Selected label was deleted > Deleted on another device
- Level: feature
- Arrange: the labels `api` and `bug` selected, a label list with an `onReload` spy.
- Act: press "Refresh". Then `setLabelList` to a ready, confirmed list without `bug` and with a new label `ops`.
- Expect: `onReload` was called once. The button is named "Labels, 1 label selected", `onFilterChange` was called last with only `api`, and the open list has `ops`. Only cards with `api` show.
- Must fail when: refresh loads only the board, or the deleted label keeps counting in the filter.

### A45: Search finds title, description and card ID
- Source: specs/web-board-filter > Text search > Title, Description, Card ID, Words in another order
- Level: feature
- Arrange: board loaded. 127 is titled "Refresh token transport on web".
- Act: type the text into "Search cards". Parameterized.
- Expect: exactly these cards show: "TOKEN REF" → 109; "keyboard" → 112; "crd-11" → 118, 112, 115; "token refresh" → 109, not 127.
- Must fail when: search is case-sensitive, skips the description or the ID, or matches single words.

### A46: Accents count
- Source: specs/web-board-filter > Text search > Accents count
- Level: feature
- Arrange: `changeBoard` renames 118 to "Café menu" before the load.
- Act: type "cafe", then clear and type "café".
- Expect: 118 doesn't show for "cafe" and shows for "café".
- Must fail when: the comparison strips accents.

### A47: Spaces alone are no filter
- Source: specs/web-board-filter > Text search > Only spaces; Result bar; design.md › 8
- Level: feature
- Arrange: board loaded.
- Act: type three spaces into "Search cards".
- Expect: all 12 cards show, `filter-result` is in the document and empty, there is no "Clear filters", and "Add column" still shows.
- Must fail when: the filter counts as active for any non-empty text.

### A48: Labels combine with OR, and with the text with AND
- Source: specs/web-board-filter > Label filter > Two labels, Text and label
- Level: feature
- Arrange: start with the filter of the case.
- Act: none.
- Expect: `bug` + `docs` → 104, 101. "token" + `api` → 127, 109. "token" + `mobile` → 109 only.
- Must fail when: several labels need all to match (no card for `bug` + `docs`), or text and labels combine with OR.

### A49: Typing narrows the cards after each letter without a request
- Source: specs/web-board-filter > Filtering works without requests > Typing
- Level: feature
- Arrange: board loaded, a label list with an `onReload` spy.
- Act: type "vps" letter by letter, then select a label.
- Expect: after each letter, without waiting, the shown cards are those whose title, description or ID contains the text so far ("v" shows more than 106; "vp" and "vps" show only 106). No data-access method is called after the first load, and `onReload` isn't called.
- Must fail when: the search is debounced, or calls the backend.

### A50: "Clear search" empties the field and keeps focus
- Source: specs/web-board-filter > Wide filter controls > Clear the text
- Level: feature
- Arrange: type "token" on desktop.
- Act: press "Clear search".
- Expect: the field is empty and has focus, "Clear search" is gone, and all 12 cards show.
- Must fail when: focus is lost with the removed button.

### A51: The label button carries the number of selected labels
- Source: specs/web-board-filter > Wide filter controls > One label selected; Compact filter controls > Two labels selected; design.md › 8
- Level: feature
- Arrange: parameterized: desktop with `api`; phone with `api` and `bug`.
- Act: none.
- Expect: desktop: "Labels, 1 label selected", with the visible text 1. Phone: "Filter by label, 2 labels selected", with the visible text 2.
- Must fail when: the plural is wrong ("1 labels"), or the badge number is read out twice.

### A52: X never closes the phone search field
- Source: specs/web-board-filter > Compact search field > X on an empty field
- Level: feature
- Arrange: phone.
- Act: press the app bar's "Search cards". Type "token", press "Clear search", then press it again.
- Expect: after opening, the field has focus, the app bar button has `aria-expanded="true"` and "Clear search" already shows. After typing, the field has "token" and only 127 and 109 show. After each press the field is open and empty.
- Must fail when: X closes the empty field, or only shows with text.

### A53: The phone search icon closes the field and clears the text
- Source: specs/web-board-filter > Compact search field > Closing
- Level: feature
- Arrange: phone, started with "token" and `api`.
- Act: press the app bar's "Search cards".
- Expect: the field is gone. The result reads "6 of 12 cards match" (all cards with `api`), and the filter button still says "1 label selected".
- Must fail when: closing keeps the hidden text active, or clears the labels too.

### A54: A phone board with a search text starts with the field open
- Source: specs/web-board-filter > Compact search field > Starting with a text; design.md › 8
- Level: feature
- Arrange: phone, started with "token".
- Act: none.
- Expect: the textbox "Search cards" contains "token" and doesn't have focus.
- Must fail when: the search is active but hidden, or the field steals focus on load.

### A55: Choosing labels in the popover filters at once
- Source: specs/web-board-filter > Label list in a popover > Select a label
- Level: feature
- Arrange: desktop, with a ready label list given in the order `web`, `api`, `bug`.
- Act: open "Labels", check `api`.
- Expect: the dialog "Filter by label" has the textbox "Find a label", the checkboxes `web`, `api`, `bug` in that order, "Shows cards with any selected label" and "Clear". After the choice it is still open, `api` is checked, and the result reads "6 of 12 cards match".
- Must fail when: the choice applies on close, the popover closes, or the list is sorted again.

### A56: "Find a label" works like the picker search
- Source: specs/web-board-filter > Label list in a popover > Find a label; openspec/specs/web-labels > Picker search
- Level: feature
- Arrange: popover open, seven labels.
- Act: type " DE ", then clear and type " zzz ".
- Expect: first only `design` shows. Then no checkbox and "No labels match “zzz”." show. The board isn't filtered by this text.
- Must fail when: the query isn't trimmed or folded, or the text ends up in the board search.

### A57: "Clear" in the popover keeps the text and the popover
- Source: specs/web-board-filter > Label list in a popover > Clear
- Level: feature
- Arrange: desktop, started with "token", `api` and `bug`.
- Act: open the list, press "Clear".
- Expect: no checkbox is checked, the search field still has "token", the result reads "2 of 12 cards match", and the popover is open.
- Must fail when: it clears the whole filter, or closes the popover.

### A58: The sheet's button counts matches and only closes
- Source: specs/web-board-filter > Label list in a sheet > Count on the button, No match
- Level: feature
- Arrange: phone, with a label list that also has `unused`, a label on no card.
- Act: open "Filter by label". Parameterized: check `design`; check `unused`. Then press the button.
- Expect: the sheet has "Any selected label". `design` → "Show 1 card", and behind the sheet only 124 shows. `unused` → "Show 0 cards". In both cases the press closes the sheet and the selection stays.
- Must fail when: choices apply only on the button, it reads "Show 1 cards", or it is disabled at 0.

### A59: Escape keeps the choice, "Clear" keeps the sheet
- Source: specs/web-board-filter > Label list in a sheet > Nothing selected, Escape, and its "Clear" sentence; decisions.md D44 (a)
- Level: feature
- Arrange: phone, without a filter.
- Act: open the sheet, check `api`, press Escape. Open it again, press "Clear".
- Expect: the first time it opens with "Show 12 cards". After Escape the sheet is closed and `api` still filters. After "Clear" nothing is checked and the sheet is open, with "Show 12 cards" again.
- Must fail when: the button says "Show 0 cards" without a filter, Escape reverts the choice, or "Clear" closes the sheet.

### A60: The label list while loading and after a failed first load
- Source: specs/web-board-filter > Label list loading and failure > Still loading, First load failed; No labels > Loading; design.md › 8
- Level: feature
- Arrange: label list `loading`, with an `onReload` spy. Parameterized: desktop popover and phone sheet.
- Act: open the list. Then `setLabelList` to `error` and press "Try again". Then `setLabelList` to `ready`.
- Expect: the filter button shows while loading. Loading: an element with `aria-busy="true"` and no checkbox. Error: "Couldn't load your labels", and "Try again" calls `onReload` once. Ready: the checkboxes show and the busy element is gone.
- Must fail when: the button is hidden until labels exist, or a failed load looks like an empty list.

### A61: No filter button for a user without labels
- Source: specs/web-board-filter > No labels > User without labels
- Level: feature
- Arrange: ready label list without labels. Parameterized: desktop and phone.
- Act: none.
- Expect: no button "Labels" or "Filter by label", but "Search cards" is there.
- Must fail when: the button opens an empty list.

### A62: A given label filters before the label list is confirmed
- Source: specs/web-board-filter > Selected label was deleted > List not loaded yet, and its sentence on failed and unfinished loads; design.md › 5
- Level: feature
- Arrange: started with `bug`. Parameterized: label list `loading`; `error`; `ready` without `bug` and with `isConfirmed: false` (a cached list that loads again, or whose load failed).
- Act: none.
- Expect: only 104 shows, and `onFilterChange` isn't called.
- Must fail when: the empty list of an unfinished load, or an old cached list, drops the label.

### A63: Filtered columns show matches of total
- Source: specs/web-board-filter > Columns while filtered > Some match, Empty column; specs/web-board-view > Columns layout
- Level: feature
- Arrange: `changeBoard` empties "Done" before the load.
- Act: type "token".
- Expect: "To do" shows 127 and "1/4"; "In progress" 109 and "1/3"; "Review" "0/2" and "No matching cards"; "Done" "0/0" and "No matching cards", not "No cards yet". The header still says "9 cards".
- Must fail when: columns without matches are hidden, an empty column keeps its normal text, or the header counts matches.

### A64: The result bar's text
- Source: specs/web-board-filter > Result bar > all four scenarios
- Level: feature
- Arrange: started with the filter of the case. The label list also has `unused`, a label on no card.
- Act: none. Cases: desktop "vps"; desktop "websocket"; desktop `unused`; desktop "websocket" + `unused`; phone "websocket".
- Expect: in order: "1 of 12 cards match", "No cards match your search", "No cards match", "No cards match your search", "No cards match". The text is in `filter-result`, which has the role `status`.
- Must fail when: the phone uses the desktop text, or labels alone are called a search.

### A65: Desktop shows the text and the sorted labels in the bar
- Source: specs/web-board-filter > Active filters > Chips with wide controls
- Level: feature
- Arrange: desktop, started with the text "websocket" and the labels `web`, then `api`. No card matches, so no tile repeats the label names.
- Act: none.
- Expect: “websocket”, `api` and `web` show in this document order, and there is no button named "Remove …".
- Must fail when: chips follow the order of selection, or have a remove button on desktop.

### A66: A phone chip removes its own label
- Source: specs/web-board-filter > Active filters > Remove a chip with compact controls
- Level: feature
- Arrange: phone, started with `web`, then `api`.
- Act: press "Remove “api” from the filter".
- Expect: before: the buttons for `api` and `web` in this order, both before `filter-result`. Each label shows once outside the columns. After: only the button and the label for `web`, and `onFilterChange` was called last with only `web`.
- Must fail when: removing goes by index in the unsorted list, which removes `web`.

### A67: "Clear filters" clears everything but keeps the phone field open
- Source: specs/web-board-filter > Clear filters > Clear with compact controls
- Level: feature
- Arrange: phone, started with "token" and `api`.
- Act: press "Clear filters".
- Expect: all 12 cards show, `filter-result` is empty, "Clear filters" is gone, the field is open and empty. `onFilterChange` was called once, with no text and no labels.
- Must fail when: the field closes, or one of the two parts stays.

### A68: Deleting a filtered column counts all its cards
- Source: specs/web-board-filter > Columns while filtered > Delete a filtered column
- Level: feature
- Arrange: started with "token".
- Act: choose "Delete column" in the menu of "To do".
- Expect: the dialog says "Its 4 cards will be deleted too. This can’t be undone."
- Must fail when: the dialog counts the visible cards and warns about 1.

### A69: The add buttons are hidden while filtered
- Source: specs/web-board-filter > Adding while filtered > Buttons hidden
- Level: feature
- Arrange: board loaded.
- Act: type "token", then press "Clear search".
- Expect: with the text no button "Add card to “…”" and no "Add column"; after clearing, four and one again.
- Must fail when: the buttons are hidden only in columns without matches.

### A70: An open quick add stays usable while filtered
- Source: specs/web-board-filter > Adding while filtered > Open quick add
- Level: feature
- Arrange: open the quick add in "To do" and type "Write docs".
- Act: type "token" into "Search cards". Press Enter in the quick add field. Then add "Token story" the same way.
- Expect: after the first: the card is created, doesn't show, "To do" reads "1/5", and the form is open and empty. After the second: "Token story" shows and "To do" reads "2/6".
- Must fail when: the filter closes the form or drops its text, or new cards ignore the filter.

### A71: The empty board state stays while filtered
- Source: specs/web-board-filter > Board without columns while filtered > Last column deleted while filtered
- Level: feature
- Arrange: `changeBoard` leaves only "To do" before the load. Started with "token".
- Act: delete "To do" through its menu and dialog.
- Expect: "This board has no columns" shows with a button "Add column".
- Must fail when: the rule that hides "Add column" also applies to the empty state, which leaves a dead end.

### A72: The board starts with the given filter
- Source: specs/web-board-filter > Filter lifetime > Started with a filter
- Level: feature
- Arrange: started with "token" and `api`, desktop.
- Act: none.
- Expect: the search field contains "token", the button is "Labels, 1 label selected", only 127 and 109 show, and `onFilterChange` isn't called.
- Must fail when: the given filter is only read after a change, or is echoed back as a change.

### A73: Every change is reported
- Source: specs/web-board-filter > Filter lifetime > Reported changes
- Level: feature
- Arrange: board loaded.
- Act: type "to", then check `api`.
- Expect: `onFilterChange` was called exactly three times: "t" without labels, "to" without labels, "to" with `api`.
- Must fail when: changes are debounced, or the label change drops the text.

### A74: A different filter given later replaces the current one
- Source: specs/web-board-filter > Filter lifetime > Opened again without a filter
- Level: feature
- Arrange: type "token" and check `api`.
- Act: `setFilter` to an empty filter. Then `setFilter` to the text "vps".
- Expect: first all 12 cards show and the field is empty; then only 106 shows and the field contains "vps".
- Must fail when: the given filter is read only once, at the start.

### A75: The reload after a stale move fails too
- Source: specs/web-card-drag-drop > Stale card move > Reload fails too; decisions.md D37
- Level: feature
- Arrange: the next `moveCard` fails with `outOfRange`. After the first load, the next `loadBoard` fails without a response.
- Act: 115→Review.
- Expect: "In progress" shows 109, 112, 115. "Couldn't refresh the board. Check your connection and try again." shows, and no "Couldn't move" toast.
- Must fail when: the stale toast claims a reload that didn't happen, or the failed reload is silent.

### A76: A move fails before the open board is found missing
- Source: specs/web-card-drag-drop > Board gone during a move > Move failed before the board was found missing; decisions.md D36
- Level: feature
- Arrange: hold the next `moveCard`, which fails without a response. Hold the next `loadBoard`.
- Act: 115→Review. Delete the board in the `boards` fake. Release the move, check, release the load.
- Expect: while the load is held, "Couldn’t move CRD-115. It’s back in In progress." shows and `onBoardGone` isn't called. Then `onBoardGone` is called once, "This board no longer exists." shows and the first toast is gone.
- Must fail when: the first toast waits for the load, or the missing board stays silent because a toast already showed.

### A77: The same after the user has left the board
- Source: specs/web-card-drag-drop > Board gone after leaving > Move failed before the board was found missing; decisions.md D36
- Level: feature
- Arrange: `withBoardList: true`. Hold the next `moveCard`, which fails without a response.
- Act: 115→Review, `leaveBoard()`. Delete the board in the `boards` fake. Release.
- Expect: the cached board list no longer has the board. "Couldn’t move CRD-115. It’s back in In progress." still shows, with no "Couldn't move" and no "This board no longer exists." toast. The other page stays, and `onBoardGone` isn't called.
- Must fail when: the missing board replaces the toast with the stale one, or the board stays in the list because no move was stale.

### A78: The failure toast uses the column's current name
- Source: specs/web-card-drag-drop > Failed move > Column renamed meanwhile; decisions.md D43
- Level: feature
- Arrange: hold the next `moveCard`, which fails without a response.
- Act: 115→Review. Rename "In progress" to "Doing" through its column menu and wait until the new name shows. Release.
- Expect: "Couldn’t move CRD-115. It’s back in Doing." shows, and 115 is in "Doing".
- Must fail when: the toast uses the name stored with the move at the drop.

### A79: Waiting moves pause during a delete and go on when it fails
- Source: specs/web-card-drag-drop > Board deleted on this device > Delete fails; decisions.md D40
- Level: feature
- Arrange: hold the next `moveCard`. Hold the next `deleteBoard` in the `boards` fake, which fails with `other`.
- Act: 115→Review, 118→down. Confirm "Delete board" in its dialog. Release the move, check, release the delete.
- Expect: after the first move ended, and while the delete runs, still only one move is sent. After the delete failed, 118's move is sent, and "To do" shows 121, 118, 124, 127.
- Must fail when: the queue ignores the running delete, or drops the moves when the delete starts.

### A80: A cleared search is closed after the window shrinks to a phone
- Source: specs/web-board-filter > Compact search field > Shrinking a wide window; decisions.md D44 (d)
- Level: feature
- Arrange: desktop.
- Act: type "token", press "Clear search", switch to phone.
- Expect: there is no textbox "Search cards", and the app bar's "Search cards" has `aria-expanded="false"`.
- Must fail when: typing on desktop leaves the search marked as open, so an empty field shows on the phone.

### A81: No "No matching cards" box next to an open quick add
- Source: specs/web-board-filter > Columns while filtered > No match with an open quick add; decisions.md D44 (b)
- Level: feature
- Arrange: open the quick add in "To do" and type "Write docs".
- Act: type "websocket" into "Search cards". Then press Escape in the quick add field.
- Expect: "To do" shows the form with "Write docs" and no "No matching cards", while "Review" shows it. After Escape the form is gone and "To do" shows "No matching cards".
- Must fail when: the box and the form show together, or the box is hidden in every column while a form is open.

### A82: A 404 for one card doesn't drop the other moves
- Source: specs/web-card-drag-drop > Other moves after a stale move > Other moves go on after a 404
- Level: feature
- Arrange: hold the next `moveCard`. After the load, `changeBoard` removes 115.
- Act: 115→Review, 118→down. Release.
- Expect: 118's move is sent, and "To do" shows 121, 118, 124, 127, also after the board has loaded again. No tile of 115 remains. The stale toast for `CRD-115` shows, and `onBoardGone` isn't called.
- Must fail when: every 404 is taken for a missing board, so the waiting moves are dropped.

### A83: An unsaved move still shows after leaving and coming back
- Source: specs/web-card-drag-drop > Leaving the board with waiting moves > Coming back before the move is saved; Failed move
- Level: feature
- Arrange: hold the next `moveCard`, which fails without a response.
- Act: 115→Review, `leaveBoard()`, `returnToBoard()`. Check, then release.
- Expect: while held, "Review" shows 104, 106, 115 and "In progress" shows 109, 112. After the release "In progress" shows 109, 112, 115, "Review" shows 104, 106, and "Couldn’t move CRD-115. It’s back in In progress." shows.
- Must fail when: the list of unsaved moves lives in the board view, so a new mount shows the old places or misses the undo.

### A84: A stale move after leaving reloads the board and shows its toast
- Source: specs/web-card-drag-drop > Leaving the board with waiting moves > Stale move after leaving
- Level: feature
- Arrange: hold the next `moveCard`, which fails with `outOfRange`.
- Act: 115→Review, `leaveBoard()`, release.
- Expect: loads are 2, the stale toast for `CRD-115` shows, the other page is still shown, and `onBoardGone` isn't called.
- Must fail when: the reload depends on a mounted board view, so no load runs and the stale toast never shows.

### A85: The browser asks before the tab closes while a move is unsaved
- Source: specs/web-card-drag-drop > Leaving the board with waiting moves > Closing the tab, Closing the tab after the save
- Level: feature
- Arrange: hold two `moveCard` calls.
- Act: check the leave prompt after the load. 115→Review, 118→down, and check. `leaveBoard()`, and check. Release the first, and check. Release the second, wait until it has ended, and check.
- Expect: no prompt after the load; a prompt at the next three checks; no prompt at the end.
- Must fail when: the listener belongs to the board view and goes with it, goes after the first saved move, or is never removed.

### A86: A column can't be deleted while a move is unsaved
- Source: specs/web-card-drag-drop > Deleting a column while moves are unsaved > Card moved out of the column; openspec/specs/web-board-view (delete column dialog)
- Level: feature
- Arrange: hold the next `moveCard`.
- Act: on 104: Space, Right, Space (to "Done"). Choose "Delete column" in the menu of "To do", check, press "Cancel". Choose "Delete column" on "Review", press its delete button, check. Release the move. Press the delete button again.
- Expect: in both dialogs the delete button is disabled. "Cancel" closes the first one. For "Review" the dialog stays open and the column is still there, also in the stored board, until the move is saved. Then "Delete column and 1 card" is enabled, and pressing it removes "Review" and leaves 104 in "Done".
- Must fail when: the delete is sent while the move out of the column waits, only the column of the moved card is blocked, "Cancel" is disabled too, or the button stays disabled after the save.

### A87: The delete dialog follows an undone move
- Source: specs/web-card-drag-drop > Deleting a column while moves are unsaved > The move out fails; openspec/specs/web-board-view (delete column dialog)
- Level: feature
- Arrange: hold the next `moveCard`, which fails without a response.
- Act: on 104: Space, Right, Space (to "Done"). Choose "Delete column" on "Review", check, release.
- Expect: first "Its 1 card will be deleted too. This can’t be undone." Then, in the same open dialog, "Its 2 cards will be deleted too. This can’t be undone." and an enabled button "Delete column and 2 cards".
- Must fail when: the dialog keeps the count from when it opened and warns about too few cards.

### A88: The target column disappears during a keyboard move
- Source: specs/web-card-drag-drop > Board changes during a drag > Target column deleted on another device
- Level: feature
- Arrange: hold the next `loadBoard`, press "Refresh", then keys on 115: Space, Right. Remove "Review" with `changeBoard`.
- Act: release the load, check, press Space.
- Expect: after the load there is no `drop-indicator`, 115 is still lifted (`card-gap` shows), and "CRD-115, position 3 of 3 in In progress." is announced. After Space nothing is sent and "In progress" shows 109, 112, 115.
- Must fail when: the target still names the missing column, the target jumps to another column, or the drag ends.

### A89: A mouse drag moves the card and opens nothing
- Source: specs/web-card-drag-drop > Dragging with a mouse > Move to another column; What shows during a drag > Over another column; Drags without announcements > Mouse drag; design.md › 12
- Level: feature
- Arrange: the rectangles of the mouse tests.
- Act: parameterized, starting with a press on 115 at (700, 420):
  - (a) move to (1000, 255), between 104 and 106, check, release
  - (b) move to (1000, 255), back to (700, 420), release there, and fire the `click` that a browser sends then
- Expect: (a) before the release `drop-indicator` is in "Review" between 104 and 106. Afterwards "Review" shows 104, 115, 106 and "In progress" 109, 112. Sent once, with "Review" and position 1. (b) Nothing is sent and the order is unchanged. In both cases `onOpenCard` isn't called, and the announcer is empty during and after the drag.
- Must fail when: the collision detection isn't connected to the rectangles or the pointer, the click after a drag opens the card, or pointer drags are announced.

### A90: A mouse drop outside the visible board area does nothing
- Source: specs/web-card-drag-drop > Drop target > Outside all columns, Column scrolled behind the header or sidebar; design.md › 7
- Level: feature
- Arrange: the rectangles of the mouse tests, with the columns and tiles shifted: (a) up by 200, so "Review" also lies behind the header; (b) left by 400, so "To do" also lies behind the sidebar.
- Act: press on 115 at (a) (700, 220), (b) (300, 420). Move to (a) (1000, 50), (b) (100, 255). Check, then release.
- Expect: before the release `card-gap` shows and there is no `drop-indicator`. Afterwards all columns are unchanged, nothing is sent and no toast shows.
- Must fail when: only the columns' own rectangles count, so a column hidden behind the header or the sidebar takes the card.

## Component tests

### C01: A drop is anchored to its visible neighbor
- Source: design.md › 2; specs/web-card-drag-drop > Dropping while filtered
- Level: unit (`utils/cardMoves.test.ts`)
- Unit under test: `planCardMove` with `applyCardMove`
- Technique: decision table
- Arrange: column 1 holds X and Y, column 2 the cards of the case. The visible columns hide some of them.
- Act: plan X into column 2 and apply it.
- Expect: anchor, `index` and full order:
  - A, B, C, D, with A and D visible, index 1 → after A, 1; A, X, B, C, D
  - A, B, C, with B visible, index 0 → before B, 1; A, X, B, C
  - A, B, none visible, index 0 → end, 2; A, B, X
  - empty column, index 0 → end, 0; X
  - all visible A, B, index 1 → after A, 1; A, X, B
  
  The plan also has X's display ID and the name of column 1 as `fromColumnName`.
- Must fail when: `index` is the visible index instead of the full one, or the order of hidden cards changes.

### C02: No plan for a drop that changes nothing or has no target
- Source: design.md › 2 (`null`); specs/web-card-drag-drop > Dropping while filtered > Same visible place
- Level: unit
- Unit under test: `planCardMove`
- Technique: equivalence classes
- Arrange: a column A, B, C, with A and C visible.
- Act: C to index 1 of its column; an unknown card; an unknown column; C to index 0.
- Expect: `null`, `null`, `null`, and for the last a plan with the anchor before A.
- Must fail when: the moved card is still counted, so its old place looks like a new one.

### C03: The final position for every anchor
- Source: design.md › 2 (`positionOfMove`); shared `api-conventions` > Move target is the final position
- Level: unit
- Unit under test: `positionOfMove`
- Technique: boundary values
- Arrange: the moved card X in the same column as A, B (first, middle or last), and in another column.
- Act: the anchors after A, after B, before A, end.
- Expect: 1, 2, 0, 2 wherever X was. Within the same column of 3 cards the result is never above 2.
- Must fail when: the anchor's index is taken while X is still counted, which is off by one when X was above it.

### C04: A missing anchor falls back to the limited index
- Source: design.md › 2 (`positionOfMove`)
- Level: unit
- Unit under test: `positionOfMove`
- Technique: boundary values
- Arrange: a target column A, B, and an anchor card that doesn't exist or is in another column.
- Act: `index` 0, 1, 2 and 5. Also an empty column with `index` 3, a missing card and a missing column.
- Expect: 0, 1, 2, 2; then 0, `null`, `null`.
- Must fail when: the index isn't limited, and the server answers `OUT_OF_RANGE`.

### C05: Applying a move keeps positions dense and the input unchanged
- Source: design.md › 2 (`applyCardMove`); shared `domain-ordering` > Cards have dense positions in their column
- Level: unit
- Unit under test: `applyCardMove`
- Technique: break vector: mutation of the query cache
- Arrange: a deeply frozen board.
- Act: move a card from the middle of one column to the middle of another. Then use a missing card and a missing column.
- Expect: both columns have the positions 0 to n-1 in the new order, and other columns are unchanged. The two missing cases return the same board object.
- Must fail when: the source column keeps a gap, or `splice` changes the cached board.

### C06: Replaying moves
- Source: design.md › 2 (`replayCardMoves` and "Why anchors")
- Level: unit
- Unit under test: `replayCardMoves`
- Technique: state transition: applied twice, applied to a changed board
- Arrange: the board To do A, B; Review C, D. Move 1: A after C. Move 2: B after A.
- Act: (a) no moves. (b) Both moves. (c) Both moves on the result of (b). (d) Both moves on a board where another card E is now first in Review.
- Expect: (a) the same object. (b) Review C, A, B, D. (c) the same order as (b). (d) E, C, A, B, D.
- Must fail when: moves are replayed by index, which puts A before C in (d).

### C07: A move response replaces both columns
- Source: design.md › 2 (`applyMovedCards`); specs/web-card-drag-drop > Saved moves apply the response
- Level: unit
- Unit under test: `applyMovedCards`
- Technique: equivalence classes
- Arrange: a board with three columns.
- Act: (a) the response of both columns, in shuffled order. (b) A response for a move within one column. (c) A response that has a card which the board still shows in the third column.
- Expect: (a) both columns sorted by `position`, not stale. (b) Only that column changes, not stale. (c) The card is only in the column the response names.
- Must fail when: the array order is trusted, or a card shows twice in (c).

### C08: When a response means the board is stale
- Source: design.md › 2 (`isStale`)
- Level: unit
- Unit under test: `applyMovedCards`
- Technique: decision table
- Arrange: the board To do A, B; Review C. Move A to Review.
- Act: responses with: the expected cards; the expected cards in another order; an extra card D in Review; without C; a column the board doesn't have; only Review, although To do should still have B. Also the same move on a board where A is the only card of To do, with a response of Review only.
- Expect: `isStale` false, false, true, true, true, true; and false for the last, with an empty To do.
- Must fail when: a source column that became empty counts as missing, so moving the last card always reloads.

### C09: The fake moves cards like the backend
- Source: design.md › 12; shared `api-conventions` > Move responses contain all affected items; shared `domain-ordering`
- Level: unit (`testing/createInMemoryBoardViewDataAccess.test.ts`)
- Unit under test: `createInMemoryBoardViewDataAccess().moveCard`
- Technique: equivalence classes
- Arrange: the sample board.
- Act: move 115 to "Review" at 1; move 118 within "To do" to 2.
- Expect: the first resolves with the cards of both columns, each with its `columnId`, its description and dense positions. The second resolves with the four cards of "To do", each once.
- Must fail when: only the target column is returned, which would hide bugs in `applyMovedCards`.

### C10: The fake checks the position and the IDs
- Source: design.md › 12; shared `api-conventions` > Move target is the final position
- Level: unit
- Unit under test: the same
- Technique: boundary values
- Arrange: "Review" with 2 cards.
- Act: 115 to "Review" at 2, 3 and -1; 104 within "Review" at 1 and 2; an unknown card, column and board.
- Expect: resolves, `outOfRange`, `outOfRange`; resolves, `outOfRange`; `notFound` three times. A rejected move changes nothing.
- Must fail when: the same-column limit is n instead of n-1.

### C11: The fake queues failures and holds, and records calls
- Source: design.md › 12
- Level: unit
- Unit under test: `failNext`, `applyThenFailNext`, `holdNext`, `calls`
- Technique: state transition
- Arrange: two `failNext` with different kinds. In a second case two `holdNext`.
- Act: call `moveCard` three times.
- Expect: the first two reject with their own kind, the third resolves. The two holds are released one by one. `calls('moveCard')` has the arguments of all three, including failed and held ones.
- Must fail when: a second `failNext` overwrites the first.

### C12: The drop target follows the vertical middle of the cards
- Source: specs/web-card-drag-drop > Drop target; design.md › 7 (`targetAtPoint`)
- Level: unit (`utils/dropTarget.test.ts`)
- Unit under test: `targetAtPoint`
- Technique: boundary values
- Arrange: an area x 0–300, y 50–900, and a column x 0–300, top 50, with cards at 100–200, 210–310 and 320–420.
- Act: y = 149, 150, 151, 261, 371 and 900, with a dragged card from another column. Then y = 371 with the second card dragged. Also a point above the first card but inside the column.
- Expect: index 0, 1, 1, 2, 3, 3; then 2; and 0. (A middle exactly at the pointer isn't below it.)
- Must fail when: the dragged card is counted, the top edge is used instead of the middle, or the space below the last card has no target.

### C13: The area of a column and of the board
- Source: specs/web-card-drag-drop > Drop target > Outside all columns, Column scrolled behind the header or sidebar; design.md › 7 ("Edges count as inside")
- Level: unit
- Unit under test: `targetAtPoint`
- Technique: boundary values
- Arrange:
  - (a) An area x 0–616, y 50–900. Two columns, x 0–300 with top 50 and x 316–616 with top 66. The second is empty.
  - (b) An area x 0–900, y 50–900. Two scrolled, empty columns: x -200–100, top -300; and x 800–1100, top 50.
- Act: (a) x = 0, 300, 308 and 316; y = 49, 50, 65, 66, 900 and 901 in each column; no columns at all. (b) The points (-10, 100), (50, 40), (50, 100), (900, 100) and (950, 100).
- Expect: (a) x: first, first, `null`, second with index 0. y: `null`, only the first at 50 and 65, both at 66 and 900, `null`. No columns: `null`. (b) `null`, `null`, first, second, `null`.
- Must fail when: the space below a short column is outside, the gap between columns snaps to a neighbor, the column's own top is ignored, or the part of a column outside the board area takes drops.

### C14: Arrow keys move the target
- Source: specs/web-card-drag-drop > Moving a card with the keyboard; decisions.md D15
- Level: unit
- Unit under test: `targetForKey`
- Technique: state transition with boundaries
- Arrange: the columns P (A, B, C, D), Q (E) and R (empty). The dragged card is C, so P has 3 other cards.
- Act: Up and Down from P0, P2 and P3; Left from P; Right from P2, P0, Q1 and R0; Left from R0.
- Expect: Up at P0 → P0, Down at P0 → P1, Up at P2 → P1, Down at P2 → P3, Down at P3 → P3. Left at P → unchanged. Right: P2 → Q1, P0 → Q0, Q1 → R0, R0 → R0. Left at R0 → Q0.
- Must fail when: the dragged card is counted in its own column, so Down reaches P4, or a shorter column isn't limited to its end.

### C15: The current place of a card
- Source: design.md › 7 (`targetOfCard`)
- Level: unit
- Unit under test: `targetOfCard`
- Technique: equivalence classes
- Arrange: visible columns where some cards are filtered out.
- Act: the first card, a visible card after hidden ones, a card that isn't visible.
- Expect: index 0; the index among the visible cards; `null`.
- Must fail when: `position` is used instead of the visible index.

### C16: Which sides can still scroll
- Source: design.md › 7 (`scrollableSides`, 1 px tolerance)
- Level: unit
- Unit under test: `scrollableSides`
- Technique: boundary values
- Arrange: `clientWidth` 390, `scrollWidth` 1240, so the end is at 850.
- Act: `left` 0, 0.5, 1, 400, 849, 849.5, 850; and content that fits (`scrollWidth` 390).
- Expect: right only three times, both, left only three times; and none.
- Must fail when: fractional scroll positions leave the hint on at the end.

### C17: Folded, normalized contains
- Source: design.md › 4 (`containsFolded`); specs/web-board-filter > Text search; shared `text-length`
- Level: unit (`src/core/utils/foldCase.test.ts`)
- Unit under test: `containsFolded`
- Technique: break vector: unicode, case folding, literal characters
- Arrange: none.
- Act / Expect: "Straße" contains "STRASSE"; "Café" (composed) contains "cafe" + U+0301, and the other way round; "Café" doesn't contain "cafe"; "看板 👍" contains "👍"; "a.b" contains "." but "ab" doesn't; "Token ref" contains "  token ref  "; "a\r\nb" as multi-line text contains "b"; everything contains "", "   " and U+3000; "abc" doesn't contain U+200B.
- Must fail when: `toLowerCase` replaces case folding, only one side is normalized, or the query is used as a regular expression.

### C18: When a filter is active
- Source: design.md › 4 (`isFilterActive`, `filterColumns`)
- Level: unit (`utils/filterBoard.test.ts`)
- Unit under test: `isFilterActive`, `filterColumns`
- Technique: equivalence classes
- Arrange: the sample board.
- Act: the texts "", "   " and U+3000 without labels; "a" without labels; "" with one label.
- Expect: false three times, and `filterColumns` returns `board.columns` itself; true for the other two.
- Must fail when: blank text gives a new array with every render, or labels alone don't count.

### C19: Which cards match
- Source: specs/web-board-filter > Text search, Label filter
- Level: unit
- Unit under test: `cardMatches`
- Technique: decision table
- Arrange: card 118 of `CRD` with the title "Alpha", the description "beta\nGamma" and the labels `api` and `bug`.
- Act / Expect: "gamma" yes; "alphabeta", "alpha beta" and "crd-118 alpha" no (across fields); "118" and "crd-11" yes; "CRD-1180" no. Labels: `api` yes, `docs` no, `docs` + `bug` yes. Both: "alpha" + `docs` no, "zzz" + `api` no, "alpha" + `api` yes. A card without labels and any selected label: no.
- Must fail when: the fields are joined into one string before the search.

### C20: Helpers for the selected labels
- Source: design.md › 4 (`dropGoneLabelIds`, `selectedLabels`); shared `api-conventions` > Label list order
- Level: unit
- Unit under test: `dropGoneLabelIds`, `selectedLabels`
- Technique: equivalence classes
- Arrange: the selected IDs of `web`, `Bug` and `api`, and one unknown ID.
- Act: `dropGoneLabelIds` with a list that has all IDs, some, and none. `selectedLabels` with the full list; with an empty list but cards that have `web`; with a list where a label was renamed.
- Expect: the same object when nothing changes; otherwise only known IDs, with the text kept. `selectedLabels`: `api`, `Bug`, `web`; then only `web`, from the card; the unknown ID is always left out.
- Must fail when: an unchanged filter is a new object, which reports a change in a loop, or chips are empty until the labels have loaded.

### C21: The list of unsaved moves
- Source: design.md › 3 (`usePendingCardMoves`, `useMoveCard`)
- Level: feature (`api/cardMoveQueue.test.tsx`, `renderHook` with the test providers)
- Unit under test: `useMoveCard`, `usePendingCardMoves`
- Technique: state transition
- Arrange: the board in the cache. Two `moveCard` calls held, the second one fails.
- Act: start moves 1 and 2 of the board and one of another board. Release one after the other.
- Expect: pending of the first board: [1, 2], [2], []. The other board's move is never in it. During the save the cached board is unchanged; after the first success it has move 1 and not move 2.
- Must fail when: unsaved moves are written into the cache, or boards share one list.

### C22: What is reported for mixed failures
- Source: design.md › 3 (Failure, Reload); specs/web-card-drag-drop > Stale card move, Failed move; decisions.md D37
- Level: feature
- Unit under test: `useMoveCard`
- Technique: decision table
- Arrange: three different cards, calls held, failures prepared. "Stale" is `outOfRange` here, because `notFound` also makes the queue ask for the board (design.md › 3), which would change the number of loads.
- Act / Expect (all calls of `onFailed`, `onStale` and `onReloadFailed`):
  - stale, other, success → `onFailed` for 2 at once, `onStale` for 1 after the reload
  - stale, stale, success → `onStale` once, for 2
  - stale for a card that is moved again, then success → none, but one reload
  - first move of a card saved to Review, its second to Done fails with other → `onFailed` with "Review"
  - stale, and the reload fails with other → `onReloadFailed` once, no `onStale`
  - other, and the reload fails with other → `onFailed` only
- Must fail when: one failure hides the other kind, a toast names the place of the first drop instead of the last saved one, or every failed background load is reported.

### C23: The board reloads once, after a failure or when an old load could undo a move
- Source: design.md › 3 (Reload, Success); specs/web-card-drag-drop > Failed move, Saved moves apply the response
- Level: feature
- Unit under test: `useMoveCard`
- Technique: state transition
- Arrange:
  - (a) The board loaded.
  - (b) The board loaded and no mounted view. A load started before the move is held. As in A24, it answers with the board as it was before the move.
- Act: (a) two failing moves in a row (`other`), then, after the reload, a successful move. Then a move fails, and while its reload is held, a second move fails with `outOfRange` and a third one is saved. Then one more move fails with `other`. (b) A successful move, then release the old load.
- Expect: (a) exactly one more load after both failures, and none after the success. The stale move gets its own load, only after the third move has ended, and `onStale` is called for it once, also after the last failure. (b) The cached board has the move, also when nothing is loading anymore, and no message is called.
- Must fail when: the mark isn't cleared after a reload, so every later save loads the board again; or nobody cancels the old load without a mounted view, so it takes the saved move back.

### C24: Forgotten moves are silent
- Source: design.md › 3 (`dropCardMoves`, "Forgotten moves are silent")
- Level: feature
- Unit under test: `dropCardMoves`
- Technique: decision table
- Arrange: one move running and one waiting on board 1, one waiting on board 2 behind a running one.
- Act: forget the moves with `dropCardMoves(queryClient, board 1)`; in a second case the session ends. Then the running one succeeds, or fails with `other`, or with `notFound`.
- Expect: no message and no further move of board 1 is sent; the cached board 1 isn't written and isn't loaded again. With `dropCardMoves`, board 2's moves are still sent. After the end of the session, board 1 is not in the cache and no move of board 2 is sent either.
- Must fail when: a late success writes a board back into the cleared cache, or the moves of other boards are dropped too.

### C25: How a delete affects waiting moves
- Source: design.md › 3 (Running board delete, `removeBoard`); specs/web-card-drag-drop > Board deleted on this device; Session end drops moves > Session ends during a board delete
- Level: feature ((a), (b) and (e) through `renderBoardView`, (c) and (d) with `renderHook` and no mounted board view)
- Unit under test: `useMoveCard` with `useDeleteBoard` and the rename dialog
- Technique: decision table
- Arrange: one move held, one waiting.
- Act / Expect:
  - (a) the delete is held, the running move ends, then the delete succeeds → the waiting move is never sent, and no toast shows
  - (b) the board was deleted elsewhere and a rename finds no board, then the running move is released → the waiting move isn't sent, and only the rename dialog's own toast shows
  - (c) a delete of another board is held, and the running move ends → the waiting move is sent at once
  - (d) the delete is held, the running move ends, then `queryClient.clear()`, then the delete fails, or succeeds → the waiting move is never sent, the board isn't loaded, and no message is called
  - (e) the delete is held, and the running move of 115 fails with `other` → "Couldn’t move CRD-115. It’s back in In progress." shows while the delete is still held
- Must fail when: a move that already waits for the delete is sent after its success or after the end of the session, only the delete path drops moves, any running delete blocks every board, or failures are silent as soon as a delete has started.

### C26: A card or column that is gone is not sent
- Source: design.md › 3 (Sending)
- Level: feature
- Unit under test: `useMoveCard`
- Technique: equivalence classes
- Arrange: hold a first move within "To do". Queue a second one from "Review" to "Done", then take its card (case b: its target column) out of the cached board. The first move's response doesn't cover these columns, so it can't put them back. Case (c): remove the board from the cache instead.
- Act: release the first move.
- Expect: (a), (b) the second move isn't sent; after a reload `onStale` is called for it. (c) It is sent with the plan's `index`, no message is called, and the board isn't loaded.
- Must fail when: the queue sends a request it knows to be wrong, or gives up when the board isn't cached.

### C27: A failure after the board was removed from the cache
- Source: design.md › 2 (`fromColumnName`), 3 (Keeping the board cached, Failure); decisions.md D43
- Level: feature
- Unit under test: `useMoveCard`
- Technique: break vector: missing cache entry
- Arrange: a running move, no mounted board view. Remove the board's query from the cache with `removeQueries`.
- Act: the move fails with `other`.
- Expect: `onFailed` is called once with the plan and its `fromColumnName`.
- Must fail when: the column name is read from a missing board, which throws or shows "undefined".

### C28: A saved move updates the board list
- Source: design.md › 3 (Success, `afterChange`)
- Level: feature
- Unit under test: `useMoveCard`
- Technique: equivalence class
- Arrange: the board list in the cache.
- Act: a successful move.
- Expect: the `['boards']` query is invalidated, as after the other board changes in `boardViewQueries.test.tsx`.
- Must fail when: the move skips the shared follow-up of every change.

### C29: The host's filter wins unless it is only an echo
- Source: specs/web-board-filter > Filter lifetime, Filter handed back by the app; design.md › 5
- Level: feature (`hooks/useBoardFilter.test.tsx`, `renderHook`)
- Unit under test: `useBoardFilter`
- Technique: state transition
- Arrange: a host that doesn't pass changes back by itself.
- Act / Expect:
  - change the text to "t", "to", "tok"; the host then gives "t" → the text stays "tok"
  - the host gives "to", then "tok", then "vps" → "vps"
  - after the host has caught up with "tok", it gives the older "t" → "t"
  - change the text to "a"; before that is handed back, the host gives "xyz", which was never reported → "xyz"
  - the host gives a new object with equal values → no change and no report
  - select `api`, then `bug`, then type "t"; the host then gives `bug`, `api` without a text → the text stays "t" (the order of the labels doesn't count, so this is still the late echo)
  - the host has "tok" and gives "tok " → "tok " (texts must be identical)
- Must fail when: a late echo overwrites what the user typed on, labels are compared in order, or every value ever reported is ignored forever, so Back to an earlier filter does nothing.

### C30: Opening and closing the search
- Source: design.md › 5 (`isSearchOpen`); specs/web-board-filter > Compact search field; decisions.md D31, D44 (d)
- Level: feature
- Unit under test: `useBoardFilter`
- Technique: state transition
- Arrange: the `matchMedia` stub, phone or wide.
- Act / Expect:
  - start with "", "   ", "token" → closed, open, open
  - phone, closed: `searchToggle` → open, without a report
  - phone, open with text: `searchClear`, `filterClear`, `searchChange` to "", or a new filter from the host without a text → stays open
  - phone, open with text: `searchToggle` → closed, and an empty text is reported once
  - phone, open and empty: `searchToggle` → closed, without a report
  - wide, with text: the text is emptied by each of the same four ways, then switch to phone → closed
  - wide, with text, switch to phone → open; then `searchClear` → stays open
  - `labelsClear` → no change, open or closed
- Must fail when: a text set on desktop is active but hidden on a phone, emptying behaves the same on both layouts, or toggling reports changes that aren't any.

### C31: Label actions
- Source: design.md › 5 (`BoardFilterAction`)
- Level: feature
- Unit under test: `useBoardFilter`
- Technique: state transition
- Arrange: start with "token".
- Act: toggle `api`, toggle `bug`, toggle `api` again, `labelsClear`.
- Expect: [`api`], [`api`, `bug`], [`bug`], []. "token" stays throughout, and there is one report per action.
- Must fail when: toggling a selected label adds it again.

### C32: Gone labels are dropped and reported once, after a confirmed load
- Source: design.md › 5; specs/web-board-filter > Selected label was deleted
- Level: feature
- Unit under test: `useBoardFilter`
- Technique: state transition
- Arrange: start with "token", a known label and an unknown one, label list `loading`.
- Act: the list becomes `error`, then `ready` but not confirmed (a background load runs or failed), then `ready` and confirmed. Rerender twice.
- Expect: until the list is confirmed, both labels stay in the returned filter and nothing is reported. Then the returned filter has "token" and the known label, and exactly one report was made.
- Must fail when: the reduced filter is reported on every render, or a failed load or an old cached list clears the filter.

### C33: A lifted card that a filter hides ends the drag
- Source: design.md › 7 (Card removed during a drag)
- Level: feature (through `renderBoardView`)
- Unit under test: `useCardDrag`
- Technique: state transition
- Arrange: lift 115 and press Right. The add column form is open and has text.
- Act: `setFilter` to the text "vps".
- Expect: no `drop-indicator`, no "Move canceled" or "dropped" announcement, nothing sent, and the form still has its text. After clearing the filter, 115 is third in "In progress" and can be lifted again.
- Must fail when: only cards missing from the board end a drag, or ending it remounts the board and loses the form.

### C34: Focus follows a card whose move is undone
- Source: design.md › 6 (last bullet)
- Level: feature (through `renderBoardView`)
- Unit under test: `useBoardViewModel`
- Technique: state transition
- Arrange: 115→Review held, failing with `other`. Case (b): move focus to "Refresh" before the failure.
- Act: release.
- Expect: (a) the tile of 115 in "In progress" has focus. (b) "Refresh" keeps focus.
- Must fail when: focus falls back to the body, or an undo steals focus from elsewhere.

### C35: Focus after deleting a column while filtered
- Source: design.md › 6 (`addColumnAdded` bullet)
- Level: feature (through `renderBoardView`)
- Unit under test: `useBoardViewModel`
- Technique: state transition
- Arrange: started with "token".
- Act: delete "Done", the last column. Then press "Clear filters".
- Expect: "Actions for column “Review”" has focus after the delete. After clearing, "Add column" doesn't have focus.
- Must fail when: the focus request waits for the hidden "Add column" and fires when the filter is cleared.

### C36: Who reloads the labels
- Source: design.md › 6 (`refresh`, `tryAgain`)
- Level: feature (through `renderBoardView`)
- Unit under test: `useBoardViewModel`
- Technique: decision table
- Arrange: a label list with an `onReload` spy.
- Act: (a) the first load fails, press "Try again". (b) A move fails and the board loads again in the background.
- Expect: (a) one call. (b) no call.
- Must fail when: every board load also loads the labels.

### C37: Keys belong to the drag while a card is lifted
- Source: design.md › 7 (Keyboard drags)
- Level: feature (through `renderBoardView`)
- Unit under test: `CardDragArea`
- Technique: state transition
- Arrange: lift 118.
- Act: press Tab, then Right. Press Escape, then Tab.
- Expect: while lifted, Tab keeps focus on the tile of 118, the arrow's default is prevented, and a `scrollIntoView({ block: 'nearest', inline: 'nearest' })` call was made for "In progress" or an element in it. After Escape, Tab moves focus on.
- Must fail when: Tab leaves the tile and the drag can no longer be ended, or the target column stays off screen.

### C38: "Find a label" starts empty every time
- Source: specs/web-board-filter > Label list in a popover; decisions.md D44 (c); design.md › 8
- Level: feature (through `renderBoardView`)
- Unit under test: `LabelFilter`
- Technique: state transition
- Arrange: the popover open with "zzz" in "Find a label".
- Act: close it with Escape and open it again.
- Expect: the field is empty and all seven labels show.
- Must fail when: the text outlives the popover.

### C39: The filter survives a change between phone and desktop
- Source: design.md › 8 ("once, for the current layout"), 5 ("the compact controls never have a hidden active search")
- Level: feature (through `renderBoardView`, then `setPhone` of the `matchMedia` stub)
- Unit under test: `BoardViewScreen`
- Technique: state transition
- Arrange: desktop. Type "token" and select `api`.
- Act: switch to phone.
- Expect: exactly one textbox "Search cards", with "token"; the button "Filter by label, 1 label selected"; the same cards.
- Must fail when: each layout has its own filter state.

### C40: Status of the label list
- Source: design.md › 10; specs/web-board-filter > Label list loading and failure > Reload failed, First load failed
- Level: feature (`src/features/labels/hooks/useLabelList.test.tsx`, `renderHook` with `LabelsTestProviders`)
- Unit under test: `useLabelList`
- Technique: state transition
- Arrange: the in-memory labels.
- Act / Expect:
  - first load held → `loading` without labels, not confirmed; released → `ready` with the labels in server order, confirmed
  - first load fails → `error`, not confirmed; `onReload`, held → `loading`; released → `ready`, confirmed
  - ready, then `onReload`, held → stays `ready`, not confirmed; it fails → stays `ready` with the earlier labels, not confirmed; the next `onReload` succeeds → confirmed
  - the load returns no labels → `ready` without labels
- Must fail when: a failed reload turns `ready` into `error` or counts as confirmed, or an empty list counts as not loaded.

### C41: The label list shares the cache of the Labels page and loads on every mount
- Source: design.md › 10; specs/web-board-filter > Label list loading and failure > Loaded before on another page; specs/web-board-view > Refresh > Refresh reloads the labels
- Level: feature
- Unit under test: `useLabelList`
- Technique: equivalence classes
- Arrange: the `['labels']` entry already loaded. Then add `infra` in the fake, as another device would, and hold the next load.
- Act: mount the hook, check, release. Change the cached entry, as the Labels page does. Then `onReload`. Unmount and mount again.
- Expect: on mount it is `ready` at once with the earlier labels and not confirmed, and exactly one request runs. After the release `infra` is in the list and it is confirmed. The changed entry shows without a request. `onReload` and the second mount make one request each.
- Must fail when: the hook has its own query key, a cached list is taken as fresh on mount, or the earlier labels are hidden while it loads.

### C42: Count badges don't change the names
- Source: design.md › 9 (`FilterButton`, `IconButton`)
- Level: screen (`src/core/ui`)
- Unit under test: `FilterButton` (`count`), `IconButton` (`badge`)
- Technique: equivalence classes
- Arrange: each with the number 2 and without one.
- Act: render.
- Expect: with the number, the visible text has 2 inside an `aria-hidden` element, and the accessible name is the same as without it. Without it, no number shows.
- Must fail when: the badge is read out as part of the name.

### C43: Small parts in `core/ui`
- Source: design.md › 9 (`OptionListSkeleton`, `DropIndicator`), 8 (skeleton rows are `aria-hidden`)
- Level: screen
- Unit under test: `OptionListSkeleton`, `DropIndicator`
- Technique: equivalence classes
- Arrange: `OptionListSkeleton` inside a `role="dialog"`; `DropIndicator` with a `data-testid`.
- Act: render.
- Expect: the skeleton has as many rows as asked for, and they add no text and no accessible element. The `DropIndicator` element can be found by that test ID.
- Must fail when: `DropIndicator` drops the props it is given, or the skeleton is read out.

### C44: What is reported when the reload finds no board
- Source: design.md › 3 (Reload finds no board); specs/web-card-drag-drop > Board gone during a move, Board gone after leaving
- Level: feature
- Unit under test: `useMoveCard`
- Technique: decision table
- Arrange: the board and the board list in the cache, one move held. With an enabled observer (`useBoardDetail` mounted) or without one. The board is deleted in the `boards` fake.
- Act: the move fails with `outOfRange`, or with `other`.
- Expect:
  - observer, `outOfRange` → no message at all
  - observer, `other` → `onFailed` only
  - no observer, `outOfRange` → `onStale` once
  - no observer, `other` → `onFailed` only
  
  `onReloadFailed` is never called. Without an observer, the cached board is gone and the board list no longer has it.
- Must fail when: the queue reports a missing board that the open view already handles, calls `onStale` without a stale move, or takes its own disabled observer for an open view, which silences the `onStale` case without an observer.

### C45: Auto-scroll speed
- Source: design.md › 7 (`autoScrollSpeed`); specs/web-card-drag-drop > Auto-scroll, Auto-scroll speed; decisions.md D42
- Level: unit (`utils/dropTarget.test.ts`)
- Unit under test: `autoScrollSpeed`
- Technique: boundary values
- Arrange: an area from 300 to 1300, so the zones end at 500 and start at 1100.
- Act / Expect: 500, 800 and 1100 → 0. 400 → between -12 and 0, 350 → faster than 400. 300, 299 and -5000 → -12. 1200 → between 0 and 12, 1250 → faster than 1200. 1300, 1301 and 9000 → 12. The values are pixels per 1/60 second. (Treat -0 as 0. The design doesn't fix the curve, so no exact value inside a zone. `useAutoScroll` scales the speed with the time between two frames; M10 checks that.)
- Must fail when: the speed grows past the edge or drops to 0 there, the start of the area is ignored, or the two directions are swapped.

### C46: The drop line in a column with an open quick add and no match
- Source: design.md › 8 (`BoardColumn`)
- Level: feature (through `renderBoardView`)
- Unit under test: `BoardColumn`
- Technique: state transition
- Arrange: open the quick add in "Done" and type "Write docs". Then `setFilter` to the text "vps", so only 106 shows.
- Act: keys on 106: Space, Right, Space.
- Expect: after Right, `drop-indicator` is in "Done" before the form's field, without "No matching cards". After the drop 106 is in "Done", and the form still has "Write docs".
- Must fail when: the line is part of the hidden box and disappears with it.

### C47: The last failure message stays
- Source: decisions.md D41
- Level: feature (through `renderBoardView`)
- Unit under test: the messages of `useMoveCard` in the view model
- Technique: state transition
- Arrange: hold two `moveCard` calls, both failing without a response.
- Act: 115→Review, 118→down. Release the first, check, release the second.
- Expect: first "Couldn’t move CRD-115. It’s back in In progress." shows. Then "Couldn’t move CRD-118. It’s back in To do." shows alone.
- Must fail when: toasts pile up, or a later message is dropped while one shows.

### C48: The board stays cached until its moves have ended
- Source: design.md › 3 (Keeping the board cached); decisions.md D43
- Level: feature (`renderHook`, fake time)
- Unit under test: `useMoveCard`
- Technique: break vector: garbage collection of an unused query
- Arrange: a query client whose board query has a finite `gcTime`. No mounted board view after the start. Two moves: 115 out of "In progress" and 118 within "To do", both held. Rename "In progress" to "Doing" in the cached board, then unmount everything.
- Act: advance the time past `gcTime`. Release the first move, which succeeds. Advance past `gcTime` again. Release the second move, which in case (a) fails with `other` and in case (b) succeeds. Case (c): only 115's move, which fails with `other` after the wait.
- Expect: the board is still cached at each wait. (a) `onFailed` gets "To do". (c) `onFailed` gets "Doing", not "In progress". In (b), advancing past `gcTime` once more after the last move removes the board from the cache.
- Must fail when: nothing holds the board after the user has left, so the toast falls back to the name from the drop; or the observer is never released and the board stays cached forever.

### C49: The leave prompt follows the unsaved moves of all boards
- Source: design.md › 3 (Leave prompt); specs/web-card-drag-drop > Leaving the board with waiting moves
- Level: feature (`api/cardMoveQueue.test.tsx`, `renderHook`, no mounted board view after the start)
- Unit under test: `useMoveCard`, `dropCardMoves`
- Technique: state transition
- Arrange: one move of board 1 and one of board 2, both held.
- Act / Expect (the leave prompt after each step):
  - board 1's move fails with `other`, with its reload held → prompt, because of board 2; then board 2's move succeeds → none, although the reload still runs
  - `dropCardMoves` for board 1 → prompt; then for board 2 → none, while both requests are still held
  - the session ends → none, while both requests are still held
  - after each of these, a new move → prompt again
- Must fail when: the listener is counted per board or per hook, stays after dropped moves because only the end of a request removes it, or is not added a second time.

### C50: A reload that runs when the moves are forgotten is silent
- Source: design.md › 3 (Reload, Forgotten moves are silent); specs/web-card-drag-drop > Session end drops moves
- Level: feature (`api/cardMoveQueue.test.tsx`)
- Unit under test: `useMoveCard`, `dropCardMoves`
- Technique: break vector: the session or the board ends between a request and its follow-up
- Arrange: no mounted board view. A move has failed with `outOfRange`, and the reload after it is held.
- Act: parameterized: (a) the session ends, (b) `queryClient.clear()` alone, (c) `dropCardMoves` together with `removeQueries` of the board. Then release the reload, which succeeds, or fails with `other`.
- Expect: none of the three messages is called, and the board isn't back in the cache.
- Must fail when: the queue trusts the result of the load. In (a) it resolves with the old data, which shows the stale toast after the logout.

### C51: A forgotten stale move isn't reported later
- Source: design.md › 3 (Forgotten moves are silent: the reload record)
- Level: feature (`api/cardMoveQueue.test.tsx`)
- Unit under test: `useMoveCard`, `dropCardMoves`
- Technique: state transition
- Arrange: the same query client throughout. A first move has failed with `outOfRange` while a second one is held.
- Act: parameterized: forget the moves with `dropCardMoves`, or end the session. Release the second move. Load the board again, then make a successful move.
- Expect: no message is called, and there is no load besides the explicit one.
- Must fail when: the reload record outlives the moves, so the next session's first move loads the board and reports a card of the last session.

### C52: A created card that is already on the board isn't added twice
- Source: design.md › 3 (Card in a response before its create response)
- Level: unit (`utils/applyChanges.test.ts`)
- Unit under test: `addCard`
- Technique: equivalence classes
- Arrange: a board that already has card N (a) in the column it was created in, with another card after it; (b) in another column. N has an older title there than in the create response.
- Act: `addCard` with the create response of N.
- Expect: N is on the board exactly once, in the column it was in, with the title of the response. No other card is lost or changes its column.
- Must fail when: the card is always appended, or only the column of the create response is searched for it.

### C53: A keyboard move follows changes of the board
- Source: specs/web-card-drag-drop > Board changes during a drag; design.md › 7 (Board changes during a drag)
- Level: feature (`components/CardDrag.test.tsx`, through `renderBoardView`)
- Unit under test: `useCardDrag`
- Technique: decision table
- Arrange: hold the next `loadBoard`, press "Refresh", then lift 115 with Space. In (a), (b) and (d) also press Right, which targets the third place in "Review".
- Act / Expect: change the board with `changeBoard`, release the load, then:
  - (a) 106 is gone → "CRD-115, position 2 of 2 in Review." is announced, and `drop-indicator` is after 104. Space sends "Review" and position 1. The same in the card's own column: 127 is lifted and 124 goes → "CRD-127, position 3 of 3 in To do.", no `drop-indicator`, and Space sends nothing
  - (b) "Review" is now named "QA" → nothing new is announced. Space announces "CRD-115 dropped in QA, position 3 of 3."
  - (c) "In progress" is now named "Doing" → nothing new is announced. Escape announces "Move canceled. CRD-115 is back in Doing."
  - (d) "Done" has one more card → nothing new is announced, the drag goes on, and Space sends "Review" and position 2. The same for a target that isn't at the end of its column: 118 is lifted and moved Right, and "Done" loses a card → Space sends "In progress" and position 0
- Must fail when: the target index stays past the end of the column, the names are kept from the lift, or every change of the board ends the drag or is announced.

## Tests added after the plan

The tests of 11.3, 12.2 and 14 were added for decisions that came up during the
implementation. They have no `A` or `C` number. The comments in the test code name
the task and the scenario, as the headings here do.

### 11.3 Narrow window
- Source: specs/web-board-filter > Compact and wide filter controls > Narrow window; decisions.md D45
- Level: feature (`components/CompactFilter.test.tsx`, through `renderBoardView`, as for all tests of 11.3)
- Arrange: width 700, without a filter.
- Act: none.
- Expect: the page header has the buttons "Search cards", "Filter by label", "Refresh" and "Board actions" in this order. The document has no textbox "Search cards" and no button "Labels".
- Must fail when: the compact controls depend on the phone layout only, or they also render in the hidden app bar.

### 11.3 Just below the limit
- Source: specs/web-board-filter > Compact and wide filter controls > Just below the limit; decisions.md D45 (c)
- Level: feature
- Arrange: width 833.
- Act: none.
- Expect: the page header has the buttons "Search cards" and "Filter by label". There is no search field and no button "Labels".
- Must fail when: the limit is lower than 834 px.

### 11.3 At the limit
- Source: specs/web-board-filter > Compact and wide filter controls > At the limit; decisions.md D45 (c)
- Level: feature
- Arrange: width 834.
- Act: none.
- Expect: the page header has the textbox "Search cards" and the button "Labels". There is no button "Search cards" or "Filter by label".
- Must fail when: 834 px itself still counts as narrow.

### 11.3 Labels in a narrow window
- Source: specs/web-board-filter > Compact and wide filter controls > Labels in a narrow window; decisions.md D45 (b)
- Level: feature
- Arrange: width 700.
- Act: open "Filter by label" and check `api`.
- Expect: the dialog has "Show 6 cards", and "Remove “api” from the filter" comes before `filter-result`.
- Must fail when: only the two buttons are compact, and the list or the chips still follow the phone layout.

### 11.3 Window gets narrower with a filter
- Source: specs/web-board-filter > Compact and wide filter controls > Window gets narrower with a filter
- Level: feature
- Arrange: width 1440. Type "token" and check `api` in the popover, then close it.
- Act: `setWidth(700)`.
- Expect: the page header has "Filter by label, 1 label selected". The search field contains "token", isn't in the page header and comes before `filter-result`. 127 and 109 still show.
- Must fail when: the switch at 834 px loses the filter, or hides a search text that still filters.

### 12.2 Holding Space
- Source: specs/web-card-drag-drop > Moving a card with the keyboard > Holding Space; decisions.md D46
- Level: feature (`components/SettledQuestions.test.tsx`, through `renderBoardView`)
- Arrange: board loaded.
- Act: parameterized on 115: (a) hold Space so that the key repeats four times, release it, press Space again. (b) Space, Right, then hold Space the same way and release it.
- Expect: (a) while held and after the release, 115 is still lifted at its place: `card-gap` and `drag-copy` show, there is no `drop-indicator`, and the announcer has the "Picked up CRD-115. …" text. The next press announces "CRD-115 dropped in In progress, position 3 of 3." and nothing is sent. (b) 115 is dropped in "Review" and not lifted again. Sent once, with "Review" and position 2. `onOpenCard` isn't called in either case.
- Must fail when: a repeated key press drops the card right after the lift, or lifts it again after the drop.

### 12.2 Nothing to search after a failure
- Source: specs/web-board-filter > Label list loading and failure > Nothing to search after a failure; decisions.md D47
- Level: feature (`components/SettledQuestions.test.tsx`)
- Arrange: desktop, label list `error` with an `onReload` spy.
- Act: open "Labels", press "Try again", then `setLabelList` to `ready`.
- Expect: with "Couldn't load your labels" there is no "Find a label", and "Try again" calls `onReload` once. Afterwards "Find a label" shows and the error is gone.
- Must fail when: the field shows above the error, or stays hidden after the labels have loaded.

### 12.2 The newest text equals an older one
- Source: specs/web-board-filter > Filter handed back by the app > The newest text equals an older one; design.md › 5; decisions.md D48
- Level: feature (`components/SettledQuestions.test.tsx` for the scenario, `hooks/useBoardFilter.echo.test.tsx` with `renderHook` for the cases below)
- Unit under test: `useBoardFilter`
- Technique: state transition
- Arrange: a host that doesn't pass changes back by itself. For the scenario, `changeBoard` gives 106 a title without a "t", so that "t" and no filter show different cards.
- Act: the scenario: type "t", "to", delete back to "t". The host then gives "t", "to", "t".
- Expect: after every step the field contains "t" and all cards but 106 show. There are exactly three reports.
- Cases of the hook:
  - every echo in order: "t", "to", "t" are reported and given back → the text stays "t"
  - labels: `api` is selected, unselected and selected again; the host gives these values back → `api` stays selected
  - typing on between echoes: "t" and "to" are reported, the host gives "t", then "t" and "tx" are reported → "to", "t" and "tx" from the host change nothing
  - an echo counts once: after all echoes of "t", "to", "t", the host gives "to" → "to"
  - older values are removed: "t", "to", "tok" are reported, the host gives "to", which changes nothing, then "t" → "t"
  - only the newest comes back: "t", "to", "t" are reported and the host gives "t", then "to" → still "t"; after "t" again, "to" → "to". This is the known limit in design.md › Risks
  - the search field: on a phone, open it, type "t" and close it; the host gives "t", then "" → the text stays empty and the field closed
  - a dropped label: the hook reports a filter without a gone label, then "t" is typed; the host gives that reported filter → the text stays "t"
  - a repeated echo: the host gives "t" twice before "to" and "t" → the text stays "t"
  - the first value repeated: "t" and "" are reported; the host gives "", "t", "" → the text stays empty
  - labels repeated in another order: the host gives its last labels in another order → no change and no report
  - a replacing value repeated: the host gives "vps", the user types "vp", the host gives "vps" again → "vp"
  - a new value empties the list: "t" and "to" are reported, the host gives "vps" → "vps" without a report; then "t" → "t"
  - same text, other labels: "t" and "to" are reported, the host gives "t" with `api` → "t" with `api`
- Must fail when: an echo is matched with the newest equal value instead of the oldest, a repeated value of the host counts as an echo or as a change, or a new value leaves old echoes in the list.

### 14 Motion on the board

All through `renderBoardView` in `components/BoardMotion.test.tsx`, with the rectangles
of the mouse tests and a stub of `Element.prototype.animate` that records the start
offset. Sources: specs/web-card-drag-drop > Cards slide to their new place, Limits of the
board's motion;
specs/web-board-view > Moving a column; decisions.md D49.

- **Pointer drop:** 115 is dropped between 104 and 106 → 115 starts at the copy's place, and 106 starts 110 px above its new place. 104 doesn't slide. A drop outside all columns → 115 slides back from the copy's place, nothing else slides. Must fail when the slide starts at the old place.
- **Keyboard drop:** 115→Review → 115 starts at its old place in "In progress".
- **Undone move:** a failed 115→Review → 115 starts at its place in "Review".
- **Columns slide:** "Move right" on "To do" → "To do" starts 316 px to the left and "In progress" 316 px to the right. No card slides on its own. Must fail when a card's offset isn't relative to its column.
- **Filter:** typing a text that hides cards, and clearing it → nothing slides.
- **Next card:** a lift during a slide cancels the slide. A failed move while another card is lifted doesn't slide.
- **Reduced motion:** with the setting on, a drop slides nothing.
- `utils/boardMotion.test.ts`: `isRearranged` for another order, another column, moved columns, the same order, an added, a removed and a replaced card. `moveOffsets` for a card within a column, across columns, in a moved column, and for new, gone and unmoved items.

### Adversarial tests

The adversarial pass (task 12.1) added tests in `*.adversary.test.ts(x)` files next to
the code. Each one names its source in a comment, so they aren't listed one by one:

- `api/cardMoveQueue.adversary.test.tsx`: reloads that replace each other, forgotten moves, other boards, the leave prompt
- `components/BoardView.adversary.test.tsx`: keyboard and pointer drags, the messages, the filter bar
- `hooks/useAutoScroll.adversary.test.tsx`: speed at each edge and refresh rate, start and stop
- `hooks/useBoardFilter.adversary.test.tsx`: a host that renders again with its old filter
- `utils/cardMoves.adversary.test.ts`: a moved card that a refresh took off the board
