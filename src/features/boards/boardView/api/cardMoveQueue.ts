import type { CardMove } from '../utils/cardMoves'

/** What the host of a move shows. Called at most once per move or reload. */
export type CardMoveMessages = {
  onFailed: (move: CardMove, columnName: string) => void
  onStale: (move: CardMove) => void
  /** A stale move couldn't be followed by a reload. */
  onReloadFailed: () => void
}

/** Saves card moves of a board one after another, also after the board view is gone. */
export function useMoveCard(
  _boardId: string,
  _messages: CardMoveMessages,
): { moveCard: (move: CardMove) => void } {
  throw new Error('not implemented')
}

/** Unsaved moves of the board in drop order. */
export function usePendingCardMoves(_boardId: string): readonly CardMove[] {
  throw new Error('not implemented')
}
