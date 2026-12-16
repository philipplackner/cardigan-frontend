import type { BoardColumn } from '../types'

/** `index` counts the visible cards of the column without the dragged card. */
export type DropTarget = { columnId: string; index: number }

export type ColumnBox = {
  id: string
  left: number
  right: number
  top: number
  cards: { id: string; top: number; bottom: number }[]
}

export type MoveKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'

const EDGE_ZONE = 0.2
const FULL_SPEED = 12

/**
 * The drop target under the pointer. `null` outside the board area or outside all columns. `area` is
 * the visible board area. A column reaches down to `area.bottom`. Edges count as inside.
 */
export function targetAtPoint(
  columns: readonly ColumnBox[],
  area: { left: number; right: number; top: number; bottom: number },
  { x, y }: { x: number; y: number },
  draggedId: string,
): DropTarget | null {
  const isInArea =
    x >= area.left && x <= area.right && y >= area.top && y <= area.bottom
  if (!isInArea) return null
  const column = columns.find(
    ({ left, right, top }) => x >= left && x <= right && y >= top,
  )
  if (!column) return null
  const others = column.cards.filter((card) => card.id !== draggedId)
  const next = others.findIndex((card) => (card.top + card.bottom) / 2 > y)
  return { columnId: column.id, index: next === -1 ? others.length : next }
}

const countOthers = (column: BoardColumn, cardId: string) =>
  column.cards.filter((card) => card.id !== cardId).length

/** The target after an arrow key. At the first or last place or column it stays the same. */
export function targetForKey(
  columns: readonly BoardColumn[],
  cardId: string,
  target: DropTarget,
  key: MoveKey,
): DropTarget {
  const columnIndex = columns.findIndex(
    (column) => column.id === target.columnId,
  )
  const column = columns[columnIndex]
  if (!column) return target
  if (key === 'ArrowUp') {
    return { ...target, index: Math.max(target.index - 1, 0) }
  }
  if (key === 'ArrowDown') {
    const end = countOthers(column, cardId)
    return { ...target, index: Math.min(target.index + 1, end) }
  }
  const neighbor = columns[columnIndex + (key === 'ArrowLeft' ? -1 : 1)]
  if (!neighbor) return target
  return {
    columnId: neighbor.id,
    index: Math.min(target.index, countOthers(neighbor, cardId)),
  }
}

/** The card's current place, or `null` when it isn't visible. */
export function targetOfCard(
  columns: readonly BoardColumn[],
  cardId: string,
): DropTarget | null {
  for (const column of columns) {
    const index = column.cards.findIndex((card) => card.id === cardId)
    if (index !== -1) return { columnId: column.id, index }
  }
  return null
}

/**
 * Pixels per 1/60 second: 0 in the middle, rising to ±12 from 20 % of the length before an edge up
 * to the edge, and ±12 past it.
 */
export function autoScrollSpeed(
  pointer: number,
  start: number,
  end: number,
): number {
  const zone = Math.max((end - start) * EDGE_ZONE, 1)
  const speedFor = (distanceToEdge: number) =>
    FULL_SPEED * Math.min(Math.max(1 - distanceToEdge / zone, 0), 1)
  return speedFor(end - pointer) - speedFor(pointer - start)
}

/** The sides a scroll area can still scroll to, with 1 px tolerance. */
export function scrollableSides({
  left,
  clientWidth,
  scrollWidth,
}: {
  left: number
  clientWidth: number
  scrollWidth: number
}): { left: boolean; right: boolean } {
  return { left: left > 1, right: left + clientWidth < scrollWidth - 1 }
}
