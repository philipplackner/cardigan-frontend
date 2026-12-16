import { useTranslation } from 'react-i18next'
import {
  IconButton,
  SearchIcon,
  useHasCompactFilter,
  useIsPhoneLayout,
} from '@/core/ui'
import type { BoardFilterAction } from '../hooks/useBoardFilter'
import type { BoardViewState } from '../hooks/useBoardViewModel'
import { BoardSearchField } from './BoardSearchField'
import { LabelFilter } from './LabelFilter'

type FilterControlsProps = {
  filter: BoardViewState['filter']
  onAction: (action: BoardFilterAction) => void
}

/**
 * Search and label filter for the page header, or their compact buttons for a narrow page header and
 * the phone app bar. Renders only in the place that the current layout shows, so there is never a
 * second, hidden copy.
 */
export function FilterControls({
  placement,
  filter,
  onAction,
}: FilterControlsProps & { placement: 'header' | 'appBar' }) {
  const { t } = useTranslation('boardView')
  const isPhone = useIsPhoneLayout()
  const isCompact = useHasCompactFilter()
  if (isPhone !== (placement === 'appBar')) return null
  return (
    <>
      {isCompact ? (
        <IconButton
          variant={isPhone ? 'ghost' : 'boxed'}
          size={isPhone ? 'large' : 'medium'}
          icon={SearchIcon}
          label={t('search.label')}
          isSelected={filter.isSearchOpen}
          aria-expanded={filter.isSearchOpen}
          onClick={() => onAction({ type: 'searchToggle' })}
        />
      ) : (
        <BoardSearchField
          text={filter.text}
          onChange={(text) => onAction({ type: 'searchChange', text })}
          onClear={() => onAction({ type: 'searchClear' })}
          // Contained, so the header shrinks the field to its minimum before it cuts off the board name.
          className="max-w-[240px] min-w-[140px] flex-1 [contain:inline-size]"
        />
      )}
      <LabelFilter
        labelList={filter.labelList}
        selectedIds={filter.labelIds}
        matchCount={filter.matchCount}
        onToggle={(labelId) => onAction({ type: 'labelToggle', labelId })}
        onClear={() => onAction({ type: 'labelsClear' })}
      />
    </>
  )
}

/** The search field of the compact controls, while it is open. Takes focus unless it starts with a text. */
export function CompactSearch({ filter, onAction }: FilterControlsProps) {
  const isCompact = useHasCompactFilter()
  if (!isCompact || !filter.isSearchOpen) return null
  return (
    <div className="shrink-0 px-20 py-8 phone:px-12 phone:pt-2">
      <BoardSearchField
        text={filter.text}
        onChange={(text) => onAction({ type: 'searchChange', text })}
        onClear={() => onAction({ type: 'searchClear' })}
        isClearAlwaysShown
        autoFocus={filter.text === ''}
      />
    </div>
  )
}
