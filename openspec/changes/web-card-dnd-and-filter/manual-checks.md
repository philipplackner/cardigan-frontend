# Manual checks: web-card-dnd-and-filter

Checked on 2026-12-16 on the preview page (`npm run dev`, then `/preview.html?boardView`).

**These checks are not complete.** So far they ran only in headless Chrome 159 on macOS, driven by a script with real mouse, key and touch events. Nobody has used the page by hand yet.

## Decided: header below 834 px

The first check of M6 found that the wide header doesn't fit below about 740 px. At 640 px, the refresh and board menu buttons were cut off by 69 px without a selected label and by 93 px with one, and the main area scrolled sideways.

The user decided on 2026-12-16 (D45): below a window width of 834 px, the filter uses the controls of the phone design, and the sidebar, the page header and the refresh button stay. Task 11.4 built this. Measured afterwards with "Cardigan v1", `CRD` and "12 cards", each without a filter and with "token" and `api`:

| Width | Controls | Cut off or scrolling sideways | Overlap | Search field | Board name |
| --- | --- | --- | --- | --- | --- |
| 640 px | compact | none | none | own row | complete |
| 700 px | compact | none | none | own row | complete |
| 833 px | compact | none | none | own row | complete |
| 834 px | wide | none | none | 148 px, with a filter 140 px | complete, with a filter cut off (81 of 97 px) |

To look at: in the page header, the count badge covers part of the filter icon, because the button is only 32 px wide there. The badge's place is the one of the Figma component (Boxed, Medium), so it was left as it is.

## Results

| Check | Result in headless Chrome | Still to check |
| --- | --- | --- |
| M1 Mouse | Passed at 1440 px. 115 lands between 104 and 106 and no card opens. | Safari, Firefox |
| M2 Touch | Passed at 390 px with touch emulation. A hold lifts and moves the card, a swipe scrolls and lifts nothing. | A real iPhone and Android phone |
| M3 Visuals | Passed. The copy is tilted, the gap has the size of the card, and in a keyboard move the copy stays at the old place, also when the board scrolls. | Safari, Firefox |
| M4 Drops | Passed at 1440 px: far below a short column, on the header, at the old place. Passed at 834 × 500 px: on the sidebar with the board scrolled right, and on the header with the board scrolled down, each with a column behind the pointer. No drop line showed and nothing moved. | Safari, Firefox |
| M5 Auto-scroll | Passed at 834 px (left and right, over the sidebar, outside the window, stops in the middle, at the end and after the drop), at 390 px (left and right edge), at 1440 px (left and right) and at 1440 × 500 px (up and down). | Safari, Firefox |
| M6 Header | Passed at 640, 700, 833 and 834 px after task 11.4, see above. | Safari, Firefox |
| M7 Labels | Passed. The button is highlighted, and seven chips scroll sideways at 390 and 640 px. | Safari, Firefox |
| M8 Columns on a phone | Passed. 300 px wide, no snapping. | A real phone |
| M9 Screen readers | Not checked. Only the texts in the live region were read by the script, and they are right. | NVDA in Chrome or Firefox, VoiceOver in Safari |
| M10 Refresh rates | Not checked. | A 60 Hz and a 120 Hz display |
| M11 Motion | Passed on 2026-12-17, measured frame by frame at 1440 px and, with a scrolled board, at 834 px: the line moves no card, and a drop by mouse and keyboard, a drop outside the columns and a moved column slide within about 300 ms, with a small overshoot. A card lifted during a slide landed at the right place. With reduced motion nothing slid or faded, but the dropped card showed at its old place for one frame, as it did before. An undone move ran only in the automated tests. | Safari, Firefox, a real phone |

Dark mode was looked at during a drag at 390, 640, 834 and 1440 px. The popover, the sheet and the result bar were looked at in light and dark mode.

## Comparison with Figma

Compared by eye with the exported frames `37:8826`, `38:9613`, `37:9622`, `38:9948`, `38:10429`, `38:10850`, `34:11343`, `36:8335`, `36:8832` and `36:9474`. The only difference found: labels are sorted by name, while Figma shows them in another order. That follows the specs.

## Other things seen

- A failed, stale and lost move, a move that fails after leaving the board, and a deleted board each showed the expected toast.
- The leave prompt follows the unsaved moves. It was checked with a `beforeunload` event, not by closing a tab.
- The label list's loading and error states, reachable with `&holdLabels` and `&failLabels` in the address, work.
