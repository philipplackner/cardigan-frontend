import type { BoardColumn, BoardDetail, MovedCard } from '../types'

/** Where a card lands relative to another card of the column. */
export type CardAnchor =
  | { kind: 'after'; cardId: string }
  | { kind: 'before'; cardId: string }
  | { kind: 'end' }

export type CardMove = {
  cardId: string
  displayId: string
  columnId: string
  anchor: CardAnchor
  /** Final index in the full column at the time of the drop. Used when the anchor card is no longer there. */
  index: number
  /** Name of the column the card came from. Used when the board is no longer cached. */
  fromColumnName: string
}

/** A drop as the screen reports it. `index` counts the column's visible cards without the moved card. */
export type CardDrop = { cardId: string; columnId: string; index: number }

/** `null` when the drop is the card's old visible place, or the card or column is missing. */
export function planCardMove(
  _board: BoardDetail,
  _visibleColumns: readonly BoardColumn[],
  _drop: CardDrop,
): CardMove | null {
  throw new Error('not implemented')
}

/** Final index to send, or `null` when the card or column is missing. */
export function positionOfMove(
  _board: BoardDetail,
  _move: CardMove,
): number | null {
  throw new Error('not implemented')
}

/** The board with the move applied and dense positions. Unchanged (same object) when the card or column is missing. */
export function applyCardMove(
  _board: BoardDetail,
  _move: CardMove,
): BoardDetail {
  throw new Error('not implemented')
}

/** Applies the moves in order. Returns the same object for an empty list. */
export function replayCardMoves(
  _board: BoardDetail,
  _moves: readonly CardMove[],
): BoardDetail {
  throw new Error('not implemented')
}

/** Writes a move response into the saved board. `isStale` asks the caller to reload it. */
export function applyMovedCards(
  _board: BoardDetail,
  _move: CardMove,
  _cards: readonly MovedCard[],
): { board: BoardDetail; isStale: boolean } {
  throw new Error('not implemented')
}
