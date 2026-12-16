import type { ReactNode } from 'react'
import type { CardDragParams } from '../hooks/useCardDrag'

type CardDragAreaProps = CardDragParams & {
  children: ReactNode
}

/** Makes the card tiles inside it movable by mouse, touch and keyboard. */
export function CardDragArea(_props: CardDragAreaProps): ReactNode {
  throw new Error('not implemented')
}
