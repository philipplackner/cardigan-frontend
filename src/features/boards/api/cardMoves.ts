import type { QueryClient } from '@tanstack/react-query'

export const cardMoveKeys = {
  board: (boardId: string) => ['boardView', 'moveCard', boardId] as const,
}

/** Forgets all moves of a board. Waiting ones are never sent, a running one reports nothing. */
export function dropCardMoves(
  _queryClient: QueryClient,
  _boardId: string,
): void {
  throw new Error('not implemented')
}

/** Forgets only the waiting moves of a board. The running one (the first pending) and the reload record stay. */
export function dropWaitingCardMoves(
  _queryClient: QueryClient,
  _boardId: string,
): void {
  throw new Error('not implemented')
}

/** Marks a board for one reload after its last unsaved move has ended. */
export type CardMoveReload = {
  /** How to report the last stale move once the reload has ended, or `null` without one. */
  stale: { onReloaded: () => void; onReloadFailed: () => void } | null
}

/** The board's reload record, if it is marked for a reload. */
export function cardMoveReloadOf(
  _queryClient: QueryClient,
  _boardId: string,
): CardMoveReload | undefined {
  throw new Error('not implemented')
}

/** Marks the board for a reload. A given `stale` replaces the remembered one. */
export function markCardMoveReload(
  _queryClient: QueryClient,
  _boardId: string,
  _stale?: CardMoveReload['stale'],
): void {
  throw new Error('not implemented')
}

/** Deletes the board's reload record. */
export function clearCardMoveReload(
  _queryClient: QueryClient,
  _boardId: string,
): void {
  throw new Error('not implemented')
}
