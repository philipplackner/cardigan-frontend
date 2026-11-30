# Tasks

## 1. Acceptance tests

- [ ] 1.1 [acceptance-red] Write A01–A76 from tests.md as `src/features/labels/labels.acceptance.test.tsx` (feature level, design.md section 9), using `renderLabelsPage`, `renderLabelsField` and the in-memory data access from section 8.

## 2. Setup

- [x] 2.1 [plain] Add `unicode-case-folding` pinned at exactly `1.1.2` to `dependencies` (D12). Verify with `npm ls unicode-case-folding` showing 1.1.2 and `npm run build` passing.

## 3. Case folding and phone layout (core)

- [x] 3.1 [scaffold] Add `src/core/utils/foldCase.ts` with `foldCase` and `compareFoldedNames`, and `src/core/ui/useIsPhoneLayout.ts` with `useIsPhoneLayout` and the `PHONE_MEDIA_QUERY` constant (written in full). Export both from `core/ui`'s index. Stub bodies as in `.claude/tdd/project.md`. Verify with `npm run typecheck`.
- [ ] 3.2 [red] Write C01–C06 as `src/core/utils/foldCase.test.ts`, C07–C08 as new cases in `src/features/boards/boardView/utils/sortLabels.test.ts` (existing cases stay), C23–C24 as `src/core/ui/useIsPhoneLayout.test.tsx`, and C25 as a node test next to it (`useIsPhoneLayout.theme.test.ts`). Include the `matchMedia` stub (domStubs style) in `src/features/labels/testing/`.
- [ ] 3.3 [green] Implement `foldCase`/`compareFoldedNames` on `unicode-case-folding` (the only importer), switch board view's `sortLabels` to `compareFoldedNames`, and implement `useIsPhoneLayout`. Verify with the tests of 3.2 and the existing board view tests passing.

## 4. Label utils

- [x] 4.1 [scaffold] Add `src/features/labels/utils/labelName.ts` (`LABEL_NAME_MAX`, `checkLabelName`, `labelNameErrorKey` and its key type) and `src/features/labels/utils/labelList.ts` (`sortLabelsByName`, `findNameClash`, `filterLabels`, `dropGoneLabels`), as design.md section 3 lists, with stub bodies. Verify with `npm run typecheck`.
- [ ] 4.2 [red] Write C09–C13 and C15 as `src/features/labels/utils/labelName.test.ts`, and C16–C21 as `src/features/labels/utils/labelList.test.ts`.
- [ ] 4.3 [green] Implement the helpers of 4.1 as design.md section 3 describes. Verify with the tests of 4.2 passing.

## 5. Labels data access and server state

- [x] 5.1 [scaffold] Add `src/features/labels/types.ts` in full (`Label`, `LabelFieldError`, `LabelsErrorKind`, `LabelsError`, `LabelsDataAccess`, design.md section 1). Add `api/LabelsDataAccessContext.ts`, `api/LabelsDataAccessProvider.tsx` and `api/labelsQueries.ts` (`labelsKeys`, `labelsQueryOptions`, `useLabels`, `labelsErrorOf`, `useCreateLabel`, `useUpdateLabel`, `useDeleteLabel`) with stub bodies. Add the public exports of design.md section 10 to `src/features/labels/index.ts`. Verify with `npm run typecheck`.
- [ ] 5.2 [red] Write the test infrastructure of design.md section 8 in `src/features/labels/testing/`: `createInMemoryLabelsDataAccess` with its controls, `sampleLabels`, `LabelsTestProviders`, `renderLabelsPage` and `renderLabelsField`. Then write C26–C29 as `createInMemoryLabelsDataAccess.test.ts`, C22 as `src/features/labels/api/labelsQueries.test.ts` and C30 as `src/features/labels/api/LabelsDataAccessContext.test.tsx`.
- [ ] 5.3 [green] Implement the context, provider and query hooks as design.md section 4 describes (local cache updates and re-sort, invalidation after `other` or a name clash on create, a 404 on update removes the label and reloads, a 404 on delete counts as success). Verify with the tests of 5.2 passing.

## 6. Design-system components leaving the preview-only lists

- [ ] 6.1 [red] Write C59–C64 from tests.md as `src/core/ui/<Name>.test.tsx` for `BottomSheet`, `Checkbox`, `Option`, `Popover`, `LabelChip`/`Label`/`LabelDot` (`data-color`), `LabelRow` and `Swatch`/`SwatchGroup`, against the props in design.md section 11.
- [ ] 6.2 [green] Add `data-color` to `LabelChip`, `Label` and `LabelDot`. Remove `BottomSheet`, `Checkbox`, `LabelChip`, `LabelRow`, `Option`, `Popover` and `Swatch` from `coverage.exclude` in `vitest.config.ts` and from the `mutate` excludes in `stryker.config.mjs`. Verify with the tests of 6.1 passing and `npm run coverage -- src/core/ui` listing those files.

## 7. Labels page and dialogs

- [x] 7.1 [scaffold] Add the `labels` namespace in `src/features/labels/i18n/en.json` with all copy from decisions D8, D11, D13, D14, D16, D25 and Figma (including `colors.<name>`). Register it in `src/app/i18n.ts` and `src/app/i18next.d.ts`. Add `useLabelsPageViewModel`, `useLabelDialogViewModel` and `useDeleteLabelDialogViewModel` (design.md section 5) and the components `LabelsPageRoot`, `LabelsPageScreen`, `LabelDialog` and `DeleteLabelDialog` (section 6), all with stub bodies. Verify with `npm run typecheck`.
- [ ] 7.2 [red] Write C14, C31–C49 and C65–C69 from tests.md: the screen tests (C31–C33) as `src/features/labels/components/LabelsPageScreen.test.tsx`, and the feature tests as `src/features/labels/components/LabelsPageRoot.test.tsx` and `src/features/labels/components/LabelDialog.test.tsx`, split by subject.
- [ ] 7.3 [green] Implement the three view-models and the page, dialog and delete dialog components as design.md sections 5 and 6 describe. This covers the live re-checks (D20), normalized names (D21), session end (D22), the saving state with `aria-busy` and the submit guard, the post-failure reload, and the CSS-only phone/wide switch. Verify with the tests of 7.2 passing.

## 8. Labels field and picker

- [x] 8.1 [scaffold] Add `useLabelPickerViewModel` (design.md section 5) and the components `LabelsField` and the internal `LabelPicker` (section 6) with stub bodies. Export `LabelsField` from `index.ts`. Verify with `npm run typecheck`.
- [ ] 8.2 [red] Write C50–C58 from tests.md as `src/features/labels/components/LabelsField.test.tsx`.
- [ ] 8.3 [green] Implement the picker view-model, `LabelsField` and `LabelPicker`. That covers the popover on wide layouts and the `BottomSheet` on phone (via `useIsPhoneLayout`), reload on every open with the cached list, gone-label dropping after successful loads only, search over normalized and folded text, the no-labels state, and "Manage labels"/"Go to Labels". Verify with the tests of 8.2 passing.
- [ ] 8.4 [acceptance-green] Make the acceptance tests of 1.1 pass. Verify with `npx vitest run src/features/labels` passing.

## 9. Preview and manual checks

- [ ] 9.1 [plain] Add a `LabelsPlayground` to the preview page. It renders `LabelsPageRoot` and a `LabelsField` host over `createInMemoryLabelsDataAccess` with a delay, plus controls to fail the next call and to empty the list (design.md section 10). Verify by opening the preview page with `npm run dev` and checking every state.
- [ ] 9.2 [plain] Manual check (D24): on the preview page, compare the Labels page at 834 px (loading, list, empty, error, all dialogs) with the desktop Figma frames, and the phone Edit label dialog with the phone New label frame (Figma page `9:8`). Also check the picker popover at 1440 px and the sheet at 390 px against Figma page `9:7`. Record any difference in the change folder and fix it, or raise it with the user.

## 10. Integration

- [ ] 10.1 [plain] Run `openspec validate web-labels-ui --strict` and the full check from `.claude/tdd/project.md` (`npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`). Verify both pass.
- [ ] 10.2 [plain] Run `npm run coverage -- src/features/labels src/core/utils src/core/ui` and confirm that the new files are covered and the files removed from the exclude lists show up in the report. Verify the report lists `src/features/labels` with no uncovered view-model branches left unexplained.

## Workflow follow-up

- Chunk 36 (`web-labels-connect`) adds the real data access, the `/labels` route, the sidebar and phone-menu wiring, and route-level acceptance tests.
- The app layer passes `LabelsField` into card detail's slot once both changes have landed (`onManageLabels` calls the slot's `onLeaveWithoutSaving`, then opens the Labels page).
- Archive the change after review.
