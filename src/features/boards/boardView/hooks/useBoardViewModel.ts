import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/core/ui'
import { CARD_TITLE_MAX, checkCardTitle } from '@/core/utils/cardText'
import { useBoardsDataAccess } from '../../api/BoardsDataAccessContext'
import { boardsQueryOptions } from '../../api/boardsQueries'
import { dropCardMoves } from '../../api/cardMoves'
import type { BoardDialogResult } from '../../hooks/boardDialogResult'
import type { BoardSummary } from '../../types'
import { nameErrorMessageKey } from '../../utils/boardName'
import {
  boardViewErrorOf,
  boardViewKeys,
  updateCachedBoard,
  useBoardDetail,
  useCreateCard,
  useCreateColumn,
  useDeleteColumn,
  useMoveColumn,
  useRenameColumn,
} from '../api/boardViewQueries'
import { useMoveCard, usePendingCardMoves } from '../api/cardMoveQueue'
import {
  type BoardColumn,
  type BoardDetail,
  type BoardLabelList,
  type CardLabel,
} from '../types'
import {
  planCardMove,
  replayCardMoves,
  type CardDrop,
  type CardMove,
} from '../utils/cardMoves'
import { targetOfCard } from '../utils/dropTarget'
import {
  filterColumns,
  isFilterActive,
  selectedLabels,
} from '../utils/filterBoard'
import {
  handleBoardViewError,
  type BoardViewChange,
} from '../utils/handleBoardViewError'
import { COLUMN_NAME_MAX, checkColumnName } from '../utils/limits'
import {
  boardViewReducer,
  initialBoardViewUiState,
  isBlank,
  type BoardViewUiAction,
  type FocusTarget,
  type BoardViewUiState,
} from './boardViewReducer'
import {
  useBoardFilter,
  type BoardFilterAction,
  type BoardFilterParams,
} from './useBoardFilter'

/** What the host does when the board view leaves or opens something. */
export type BoardViewCallbacks = {
  /** Opens the card with this ID. */
  onOpenCard: (cardId: string) => void
  /** Starts the board export. */
  onExport: (board: { id: string; name: string }) => void
  /** The phone back button: go to the board list. */
  onBack: () => void
  /** The board was deleted: go to the board list. */
  onBoardGone: () => void
  /** The first load found no board: show the app's not-found page. May throw. */
  onNotFound: () => void
}

export type BoardViewStatus =
  | { type: 'loading' }
  | { type: 'error' }
  | { type: 'ready'; board: BoardDetail }

export type BoardViewFilterState = {
  text: string
  labelIds: readonly string[]
  isActive: boolean
  isSearchOpen: boolean
  /** All cards when no filter is active. */
  matchCount: number
  totalCount: number
  selectedLabels: readonly CardLabel[]
  labelList: BoardLabelList
}

export type BoardViewState = {
  /** Name and key for the header. From the board, else from the board list, else `null`. */
  header: { name: string; key: string } | null
  status: BoardViewStatus
  /** True while a load runs and a board or a load error is shown. */
  isRefreshing: boolean
  ui: BoardViewUiState
  /** The error under the quick add field. */
  quickAddError?: string
  /** The error under the add column field. */
  addColumnError?: string
  /** True while a quick add or add column form saves. */
  isInlineSaving: boolean
  isRenamingColumn: boolean
  isDeletingColumn: boolean
  /** True while card moves are unsaved. A column can't be deleted then. */
  isDeleteBlocked: boolean
  filter: BoardViewFilterState
  /** The columns to show: unsaved moves applied, then filtered. Empty until the board is ready. */
  visibleColumns: readonly BoardColumn[]
}

export type BoardViewAction =
  | BoardViewUiAction
  | BoardFilterAction
  | { type: 'openCard'; cardId: string }
  | { type: 'back' }
  | { type: 'refresh' }
  | { type: 'tryAgain' }
  /** A click or focus move outside the open inline form. */
  | { type: 'inlineOutside' }
  | { type: 'moveColumn'; columnId: string; direction: 'left' | 'right' }
  /** `focus` moves focus to the card after a keyboard drop. */
  | ({ type: 'moveCard'; focus?: boolean } & CardDrop)
  | { type: 'deleteColumnConfirm' }
  | { type: 'export' }
  | { type: 'boardDialogClose'; result: BoardDialogResult }

type InlineForm = 'quickAdd' | 'addColumn'
type InlineServerError = { form: InlineForm; message: string }

type ShownBoard = {
  board: BoardDetail | undefined
  pendingMoves: readonly CardMove[]
}

const columnIdOf = (board: BoardDetail | undefined, cardId: string) =>
  board && targetOfCard(board.columns, cardId)?.columnId

function isMoveUndone(cardId: string, before: ShownBoard, after: ShownBoard) {
  const countMoves = ({ pendingMoves }: ShownBoard) =>
    pendingMoves.filter((move) => move.cardId === cardId).length
  return (
    countMoves(after) < countMoves(before) &&
    columnIdOf(after.board, cardId) !== columnIdOf(before.board, cardId)
  )
}

const focusedCardId = () =>
  document.activeElement?.closest<HTMLElement>('[data-card-id]')?.dataset.cardId

const countCards = (columns: readonly BoardColumn[]) =>
  columns.reduce((sum, column) => sum + column.cards.length, 0)

function headerOf(source: { name: string; key: string } | undefined) {
  return source ? { name: source.name, key: source.key } : null
}

function statusOf(
  board: BoardDetail | undefined,
  hasLoadError: boolean,
): BoardViewStatus {
  if (board) return { type: 'ready', board }
  return hasLoadError ? { type: 'error' } : { type: 'loading' }
}

function inlineErrorOf(
  serverError: InlineServerError | null,
  form: InlineForm,
  input: { text: string; submitted: boolean } | null,
  validate: (text: string) => string | undefined,
) {
  if (serverError?.form === form) return serverError.message
  return input?.submitted ? validate(input.text) : undefined
}

export function useBoardViewModel(
  boardId: string,
  { onOpenCard, onExport, onBack, onBoardGone, onNotFound }: BoardViewCallbacks,
  filterParams: BoardFilterParams,
) {
  const { t } = useTranslation('boardView')
  const { t: tCommon } = useTranslation()
  const toast = useToast()
  const queryClient = useQueryClient()
  // After the board is gone the host navigates away; until then nothing loads it again.
  const [isGone, setIsGone] = useState(false)
  const query = useBoardDetail(boardId, { enabled: !isGone })
  const { data: boards } = useQuery({
    ...boardsQueryOptions(useBoardsDataAccess()),
    enabled: false,
  })
  const [ui, dispatch] = useReducer(boardViewReducer, initialBoardViewUiState)
  const isRefreshRequested = useRef(false)
  const handledErrorAt = useRef(0)
  const isMounted = useRef(true)
  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
    }
  }, [])

  const { data: saved, error, isFetching, isPending, errorUpdatedAt } = query
  const pendingMoves = usePendingCardMoves(boardId)
  const board = useMemo(
    () => saved && replayCardMoves(saved, pendingMoves),
    [saved, pendingMoves],
  )
  const [shown, setShown] = useState({ board, pendingMoves })
  if (shown.board !== board || shown.pendingMoves !== pendingMoves) {
    setShown({ board, pendingMoves })
    // Read before the commit: the tile moves to another column, which drops its focus.
    const cardId = focusedCardId()
    if (cardId && isMoveUndone(cardId, shown, { board, pendingMoves })) {
      dispatch({ type: 'cardFocus', cardId })
    }
  }
  const errorKind = error ? boardViewErrorOf(error).kind : null

  if (!isGone && !board && errorKind === 'notFound' && !isFetching) {
    onNotFound()
  }

  // Only a board that disappeared on its own gets the toast.
  const boardGone = ({ withToast = true } = {}) => {
    if (!isMounted.current) return
    setIsGone(true)
    dropCardMoves(queryClient, boardId)
    queryClient.removeQueries({ queryKey: boardViewKeys.detail(boardId) })
    if (withToast) toast.show({ type: 'error', message: t('boardGone') })
    onBoardGone()
  }

  const closeBoardDialog = (result: BoardDialogResult) => {
    dispatch({ type: 'dialogClose' })
    if (result.kind === 'renamed') {
      updateCachedBoard(queryClient, boardId, (cached) => ({
        ...cached,
        name: result.board.name,
      }))
    } else if (result.kind === 'deleted') {
      // The rename dialog already says the board no longer exists, and a delete needs no toast (F3).
      boardGone({ withToast: false })
    }
  }

  useEffect(() => {
    if (isFetching || !error || errorUpdatedAt === handledErrorAt.current) {
      return
    }
    handledErrorAt.current = errorUpdatedAt
    const wasRefresh = isRefreshRequested.current
    isRefreshRequested.current = false
    if (board && boardViewErrorOf(error).kind === 'notFound') {
      boardGone()
    } else if (board && wasRefresh) {
      toast.show({ type: 'error', message: t('refreshFailed') })
    }
  })

  useEffect(() => {
    if (!isFetching) isRefreshRequested.current = false
  }, [isFetching])

  const { labelList } = filterParams
  const boardFilter = useBoardFilter(filterParams)
  const { filter } = boardFilter
  const isFiltered = isFilterActive(filter)
  const visibleColumns = board ? filterColumns(board, filter) : []
  // For saves that end after the filter has changed.
  const isFilteredNow = useRef(isFiltered)
  useEffect(() => {
    isFilteredNow.current = isFiltered
  }, [isFiltered])

  const columnIds = board?.columns.map((column) => column.id).join(' ')
  useEffect(() => {
    if (columnIds === undefined) return
    dispatch({ type: 'columnsChanged', columnIds: columnIds.split(' ') })
  }, [columnIds])

  const reload = () => {
    if (isFetching) return
    isRefreshRequested.current = true
    void query.refetch()
  }

  const createCard = useCreateCard()
  const createColumn = useCreateColumn()
  const isInlineSaving = createCard.isPending || createColumn.isPending
  // A ref as well, so a second Enter before the next render doesn't send another request.
  const isInlineSavingNow = useRef(false)
  const [serverError, setServerError] = useState<InlineServerError | null>(null)

  const nameErrorText = (code: string, max: number) =>
    tCommon(nameErrorMessageKey(code), { n: max })

  const reloadBoard = async (message?: string) => {
    const result = await query.refetch()
    if (!isMounted.current) return
    if (result.isError && boardViewErrorOf(result.error).kind === 'notFound') {
      return
    }
    if (message) toast.show({ type: 'error', message })
  }

  const handleFailure = (
    change: BoardViewChange,
    error: unknown,
    columnName: string,
    failedMessage: string,
  ) => {
    const outcome = handleBoardViewError(change, boardViewErrorOf(error))
    if (!isMounted.current) return outcome
    switch (outcome.type) {
      case 'failed':
        toast.show({ type: 'error', message: failedMessage })
        if (outcome.reload) void reloadBoard()
        break
      case 'columnGone':
        void reloadBoard(t('columnGone', { name: columnName }))
        break
      case 'staleMove':
        void reloadBoard(t('moveColumn.stale', { name: columnName }))
        break
    }
    return outcome
  }

  const submitQuickAdd = async () => {
    const quickAdd = ui.quickAdd
    const column = board?.columns.find(
      (candidate) => candidate.id === quickAdd?.columnId,
    )
    if (!quickAdd || !column || isInlineSavingNow.current) return
    const check = checkCardTitle(quickAdd.text)
    if (check.value === '') return
    dispatch({ type: 'quickAddSubmit' })
    if (check.error) return
    isInlineSavingNow.current = true
    try {
      await createCard.mutateAsync({
        boardId,
        columnId: column.id,
        title: check.value,
      })
      dispatch({ type: 'quickAddAdded' })
    } catch (failure) {
      const outcome = handleFailure(
        'createCard',
        failure,
        column.name,
        t('quickAdd.failed'),
      )
      const field = outcome.type === 'fieldErrors' ? outcome.fields[0] : null
      if (field && isMounted.current) {
        setServerError({
          form: 'quickAdd',
          message: nameErrorText(field.code, field.max ?? CARD_TITLE_MAX),
        })
      }
    } finally {
      isInlineSavingNow.current = false
    }
  }

  const submitAddColumn = async () => {
    const addColumn = ui.addColumn
    if (!addColumn || isInlineSavingNow.current) return
    dispatch({ type: 'addColumnSubmit' })
    const check = checkColumnName(addColumn.text)
    if (check.error) return
    isInlineSavingNow.current = true
    try {
      const column = await createColumn.mutateAsync({
        boardId,
        name: check.value,
      })
      dispatch({
        type: 'addColumnAdded',
        columnId: column.id,
        isFiltered: isFilteredNow.current,
      })
    } catch (failure) {
      const outcome = handleFailure(
        'createColumn',
        failure,
        check.value,
        t('addColumnForm.failed'),
      )
      const field = outcome.type === 'fieldErrors' ? outcome.fields[0] : null
      if (field && isMounted.current) {
        setServerError({
          form: 'addColumn',
          message: nameErrorText(field.code, field.max ?? COLUMN_NAME_MAX),
        })
      }
    } finally {
      isInlineSavingNow.current = false
    }
  }

  const moveColumn = useMoveColumn()
  const renameColumn = useRenameColumn()
  const deleteColumn = useDeleteColumn()
  const { moveCard } = useMoveCard(boardId, {
    onFailed: ({ displayId }, column) =>
      toast.show({
        type: 'error',
        message: t('moveCard.failed', { displayId, column }),
      }),
    onStale: ({ displayId }) =>
      toast.show({
        type: 'error',
        message: t('moveCard.stale', { displayId }),
      }),
    onReloadFailed: () =>
      toast.show({ type: 'error', message: t('refreshFailed') }),
  })
  const isDeleteBlocked = pendingMoves.length > 0
  const isMovingNow = useRef(false)

  const columnById = (columnId: string | undefined) =>
    board?.columns.find((column) => column.id === columnId)

  const dropCard = ({ focus, ...drop }: CardDrop & { focus?: boolean }) => {
    const move = board && planCardMove(board, visibleColumns, drop)
    // Before the focus request, so that its render already shows the card at the new place.
    if (move) moveCard(move)
    if (focus) dispatch({ type: 'cardFocus', cardId: drop.cardId })
  }

  const submitMove = async (columnId: string, direction: 'left' | 'right') => {
    if (!board || isMovingNow.current) return
    const index = board.columns.findIndex((column) => column.id === columnId)
    const column = board.columns[index]
    if (!column) return
    const position = direction === 'left' ? index - 1 : index + 1
    if (position < 0 || position >= board.columns.length) return
    isMovingNow.current = true
    dispatch({ type: 'moveStart', columnId })
    try {
      const { isStale } = await moveColumn.mutateAsync({
        boardId,
        columnId,
        position,
      })
      if (isStale && isMounted.current) void reloadBoard()
    } catch (failure) {
      handleFailure(
        'moveColumn',
        failure,
        column.name,
        t('moveColumn.failed', { name: column.name }),
      )
    } finally {
      isMovingNow.current = false
      dispatch({ type: 'moveEnd' })
    }
  }

  const submitRename = async (name: string): Promise<string | undefined> => {
    const dialog = ui.dialog
    const column =
      dialog?.kind === 'renameColumn' ? columnById(dialog.columnId) : undefined
    if (!column) return undefined
    if (name === column.name) {
      dispatch({ type: 'dialogClose' })
      return undefined
    }
    try {
      await renameColumn.mutateAsync({ boardId, columnId: column.id, name })
      dispatch({ type: 'dialogClose' })
      return undefined
    } catch (failure) {
      const outcome = handleFailure(
        'renameColumn',
        failure,
        column.name,
        t('renameColumn.failed', { name: column.name }),
      )
      const field = outcome.type === 'fieldErrors' ? outcome.fields[0] : null
      return field
        ? nameErrorText(field.code, field.max ?? COLUMN_NAME_MAX)
        : undefined
    }
  }

  // "Add column" is hidden while filtered, except on a board without columns.
  const focusAfterDelete = (
    next: BoardColumn | undefined,
    previous: BoardColumn | undefined,
  ): FocusTarget => {
    const column = next ?? (isFilteredNow.current ? previous : undefined)
    return column
      ? { kind: 'columnMenu', columnId: column.id }
      : { kind: 'addColumnButton' }
  }

  const submitDelete = async () => {
    const dialog = ui.dialog
    if (!board || dialog?.kind !== 'deleteColumn') return
    if (deleteColumn.isPending || isDeleteBlocked) return
    const index = board.columns.findIndex(
      (column) => column.id === dialog.columnId,
    )
    const column = board.columns[index]
    if (!column) return
    try {
      await deleteColumn.mutateAsync({ boardId, columnId: column.id })
      dispatch({
        type: 'dialogClose',
        focus: focusAfterDelete(
          board.columns[index + 1],
          board.columns[index - 1],
        ),
      })
    } catch (failure) {
      handleFailure(
        'deleteColumn',
        failure,
        column.name,
        t('deleteColumn.failed', { name: column.name }),
      )
    }
  }

  const nameError = (text: string) => {
    const { error: code } = checkColumnName(text)
    return code ? nameErrorText(code, COLUMN_NAME_MAX) : undefined
  }

  const titleError = (text: string) => {
    const { error: code } = checkCardTitle(text)
    return code && code !== 'EMPTY'
      ? nameErrorText(code, CARD_TITLE_MAX)
      : undefined
  }

  const onAction = (action: BoardViewAction) => {
    switch (action.type) {
      case 'openCard':
        onOpenCard(action.cardId)
        break
      case 'back':
        onBack()
        break
      case 'refresh':
      case 'tryAgain':
        reload()
        labelList.onReload()
        break
      case 'quickAddSubmit':
        void submitQuickAdd()
        break
      case 'addColumnSubmit':
        void submitAddColumn()
        break
      case 'moveColumn':
        void submitMove(action.columnId, action.direction)
        break
      case 'deleteColumnConfirm':
        void submitDelete()
        break
      case 'export':
        if (board) onExport({ id: board.id, name: board.name })
        break
      case 'boardDialogClose':
        closeBoardDialog(action.result)
        break
      case 'inlineOutside': {
        const text = ui.quickAdd?.text ?? ui.addColumn?.text
        if (text !== undefined && isBlank(text)) {
          setServerError(null)
          dispatch({ type: 'inlineClose' })
        }
        break
      }
      case 'inlineOpen':
        if (isInlineSaving) break
        setServerError(null)
        dispatch(action)
        break
      case 'quickAddChange':
      case 'addColumnChange':
      case 'inlineClose':
        setServerError(null)
        dispatch(action)
        break
      case 'searchChange':
      case 'searchClear':
      case 'searchToggle':
      case 'labelToggle':
      case 'labelsClear':
      case 'filterClear':
        boardFilter.onAction(action)
        break
      case 'moveCard':
        dropCard(action)
        break
      default:
        dispatch(action)
    }
  }

  const summary = boards?.find((candidate) => candidate.id === boardId)
  const state: BoardViewState = {
    header: headerOf(board ?? summary),
    status: statusOf(board, error !== null && !isFetching),
    isRefreshing: isFetching && !isPending,
    ui,
    quickAddError: inlineErrorOf(
      serverError,
      'quickAdd',
      ui.quickAdd,
      titleError,
    ),
    addColumnError: inlineErrorOf(
      serverError,
      'addColumn',
      ui.addColumn,
      nameError,
    ),
    isInlineSaving,
    isRenamingColumn: renameColumn.isPending,
    isDeletingColumn: deleteColumn.isPending,
    isDeleteBlocked,
    filter: {
      text: filter.text,
      labelIds: filter.labelIds,
      isActive: isFiltered,
      isSearchOpen: boardFilter.isSearchOpen,
      matchCount: countCards(visibleColumns),
      totalCount: board ? countCards(board.columns) : 0,
      selectedLabels: board
        ? selectedLabels(filter, labelList.labels, board)
        : [],
      labelList,
    },
    visibleColumns,
  }
  // The dialogs keep their last board in state, so the object must stay the same between renders.
  const summaryUpdatedAt = summary?.updatedAt
  const boardSummary = useMemo<BoardSummary | null>(
    () =>
      board
        ? {
            id: board.id,
            name: board.name,
            key: board.key,
            cardCount: countCards(board.columns),
            updatedAt: summaryUpdatedAt ?? new Date(0),
          }
        : null,
    [board, summaryUpdatedAt],
  )
  return { state, onAction, onRenameColumn: submitRename, boardSummary }
}
