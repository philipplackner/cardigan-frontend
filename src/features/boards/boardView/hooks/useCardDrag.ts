import {
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Collision,
  type CollisionDetection,
  type DndContextProps,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core'
import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from 'react'
import { useTranslation } from 'react-i18next'
import type { BoardCard, BoardColumn } from '../types'
import type { CardDrop } from '../utils/cardMoves'
import type { ReleasedCard } from '../utils/boardMotion'
import {
  targetAtPoint,
  targetForKey,
  targetOfCard,
  type ColumnBox,
  type DropTarget,
  type MoveKey,
} from '../utils/dropTarget'
import { CardDropContext } from './CardDropContext'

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
  dndProps: Omit<DndContextProps, 'children'>
  /** The lifted card, or `null` when nothing is dragged. */
  card: BoardCard | null
  isKeyboardDrag: boolean
  /** Where the pointer lifted the card. `null` for keyboard drags. */
  liftedAt: { x: number; y: number } | null
  /** Where the last pointer drag let go of its card. */
  released: ReleasedCard | null
  /** The target of a keyboard drag. Pointer drags get theirs from `pointerTargetOf`. */
  keyboardTarget: DropTarget | null
  /** The latest text for screen readers. Empty for pointer drags. */
  announcement: string
  /** How far the board has scrolled since the lift of a keyboard drag. */
  scrolled: { x: number; y: number }
}

type DragState = {
  columns: readonly BoardColumn[]
  lifted: {
    cardId: string
    isKeyboard: boolean
    at: { x: number; y: number } | null
  } | null
  released: ReleasedCard | null
  /** Only for keyboard drags. */
  target: DropTarget | null
  announcement: string
  scrolled: { x: number; y: number }
}

/** The ID of the one element with the keyboard instructions, which describes every tile. */
export const DRAG_INSTRUCTIONS_ID = 'card-drag-instructions'

const NOT_SCROLLED = { x: 0, y: 0 }
const MOUSE_OPTIONS = { activationConstraint: { distance: 5 } }
const TOUCH_OPTIONS = { activationConstraint: { delay: 250, tolerance: 8 } }
const KEYBOARD_CODES = {
  start: ['Space'],
  cancel: ['Escape'],
  end: ['Space', 'Enter'],
}
const MOVE_KEYS: readonly string[] = [
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
] satisfies MoveKey[]

const isMoveKey = (code: string): code is MoveKey => MOVE_KEYS.includes(code)

// `CardDragArea` announces moves itself, in the texts of the design.
const SILENT_ACCESSIBILITY: DndContextProps['accessibility'] = {
  announcements: {
    onDragStart: () => undefined,
    onDragOver: () => undefined,
    onDragEnd: () => undefined,
    onDragCancel: () => undefined,
  },
  screenReaderInstructions: { draggable: '' },
  restoreFocus: false,
}

function pointerOf(event: Event) {
  const pointer =
    'touches' in event
      ? (event as TouchEvent).touches[0]
      : (event as MouseEvent)
  return pointer && 'clientX' in pointer
    ? { x: pointer.clientX, y: pointer.clientY }
    : null
}

const findCard = (columns: readonly BoardColumn[], cardId: string) =>
  columns.flatMap((column) => column.cards).find((card) => card.id === cardId)

export const isSameTarget = (a: DropTarget | null, b: DropTarget | null) =>
  a?.columnId === b?.columnId && a?.index === b?.index

/** The drop target that the collision detection found under the pointer. */
export function pointerTargetOf(
  collisions: readonly Collision[] | null,
): DropTarget | null {
  return (collisions?.[0]?.data?.target as DropTarget | undefined) ?? null
}

// The place in the new columns. A missing column falls back to the card's own place.
function targetAfterChange(
  columns: readonly BoardColumn[],
  cardId: string,
  target: DropTarget,
): DropTarget | null {
  const column = columns.find((candidate) => candidate.id === target.columnId)
  if (!column) return targetOfCard(columns, cardId)
  const end = column.cards.filter((card) => card.id !== cardId).length
  return target.index > end ? { ...target, index: end } : target
}

/** The state of a card drag: the target, the announcements and the end of a drag whose card is gone. */
export function useCardDrag({
  boardKey,
  columns,
  areaRef,
  copyRef,
  onDrop,
}: CardDragParams & {
  copyRef: RefObject<HTMLElement | null>
}): CardDrag {
  const { t } = useTranslation('boardView')
  const [state, setState] = useState<DragState>({
    columns,
    lifted: null,
    released: null,
    target: null,
    announcement: '',
    scrolled: NOT_SCROLLED,
  })

  const announce = (
    key: 'lifted' | 'moved' | 'dropped' | 'canceled',
    shown: readonly BoardColumn[],
    cardId: string,
    target: DropTarget | null,
  ) => {
    const column = shown.find((candidate) => candidate.id === target?.columnId)
    if (!column || !target) return ''
    return t(`drag.${key}`, {
      displayId: `${boardKey}-${findCard(shown, cardId)?.number}`,
      position: target.index + 1,
      total: column.cards.filter((card) => card.id !== cardId).length + 1,
      column: column.name,
    })
  }

  const withColumns = (current: DragState): DragState => {
    const next = { ...current, columns }
    const { lifted, target } = current
    // Without the card the drag is about to end, see the effect below.
    if (!lifted || !target || !targetOfCard(columns, lifted.cardId)) return next
    const moved = targetAfterChange(columns, lifted.cardId, target)
    if (isSameTarget(moved, target)) return next
    return {
      ...next,
      target: moved,
      announcement: announce('moved', columns, lifted.cardId, moved),
    }
  }
  if (columns !== state.columns) setState(withColumns(state))

  // The keyboard sensor keeps the callbacks of the lift, so they read the current state here.
  const latest = useRef(state)
  useLayoutEffect(() => {
    latest.current = state
  }, [state])
  const update = (change: Partial<DragState>) => {
    latest.current = { ...latest.current, ...change }
    setState(latest.current)
  }

  const liftedId = state.lifted?.cardId
  const isCardGone =
    liftedId !== undefined && targetOfCard(columns, liftedId) === null
  useEffect(() => {
    if (!isCardGone) return
    // dnd-kit has no call to cancel a drag, but each of its sensors listens for Escape.
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }),
    )
  }, [isCardGone])

  const moveWithKey: KeyboardCoordinateGetter = (event, { context }) => {
    if (event.code === 'Tab') event.preventDefault()
    const { lifted, target, columns: shown } = latest.current
    if (!isMoveKey(event.code) || !lifted || !target) return undefined
    event.preventDefault()
    const next = targetForKey(shown, lifted.cardId, target, event.code)
    context.droppableContainers
      .get(next.columnId)
      ?.node.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    if (!isSameTarget(next, target)) {
      update({
        target: next,
        announcement: announce('moved', shown, lifted.cardId, next),
      })
    }
    return undefined
  }
  const sensors = useSensors(
    useSensor(MouseSensor, MOUSE_OPTIONS),
    useSensor(TouchSensor, TOUCH_OPTIONS),
    useSensor(KeyboardSensor, {
      keyboardCodes: KEYBOARD_CODES,
      coordinateGetter: moveWithKey,
    }),
  )

  const releasedCard = (cardId: string, isKeyboard: boolean) => {
    const rect = isKeyboard ? null : copyRef.current?.getBoundingClientRect()
    return rect ? { cardId, left: rect.left, top: rect.top } : null
  }

  const detectTarget: CollisionDetection = ({
    active,
    droppableRects,
    pointerCoordinates,
  }) => {
    const area = areaRef.current?.getBoundingClientRect()
    if (!pointerCoordinates || !area) return []
    const boxes = columns.flatMap((column): ColumnBox[] => {
      const rect = droppableRects.get(column.id)
      if (!rect) return []
      const { left, right, top } = rect
      const cards = column.cards.flatMap((card) => {
        const cardRect = droppableRects.get(card.id)
        return cardRect
          ? [{ id: card.id, top: cardRect.top, bottom: cardRect.bottom }]
          : []
      })
      return [{ id: column.id, left, right, top, cards }]
    })
    const target = targetAtPoint(
      boxes,
      area,
      pointerCoordinates,
      String(active.id),
    )
    return target ? [{ id: target.columnId, data: { target } }] : []
  }

  return {
    dndProps: {
      sensors,
      collisionDetection: detectTarget,
      autoScroll: false,
      accessibility: SILENT_ACCESSIBILITY,
      onDragStart: ({ active, activatorEvent }) => {
        const cardId = String(active.id)
        const isKeyboard = activatorEvent instanceof KeyboardEvent
        const shown = latest.current.columns
        const target = isKeyboard ? targetOfCard(shown, cardId) : null
        update({
          lifted: { cardId, isKeyboard, at: pointerOf(activatorEvent) },
          released: null,
          target,
          scrolled: NOT_SCROLLED,
          announcement: announce('lifted', shown, cardId, target),
        })
      },
      onDragMove: ({ delta }) => {
        if (latest.current.lifted?.isKeyboard) update({ scrolled: delta })
      },
      onDragEnd: ({ collisions }) => {
        const { lifted, target, columns: shown } = latest.current
        if (!lifted) return
        const { cardId, isKeyboard } = lifted
        const drop = isKeyboard ? target : pointerTargetOf(collisions)
        update({
          lifted: null,
          released: releasedCard(cardId, isKeyboard),
          target: null,
          announcement: announce('dropped', shown, cardId, target),
        })
        if (drop) onDrop({ cardId, ...drop }, isKeyboard)
      },
      onDragCancel: () => {
        const { lifted, columns: shown, announcement } = latest.current
        if (!lifted) return
        const place = targetOfCard(shown, lifted.cardId)
        update({
          lifted: null,
          released: releasedCard(lifted.cardId, lifted.isKeyboard),
          target: null,
          announcement:
            lifted.isKeyboard && place
              ? announce('canceled', shown, lifted.cardId, place)
              : announcement,
        })
      },
    },
    card: liftedId === undefined ? null : (findCard(columns, liftedId) ?? null),
    liftedAt: state.lifted?.at ?? null,
    released: state.released,
    isKeyboardDrag: state.lifted?.isKeyboard ?? false,
    keyboardTarget: state.target,
    announcement: state.announcement,
    scrolled: state.scrolled,
  }
}

/** Makes a card tile draggable. `isLifted` marks the gap at its old place. */
export function useDraggableCard(cardId: string) {
  const {
    listeners,
    setNodeRef: setDragRef,
    isDragging,
  } = useDraggable({
    id: cardId,
  })
  const { setNodeRef: setDropRef } = useDroppable({ id: cardId })
  return {
    isLifted: isDragging,
    tileProps: {
      ...listeners,
      ref: (element: HTMLElement | null) => {
        setDragRef(element)
        setDropRef(element)
      },
      onKeyDown: (event: ReactKeyboardEvent) => {
        // Holding Space would otherwise drop the card right after the lift.
        if (event.code === 'Space' && event.repeat) {
          event.preventDefault()
          event.stopPropagation()
          return
        }
        listeners?.onKeyDown?.(event)
      },
      onKeyUp: (event: ReactKeyboardEvent) => {
        // Firefox clicks a button when Space goes up, even after the lift prevented the key press.
        if (event.code === 'Space') event.preventDefault()
      },
      'aria-describedby': DRAG_INSTRUCTIONS_ID,
    },
  }
}

/** Makes a column a drop target. `dropLine` is set while the drop line shows in it. */
export function useDropColumn(columnId: string) {
  const { setNodeRef } = useDroppable({ id: columnId })
  const drop = useContext(CardDropContext)
  return {
    columnRef: setNodeRef,
    dropLine: drop?.columnId === columnId ? drop : null,
  }
}
