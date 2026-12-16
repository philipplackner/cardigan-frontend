import type { ReactNode, RefObject } from 'react'

type ScrollEdgeHintProps = {
  /** The scrollable board area. */
  areaRef: RefObject<HTMLElement | null>
  /** True while a card is lifted. */
  isDragging: boolean
}

/** Shows on phones during a drag to which sides the board can still scroll. */
export function ScrollEdgeHint(_props: ScrollEdgeHintProps): ReactNode {
  throw new Error('not implemented')
}
