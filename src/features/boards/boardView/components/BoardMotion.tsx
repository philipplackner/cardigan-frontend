import { Component, type ReactNode, type RefObject } from 'react'
import { prefersReducedMotion } from '@/core/ui'
import type { BoardColumn } from '../types'
import {
  isRearranged,
  moveOffsets,
  type BoardPlaces,
  type ReleasedCard,
} from '../utils/boardMotion'

type BoardMotionProps = {
  columns: readonly BoardColumn[]
  /** The scrollable board area. */
  areaRef: RefObject<HTMLElement | null>
  isCardLifted: boolean
  released: ReleasedCard | null
  children: ReactNode
}

// Goes about 5 % too far and settles back.
const SLIDE: KeyframeAnimationOptions = {
  duration: 300,
  easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)',
}

function findParts(area: HTMLElement) {
  const columns = new Map<string, HTMLElement>()
  const items = new Map<string, { element: HTMLElement; columnId: string }>()
  for (const column of area.querySelectorAll<HTMLElement>('[data-column-id]')) {
    const columnId = column.dataset.columnId!
    columns.set(columnId, column)
    for (const element of column.querySelectorAll<HTMLElement>(
      '[data-card-id], [data-add-card]',
    )) {
      const id = element.dataset.cardId ?? `add ${columnId}`
      items.set(id, { element, columnId })
    }
  }
  return { columns, items }
}

function placesOf({ columns, items }: ReturnType<typeof findParts>) {
  const placeOf = (element: HTMLElement) => {
    const { left, top } = element.getBoundingClientRect()
    return { left, top }
  }
  return {
    columns: new Map(
      [...columns].map(([id, element]) => [id, placeOf(element)]),
    ),
    items: new Map(
      [...items].map(([id, { element, columnId }]) => [
        id,
        { ...placeOf(element), columnId },
      ]),
    ),
  }
}

/**
 * Slides cards and columns from their old to their new place. A class, because only
 * `getSnapshotBeforeUpdate` can read the old places right before React changes the page.
 */
export class BoardMotion extends Component<BoardMotionProps> {
  private running: Animation[] = []

  private isDropped(previous: BoardMotionProps) {
    return (
      this.props.released !== null && this.props.released !== previous.released
    )
  }

  override getSnapshotBeforeUpdate(
    previous: BoardMotionProps,
  ): BoardPlaces | null {
    const { columns, areaRef, isCardLifted } = this.props
    const isMoved =
      this.isDropped(previous) || isRearranged(previous.columns, columns)
    if (!isMoved || isCardLifted || !areaRef.current) return null
    return prefersReducedMotion() ? null : placesOf(findParts(areaRef.current))
  }

  override componentDidUpdate(
    previous: BoardMotionProps,
    _: unknown,
    before: BoardPlaces | null,
  ) {
    const { areaRef, isCardLifted, released } = this.props
    // dnd-kit measures the drop targets after a lift, which needs their final places.
    if (before || (isCardLifted && !previous.isCardLifted)) this.stop()
    if (!before || !areaRef.current) return

    const items = new Map(before.items)
    const dropped = released && items.get(released.cardId)
    if (dropped && this.isDropped(previous)) {
      const { left, top } = released
      items.set(released.cardId, { ...dropped, left, top })
    }
    const parts = findParts(areaRef.current)
    this.slide(parts, moveOffsets({ ...before, items }, placesOf(parts)))
  }

  override componentWillUnmount() {
    this.stop()
  }

  private stop() {
    for (const animation of this.running) animation.cancel()
    this.running = []
  }

  private slide(
    parts: ReturnType<typeof findParts>,
    offsets: ReturnType<typeof moveOffsets>,
  ) {
    const distance = ({ x, y }: { x: number; y: number }) => Math.hypot(x, y)
    const farthest = Math.max(...[...offsets.items.values()].map(distance))
    const start = (
      element: HTMLElement,
      offset: { x: number; y: number },
      zIndex: number | 'auto',
    ) => {
      // jsdom has no `animate`.
      const animation = element.animate?.(
        [
          { transform: `translate(${offset.x}px, ${offset.y}px)`, zIndex },
          { transform: 'none', zIndex },
        ],
        SLIDE,
      )
      if (animation) this.running.push(animation)
    }
    for (const [id, offset] of offsets.columns) {
      start(parts.columns.get(id)!, offset, 'auto')
    }
    for (const [id, offset] of offsets.items) {
      // The moved card goes farther than the ones that make room, and slides above them.
      const isMovedCard = distance(offset) === farthest
      start(parts.items.get(id)!.element, offset, isMovedCard ? 1 : 'auto')
    }
  }

  override render() {
    return this.props.children
  }
}
