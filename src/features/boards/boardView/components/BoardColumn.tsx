import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AddCardButton, Column } from '@/core/ui'
import type { BoardColumn as BoardColumnData } from '../types'
import { CardTile } from './CardTile'

type BoardColumnProps = {
  boardKey: string
  /** With only its matching cards while filtered. */
  column: BoardColumnData
  /** All cards of the column. */
  totalCount: number
  /** True while a filter is active. Hides the Add card button. */
  isFiltered: boolean
  /** The column menu. */
  menu: ReactNode
  /** Replaces the Add card button, for example with the quick add form. */
  footer?: ReactNode
  isAddCardDisabled?: boolean
  onAddCard: () => void
  onOpenCard: (cardId: string) => void
}

/** A column with its cards. Takes its data as props and has no drag code, so drag & drop can wrap it. */
export function BoardColumn({
  boardKey,
  column,
  totalCount,
  isFiltered,
  menu,
  footer,
  isAddCardDisabled = false,
  onAddCard,
  onOpenCard,
}: BoardColumnProps) {
  const { t } = useTranslation('boardView')
  // An open quick add takes the place of "No matching cards".
  const isBoxShown = column.cards.length === 0 && !(isFiltered && footer)
  return (
    <Column
      name={column.name}
      count={
        isFiltered
          ? t('filteredCount', {
              matches: column.cards.length,
              total: totalCount,
            })
          : totalCount
      }
      menu={menu}
      data-column-id={column.id}
      footer={
        footer ??
        (!isFiltered && (
          <AddCardButton
            label={t('addCard')}
            aria-label={t('addCardTo', { name: column.name })}
            data-add-card={column.id}
            disabled={isAddCardDisabled}
            onClick={onAddCard}
          />
        ))
      }
    >
      {isBoxShown && (
        <p className="flex items-center justify-center rounded-8 border border-dashed border-border-strong px-7 py-15 text-center type-sans-12.5-regular-145 text-text-faint">
          {isFiltered ? t('noMatchingCards') : t('noCards')}
        </p>
      )}
      {column.cards.map((card) => (
        <CardTile
          key={card.id}
          boardKey={boardKey}
          card={card}
          onOpen={onOpenCard}
        />
      ))}
    </Column>
  )
}
