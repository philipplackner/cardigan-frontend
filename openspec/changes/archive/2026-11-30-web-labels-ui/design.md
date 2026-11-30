# Design: web-labels-ui

## Context

See proposal.md (Why) and decisions.md. The relevant current state:

- `src/features/labels/` has only empty `api/`, `components/`, `hooks/` and `utils/` folders.
- `core/ui` already has every visual piece: `LabelRow`, `LabelChip`, `Label`, `LabelDot`, `Swatch`/`SwatchGroup` (a Radix radio group), `Option` (a checkbox row), `Checkbox`, `Popover`, `BottomSheet` (Radix dialog, closes on scrim tap or Escape, no drag), `Dialog`, `EmptyState`, `Skeleton`, `PageHeader`, `AppBar`, `Toast`. `BottomSheet`, `Checkbox`, `LabelChip`, `LabelRow`, `Option`, `Popover` and `Swatch` are still excluded from coverage and mutation as preview-only.
- `core/utils/text.ts` has `normalizeText`, `countCodePoints` and `checkText` for `text-length`.
- The `boards` feature sets the pattern this change copies: a data-access type in `types.ts`, a typed error class, a context and provider in `api/`, TanStack Query hooks in `api/*Queries.ts`, view-model hooks in `hooks/`, Root/Screen components, an in-memory fake with controls and sample data in `testing/`, a translation namespace in `i18n/`, and public exports in `index.ts`.
- There is no JS hook for the phone layout. Layout switches are CSS-only (`phone:` variant, defined in `theme.css` as `(width < 640px), (height < 480px)`).
- There is no `/labels` route (chunk 36 adds it), so the acceptance level from `.claude/tdd/project.md` (route tests via `renderAppAt`) can't reach these screens yet.

## Goals / Non-Goals

**Goals**
- Name the full public surface below precisely enough for the tests in tests.md.
- Keep `features/labels` independent of `features/cards` and `features/boards`. The app layer composes them.

**Non-Goals**
- No API functions, DTO mappers or generated code (chunk 36).
- No route, no sidebar or phone-menu wiring (chunk 36).
- No changes to `core/ui` visuals.

## Decisions

### 1. Domain types and data access (`features/labels/types.ts`)

```ts
import type { LabelColor } from '@/core/ui'

/** A label as the client uses it. `color` is the lowercase palette name from `core/ui`. */
export type Label = { id: string; name: string; color: LabelColor }

/** A field error from the server, as in shared `api-errors` › Field error codes. */
export type LabelFieldError = {
  field: 'name' | 'color'
  /** REQUIRED, TOO_LONG, INVALID_CHARACTER, ALREADY_USED, or a code this client doesn't know. */
  code: string
  min?: number
  max?: number
}

export type LabelsErrorKind =
  | { kind: 'notFound' }                                  // 404
  | { kind: 'invalid'; fields: LabelFieldError[] }        // 400 or 409 with field errors
  | { kind: 'sessionEnded' }                              // core/auth handles the redirect
  | { kind: 'other' }                                     // network, 5xx, anything else

export class LabelsError extends Error {
  readonly error: LabelsErrorKind
  constructor(error: LabelsErrorKind)
}

/** Every method rejects with a `LabelsError`. */
export type LabelsDataAccess = {
  /** Labels in server order (`api-conventions` › Label list order). */
  listLabels(): Promise<Label[]>
  createLabel(input: { name: string; color: LabelColor }): Promise<Label>
  /** Sends only the fields that changed. */
  updateLabel(id: string, input: { name?: string; color?: LabelColor }): Promise<Label>
  deleteLabel(id: string): Promise<void>
}
```

The palette name stays lowercase on the client, as `core/ui` defines it. Chunk 36's mapper converts to and from the uppercase API enum. Timestamps are left out because no screen shows them. The 409 `CONFLICT` with `name`/`ALREADY_USED` arrives as `invalid` with that field, like the board key clash.

Alternatives: reuse board view's `CardLabel` type (rejected: features can't import each other, and `CardLabel` belongs to the board view).

### 2. Case folding (`core/utils/foldCase.ts`)

```ts
/** Full Unicode case folding (C + F mappings), as shared `domain-label` defines it. */
export function foldCase(value: string): string
/** Orders by the code points of the folded names, ascending, locale-independent. */
export function compareFoldedNames(a: string, b: string): number
```

These are thin wrappers around `caseFold` from `unicode-case-folding@1.1.2` (D12), so only one file imports the package. `compareFoldedNames` compares code point by code point, not by UTF-16 unit, so it matches the spec's code point order for astral characters. Board view's `sortLabels` switches to `compareFoldedNames`. Its existing tests must keep passing, and it gets one new test for `Straße` vs `STRASSE`-style folding.

Alternatives: a generated table (D12, not chosen); `localeCompare` (rejected: locale-dependent).

### 3. Pure helpers (`features/labels/utils/`)

```ts
// labelName.ts
export const LABEL_NAME_MAX = 30
/** `checkText` with the single-line rule and max 30. */
export function checkLabelName(value: string): TextCheck
/** i18n key for a name error, shared by local checks and server codes; unknown codes map to the control-character message. */
export function labelNameErrorKey(error: TextError | string): LabelNameErrorKey

// labelList.ts
/** Copy of `labels` sorted by `compareFoldedNames`. */
export function sortLabelsByName<T extends { name: string }>(labels: readonly T[]): T[]
/** The loaded label whose folded name equals the folded `name`, ignoring `exceptId`. */
export function findNameClash(labels: readonly Label[], name: string, exceptId?: string): Label | undefined
/** Labels whose folded name contains the folded query; both go through `normalizeText(…, 'singleLine')` first (trims, NFC). A blank query returns all, in order. */
export function filterLabels(labels: readonly Label[], query: string): Label[]
/** `selected` without labels whose ID is not in `loaded`, keeping order and object identity. */
export function dropGoneLabels(selected: readonly Label[], loaded: readonly Label[]): Label[]
```

`filterLabels` uses `foldCase` for "ignoring case", so search and the clash check agree.

### 4. Server state (`features/labels/api/`)

- `LabelsDataAccessContext.ts`: `LabelsDataAccessContext`, `useLabelsDataAccess()` (throws outside the provider).
- `LabelsDataAccessProvider.tsx`: `LabelsDataAccessProvider({ dataAccess, children })`.
- `labelsQueries.ts`:
  - `labelsKeys = { all: ['labels'] as const }`
  - `labelsQueryOptions(dataAccess)` and `useLabels()`: the one cache entry the page, the dialogs' clash check and the picker share (D7).
  - `labelsErrorOf(error): LabelsErrorKind`, where non-`LabelsError` values count as `other`.
  - `useCreateLabel()`: on success, inserts the label and re-sorts with `sortLabelsByName`. On every failure except `sessionEnded` and a name error other than `ALREADY_USED`, it invalidates `labelsKeys.all` (D19). That covers `other`, a name `ALREADY_USED`, and errors that can't show under the Name field (spec › Reload after a failed create).
  - `useUpdateLabel()`: on success, replaces the label and re-sorts. On `notFound`, it removes the label and invalidates. On a name `ALREADY_USED`, it invalidates.
  - `useDeleteLabel()`: a 404 counts as success. On success, it removes the label.

No refetch after a success (D15). That differs from the board list, which also invalidates after success. Labels have no server-side derived fields, so the response is the whole truth.

### 5. View-models (`features/labels/hooks/`)

```ts
type LabelsPageStatus = 'loading' | 'error' | 'empty' | 'ready'
export function useLabelsPageViewModel(): {
  status: LabelsPageStatus
  labels: Label[]                     // [] unless ready
  dialog: LabelsPageDialog            // { kind: 'none' } | { kind: 'new' } | { kind: 'edit', label } | { kind: 'delete', label }
  onAction(action: LabelsPageAction): void
  // actions: { type: 'retry' } | { type: 'openNew' } | { type: 'openEdit', label } | { type: 'openDelete', label } | { type: 'closeDialog' }
}

export function useLabelDialogViewModel(params: {
  label?: Label                       // absent = New label
  onClose: () => void
}): {
  name: string; color: LabelColor     // initial: '' and 'red', or the label's values
  nameError: string | null            // translated text, shown only after the first submit
  isSaving: boolean
  canSubmit: boolean                  // false while a name error shows, a save runs, or the post-failure reload runs
  onAction(action: LabelDialogAction): void
  // actions: { type: 'changeName', value } | { type: 'changeColor', color } | { type: 'submit' } | { type: 'cancel' }
}

export function useDeleteLabelDialogViewModel(params: { label: Label; onClose: () => void }): {
  isDeleting: boolean
  onAction(action: { type: 'confirm' } | { type: 'cancel' }): void
}

export function useLabelPickerViewModel(params: {
  open: boolean
  labels: readonly Label[]
  onChange: (labels: Label[]) => void
}): {
  status: 'loading' | 'error' | 'empty' | 'ready'   // 'loading' and 'error' only when nothing is cached
  query: string
  options: { label: Label; checked: boolean }[]      // filtered, server order
  noMatch: boolean
  onAction(action: LabelPickerAction): void
  // actions: { type: 'changeQuery', value } | { type: 'toggle', label } | { type: 'retry' }
}
```

- The dialog VM owns the local checks: `checkLabelName`, then `findNameClash` against the cached list. The clash check is skipped when the list isn't loaded. After the first submit, both re-run on every name change. A server field error is kept until the name changes (D20). Requests send `normalizeText(name)` (D21). An unchanged Edit compares the normalized name.
- The VM ignores `submit` and `confirm` while its mutation is pending, so exactly one request goes out even if the button's disabled state hasn't rendered yet. This is a design choice on top of the disabled button.
- `sessionEnded` failures show nothing (D22). Toasts go through `useToast`. Unchanged edits call `onClose` without a request.
- The picker VM observes the labels query with `enabled: false` (`useQuery({ ...labelsQueryOptions(dataAccess), enabled: false })`), so mounting the field never fetches. It reads cached data from the shared entry and starts loads only through `refetch()` when `open` becomes true (D7) or on `retry`. After each successful fetch the picker started, it calls `onChange(dropGoneLabels(labels, data))` when that drops something (D9). Toggling builds the new array from `labels` and the toggled label, without duplicates. The query resets when the picker closes.

### 6. Components (`features/labels/components/`)

| Component | Props | Notes |
|---|---|---|
| `LabelsPageRoot` | `{ onBack: () => void }` | Uses the page VM and renders `LabelsPageScreen` and the dialogs |
| `LabelsPageScreen` | `{ state, onAction, onBack }` | Header (`PageHeader`) on tablet/desktop, `AppBar` content on phone via CSS variants |
| `LabelDialog` | `{ label?: Label; onClose }` | New or Edit; `Dialog`, `Field`, `Input`, `SwatchGroup`, preview |
| `DeleteLabelDialog` | `{ label: Label; onClose }` | Figma copy |
| `LabelsField` | `{ labels: readonly Label[]; onChange: (labels: Label[]) => void; disabled: boolean; onManageLabels: () => void }` | Chips or "No labels", "Edit labels", picker |
| `LabelPicker` | internal | Popover or `BottomSheet`, chosen by `useIsPhoneLayout()` |

`LabelsField` is the slot content for card detail (D5). Its props match web-card-detail-ui's `LabelsFieldSlotProps = { labels, onChange, disabled, onLeaveWithoutSaving }` plus `onManageLabels`. The app layer renders it inside `LabelsDataAccessProvider` and passes `onManageLabels = () => { slot.onLeaveWithoutSaving(); openLabelsPage() }`. So card detail drops its draft silently and the app navigates, and the cards feature never imports the labels feature.

Roles and accessible names the tests use: buttons "New label", "Back", "Edit “{name}”", "Delete “{name}”", "Try again", "Create label", "Save", "Cancel", "Delete label", "Edit labels", "Manage labels", "Go to Labels", "Done". Dialogs are named "New label", "Edit label" and "Delete label “{name}”?". The Name field is a textbox labelled "Name". The swatches are radios named by color ("Red" … "Slate") in a radiogroup labelled "Color". The picker search is a textbox labelled "Find a label". Picker rows are checkboxes named by the label name. Chips are named "Label {name}". The popover is a dialog named "Labels". The sheet is a dialog named "Labels". Skeleton rows are `aria-hidden`, and the loading list has `aria-busy="true"`. A primary button whose request runs is disabled and has `aria-busy="true"` (D23). The dialog preview is a `role="group"` named "Preview". `LabelChip`, `Label` and `LabelDot` set `data-color="<palette name>"` (a small `core/ui` addition). The phone app bar content renders through `AppBarSlot`, so tests find it inside the `AppBarSlotTarget`, and the wide header is the "Labels" heading outside it. The picker search input has `aria-label="Find a label"` and the same placeholder (D25).

### 7. Phone layout detection (`core/ui/useIsPhoneLayout.ts`)

```ts
/** True when the `phone` variant from theme.css applies. Updates on resize. */
export function useIsPhoneLayout(): boolean
export const PHONE_MEDIA_QUERY = '(width < 640px), (height < 480px)'
```

The picker needs JS here: a hidden Radix modal sheet would still trap focus, so CSS-only switching doesn't work. A unit test reads `theme.css` and checks that the `phone` variant uses the same query, so the two can't drift (AGENTS.md: breakpoints live in one place). Tests stub `matchMedia` in the existing `domStubs` style.

Alternatives: render both and hide one with CSS (rejected: focus trap); a prop from the host (rejected: card detail would need to know the layout).

### 8. Test doubles (`features/labels/testing/`)

- `createInMemoryLabelsDataAccess(seed = sampleLabels, { delayMs } = {})` returns `InMemoryLabelsDataAccess`. It behaves like the backend:
  - It keeps server order by folded name.
  - It applies name rules via `checkLabelName`, and duplicate names via `foldCase` give `invalid` with `name`/`ALREADY_USED`.
  - Unknown IDs give `notFound`.
- Its controls are `reset(labels)`, `labels()`, `failNext(method, error)`, `applyThenFailNextCreate()`, `holdNext(method)` and `calls(method)` (a call count, for "sent exactly once" and "no request" checks).
- `sampleLabels`: the seven Figma labels (api/blue, bug/red, design/pink, docs/slate, infra/amber, mobile/violet, web/teal).
- `LabelsTestProviders({ dataAccess, children })`: QueryClient (test client), ToastProvider, AppBarSlotProvider with an `AppBarSlotTarget` marked `data-testid="app-bar"`, and LabelsDataAccessProvider.
- `renderLabelsPage(options)` and `renderLabelsField(options)` render the Roots inside the providers. `renderLabelsField` wraps `LabelsField` in a small host that keeps `labels` in state and records `onChange` and `onManageLabels` calls.

### 9. Acceptance level for this change

Because the route arrives in chunk 36, the acceptance tests (`A` IDs) for this change are **feature-level**: they render `LabelsPageRoot` and a `LabelsField` host through `renderLabelsPage`/`renderLabelsField` with the in-memory data access, and drive them only through roles and accessible names (section 6). They live in `src/features/labels/labels.acceptance.test.tsx`. Chunk 36 adds route-level tests once `/labels` exists.

Alternatives: add a temporary route (rejected: D2 keeps routing in chunk 36).

### 10. i18n, preview and exports

- Namespace `labels` in `features/labels/i18n/en.json`, registered in `src/app/i18n.ts` and typed through `src/app/i18next.d.ts`. All copy comes from decisions D8, D11, D13, D14 and D16 and from Figma.
- The color names ("Red" … "Slate") go in the `labels` namespace as `colors.<name>`.
- Preview: a `LabelsPlayground` on the preview page renders `LabelsPageRoot` and a `LabelsField` host over an in-memory data access with a delay, plus controls to fail the next call.
- `features/labels/index.ts` exports `Label`, `LabelsDataAccess`, `LabelsError`, `LabelsErrorKind`, `LabelFieldError`, `LabelsDataAccessProvider`, `LabelsPageRoot`, `LabelsField`, `createInMemoryLabelsDataAccess`, `InMemoryLabelsDataAccess` and `sampleLabels`.

### 11. Coverage and mutation lists

The `core/ui` components that get their first tests, with their props as they are today (D23):

| Component | Props |
|---|---|
| `BottomSheet` | `open: boolean`, `onOpenChange(open)`, `title: string` (accessible name of the dialog, visually hidden), `children`, `className?`. Closes on scrim click and Escape. |
| `Checkbox` | Radix checkbox root props (`checked`, `onCheckedChange`, `disabled`, …). Exposes role `checkbox`. |
| `Option` | Radix checkbox root props plus `children` (the row content). The whole row is one `checkbox` named by its content. |
| `Popover` | `trigger: ReactNode`, `children`, `open?`, `onOpenChange?(open)`, `align?: 'start' \| 'center' \| 'end'`, `label?: string` (accessible name of the panel), `className?`. |
| `LabelChip` | `name: string`, `color: LabelColor`, `className?`, plus the existing optional remove props (unused here). Adds `data-color`. |
| `LabelRow` | `name`, `color`, `editLabel`, `deleteLabel` (accessible names of the two icon buttons), `onEdit()`, `onDelete()`, `hasDivider?`, `className?`. |
| `Swatch` / `SwatchGroup` | `SwatchGroup`: Radix radio group root props with `value?`/`defaultValue?: LabelColor` and `onValueChange?(color)`. `Swatch`: `color: LabelColor`, `label: string` (accessible name), `className?`. Each swatch is a `radio`. |

Remove `BottomSheet`, `Checkbox`, `LabelChip`, `LabelRow`, `Option`, `Popover` and `Swatch` from `coverage.exclude` in `vitest.config.ts` and from the `mutate` excludes in `stryker.config.mjs`, and add their component tests (AGENTS.md rule for the first feature use).

## Risks / Trade-offs

- [The package's Unicode version differs from the backend's ICU version] → The rare characters whose folding changed between versions could disagree. The server's 409 still catches any clash the client misses, and D19's reload keeps the list current.
- [The `unicode-case-folding` 1.x line has few maintainers] → It is a single small wrapper behind `core/utils/foldCase.ts`, so it is easy to replace with a generated table later.
- [`PHONE_MEDIA_QUERY` duplicates the CSS breakpoint] → The theme test fails as soon as they differ.
- [Acceptance tests are feature-level, not route-level] → Chunk 36 adds route-level coverage. The feature-level tests use only roles and names, so they carry over.
- [Dropping gone labels calls `onChange` without user input] → Card detail sees it as a draft change. That is intended (D9), and card detail's unsaved-changes rules apply.

## Migration Plan

Not needed. This adds a feature and a dependency. Rollback is reverting the commits.
