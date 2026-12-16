import {
  QueryObserver,
  useMutation,
  useMutationState,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { boardsKeys, removeBoard } from '../../api/boardsQueries'
import {
  cardMoveKeys,
  cardMoveReloads,
  dropWaitingCardMoves,
  pendingCardMoves,
  type StaleMoveReport,
} from '../../api/cardMoves'
import {
  BoardViewError,
  type BoardDetail,
  type BoardViewDataAccess,
  type MovedCard,
} from '../types'
import {
  applyMovedCards,
  positionOfMove,
  type CardMove,
} from '../utils/cardMoves'
import { useBoardViewDataAccess } from './BoardViewDataAccessContext'
import {
  afterChange,
  boardViewErrorOf,
  boardViewKeys,
  boardViewQueryOptions,
  updateCachedBoard,
} from './boardViewQueries'
import { watchCardMoves } from './watchCardMoves'

/** What the host of a move shows. Called at most once per move or reload. */
export type CardMoveMessages = {
  onFailed: (move: CardMove, columnName: string) => void
  onStale: (move: CardMove) => void
  /** A stale move couldn't be followed by a reload. */
  onReloadFailed: () => void
}

// A new object per drop, so a running move can find its own mutation.
type MoveVariables = { move: CardMove }

type Queue = {
  queryClient: QueryClient
  dataAccess: BoardViewDataAccess
  boardId: string
}

const cachedBoard = ({ queryClient, boardId }: Queue) =>
  queryClient.getQueryData<BoardDetail>(boardViewKeys.detail(boardId))

const boardQuery = ({ queryClient, boardId }: Queue) =>
  queryClient
    .getQueryCache()
    .find({ queryKey: boardViewKeys.detail(boardId), exact: true })

const isForgotten = ({ queryClient, boardId }: Queue, variables: object) =>
  !pendingCardMoves(queryClient, boardId).some(
    (mutation) => mutation.state.variables === variables,
  )

const movesAfter = ({ queryClient, boardId }: Queue, variables: object) =>
  pendingCardMoves(queryClient, boardId)
    .map((mutation) => mutation.state.variables as MoveVariables)
    .filter((other) => other !== variables)

// Without an observer the cache would drop the board some minutes after the user left.
function keepBoardCached(queue: Queue): () => void {
  if (!cachedBoard(queue)) return () => {}
  return new QueryObserver(queue.queryClient, {
    ...boardViewQueryOptions(queue.dataAccess, queue.boardId),
    enabled: false,
  }).subscribe(() => {})
}

const nextMutationEvent = (queryClient: QueryClient) =>
  new Promise<void>((resolve) => {
    const unsubscribe = queryClient.getMutationCache().subscribe(() => {
      unsubscribe()
      resolve()
    })
  })

async function boardDeleteEnded({ queryClient, boardId }: Queue) {
  const isDeleting = () =>
    queryClient.getMutationCache().find({
      mutationKey: boardsKeys.delete,
      status: 'pending',
      predicate: (mutation) => mutation.state.variables === boardId,
    }) !== undefined
  while (isDeleting()) await nextMutationEvent(queryClient)
}

function requestMove(queue: Queue, move: CardMove) {
  const board = cachedBoard(queue)
  const position = board ? positionOfMove(board, move) : move.index
  if (position === null) throw new BoardViewError({ kind: 'notFound' })
  return queue.dataAccess.moveCard(
    queue.boardId,
    move.cardId,
    move.columnId,
    position,
  )
}

// A 404 doesn't say what is missing. On a missing board the waiting moves would all fail too.
async function dropWaitingMovesOfMissingBoard(
  queue: Queue,
  variables: MoveVariables,
) {
  if (
    isForgotten(queue, variables) ||
    movesAfter(queue, variables).length === 0
  ) {
    return
  }
  try {
    await queue.dataAccess.loadBoard(queue.boardId)
  } catch (error) {
    if (
      boardViewErrorOf(error).kind === 'notFound' &&
      !isForgotten(queue, variables)
    ) {
      dropWaitingCardMoves(queue.queryClient, queue.boardId)
    }
  }
}

// Resolves with `null` when the move was forgotten before it was sent.
async function sendMove(
  queue: Queue,
  variables: MoveVariables,
): Promise<MovedCard[] | null> {
  const release = keepBoardCached(queue)
  try {
    await boardDeleteEnded(queue)
    if (isForgotten(queue, variables)) return null
    return await requestMove(queue, variables.move)
  } catch (error) {
    if (boardViewErrorOf(error).kind === 'notFound') {
      await dropWaitingMovesOfMissingBoard(queue, variables)
    }
    throw error
  } finally {
    release()
  }
}

function markForReload(
  { queryClient, boardId }: Queue,
  stale: StaleMoveReport | null = null,
) {
  const records = cardMoveReloads(queryClient)
  const record = records.get(boardId)
  records.set(boardId, {
    isMarked: true,
    stale: stale ?? record?.stale ?? null,
    running: record?.running ?? null,
  })
}

function reportReload(
  queue: Queue,
  stale: StaleMoveReport | null,
  error: unknown,
) {
  if (!error) {
    stale?.onReloaded()
  } else if (boardViewErrorOf(error).kind !== 'notFound') {
    stale?.onReloadFailed()
  } else if (!boardQuery(queue)?.isActive()) {
    queue.queryClient.removeQueries({
      queryKey: boardViewKeys.detail(queue.boardId),
    })
    removeBoard(queue.queryClient, queue.boardId)
    stale?.onReloaded()
  }
}

async function reloadBoard(queue: Queue) {
  const { queryClient, dataAccess, boardId } = queue
  const records = cardMoveReloads(queryClient)
  const record = records.get(boardId)
  if (!record?.isMarked) return

  // Silent, so whoever waits for the canceled load gets the result of this one.
  void queryClient.cancelQueries(
    { queryKey: boardViewKeys.detail(boardId), exact: true },
    { silent: true },
  )
  const load = queryClient.fetchQuery({
    ...boardViewQueryOptions(dataAccess, boardId),
    staleTime: 0,
  })
  const query = boardQuery(queue)
  const replaced = record.running?.query === query ? record.running : null
  const running = { query, stale: record.stale ?? replaced?.stale ?? null }
  records.set(boardId, { isMarked: false, stale: null, running })

  const error = await load.then(
    () => null,
    (failure: unknown) => failure,
  )
  const current = records.get(boardId)
  if (current?.running !== running) return
  if (current.isMarked) records.set(boardId, { ...current, running: null })
  else records.delete(boardId)
  // Not the result of the load: a canceled one resolves with the old board.
  if (boardQuery(queue) === query) reportReload(queue, running.stale, error)
}

function reloadAfterLastMove(queue: Queue, variables: MoveVariables) {
  if (movesAfter(queue, variables).length === 0) void reloadBoard(queue)
}

function applySavedMove(
  queue: Queue,
  variables: MoveVariables,
  cards: readonly MovedCard[],
) {
  const { queryClient, boardId } = queue
  let isStale = false
  updateCachedBoard(queryClient, boardId, (board) => {
    const result = applyMovedCards(board, variables.move, cards)
    isStale = result.isStale
    return result.board
  })
  const query = boardQuery(queue)
  // `afterChange` restarts only loads of a mounted board view.
  const isOldLoadRunning =
    query !== undefined &&
    query.state.fetchStatus !== 'idle' &&
    !query.isActive()
  afterChange(queryClient, boardId)
  if (isStale || isOldLoadRunning) markForReload(queue)
  reloadAfterLastMove(queue, variables)
}

function undoFailedMove(
  queue: Queue,
  variables: MoveVariables,
  error: unknown,
  messages: CardMoveMessages,
) {
  const { move } = variables
  const { kind } = boardViewErrorOf(error)
  const isMovedAgain = movesAfter(queue, variables).some(
    (later) => later.move.cardId === move.cardId,
  )
  if (isMovedAgain) {
    markForReload(queue)
  } else if (kind === 'notFound' || kind === 'outOfRange') {
    markForReload(queue, {
      onReloaded: () => messages.onStale(move),
      onReloadFailed: messages.onReloadFailed,
    })
  } else {
    markForReload(queue)
    const column = cachedBoard(queue)?.columns.find((candidate) =>
      candidate.cards.some((card) => card.id === move.cardId),
    )
    messages.onFailed(move, column?.name ?? move.fromColumnName)
  }
  reloadAfterLastMove(queue, variables)
}

/**
 * Saves card moves of a board one after another, also after the board view is gone. The pending
 * mutations are the list of unsaved moves; the cached board holds only what the server confirmed.
 */
export function useMoveCard(
  boardId: string,
  messages: CardMoveMessages,
): { moveCard: (move: CardMove) => void } {
  const queryClient = useQueryClient()
  const dataAccess = useBoardViewDataAccess()
  const queue: Queue = { queryClient, dataAccess, boardId }
  const { mutate } = useMutation({
    mutationKey: cardMoveKeys.board(boardId),
    scope: { id: `moveCard:${boardId}` },
    mutationFn: (variables: MoveVariables) => sendMove(queue, variables),
    onSuccess: (cards, variables) => {
      if (cards === null || isForgotten(queue, variables)) return
      applySavedMove(queue, variables, cards)
    },
    onError: (error, variables) => {
      if (isForgotten(queue, variables)) return
      undoFailedMove(queue, variables, error, messages)
    },
  })
  return {
    moveCard: (move) => {
      watchCardMoves(queryClient)
      mutate({ move })
    },
  }
}

/** Unsaved moves of the board in drop order. */
export function usePendingCardMoves(boardId: string): readonly CardMove[] {
  return useMutationState({
    filters: { mutationKey: cardMoveKeys.board(boardId), status: 'pending' },
    select: (mutation) => (mutation.state.variables as MoveVariables).move,
  })
}
