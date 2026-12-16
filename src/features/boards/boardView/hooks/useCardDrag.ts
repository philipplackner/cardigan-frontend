import type { RefObject } from 'react'
import type { BoardCard, BoardColumn } from '../types'
import type { CardDrop } from '../utils/cardMoves'
import type { DropTarget } from '../utils/dropTarget'

export type CardDragParams = {
  boardKey: string
  /** The visible columns. */
  columns: readonly BoardColumn[]
  /** The scrollable board area. */
  areaRef: RefObject<HTMLElement | null>
  /** `isKeyboard` is true for keyboard drops, which keep focus on the card. */
  onDrop: (drop: CardDrop, isKeyboard: boolean) => void
}

export type CardDrag = {
  /** The lifted card, or `null` when nothing is dragged. */
  card: BoardCard | null
  /** Where the drop line shows. `null` when a drop would change nothing. */
  indicator: DropTarget | null
  isKeyboardDrag: boolean
  /** The latest text for screen readers. Empty for pointer drags. */
  announcement: string
}

/** The state of a card drag: the target, the announcements and the end of a drag whose card is gone. */
export function useCardDrag(_params: CardDragParams): CardDrag {
  throw new Error('not implemented')
}
