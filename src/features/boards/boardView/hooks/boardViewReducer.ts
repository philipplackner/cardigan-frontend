import { normalizeText } from '@/core/utils/text'

/** An inline form: a quick add in a column, or the add column form. */
export type InlineTarget =
  { kind: 'quickAdd'; columnId: string } | { kind: 'addColumn' }

export type BoardViewDialog =
  | { kind: 'renameColumn'; columnId: string }
  | { kind: 'deleteColumn'; columnId: string }
  | { kind: 'renameBoard' }
  | { kind: 'deleteBoard' }
  | { kind: 'discardInline'; target: InlineTarget }

/** Where the screen moves focus next. `id` changes with every request, so a repeated target refocuses. */
export type FocusTarget =
  | { kind: 'quickAdd' }
  | { kind: 'addColumn' }
  | { kind: 'addCard'; columnId: string; scroll: boolean }
  | { kind: 'columnMenu'; columnId: string; scroll?: boolean }
  | { kind: 'addColumnButton' }
  | { kind: 'card'; cardId: string }

export type BoardViewUiState = {
  quickAdd: { columnId: string; text: string; submitted: boolean } | null
  addColumn: { text: string; submitted: boolean } | null
  dialog: BoardViewDialog | null
  movingColumnId: string | null
  focusRequest: { target: FocusTarget; id: number } | null
}

export const initialBoardViewUiState: BoardViewUiState = {
  quickAdd: null,
  addColumn: null,
  dialog: null,
  movingColumnId: null,
  focusRequest: null,
}

export type BoardViewUiAction =
  | { type: 'inlineOpen'; target: InlineTarget }
  | { type: 'quickAddChange'; text: string }
  | { type: 'quickAddSubmit' }
  | { type: 'quickAddAdded' }
  | { type: 'addColumnChange'; text: string }
  | { type: 'addColumnSubmit' }
  | { type: 'addColumnAdded'; columnId: string; isFiltered: boolean }
  | { type: 'inlineClose' }
  | { type: 'discardConfirm' }
  | { type: 'discardKeep' }
  | {
      type: 'dialogOpen'
      dialog: Exclude<BoardViewDialog, { kind: 'discardInline' }>
    }
  | { type: 'dialogClose'; focus?: FocusTarget }
  | { type: 'cardFocus'; cardId: string }
  | { type: 'moveStart'; columnId: string }
  | { type: 'moveEnd' }
  | { type: 'columnsChanged'; columnIds: readonly string[] }

/** True when an inline form's text is empty after normalizing. */
export const isBlank = (text: string) =>
  normalizeText(text, 'singleLine') === ''

function openText(state: BoardViewUiState) {
  return state.quickAdd?.text ?? state.addColumn?.text ?? ''
}

function withFocus(
  state: BoardViewUiState,
  target: FocusTarget,
): BoardViewUiState {
  return {
    ...state,
    focusRequest: { target, id: (state.focusRequest?.id ?? 0) + 1 },
  }
}

// Both forms share one slot (WBV-24).
function open(state: BoardViewUiState, target: InlineTarget): BoardViewUiState {
  const opened: BoardViewUiState =
    target.kind === 'quickAdd'
      ? {
          ...state,
          quickAdd: { columnId: target.columnId, text: '', submitted: false },
          addColumn: null,
        }
      : {
          ...state,
          quickAdd: null,
          addColumn: { text: '', submitted: false },
        }
  return withFocus(opened, { kind: target.kind })
}

const isSameForm = (state: BoardViewUiState, target: InlineTarget) =>
  target.kind === 'quickAdd'
    ? state.quickAdd?.columnId === target.columnId
    : state.addColumn !== null

type QuickAddForm = NonNullable<BoardViewUiState['quickAdd']>
type AddColumnForm = NonNullable<BoardViewUiState['addColumn']>

function openInline(
  state: BoardViewUiState,
  target: InlineTarget,
): BoardViewUiState {
  if (isSameForm(state, target)) {
    return withFocus(state, { kind: target.kind })
  }
  if (isBlank(openText(state))) return open(state, target)
  return { ...state, dialog: { kind: 'discardInline', target } }
}

function updateQuickAdd(
  state: BoardViewUiState,
  change: Partial<QuickAddForm>,
): BoardViewUiState {
  return state.quickAdd
    ? { ...state, quickAdd: { ...state.quickAdd, ...change } }
    : state
}

function updateAddColumn(
  state: BoardViewUiState,
  change: Partial<AddColumnForm>,
): BoardViewUiState {
  return state.addColumn
    ? { ...state, addColumn: { ...state.addColumn, ...change } }
    : state
}

function keepInline(state: BoardViewUiState): BoardViewUiState {
  if (state.dialog?.kind !== 'discardInline') return state
  const kept = state.quickAdd ? 'quickAdd' : 'addColumn'
  return withFocus({ ...state, dialog: null }, { kind: kept })
}

function isDialogGone(
  dialog: BoardViewDialog | null,
  exists: (columnId: string) => boolean,
  isQuickAddGone: boolean,
): boolean {
  switch (dialog?.kind) {
    case 'renameColumn':
    case 'deleteColumn':
      return !exists(dialog.columnId)
    case 'discardInline':
      return (
        (dialog.target.kind === 'quickAdd' &&
          !exists(dialog.target.columnId)) ||
        isQuickAddGone
      )
    default:
      return false
  }
}

function reconcileColumns(
  state: BoardViewUiState,
  columnIds: readonly string[],
): BoardViewUiState {
  const exists = (columnId: string) => columnIds.includes(columnId)
  const quickAdd =
    state.quickAdd && exists(state.quickAdd.columnId) ? state.quickAdd : null
  const isQuickAddGone = state.quickAdd !== null && quickAdd === null
  const dialogGone = isDialogGone(state.dialog, exists, isQuickAddGone)
  if (!isQuickAddGone && !dialogGone) return state
  return { ...state, quickAdd, dialog: dialogGone ? null : state.dialog }
}

export function boardViewReducer(
  state: BoardViewUiState,
  action: BoardViewUiAction,
): BoardViewUiState {
  switch (action.type) {
    case 'inlineOpen':
      return openInline(state, action.target)
    case 'quickAddChange':
      return updateQuickAdd(state, { text: action.text })
    case 'quickAddSubmit':
      return updateQuickAdd(state, { submitted: true })
    case 'quickAddAdded':
      return state.quickAdd
        ? withFocus(updateQuickAdd(state, { text: '', submitted: false }), {
            kind: 'quickAdd',
          })
        : state
    case 'addColumnChange':
      return updateAddColumn(state, { text: action.text })
    case 'addColumnSubmit':
      return updateAddColumn(state, { submitted: true })
    case 'addColumnAdded':
      // "Add card" is hidden while filtered.
      return withFocus(
        { ...state, addColumn: null },
        {
          kind: action.isFiltered ? 'columnMenu' : 'addCard',
          columnId: action.columnId,
          scroll: true,
        },
      )
    case 'inlineClose':
      return { ...state, quickAdd: null, addColumn: null }
    case 'discardConfirm':
      return state.dialog?.kind === 'discardInline'
        ? open({ ...state, dialog: null }, state.dialog.target)
        : state
    case 'discardKeep':
      return keepInline(state)
    case 'dialogOpen':
      return { ...state, dialog: action.dialog }
    case 'dialogClose': {
      const closed = { ...state, dialog: null }
      return action.focus ? withFocus(closed, action.focus) : closed
    }
    case 'cardFocus':
      return withFocus(state, { kind: 'card', cardId: action.cardId })
    case 'moveStart':
      return { ...state, movingColumnId: action.columnId }
    case 'moveEnd':
      return { ...state, movingColumnId: null }
    case 'columnsChanged':
      return reconcileColumns(state, action.columnIds)
  }
}
