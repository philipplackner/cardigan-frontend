import { DndContext, DragOverlay, useDndContext } from '@dnd-kit/core'
import { useRef, type ReactNode, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '@/core/ui'
import { CardDropContext } from '../hooks/CardDropContext'
import { useAutoScroll } from '../hooks/useAutoScroll'
import {
  DRAG_INSTRUCTIONS_ID,
  isSameTarget,
  pointerTargetOf,
  useCardDrag,
  type CardDrag,
  type CardDragParams,
} from '../hooks/useCardDrag'
import { sortLabels } from '../utils/sortLabels'
import { targetOfCard } from '../utils/dropTarget'
import { BoardMotion } from './BoardMotion'
import { ScrollEdgeHint } from './ScrollEdgeHint'

type CardDragAreaProps = CardDragParams & {
  /** The scrollable board area with the columns. */
  children: ReactNode
}

/** Makes the card tiles inside it movable by mouse, touch and keyboard. */
export function CardDragArea({ children, ...params }: CardDragAreaProps) {
  const { t } = useTranslation('boardView')
  const copyRef = useRef<HTMLDivElement>(null)
  const drag = useCardDrag({ ...params, copyRef })
  const { areaRef } = params
  const isDragging = drag.card !== null
  useAutoScroll({
    areaRef,
    isActive: isDragging && !drag.isKeyboardDrag,
    liftedAt: drag.liftedAt,
  })
  return (
    <div className="relative flex min-h-[0] flex-1 flex-col">
      <DndContext {...drag.dndProps}>
        <DropLineProvider drag={drag} columns={params.columns}>
          <BoardMotion
            columns={params.columns}
            areaRef={areaRef}
            isCardLifted={isDragging}
            released={drag.released}
          >
            {children}
          </BoardMotion>
        </DropLineProvider>
        <CardCopy drag={drag} boardKey={params.boardKey} copyRef={copyRef} />
      </DndContext>
      <ScrollEdgeHint areaRef={areaRef} isDragging={isDragging} />
      <p id={DRAG_INSTRUCTIONS_ID} hidden>
        {t('drag.instructions')}
      </p>
      <p
        role="status"
        aria-live="assertive"
        data-testid="card-move-announcer"
        className="sr-only"
      >
        {drag.announcement}
      </p>
    </div>
  )
}

type DropLineProviderProps = {
  drag: CardDrag
  columns: CardDragParams['columns']
  children: ReactNode
}

function DropLineProvider({ drag, columns, children }: DropLineProviderProps) {
  const { collisions } = useDndContext()
  const cardId = drag.card?.id
  const target = drag.isKeyboardDrag
    ? drag.keyboardTarget
    : pointerTargetOf(collisions)
  const isShown =
    cardId !== undefined &&
    target !== null &&
    !isSameTarget(target, targetOfCard(columns, cardId))
  return (
    <CardDropContext value={isShown ? { cardId, ...target } : null}>
      {children}
    </CardDropContext>
  )
}

// Keyboard drags: the copy stays at the card's old place, so it has to scroll with the board.
function CardCopy({
  drag,
  boardKey,
  copyRef,
}: {
  drag: CardDrag
  boardKey: string
  copyRef: RefObject<HTMLDivElement | null>
}) {
  const { card, scrolled, isKeyboardDrag } = drag
  return (
    <DragOverlay
      dropAnimation={null}
      transition="none"
      modifiers={
        isKeyboardDrag
          ? [
              ({ transform }) => ({
                ...transform,
                x: transform.x - scrolled.x,
                y: transform.y - scrolled.y,
              }),
            ]
          : undefined
      }
    >
      {card && (
        <div ref={copyRef} aria-hidden data-testid="drag-copy">
          <Card
            displayId={`${boardKey}-${card.number}`}
            title={card.title}
            labels={sortLabels(card.labels)}
            tabIndex={-1}
            isDragging
          />
        </div>
      )}
    </DragOverlay>
  )
}
