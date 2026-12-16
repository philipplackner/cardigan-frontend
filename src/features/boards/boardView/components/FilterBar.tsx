import { useTranslation } from 'react-i18next'
import { cn, LabelChip, useIsPhoneLayout } from '@/core/ui'
import { normalizeText } from '@/core/utils/text'
import type { BoardFilterAction } from '../hooks/useBoardFilter'
import type { BoardViewState } from '../hooks/useBoardViewModel'

type FilterBarProps = {
  filter: BoardViewState['filter']
  onAction: (action: BoardFilterAction) => void
}

const CHIP_ROW = 'flex min-w-[0] overflow-x-auto [scrollbar-width:none]'

/** The result bar, with the selected labels above it on phone. */
export function FilterBar({ filter, onAction }: FilterBarProps) {
  const { t } = useTranslation('boardView')
  const isPhone = useIsPhoneLayout()
  const { isActive, matchCount, totalCount, selectedLabels } = filter
  const searchText = normalizeText(filter.text, 'singleLine')
  const hasLabels = selectedLabels.length > 0

  const result = () => {
    if (!isActive) return ''
    if (matchCount > 0) {
      return t('filterBar.result', { matches: matchCount, total: totalCount })
    }
    return !isPhone && searchText !== ''
      ? t('filterBar.noSearchMatch')
      : t('filterBar.noMatch')
  }

  return (
    <>
      {isPhone && hasLabels && (
        <div
          className={cn(
            CHIP_ROW,
            'shrink-0 gap-8 px-12 pb-8',
            !filter.isSearchOpen && 'pt-2',
          )}
        >
          {selectedLabels.map((label) => (
            <LabelChip
              key={label.id}
              name={label.name}
              color={label.color}
              className="shrink-0"
              removeLabel={t('filterBar.removeLabel', { name: label.name })}
              onRemove={() =>
                onAction({ type: 'labelToggle', labelId: label.id })
              }
            />
          ))}
        </div>
      )}
      <div
        className={cn(
          isActive &&
            'flex shrink-0 items-center gap-10 border-b border-border bg-background-app px-20 pt-8 pb-9 phone:justify-between phone:border-t phone:px-16 phone:pt-9',
        )}
      >
        {/* Always mounted: screen readers don't announce a status that appears with its text. */}
        <p
          role="status"
          data-testid="filter-result"
          className="shrink-0 type-sans-13-regular-145 text-text-muted"
        >
          {result()}
        </p>
        {!isPhone && searchText !== '' && (
          <span className="max-w-[240px] min-w-[60px] truncate type-mono-12-regular-145 text-text-muted">
            {t('filterBar.searchText', { text: searchText })}
          </span>
        )}
        {!isPhone && hasLabels && (
          <div className={cn(CHIP_ROW, 'gap-10')}>
            {selectedLabels.map((label) => (
              <LabelChip
                key={label.id}
                name={label.name}
                color={label.color}
                className="shrink-0"
              />
            ))}
          </div>
        )}
        {isActive && (
          <button
            type="button"
            className="shrink-0 rounded-4 type-sans-13-medium-145 text-accent outline-none focus-visible:shadow-focus-accent"
            onClick={() => onAction({ type: 'filterClear' })}
          >
            {t('filterBar.clear')}
          </button>
        )}
      </div>
    </>
  )
}
