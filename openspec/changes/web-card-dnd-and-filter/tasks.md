# Tasks

Paths are relative to `src/features/boards/boardView/` unless they start with `src/`, `scripts/` or a file in the repo root.

## 1. Acceptance tests

- [x] 1.1 [acceptance-red] Write A01–A90 from tests.md as `cardDragAndFilter.acceptance.test.tsx`, through `renderBoardView` with the options and helpers of design.md section 12.

## 2. Setup

- [x] 2.1 [plain] Add `@dnd-kit/core` 6.3.x as a dependency. Verify with `npm ls @dnd-kit/core` and `npm run typecheck`.

## 3. Card data and move functions

- [x] 3.1 [scaffold] Add the types of design.md section 1 to `types.ts` in full (`description` on `BoardCard`, `MovedCard`, `moveCard`, `BoardFilter`, `EMPTY_BOARD_FILTER`, `BoardLabelList`) and export them from `src/features/boards/index.ts`. Add `utils/cardMoves.ts` (section 2) with stub bodies. Verify with `npm run typecheck`: the only errors left are in the in-memory fake, its sample data, test files and the preview page, which need the new method and fields.
- [x] 3.2 [red] Extend `testing/createInMemoryBoardViewDataAccess.ts` and `testing/sampleBoardContent.ts` as design.md section 12 describes (`moveCard`, descriptions, `calls`, several prepared failures and holds), and add `description` where existing tests build a `BoardCard`. Write C01–C08 as `utils/cardMoves.test.ts` and C09–C11 in `testing/createInMemoryBoardViewDataAccess.test.ts`.
- [x] 3.3 [green] Implement `utils/cardMoves.ts` as design.md section 2 describes, and add descriptions to the cards that the preview page builds. Verify with the tests of 3.2 passing and `npm run typecheck`.

## 4. Filter functions

- [x] 4.1 [scaffold] Add `containsFolded` to `src/core/utils/foldCase.ts` and `utils/filterBoard.ts` (design.md section 4) with stub bodies. Verify with `npm run typecheck`.
- [x] 4.2 [red] Write C17 in `src/core/utils/foldCase.test.ts` and C18–C20 as `utils/filterBoard.test.ts`.
- [x] 4.3 [green] Implement both, with the folded fields cached per card, and switch `filterLabels` in `src/features/labels/utils/labelList.ts` to `containsFolded`. Verify with the tests of 4.2 and the existing `src/features/labels` tests passing.

## 5. Move queue

- [x] 5.1 [scaffold] Add `src/features/boards/api/cardMoves.ts` (`cardMoveKeys`, `dropCardMoves`, `dropWaitingCardMoves`, the reload records) and `api/cardMoveQueue.ts` (`CardMoveMessages`, `useMoveCard`, `usePendingCardMoves`) with stub bodies, and `boardsKeys.delete` in `src/features/boards/api/boardsQueries.ts` (design.md section 3). Verify with `npm run typecheck`.
- [x] 5.2 [red] Write C21–C24, C26–C28, C44 and C48–C51 as `api/cardMoveQueue.test.tsx`, and C52 in `utils/applyChanges.test.ts`.
- [x] 5.3 [green] Implement the queue as design.md section 3 describes: scoped mutations, the position worked out when sending, the board kept cached, undo by leaving the pending list, one reload after the last move, the check for a missing board while others wait, the wait during a board delete, the check before every request that the move wasn't forgotten, silent forgotten moves and reloads, the reload after leaving when an older load runs, and the leave prompt. Let `addCard` in `utils/applyChanges.ts` replace a card with the same ID. Call `dropCardMoves` in `removeBoard`, export `removeBoard`, and give `useDeleteBoard` its mutation key. Verify with the tests of 5.2 and the existing `src/features/boards` tests passing.

## 6. Drop targets

- [x] 6.1 [scaffold] Add `utils/dropTarget.ts` (`targetAtPoint`, `targetForKey`, `targetOfCard`, `autoScrollSpeed`, `scrollableSides`, design.md section 7) with stub bodies. Verify with `npm run typecheck`.
- [x] 6.2 [red] Write C12–C16 and C45 as `utils/dropTarget.test.ts`.
- [x] 6.3 [green] Implement the functions of 6.1. Verify with the tests of 6.2 passing.

## 7. Design system parts

- [x] 7.1 [scaffold] Add `count` to `FilterButton`, `badge` to `IconButton`, pass-through props to `DropIndicator`, and `OptionListSkeleton` with a stub body (design.md section 9), all in `src/core/ui`. Verify with `npm run typecheck`.
- [x] 7.2 [red] Write C42 and C43 as tests next to the components in `src/core/ui`.
- [x] 7.3 [green] Implement the badges against Figma page `9:3` and the frames `37:8826` and `38:9613`, and `OptionListSkeleton`, and use it in `src/features/labels/components/LabelPicker.tsx`. Let the `PageHeader` actions shrink before the title. Remove `DropIndicator` and `FilterButton` from `coverage.exclude` in `vitest.config.ts` and the `mutate` excludes in `stryker.config.mjs`. Verify with the tests of 7.2 and the existing `src/core/ui` and `src/features/labels` tests passing.

## 8. Label list for other screens

- [x] 8.1 [scaffold] Add `src/features/labels/hooks/useLabelList.ts` (design.md section 10) with a stub body and export it from `src/features/labels/index.ts`. Verify with `npm run typecheck`.
- [x] 8.2 [red] Write C40 and C41 as `src/features/labels/hooks/useLabelList.test.tsx`.
- [x] 8.3 [green] Implement the hook, with a load on every mount and `isConfirmed`. Verify with the tests of 8.2 passing.

## 9. Search and filter on the board

- [x] 9.1 [scaffold] Add all texts of design.md section 11 to `src/features/boards/i18n/boardView.json`. Add `hooks/useBoardFilter.ts` (section 5), the new props of `BoardViewRoot`, the new state, actions and focus targets (section 6), and the components `BoardSearchField`, `LabelFilter` and `FilterBar` (section 8) with stub bodies. Verify with `npm run typecheck`: the only errors left are missing props or fields in test files, test helpers and the preview page.
- [x] 9.2 [red] Extend `testing/renderBoardView.tsx` as design.md section 12 describes, and give existing tests that build `BoardViewState` or render `BoardViewRoot` the new props and fields, without changing their assertions. Write C29–C32 as `hooks/useBoardFilter.test.tsx`, and C35, C36, C38 and C39 as `components/BoardFilter.test.tsx`.
- [x] 9.3 [green] Implement the filter hook and its part of the view model: `visibleColumns`, the counts, the selected labels, the label reload on refresh, and the focus rules while filtered. Verify with the C29–C32 tests of 9.2 passing.
- [x] 9.4 [green] Implement the search field, the label filter (popover and sheet), the result bar, the chip row, and the filtered columns against the Figma frames `37:8826`, `38:9613`, `37:9622`, `38:9948`, `38:10429` and `38:10850`. Verify with all tests of 9.2 and the existing board view tests passing.

## 10. Dragging on the board

- [x] 10.1 [scaffold] Add `components/CardDragArea.tsx`, `components/ScrollEdgeHint.tsx`, `hooks/useCardDrag.ts` and `hooks/useAutoScroll.ts` (design.md section 7) with stub bodies, the `moveCard` action, and `isDeleteBlocked` in the state and on `DeleteColumnDialog`. Verify with `npm run typecheck`.
- [x] 10.2 [red] Write C25, C33, C34, C37, C46, C47 and C53 as `components/CardDrag.test.tsx`, through `renderBoardView` (C25 (c) and (d) with `renderHook`).
- [x] 10.3 [green] Connect the move queue to the view model: unsaved moves replayed on the shown board, `planCardMove`, the toasts, `dropCardMoves` in `boardGone`, the blocked column delete while moves are unsaved, and focus after a drop or an undone move. Verify with the C25, C34 and C47 tests of 10.2 passing once 10.4 is done, and with `npm run typecheck`.
- [x] 10.4 [green] Implement the drag area: sensors, collision detection, keyboard targets, announcements, gap, copy and drop line, the end of a drag whose card is gone, the target after a board change, auto-scroll and the phone edge hint, against the Figma frames `34:11343` and `36:8335`. Verify with all tests of 10.2 passing.
- [x] 10.5 [acceptance-green] Make the acceptance tests of 1.1 pass. Verify with `npx vitest run src/features/boards` passing.

## 11. Preview and manual checks

- [x] 11.1 [plain] Extend `src/preview/BoardViewPlayground.tsx`: the filter in state, the label list through `useLabelList` over an in-memory labels data access, some cards with descriptions, `moveCard` in the fail, lose-response and hold controls, and a way to leave the board while moves are unsaved. Verify by opening the preview page with `npm run dev` and using every new control.
- [ ] 11.2 [plain] Do the manual checks M1–M10 of tests.md on the preview page at 390, 640, 834 and 1440 px, in light and dark mode, in Chrome, Safari and Firefox and with touch emulation. Compare with the Figma frames of 9.4 and 10.4, plus `36:8832` and `36:9474`. Write the results to `manual-checks.md` in the change folder, name every browser or device that couldn't be checked, and fix differences or raise them with the user.
- [x] 11.3 [red] Write tests for the requirement "Compact and wide filter controls" of `web-board-filter`, one per scenario, as `components/CompactFilter.test.tsx`, and extend the `matchMedia` stub so a test can set a width.
- [x] 11.4 [green] Show the compact filter controls in every viewport below 834 px, as `web-board-filter` describes. Verify with the tests of 11.3 and all existing tests passing, and by repeating M6 at 640, 700, 833 and 834 px.

## 12. Adversarial pass

- [x] 12.1 [adversary] Run mutation testing and the adversarial pass on `src/features/boards/boardView`, with a focus on `api/cardMoveQueue.ts`, `utils/cardMoves.ts` and `utils/filterBoard.ts`.
- [x] 12.2 [red] Write tests for the scenarios "Holding Space", "Nothing to search after a failure" and "The newest text equals an older one" as `components/SettledQuestions.test.tsx`, and the hook-level cases of the last one as `hooks/useBoardFilter.echo.test.tsx`.
- [x] 12.3 [green] Keep late filter values from overwriting the user's text, as design.md section 5 describes. Verify with the tests of 12.2 and all existing tests passing.

## 13. Integration

- [x] 13.1 [plain] Run `openspec validate web-card-dnd-and-filter --strict` and the full check `npm run typecheck && npm run lint && npm run format:check && npm test && npm run duplication && npm run api:check && npm run build`. Verify that all pass.
- [x] 13.2 [plain] Run `npm run coverage -- src/features/boards src/features/labels src/core/ui src/core/utils`. Verify that the new files are listed and that no uncovered branch in the queue, the filter or the move functions is left unexplained.

## 14. Motion

- [x] 14.1 [red] Write the tests of tests.md section 14 as `utils/boardMotion.test.ts` and `components/BoardMotion.test.tsx`.
- [x] 14.2 [green] Add the motion of design.md section 7 (D49): `utils/boardMotion.ts`, `components/BoardMotion.tsx`, and a drop line that takes no space. Verify with the tests of 14.1 and the full check of 13.1 passing, and by M11 in Chrome.

## Workflow follow-up

- web-boards-connect adds the board route, stores the filter in the URL with history replacement, passes `useLabelList` as `labelList`, and adds route-level tests. It must hand a reported filter back unchanged (no trimming, sorting or removing of values), and may skip only values that a newer one has replaced. When it skips values and hands back only the newest, and that one equals an older one, the skipped values stay in the board view's list, so a later real change to one of them, for example with Back, is taken for an echo once.
- web-cards-connect implements `moveCard` and the card `description` against the real API.
- web-auth-connect has to end a session with `queryClient.clear()`, so waiting moves are dropped. The clear has to happen synchronously, before the request that caused it rejects, so it must not wait for `cancelQueries()`. It also has to close an open toast through a new `dismiss` on `ToastApi`, and test it. Its plan doesn't include the toast yet.
- Archive the change after review.
