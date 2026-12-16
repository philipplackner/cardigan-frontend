import type { BoardCard, BoardColumn, BoardDetail, MovedCard } from '../types'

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

const withoutCard = (cards: readonly BoardCard[], cardId: string) =>
  cards.filter((card) => card.id !== cardId)

const dense = (cards: readonly BoardCard[]): BoardCard[] =>
  cards.map((card, position) =>
    card.position === position ? card : { ...card, position },
  )

const columnWithCard = (columns: readonly BoardColumn[], cardId: string) =>
  columns.find((column) => column.cards.some((card) => card.id === cardId))

function findMove(
  board: BoardDetail,
  { cardId, columnId }: { cardId: string; columnId: string },
) {
  const source = columnWithCard(board.columns, cardId)
  const card = source?.cards.find((candidate) => candidate.id === cardId)
  const target = board.columns.find((column) => column.id === columnId)
  return source && card && target ? { source, card, target } : null
}

function anchorAt(cards: readonly BoardCard[], index: number): CardAnchor {
  const above = cards[index - 1]
  if (above) return { kind: 'after', cardId: above.id }
  const below = cards[index]
  return below ? { kind: 'before', cardId: below.id } : { kind: 'end' }
}

function indexOfAnchor(
  cards: readonly BoardCard[],
  anchor: CardAnchor,
  fallback: number,
): number {
  if (anchor.kind === 'end') return cards.length
  const index = cards.findIndex((card) => card.id === anchor.cardId)
  if (index === -1) return Math.min(Math.max(fallback, 0), cards.length)
  return anchor.kind === 'after' ? index + 1 : index
}

/** `null` when the drop is the card's old visible place, or the card or column is missing. */
export function planCardMove(
  board: BoardDetail,
  visibleColumns: readonly BoardColumn[],
  { cardId, columnId, index }: CardDrop,
): CardMove | null {
  const found = findMove(board, { cardId, columnId })
  const visible = visibleColumns.find((column) => column.id === columnId)
  if (!found || !visible) return null
  if (visible.cards[index]?.id === cardId) return null
  const anchor = anchorAt(withoutCard(visible.cards, cardId), index)
  return {
    cardId,
    displayId: `${board.key}-${found.card.number}`,
    columnId,
    anchor,
    index: indexOfAnchor(
      withoutCard(found.target.cards, cardId),
      anchor,
      index,
    ),
    fromColumnName: found.source.name,
  }
}

/** Final index to send, or `null` when the card or column is missing. */
export function positionOfMove(
  board: BoardDetail,
  move: CardMove,
): number | null {
  const found = findMove(board, move)
  return (
    found &&
    indexOfAnchor(
      withoutCard(found.target.cards, move.cardId),
      move.anchor,
      move.index,
    )
  )
}

/** The board with the move applied and dense positions. Unchanged (same object) when the card or column is missing. */
export function applyCardMove(board: BoardDetail, move: CardMove): BoardDetail {
  const found = findMove(board, move)
  const position = positionOfMove(board, move)
  if (!found || position === null) return board
  return {
    ...board,
    columns: board.columns.map((column) => {
      if (column !== found.source && column !== found.target) return column
      const cards = withoutCard(column.cards, move.cardId)
      if (column === found.target) cards.splice(position, 0, found.card)
      return { ...column, cards: dense(cards) }
    }),
  }
}

/** Applies the moves in order. Returns the same object for an empty list. */
export function replayCardMoves(
  board: BoardDetail,
  moves: readonly CardMove[],
): BoardDetail {
  return moves.reduce(applyCardMove, board)
}

function cardsByColumn(cards: readonly MovedCard[]): Map<string, BoardCard[]> {
  const byColumn = new Map<string, BoardCard[]>()
  const sorted = [...cards].sort((a, b) => a.position - b.position)
  for (const { columnId, ...card } of sorted) {
    byColumn.set(columnId, [...(byColumn.get(columnId) ?? []), card])
  }
  return byColumn
}

function hasSameCards(column: BoardColumn, other: BoardColumn | undefined) {
  const ids = new Set(other?.cards.map((card) => card.id))
  return (
    ids.size === column.cards.length &&
    column.cards.every((card) => ids.has(card.id))
  )
}

/** Writes a move response into the saved board. `isStale` asks the caller to reload it. */
export function applyMovedCards(
  board: BoardDetail,
  move: CardMove,
  cards: readonly MovedCard[],
): { board: BoardDetail; isStale: boolean } {
  const byColumn = cardsByColumn(cards)
  const returnedIds = new Set(cards.map((card) => card.id))
  const columns = board.columns.map((column) => {
    const returned = byColumn.get(column.id)
    if (returned) return { ...column, cards: returned }
    const kept = column.cards.filter((card) => !returnedIds.has(card.id))
    return kept.length === column.cards.length
      ? column
      : { ...column, cards: dense(kept) }
  })

  const expected = applyCardMove(board, move)
  const sourceId = columnWithCard(board.columns, move.cardId)?.id
  const isSourceLeftOut = expected.columns.some(
    (column) =>
      column.id === sourceId &&
      column.cards.length > 0 &&
      !byColumn.has(column.id),
  )
  const hasUnknownColumn = [...byColumn.keys()].some(
    (columnId) => !board.columns.some((column) => column.id === columnId),
  )
  return {
    board: { ...board, columns },
    isStale:
      isSourceLeftOut ||
      hasUnknownColumn ||
      columns.some(
        (column, index) => !hasSameCards(column, expected.columns[index]),
      ),
  }
}
