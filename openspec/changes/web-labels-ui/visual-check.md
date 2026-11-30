# Visual check: web-labels-ui

Done by the user on 2026-11-30 in their own browser.

## 9.1 Labels playground

The user opened `preview.html?labels` and checked every state of the Labels page, the dialogs and the Labels field with its picker. Everything worked as expected.

## 9.2 Figma comparison (D24)

The user compared the playground with Figma page `9:8` (Labels) and page `9:7` (Card detail, labels on a card) at 390, 834 and 1440 px:

- Labels page at 834 px (loading, list, empty, error, all dialogs) against the desktop frames
- Phone Edit label dialog against the phone New label frame
- Picker popover at 1440 px and picker sheet at 390 px

No differences were found.

The user also confirmed that case folding is used only for comparison. Names such as "Straße" are stored and shown as entered.
