# Tasks

Test IDs refer to tests.md. Paths are under `src/` unless stated. The area for `npx vitest run` is `src/features/cards` unless stated.

## 1. Acceptance tests

- [x] 1.1 [acceptance-red] Write A01–A53 from tests.md as feature-level tests in `features/cards/components/CardDetailRoot.acceptance.test.tsx`. Also write the test helpers they use: `features/cards/testing/sampleCards.ts` (`sampleCard`, `samplePlace`), `features/cards/testing/FakeLabelsField.tsx` and `features/cards/testing/renderCardDetail.tsx` (with the optional `queryClient` option), as design.md › 11 describes.

## 2. Card title check in core

- [x] 2.1 [scaffold] Add `src/core/utils/cardText.ts` exporting `CARD_TITLE_MAX = 200` and `checkCardTitle` with a stub body. Verify with `npm run typecheck`.
- [x] 2.2 [red] Write C26 from tests.md as `core/utils/cardText.test.ts`, and change the `checkCardTitle` import in `features/boards/boardView/utils/limits.test.ts` to the core path (design.md › 2).
- [x] 2.3 [green] Move `checkCardTitle` and `CARD_TITLE_MAX` from `features/boards/boardView/utils/limits.ts` to `core/utils/cardText.ts` without a re-export, and update every board view import. Verify with the tests of 2.2 passing and `npx vitest run src/features/boards` passing.

## 3. Feature surface

- [x] 3.1 [scaffold] Add `features/cards/types.ts` (`CardLabel`, `CardDetail`, `CardUpdate`, `CardFieldError`, `CardsErrorKind`, `CardsError`, `CardsDataAccess`) in full, `api/CardsDataAccessContext.ts` and `api/CardsDataAccessProvider.tsx`, `features/cards/i18n/en.json` with every string from design.md › 8–10, its registration in `app/i18n.ts`, and `features/cards/index.ts` exporting everything design.md › 1 names. Verify with `npm run typecheck`.

## 4. Pure helpers

- [x] 4.1 [scaffold] Add stubs for `utils/formatCardTime.ts`, `utils/displayId.ts`, `utils/sortCardLabels.ts`, `utils/cardDraft.ts` (`draftFromCard`, `hasUnsavedChanges`, `fieldErrors`, `toCardUpdate`, `CardDraft`) and `utils/cardText.ts` (`CARD_DESCRIPTION_MAX`, `checkCardDescription`) in `features/cards`. Verify with `npm run typecheck`.
- [x] 4.2 [red] Write C01–C17 and C43 from tests.md as `*.test.ts` files next to each helper in `features/cards/utils/`.
- [x] 4.3 [green] Implement the helpers as design.md › 1 describes. Verify with the tests of 4.2 passing.

## 5. Reducer

- [x] 5.1 [scaffold] Add `features/cards/hooks/cardDetailReducer.ts` with `CardDetailState` (including `serverErrors`), `CardDetailAction` (including the internal actions) and `initialCardDetailState` in full, and `cardDetailReducer` with a stub body. Verify with `npm run typecheck`.
- [x] 5.2 [red] Write C18–C25, C44 and C45 from tests.md as `features/cards/hooks/cardDetailReducer.test.ts`.
- [x] 5.3 [green] Implement `cardDetailReducer` as design.md › 1, 4, 5 and 9 describe. Verify with the tests of 5.2 passing.

## 6. In-memory data access

- [x] 6.1 [scaffold] Add `features/cards/testing/createInMemoryCardsDataAccess.ts` with the `InMemoryCardsDataAccess` and `CardsMethod` types in full and a stub factory, exported from `features/cards/index.ts`. Verify with `npm run typecheck`.
- [x] 6.2 [red] Write C27–C29 from tests.md as `features/cards/testing/createInMemoryCardsDataAccess.test.ts`.
- [x] 6.3 [green] Implement the in-memory data access as design.md › 11 describes (normalize, validate like the backend, bump `updatedAt`, `notFound` for unknown IDs, `failNext`, `holdNext`, `calls`, `stored`, `removeCard`, `delayMs`). Verify with the tests of 6.2 passing.

## 7. Panel phone header

- [x] 7.1 [scaffold] Add the optional `phoneContext?: string` prop to `core/ui/Panel.tsx` without using it. Verify with `npm run typecheck`.
- [x] 7.2 [red] Write C40 from tests.md in `core/ui/Panel.test.tsx` (create it if missing), injecting a stylesheet as `core/ui/layout/AppLayout.test.tsx` does.
- [x] 7.3 [green] Implement the phone header layout and `phoneContext` as design.md › 7 describes. Verify with the tests of 7.2 passing and `npx vitest run src/core/ui` passing.

## 8. Screen

- [x] 8.1 [scaffold] Add `features/cards/components/CardDetailScreen.tsx` with its props type in full and a stub body. Verify with `npm run typecheck`.
- [x] 8.2 [red] Write C30 and C31 from tests.md as `features/cards/components/CardDetailScreen.test.tsx`.
- [x] 8.3 [green] Implement `CardDetailScreen` for the loading, load error and loaded states, footer, field errors and both dialogs as design.md › 8 describes. Verify with the tests of 8.2 passing.

## 9. Root, view model and leave guard

- [x] 9.1 [scaffold] Add `features/cards/api/cardQueries.ts` (`cardQueryOptions`), `features/cards/hooks/useCardDetailViewModel.ts` and `features/cards/components/CardDetailRoot.tsx` with the types of design.md › 1 (`CardDetailPlace`, `LabelsFieldSlotProps`, `CardDetailCallbacks`, `CardDetailLeaveGuard`, props) in full and stub bodies. Verify with `npm run typecheck`.
- [x] 9.2 [red] Write C32–C39, C41, C42, C46 and C47 from tests.md as `features/cards/components/CardDetailRoot.test.tsx`.
- [x] 9.3 [green] Implement `cardQueryOptions`, the view-model hook (load, save and delete through TanStack Query, error mapping of design.md › 9, toasts, callbacks) and `CardDetailRoot`. Verify with the load, save and delete tests of 9.2 passing (C32, C33, C47).
- [x] 9.4 [green] Implement the close triggers (close button, Escape inside the card detail, Cancel, outside pointer down with the `data-card-detail-ignore-outside` exception), the leave guard via `leaveGuardRef`, the `beforeunload` listener and focus handling as design.md › 4–6 and 8 describe. Verify with all tests of 9.2 passing.
- [x] 9.5 [acceptance-green] Make the acceptance tests of 1.1 pass. Verify with `npx vitest run src/features/cards` passing.

## 10. Preview

- [x] 10.1 [plain] Add `src/preview/CardDetailPlayground.tsx` that hosts `CardDetailRoot` in `AppLayout`'s panel slot with the in-memory data access (with a delay), `FakeLabelsField`, and controls to fail or hold the next load, save or delete, and link it from the preview app. Verify by opening the preview at 390, 834 and 1440 widths and comparing every state with the Figma Card detail page (`9:7`): view, editing, empty title, saving, save failed, unsaved changes, delete card, plus loading and load error.

## 11. Integration

- [x] 11.1 [plain] Run `openspec validate web-card-detail-ui --strict` and the full check `npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`. Verify both pass, including the import-boundary lint (no `cards` → `boards` or `labels` imports).

## 12. Toast clicks are not outside clicks

- [x] 12.1 [red] Write A54 and C48 from tests.md ("Closing a toast with changes"; spec › Toasts are not outside clicks; design.md › 5) in `features/cards/components/CardDetailRoot.test.tsx`.
- [x] 12.2 [green] Make a pointer down on a toast, including its close button, not count as an outside click, as design.md › 5 describes. Verify with the tests of 12.1 passing and `npx vitest run src/features/cards` passing.

## 13. No outside click on phone

- [x] 13.1 [red] Write C49 from tests.md (outside-click listener inactive in the phone layout, design.md › 5) in `features/cards/components/CardDetailRoot.test.tsx`, stubbing `matchMedia` in `features/cards/testing/` so every card detail test answers "not phone" by default and C49 can switch to the phone breakpoint.
- [x] 13.2 [green] Register the outside-click listener only when `useIsPhoneLayout` returns `false`, as design.md › 5 describes. Verify with the tests of 13.1 passing and `npx vitest run src/features/cards` passing.

## 14. Panel coverage

- [x] 14.1 [red] Write C50 and C51 from tests.md for `Panel` (both layouts, `phoneContext`, `isCloseDisabled`, design.md › 7) in `core/ui/Panel.test.tsx`.
- [x] 14.2 [green] Remove `src/core/ui/Panel.tsx` from `coverage.exclude` in `vitest.config.ts` and from the `mutate` excludes in `stryker.config.mjs`, and make the tests of 14.1 pass. Verify with `npx vitest run src/core/ui` passing and `npm run coverage -- src/core/ui` listing `Panel.tsx`.

## 15. Integration after the follow-ups

- [x] 15.1 [plain] Run `openspec validate web-card-detail-ui --strict` and the full check `npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`. Verify both pass.

## Workflow follow-up

- `web-labels-ui` replaces `FakeLabelsField` in real hosts with the labels feature's Labels field.
- `web-cards-connect` implements `CardsDataAccess` over the API, hosts `CardDetailRoot` in the board view, calls `requestLeave` before opening another card or navigating, and marks card tiles with `data-card-detail-ignore-outside`.
- Archive the change after review.
