import { useTranslation } from 'react-i18next'
import { Card } from '@/core/ui'
import { useDraggableCard } from '../hooks/useCardDrag'
import type { BoardCard } from '../types'
import { sortLabels } from '../utils/sortLabels'

type CardTileProps = {
  boardKey: string
  card: BoardCard
  onOpen: (cardId: string) => void
}

/** A card on the board. While it is lifted, it shows the gap at its old place and keeps focus. */
export function CardTile({ boardKey, card, onOpen }: CardTileProps) {
  const { t } = useTranslation('boardView')
  const { isLifted, tileProps } = useDraggableCard(card.id)
  const displayId = `${boardKey}-${card.number}`
  const labels = sortLabels(card.labels)
  const name =
    labels.length > 0
      ? t('cardNameWithLabels', {
          displayId,
          title: card.title,
          labels: labels.map((label) => label.name).join(', '),
        })
      : t('cardName', { displayId, title: card.title })
  return (
    <Card
      displayId={displayId}
      title={card.title}
      labels={labels}
      data-card-id={card.id}
      aria-label={name}
      isPlaceholder={isLifted}
      data-testid={isLifted ? 'card-gap' : undefined}
      className="touch-manipulation select-none [-webkit-touch-callout:none]"
      {...tileProps}
      onClick={() => onOpen(card.id)}
    />
  )
}
