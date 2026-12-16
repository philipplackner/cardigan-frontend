# Manual checks: web-card-dnd-and-filter

Checked on 2026-12-16 on the preview page (`npm run dev`, then `/preview.html?boardView`).

**These checks are not complete.** So far they ran only in headless Chrome 159 on macOS, driven by a script with real mouse, key and touch events. Nobody has used the page by hand yet.

## Decided: header below 834 px

The first check of M6 found that the wide header doesn't fit below about 740 px. At 640 px, the refresh and board menu buttons were cut off by 69 px without a selected label and by 93 px with one, and the main area scrolled sideways.

The user decided on 2026-12-16 (D45): below a window width of 834 px, the filter uses the controls of the phone design, and the sidebar, the page header and the refresh button stay. Task 11.4 builds this.

## Results

| Check | Result in headless Chrome | Still to check |
| --- | --- | --- |
| M1 Mouse | Passed at 1440 px. 115 lands between 104 and 106 and no card opens. | Safari, Firefox |
| M2 Touch | Passed at 390 px with touch emulation. A hold lifts and moves the card, a swipe scrolls and lifts nothing. | A real iPhone and Android phone |
| M3 Visuals | Passed. The copy is tilted, the gap has the size of the card, and in a keyboard move the copy stays at the old place, also when the board scrolls. | Safari, Firefox |
| M4 Drops | Passed at 1440 px: far below a short column, on the header, at the old place. At 834 px also left of the window with the board scrolled. | A drop on the sidebar itself, and on the header with the board scrolled down and a column behind it |
| M5 Auto-scroll | Passed at 834 px (left and right, over the sidebar, outside the window, stops in the middle, at the end and after the drop), at 390 px (right edge) and at 1440 × 500 px (up and down). | 1440 px sideways, 390 px left edge, Safari, Firefox |
| M6 Header | **Open until task 11.4 is done.** Before D45: 834 px passed, 640 px failed, see above. | 640, 700, 833 and 834 px after task 11.4 |
| M7 Labels | Passed. The button is highlighted, and seven chips scroll sideways at 390 and 640 px. | Safari, Firefox |
| M8 Columns on a phone | Passed. 300 px wide, no snapping. | A real phone |
| M9 Screen readers | Not checked. Only the texts in the live region were read by the script, and they are right. | NVDA in Chrome or Firefox, VoiceOver in Safari |
| M10 Refresh rates | Not checked. | A 60 Hz and a 120 Hz display |

Dark mode was looked at during a drag at 390, 640, 834 and 1440 px. The popover, sheet and result bar were looked at in light mode only.

## Comparison with Figma

Compared by eye with the exported frames `37:8826`, `38:9613`, `37:9622`, `38:9948`, `38:10429`, `38:10850`, `34:11343`, `36:8335` and `36:8832`. `36:9474` (move failed on a phone) is still to compare. The only difference found: labels are sorted by name, while Figma shows them in another order. That follows the specs.

## Other things seen

- A failed, stale and lost move, a move that fails after leaving the board, and a deleted board each showed the expected toast.
- The leave prompt follows the unsaved moves. It was checked with a `beforeunload` event, not by closing a tab.
- The label list's loading and error states, reachable with `&holdLabels` and `&failLabels` in the address, work.
