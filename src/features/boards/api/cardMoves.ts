import type { Query, QueryClient } from '@tanstack/react-query'

export const cardMoveKeys = {
  all: ['boardView', 'moveCard'] as const,
  board: (boardId: string) => ['boardView', 'moveCard', boardId] as const,
}

/** How to report a stale move once the board has loaded again. */
export type StaleMoveReport = {
  onReloaded: () => void
  onReloadFailed: () => void
}

/** What is left to do for a board once its last unsaved move has ended. */
export type CardMoveReload = {
  isMarked: boolean
  /** The last stale move since the latest reload started. */
  stale: StaleMoveReport | null
  /** The latest reload while it runs, with the stale move it reports. */
  running: { query: Query | undefined; stale: StaleMoveReport | null } | null
}

// Not in React state: the board view may be gone before its moves have ended.
const reloads = new WeakMap<QueryClient, Map<string, CardMoveReload>>()

/** The reload records of the client's boards, by board ID. */
export function cardMoveReloads(
  queryClient: QueryClient,
): Map<string, CardMoveReload> {
  let byBoard = reloads.get(queryClient)
  if (!byBoard) {
    byBoard = new Map()
    reloads.set(queryClient, byBoard)
  }
  return byBoard
}

/** Unsaved moves of a board in drop order. The first one is running. */
export function pendingCardMoves(queryClient: QueryClient, boardId: string) {
  return queryClient.getMutationCache().findAll({
    mutationKey: cardMoveKeys.board(boardId),
    status: 'pending',
  })
}

/** Forgets all moves of a board. Waiting ones are never sent, a running one reports nothing. */
export function dropCardMoves(queryClient: QueryClient, boardId: string): void {
  for (const mutation of pendingCardMoves(queryClient, boardId)) {
    queryClient.getMutationCache().remove(mutation)
  }
  cardMoveReloads(queryClient).delete(boardId)
}

/** Forgets only the waiting moves of a board. The running one (the first pending) and the reload record stay. */
export function dropWaitingCardMoves(
  queryClient: QueryClient,
  boardId: string,
): void {
  for (const mutation of pendingCardMoves(queryClient, boardId).slice(1)) {
    queryClient.getMutationCache().remove(mutation)
  }
}
