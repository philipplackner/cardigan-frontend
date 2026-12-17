import type { BoardColumn } from '../types'

type Place = { left: number; top: number }

/** Where the columns, and the cards and other parts in them, are on the screen. */
export type BoardPlaces = {
  columns: ReadonlyMap<string, Place>
  items: ReadonlyMap<string, Place & { columnId: string }>
}

/** Where a pointer let go of a card. A new object for every drop. */
export type ReleasedCard = { cardId: string } & Place

type Offset = { x: number; y: number }

// Below this, a difference comes from rounding.
const MIN_OFFSET_PX = 0.5

const idsOf = (columns: readonly BoardColumn[]) =>
  columns.flatMap((column) => [
    `column ${column.id}`,
    ...column.cards.map((card) => `card ${card.id}`),
  ])

/** True when the same columns and cards are in another order or the cards in other columns. */
export function isRearranged(
  before: readonly BoardColumn[],
  after: readonly BoardColumn[],
): boolean {
  const oldIds = idsOf(before)
  const newIds = idsOf(after)
  if (oldIds.length !== newIds.length) return false
  if (oldIds.every((id, index) => id === newIds[index])) return false
  const known = new Set(oldIds)
  return newIds.every((id) => known.has(id))
}

/**
 * How far each moved column and item is from its old place. An item's offset is relative to its column,
 * because it moves along with it.
 */
export function moveOffsets(before: BoardPlaces, after: BoardPlaces) {
  const columns = new Map<string, Offset>()
  const items = new Map<string, Offset>()
  const add = (
    offsets: Map<string, Offset>,
    id: string,
    x: number,
    y: number,
  ) => {
    if (Math.max(Math.abs(x), Math.abs(y)) >= MIN_OFFSET_PX) {
      offsets.set(id, { x, y })
    }
  }
  for (const [id, place] of after.columns) {
    const old = before.columns.get(id)
    if (old) add(columns, id, old.left - place.left, old.top - place.top)
  }
  for (const [id, place] of after.items) {
    const old = before.items.get(id)
    if (!old) continue
    const column = columns.get(place.columnId) ?? { x: 0, y: 0 }
    add(
      items,
      id,
      old.left - place.left - column.x,
      old.top - place.top - column.y,
    )
  }
  return { columns, items }
}
