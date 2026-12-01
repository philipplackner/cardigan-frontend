# Design

## Context

See proposal.md for the motivation and decisions.md for every product decision (D1–D19). Relevant current state:

- `src/features/cards/` has only empty `api`, `components`, `hooks` and `utils` folders.
- `core/ui` already has the card detail shell: `Panel` (header with display ID, context and a close button, scrolling body, footer slot) and the `panel` slot of `AppLayout` (side panel on tablet and desktop, fixed full screen on phone with the rest inert). Also `Field`, `Input`, `TextArea` (`type="title" | "description"`), `Button`, `Dialog` (with `type="progress"`), `Skeleton`, `Spinner`, `ToastProvider`/`useToast`, `useReturnFocus`.
- `core/utils/text.ts` has `checkText(value, { kind, min, max })` returning `{ value, error: 'EMPTY' | 'TOO_SHORT' | 'TOO_LONG' | 'INVALID_CHARACTER' | null }` with single-line and multi-line rules.
- The board view uses the pattern this change copies: a data access type in `types.ts`, a context provider in `api/`, TanStack Query options in `api/*Queries.ts`, a reducer plus view-model hook in `hooks/`, a Root/Screen split in `components/`, an in-memory data access and render helper in `testing/`, and a feature namespace in `i18n/` registered in `src/app/i18n.ts`.
- `checkCardTitle` and `CARD_TITLE_MAX` live in `src/features/boards/boardView/utils/limits.ts`. Features may not import each other.
- No route hosts the card detail in this change, and the backend has no card endpoints.

## Goals / Non-Goals

**Goals:**
- A `CardDetailRoot` that a host can put into `AppLayout`'s `panel` slot, fully working against any `CardsDataAccess`.
- A public surface precise enough that tests can be written before the implementation.
- A preview playground that shows every state at phone, tablet and desktop widths.

**Non-Goals:**
- Routes, URL state, hosting in the board view, wiring tile clicks and router navigation to the leave guard (`web-cards-connect`).
- A real `CardsDataAccess` over HTTP, DTO mappers, generated API code (`web-cards-connect`).
- The Labels field content and picker (`web-labels-ui`).

## Decisions

### 1. Public surface (`src/features/cards/index.ts`)

Everything below is exported from the feature's `index.ts`. Names are fixed so tests can import them.

**`types.ts`**

```ts
import type { LabelColor } from '@/core/ui'

/** A label on a card. */
export type CardLabel = { id: string; name: string; color: LabelColor }

/** A card as the card detail shows it. Labels are sorted per shared `domain-card`. */
export type CardDetail = {
  id: string
  number: number
  title: string
  description: string
  labels: CardLabel[]
  createdAt: Date
  updatedAt: Date
}

/** What a save sends. `title` and `description` are normalized. */
export type CardUpdate = { title: string; description: string; labelIds: string[] }

/** A field error from the server, as in shared `api-errors` › Field error codes. */
export type CardFieldError = {
  field: 'title' | 'description'
  /** REQUIRED, TOO_LONG, INVALID_CHARACTER, or a code this client doesn't know. */
  code: string
  max?: number
}

export type CardsErrorKind =
  | { kind: 'notFound' }
  | { kind: 'invalid'; fields: CardFieldError[] }
  | { kind: 'other' }

/** How a `CardsDataAccess` call fails. */
export class CardsError extends Error {
  readonly error: CardsErrorKind
}

/** The card calls the card detail needs. Every method rejects with a `CardsError`. */
export type CardsDataAccess = {
  loadCard(boardId: string, cardId: string): Promise<CardDetail>
  /** Replaces title, description and the label set. Resolves with the stored card. */
  updateCard(boardId: string, cardId: string, update: CardUpdate): Promise<CardDetail>
  deleteCard(boardId: string, cardId: string): Promise<void>
}
```

Both IDs are passed so `web-cards-connect` can map to nested or flat routes without changing the interface.

**Provider:** `CardsDataAccessProvider({ dataAccess, children })` in `api/CardsDataAccessProvider.tsx`, `useCardsDataAccess()` in `api/CardsDataAccessContext.ts`, same as the board view.

**Root:** `components/CardDetailRoot.tsx`

```ts
export type CardDetailPlace = {
  boardKey: string   // "CRD"
  boardName: string  // "Cardigan v1"
  columnName: string // "In progress"
}

export type LabelsFieldSlotProps = {
  /** The draft's labels, sorted. */
  labels: CardLabel[]
  /** Replaces the draft's labels. Also called when the field drops a label that no longer exists. */
  onChange: (labels: CardLabel[]) => void
  /** True while saving or deleting. */
  disabled: boolean
  /** Leaves the card detail without asking, for "Manage labels" / "Go to Labels". Calls `onClose` of the Root. */
  onLeaveWithoutSaving: () => void
}

export type CardDetailCallbacks = {
  /** The card detail wants to close: after Cancel/close/Escape/outside click (with Discard if needed), after Save without changes, or via `onLeaveWithoutSaving`. */
  onClose: () => void
  /** A save succeeded. The Root has closed itself logically; the host removes it. */
  onSaved: (card: CardDetail) => void
  /** A delete succeeded or the card was already gone on delete. */
  onDeleted: (cardId: string) => void
  /** Load or save found that the card no longer exists. The toast has already been shown. */
  onGone: (cardId: string) => void
}

export type CardDetailLeaveGuard = {
  /** Resolves true when the card detail may be left: no unsaved changes, or the user chose "Discard". False on "Keep editing". */
  requestLeave: () => Promise<boolean>
}

type CardDetailRootProps = CardDetailCallbacks & {
  boardId: string
  cardId: string
  place: CardDetailPlace
  renderLabelsField: (props: LabelsFieldSlotProps) => ReactNode
  /** The host calls `requestLeave` before opening another card or navigating. */
  leaveGuardRef?: Ref<CardDetailLeaveGuard>
}
```

`CardDetailRoot` renders a `Panel` and the two dialogs. It needs `CardsDataAccessProvider`, a `QueryClientProvider` and a `ToastProvider` around it. It does no routing. The host places it in `AppLayout`'s `panel` slot and unmounts it on any callback. The host renders it with `key={`${boardId}/${cardId}`}`, so another card always mounts a fresh Root. Changing `boardId` or `cardId` on a mounted Root is not supported. Exactly one of the four callbacks is called per close.

**Screen:** `components/CardDetailScreen.tsx`, `CardDetailScreen({ state, place, onAction, renderLabelsField })`, renders from `CardDetailState` only.

**View model:** `hooks/useCardDetailViewModel.ts`

```ts
useCardDetailViewModel(boardId: string, cardId: string, callbacks: CardDetailCallbacks):
  { state: CardDetailState; onAction: (action: CardDetailAction) => void; requestLeave: () => Promise<boolean> }
```

**State and reducer:** `hooks/cardDetailReducer.ts` exports `CardDetailState`, `CardDetailAction`, `initialCardDetailState`, and the pure `cardDetailReducer(state, action)`.

```ts
type CardDraft = { title: string; description: string; labels: CardLabel[] }

type CardDetailState = {
  load: { status: 'loading' } | { status: 'error' } | { status: 'loaded'; card: CardDetail }
  draft: CardDraft | null              // null until loaded
  showErrors: boolean                  // true after the first Save
  saving: boolean
  dialog: null | { kind: 'discard'; reason: 'close' | 'leave' } | { kind: 'delete'; deleting: boolean }
}

type CardDetailAction =
  | { type: 'titleChange'; value: string }
  | { type: 'descriptionChange'; value: string }
  | { type: 'labelsChange'; labels: CardLabel[] }
  | { type: 'save' }
  | { type: 'close' }            // close button, Escape, Cancel, outside click
  | { type: 'retryLoad' }
  | { type: 'deleteClick' }
  | { type: 'deleteConfirm' }
  | { type: 'deleteCancel' }
  | { type: 'discardConfirm' }
  | { type: 'discardCancel' }
  | { type: 'leaveWithoutSaving' }
```

Server results reach the reducer as internal actions, also part of `CardDetailAction`:

```ts
  | { type: 'loaded'; card: CardDetail }
  | { type: 'loadFailed' }
  | { type: 'saveSucceeded'; card: CardDetail }
  | { type: 'saveFailed'; error: CardsErrorKind }
  | { type: 'deleteFailed' }
```

`CardDetailState` also holds `serverErrors: { title: CardFieldError | null; description: CardFieldError | null }`. A `titleChange` clears `serverErrors.title`, a `descriptionChange` clears `serverErrors.description` (D16).

**Pure helpers** in `utils/`:

- `cardText.ts`: `CARD_DESCRIPTION_MAX = 10_000`, `checkCardDescription(value): TextCheck` (multi-line, max 10,000; an empty or whitespace-only description returns `error: null`). Title uses `checkCardTitle` from core (decision 2).
- `cardDraft.ts`: `draftFromCard(card): CardDraft`, `hasUnsavedChanges(card, draft): boolean` (normalized title and description compared, label sets compared by ID, order ignored), `fieldErrors(draft): { title: TextError | null; description: TextError | null }`, `toCardUpdate(draft): CardUpdate`.
- `sortCardLabels.ts`: `sortCardLabels(labels): CardLabel[]` returns a copy sorted with `compareFoldedNames` from `core/utils/foldCase.ts` (added by `web-labels-ui`; whichever change lands first adds that file as `web-labels-ui` design › 2 describes), so the order follows shared `domain-label`. Applied to `labelsChange` and to loaded cards.
- `formatCardTime.ts`: `formatCardTime(time: Date, now: Date): string`, e.g. `"Oct 12, 2026, 14:03"`, `"today, 11:20"`, `"yesterday, 09:15"`, in the runtime's local time zone, 24-hour, months `Jan`…`Dec`. "today"/"yesterday" compare local calendar dates; every other day, future days included, uses the full date (D17). The Screen passes `new Date()` on each render. No timer re-renders at midnight.
- `displayId.ts`: `displayId(boardKey, number): string` → `"CRD-109"`.

### 2. Move the card title check to core

`CARD_TITLE_MAX` and `checkCardTitle` move from `boards/boardView/utils/limits.ts` to `src/core/utils/cardText.ts`, because a second feature now needs them (`react-project-structure`: shared code moves to `core`). The board view imports them from there. `limits.ts` does not re-export them; `limits.test.ts`'s import of `checkCardTitle` is updated to the core path (or its title cases move to a `cardText.test.ts` in core) as part of the move. Alternative: a copy in `cards` — rejected, two copies of one shared limit.

### 3. Server state with TanStack Query

`api/cardQueries.ts` exports `cardQueryOptions(dataAccess, boardId, cardId)` with key `['cards', boardId, cardId]`, `staleTime: 0` and `refetchOnMount: 'always'`, so every mount loads the card, and `retry: false` for `CardsError` with `notFound`. The view model dispatches `loaded` only for the first successful fetch after mount or after `retryLoad`; data already in the cache is not shown, and later cache updates never replace the draft. The Root removes the query on unmount. Save and delete use `useMutation`. On save success the query data is set to the returned card; on delete success or `notFound` the query is removed. The draft lives in the reducer, never in the cache. Alternative: load into reducer state directly — rejected, AGENTS.md keeps server data in the Query cache.

### 4. Leave guard

`requestLeave()` resolves `true` immediately when there are no unsaved changes and no save or delete is running. With unsaved changes it opens the discard dialog with `reason: 'leave'` and resolves when the user chooses: "Discard" → `true` (no `onClose` call; the host does what it asked for), "Keep editing" or Escape → `false`. While saving or deleting it resolves `false`. While loading or after a load failure it resolves `true` at once. With only the delete dialog open and no unsaved changes it resolves `true`. When a discard dialog is already open, it switches the dialog to `reason: 'leave'`, and every pending `requestLeave` promise resolves with the user's choice. Exposed through `leaveGuardRef` with `useImperativeHandle`. Alternative: a callback prop `onLeaveRequest` the host listens to — rejected, the host needs an answer to await before navigating.

### 5. Close triggers

- Close button ("Close card"), "Cancel" and Escape while focus is inside the card detail dispatch `close`.
- Outside click: a `pointerdown` listener on the document while the card detail is open; a pointer down outside the `Panel` element and outside any open dialog or popover (Radix portals, checked with `closest('[role="dialog"], [data-radix-popper-content-wrapper]')`) dispatches `close`. A pointer down on a toast, including its close button (anything inside the toast viewport of `ToastProvider`), is not an outside click either. Not active on phone, where nothing outside is reachable: the Root reads the layout with `useIsPhoneLayout` from `core/ui` and registers no listener while it returns `true`.
- `close` without unsaved changes calls `onClose`; with changes it opens the discard dialog (`reason: 'close'`); "Discard" then calls `onClose`.
- While loading or after a load failure, close, Escape and "Cancel" call `onClose` at once.
- During saving or deleting all close triggers are ignored.

### 6. Browser leave prompt

While `hasUnsavedChanges` is true, a `beforeunload` listener calls `preventDefault()`. It is removed when the draft is clean or the Root unmounts.

### 7. Phone header

`Panel` gets an optional `phoneContext?: string`. On phone (`phone:` variant), the header becomes the app bar layout from Figma: close button leading, display ID centered, no inline `context`; `phoneContext` shows as the first line of the body ("In progress · Cardigan v1"). On tablet and desktop `phoneContext` is hidden and `context` shows as today. CSS variants only, so `AppLayout` keeps deciding sizes. The phone-only and wide-only parts use the theme's `phone:hidden` and `hidden phone:block` classes, so a test can inject a stylesheet for those classes, as `AppLayout.test.tsx` does, and check visibility per width (D19). Alternative: two header components switched in JS — rejected, the theme's variants already define the breakpoints in one place.

`Panel` also gets an optional `isCloseDisabled?: boolean` (default `false`) that disables the close button. The Screen sets it while saving, since all controls are disabled then (§8). `Panel` is removed from `coverage.exclude` in `vitest.config.ts` and from the `mutate` excludes in `stryker.config.mjs`, and its tests cover both layouts, `phoneContext` and `isCloseDisabled`.

### 8. Screen content and accessible names

- Header: `Panel cardId="CRD-109" context="in In progress" phoneContext="In progress · Cardigan v1" closeLabel="Close card"`.
- Loading: a body with `role="status"`, accessible name "Loading card" and `aria-busy="true"`, holding `Skeleton` blocks in place of Title, Labels and Description; the footer shows only "Cancel"; the Labels slot is not rendered.
- Load error: heading "Couldn’t load this card", text "Check your connection and try again.", button "Try again"; the footer shows only "Cancel".
- Loaded: `Field label="Title"` with `TextArea type="title"` (Enter is prevented, so no line break and no submit); the Labels slot; `Field label="Description" hint="Plain text"` with `TextArea type="description"`; "Created {time}" and "Updated {time}" in mono text.
- Field errors through `Field`'s error slot, so each input is `aria-invalid` and described by its message.
- Footer: `Button variant="dangerGhost"` with text "Delete" and accessible name "Delete card CRD-109"; "Cancel"; primary "Save" / "Save changes" / "Saving…" with `Spinner`. Save is `disabled` while a field error shows; all controls, including the Labels slot (`disabled: true`), are disabled while saving.
- Delete dialog title quotes the loaded card's saved title, never the draft (D15).
- Discard dialog: `Dialog title="Discard changes?" description="Your changes to CRD-109 haven’t been saved."`, actions "Keep editing", "Discard" (danger).
- Delete dialog: `Dialog title="Delete card CRD-109?" description="“{title}” will be deleted. This can’t be undone."`, actions "Cancel", "Delete card" (danger). The delete dialog uses `Dialog` with the default type. While deleting, the Screen passes `onOpenChange` through as `deleteCancel`, which the reducer ignores while `deleting` is true (C23). That keeps the dialog open on Escape and scrim clicks. "Cancel" is disabled, and "Delete card" uses `Button`'s loading state. `Dialog` is not changed.
- Toasts through `useToast().show({ type: 'error', message })`: "Couldn’t save CRD-109. Check your connection and try again.", "Couldn’t delete CRD-109. Check your connection and try again.", "This card no longer exists.".
- Focus: on load the title field gets focus; dialogs return focus with `useReturnFocus`.

### 9. Error mapping

| Call | `notFound` | `invalid` | `other` |
|---|---|---|---|
| load | toast "This card no longer exists.", `onGone` | treated as `other` | load error state |
| update | toast "This card no longer exists.", `onGone` | store known errors in `serverErrors` and show them under their fields with the client messages (`REQUIRED` → "Enter a title.", `TOO_LONG` → max message with the server's `max`, else the client limit, `INVALID_CHARACTER` → per-field character message); if any code is unknown, also the save failed toast; `showErrors = true`. A server error clears on the next change to its field. Shown field error = server error if present, else the client check | save failed toast, draft kept |
| delete | `onDeleted`, no toast | treated as `other` | dialog stays, delete failed toast |

### 10. Translations

New namespace `cards` in `src/features/cards/i18n/en.json`, registered in `src/app/i18n.ts`. The single-line invalid-character message comes from `common.json` (`invalidCharacter`); new strings: "Enter a title.", "Use at most {{max}} characters." (formatted with a thousands separator: "10,000"), "Remove control characters.", and all copy above.

### 11. Test doubles and preview

- `testing/createInMemoryCardsDataAccess.ts`: `createInMemoryCardsDataAccess({ cards?, delayMs? })` returning `InMemoryCardsDataAccess = CardsDataAccess & { failNext(method, error: CardsErrorKind); holdNext(method): () => void; calls(method): unknown[][]; stored(cardId): CardDetail | undefined; removeCard(cardId): void }`. It normalizes, validates like the backend (field errors for bad text), bumps `updatedAt`, and rejects unknown IDs with `notFound`. `CardsMethod = keyof CardsDataAccess`.
- `testing/sampleCards.ts`: `sampleCard` (CRD-109 from Figma) and `samplePlace`.
- `testing/FakeLabelsField.tsx`: a `renderLabelsField` stand-in that lists the draft's labels as "Label {name}" and offers buttons to toggle sample labels, drop a label, and "Manage labels" (calls `onLeaveWithoutSaving`).
- `testing/renderCardDetail.tsx`: renders `CardDetailRoot` inside `AppLayout`'s panel slot with Query, Toast and data access providers, spy callbacks and a `leaveGuardRef`; takes an optional `queryClient` (default `createTestQueryClient()`), so a test can pass a client that retries by default to check that `notFound` is not retried, or reuse one client across two renders; returns the fake, the callbacks, the guard and `userEvent`.
- Preview: `src/preview/CardDetailPlayground.tsx` hosting the Root with the in-memory fake (with delay) and controls to fail or hold the next call, so every state can be shown at every width.

### 12. Test levels

There is no route that hosts the card detail in this change, so route-level acceptance tests (`renderAppAt`) cannot reach it. The highest level is the feature test through `renderCardDetail`. Unit tests cover the pure helpers and the reducer; screen tests cover `CardDetailScreen` states from props; feature tests cover the flows with the in-memory data access.

## Risks / Trade-offs

- [Outside click versus tile click in `web-cards-connect`: a pointer down on another tile both triggers `close` and the host's open-card flow] → the host should call `requestLeave` for tile activation and the outside listener ignores pointer downs on elements marked `data-card-detail-ignore-outside`; `web-cards-connect` adds that attribute to card tiles. Documented on `CardDetailRoot`.
- [The interface is guessed before the backend card endpoints exist] → it only carries what shared `domain-card` defines; `web-cards-connect` maps whatever the API returns into these types.
- [`Panel` change touches `core/ui` used by the existing preview] → `phoneContext` is optional, so existing uses stay unchanged; `Panel` tests cover both layouts.
- [Escape scoped to focus inside the card detail] → Escape in the board view (inline forms) keeps its meaning; a user with focus on the board closes the panel with the close button or an outside click.

## Migration Plan

No data or API migration. Additive feature code, one optional `Panel` prop, and moving `checkCardTitle` to core with updated imports. Rollback is reverting the change.
