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

/**
 * The drop target under the pointer. `null` outside the board area or outside all columns. `area` is
 * the visible board area. A column reaches down to `area.bottom`. Edges count as inside.
 */
export function targetAtPoint(
  _columns: readonly ColumnBox[],
  _area: { left: number; right: number; top: number; bottom: number },
  _point: { x: number; y: number },
  _draggedId: string,
): DropTarget | null {
  throw new Error('not implemented')
}

/** The target after an arrow key. At the first or last place or column it stays the same. */
export function targetForKey(
  _columns: readonly BoardColumn[],
  _cardId: string,
  _target: DropTarget,
  _key: MoveKey,
): DropTarget {
  throw new Error('not implemented')
}

/** The card's current place, or `null` when it isn't visible. */
export function targetOfCard(
  _columns: readonly BoardColumn[],
  _cardId: string,
): DropTarget | null {
  throw new Error('not implemented')
}

/**
 * Pixels per 1/60 second: 0 in the middle, rising to ±12 from 20 % of the length before an edge up
 * to the edge, and ±12 past it.
 */
export function autoScrollSpeed(
  _pointer: number,
  _start: number,
  _end: number,
): number {
  throw new Error('not implemented')
}

/** The sides a scroll area can still scroll to, with 1 px tolerance. */
export function scrollableSides(_scroll: {
  left: number
  clientWidth: number
  scrollWidth: number
}): { left: boolean; right: boolean } {
  throw new Error('not implemented')
}
