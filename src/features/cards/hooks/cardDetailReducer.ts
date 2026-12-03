import type {
  CardDetail,
  CardFieldError,
  CardLabel,
  CardsErrorKind,
} from '../types'
import {
  draftFromCard,
  fieldErrors,
  hasUnsavedChanges,
  type CardDraft,
} from '../utils/cardDraft'
import { sortCardLabels } from '../utils/sortCardLabels'

export type CardDetailLoad =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; card: CardDetail }

export type CardDetailDialog =
  | null
  | { kind: 'discard'; reason: 'close' | 'leave' }
  | { kind: 'delete'; deleting: boolean }

export type CardDetailState = {
  load: CardDetailLoad
  /** Null until the card is loaded. */
  draft: CardDraft | null
  /** True after the first Save. */
  showErrors: boolean
  saving: boolean
  dialog: CardDetailDialog
  /** Field errors from the last save. Each clears on the next change to its field (D16). */
  serverErrors: {
    title: CardFieldError | null
    description: CardFieldError | null
  }
}

export type CardDetailAction =
  | { type: 'titleChange'; value: string }
  | { type: 'descriptionChange'; value: string }
  | { type: 'labelsChange'; labels: CardLabel[] }
  | { type: 'save' }
  /** Close button, Escape, Cancel, outside click. */
  | { type: 'close' }
  | { type: 'retryLoad' }
  | { type: 'deleteClick' }
  | { type: 'deleteConfirm' }
  | { type: 'deleteCancel' }
  | { type: 'discardConfirm' }
  | { type: 'discardCancel' }
  | { type: 'leaveWithoutSaving' }
  | { type: 'loaded'; card: CardDetail }
  | { type: 'loadFailed' }
  | { type: 'saveSucceeded'; card: CardDetail }
  | { type: 'saveFailed'; error: CardsErrorKind }
  | { type: 'deleteFailed' }
  /** The host asked to leave and the draft has unsaved changes. */
  | { type: 'leaveRequest' }

export const initialCardDetailState: CardDetailState = {
  load: { status: 'loading' },
  draft: null,
  showErrors: false,
  saving: false,
  dialog: null,
  serverErrors: { title: null, description: null },
}

export function cardDetailReducer(
  state: CardDetailState,
  action: CardDetailAction,
): CardDetailState {
  switch (action.type) {
    case 'loaded':
      return loadCard(state, action.card)
    case 'loadFailed':
      return moveLoad(state, 'loading', { status: 'error' })
    case 'retryLoad':
      return moveLoad(state, 'error', { status: 'loading' })
    case 'titleChange':
      return editDraft(state, { title: action.value }, 'title')
    case 'descriptionChange':
      return editDraft(state, { description: action.value }, 'description')
    case 'labelsChange':
      return editDraft(state, { labels: sortCardLabels(action.labels) })
    case 'save':
      return startSave(state)
    case 'saveSucceeded':
      if (!state.saving) return state
      return {
        ...state,
        saving: false,
        load: { status: 'loaded', card: action.card },
      }
    case 'saveFailed':
      return failSave(state, action.error)
    case 'close':
      if (state.dialog) return state
      return requestDiscard(state, 'close')
    case 'leaveRequest':
      return requestDiscard(state, 'leave')
    case 'discardConfirm':
    case 'discardCancel':
      if (state.dialog?.kind !== 'discard') return state
      return { ...state, dialog: null }
    case 'deleteClick':
      if (!state.draft || isBusy(state) || state.dialog) return state
      return { ...state, dialog: { kind: 'delete', deleting: false } }
    case 'deleteConfirm':
      return moveDeleteDialog(state, false, { kind: 'delete', deleting: true })
    case 'deleteCancel':
      return moveDeleteDialog(state, false, null)
    case 'deleteFailed':
      return moveDeleteDialog(state, true, { kind: 'delete', deleting: false })
    case 'leaveWithoutSaving':
      return state
  }
}

function loadCard(state: CardDetailState, card: CardDetail): CardDetailState {
  if (state.load.status !== 'loading') return state
  return {
    ...state,
    load: { status: 'loaded', card },
    draft: draftFromCard({ ...card, labels: sortCardLabels(card.labels) }),
  }
}

function moveLoad(
  state: CardDetailState,
  from: CardDetailLoad['status'],
  to: CardDetailLoad,
): CardDetailState {
  if (state.load.status !== from) return state
  return { ...state, load: to }
}

function startSave(state: CardDetailState): CardDetailState {
  if (!state.draft || isBusy(state) || state.dialog) return state
  const errors = fieldErrors(state.draft)
  const blocked =
    errors.title !== null ||
    errors.description !== null ||
    state.serverErrors.title !== null ||
    state.serverErrors.description !== null
  return { ...state, showErrors: true, saving: !blocked }
}

function failSave(
  state: CardDetailState,
  error: CardsErrorKind,
): CardDetailState {
  if (!state.saving) return state
  if (error.kind !== 'invalid') return { ...state, saving: false }
  return {
    ...state,
    saving: false,
    showErrors: true,
    serverErrors: {
      title: knownFieldError(error.fields, 'title'),
      description: knownFieldError(error.fields, 'description'),
    },
  }
}

function requestDiscard(
  state: CardDetailState,
  reason: 'close' | 'leave',
): CardDetailState {
  if (isBusy(state) || !hasChanges(state)) return state
  return { ...state, dialog: { kind: 'discard', reason } }
}

function moveDeleteDialog(
  state: CardDetailState,
  fromDeleting: boolean,
  to: CardDetailDialog,
): CardDetailState {
  if (state.dialog?.kind !== 'delete') return state
  if (state.dialog.deleting !== fromDeleting) return state
  return { ...state, dialog: to }
}

/** True while a save or a delete runs. */
export function isBusy(state: CardDetailState): boolean {
  return (
    state.saving || (state.dialog?.kind === 'delete' && state.dialog.deleting)
  )
}

/** True when the card is loaded and the draft differs from it. */
export function hasChanges(state: CardDetailState): boolean {
  return (
    state.load.status === 'loaded' &&
    state.draft !== null &&
    hasUnsavedChanges(state.load.card, state.draft)
  )
}

const KNOWN_FIELD_CODES: Record<CardFieldError['field'], readonly string[]> = {
  title: ['REQUIRED', 'TOO_LONG', 'INVALID_CHARACTER'],
  description: ['TOO_LONG', 'INVALID_CHARACTER'],
}

/** True when the client has a message for this server field error. */
export function isKnownFieldError(error: CardFieldError): boolean {
  return KNOWN_FIELD_CODES[error.field]?.includes(error.code) ?? false
}

function knownFieldError(
  fields: readonly CardFieldError[],
  field: CardFieldError['field'],
): CardFieldError | null {
  return (
    fields.find((each) => each.field === field && isKnownFieldError(each)) ??
    null
  )
}

function editDraft(
  state: CardDetailState,
  changes: Partial<CardDraft>,
  clears?: CardFieldError['field'],
): CardDetailState {
  if (!state.draft || isBusy(state)) return state
  return {
    ...state,
    draft: { ...state.draft, ...changes },
    serverErrors: clears
      ? { ...state.serverErrors, [clears]: null }
      : state.serverErrors,
  }
}
