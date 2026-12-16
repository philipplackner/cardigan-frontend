import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  BottomSheet,
  Button,
  EmptyState,
  FilterButton,
  FilterIcon,
  IconButton,
  Input,
  Label,
  LabelIcon,
  Option,
  OptionListSkeleton,
  Popover,
  RefreshIcon,
  SearchIcon,
  useHasCompactFilter,
  useIsPhoneLayout,
} from '@/core/ui'
import { containsFolded } from '@/core/utils/foldCase'
import { normalizeText } from '@/core/utils/text'
import type { BoardLabelList, CardLabel } from '../types'

type LabelFilterProps = {
  labelList: BoardLabelList
  selectedIds: readonly string[]
  /** For the sheet's "Show n cards". All cards without a filter. */
  matchCount: number
  onToggle: (labelId: string) => void
  onClear: () => void
}

/**
 * The label filter button with its popover, or the compact icon button with its sheet. Renders
 * nothing when the labels have loaded and there are none.
 */
export function LabelFilter(props: LabelFilterProps) {
  const isCompact = useHasCompactFilter()
  const { labelList } = props
  if (labelList.status === 'ready' && labelList.labels.length === 0) return null
  return isCompact ? <LabelSheet {...props} /> : <LabelPopover {...props} />
}

function LabelPopover({
  labelList,
  selectedIds,
  onToggle,
  onClear,
}: LabelFilterProps) {
  const { t } = useTranslation('boardView')
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const count = selectedIds.length
  const found = labelList.labels.filter((label) =>
    containsFolded(label.name, query, 'singleLine'),
  )
  const hasNoMatch = labelList.status === 'ready' && found.length === 0
  return (
    <Popover
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open)
        setQuery('')
      }}
      label={t('labelFilter.title')}
      trigger={
        <FilterButton
          icon={LabelIcon}
          label={t('labelFilter.button')}
          aria-label={
            count > 0 ? t('labelFilter.buttonSelected', { count }) : undefined
          }
          isActive={count > 0}
          count={count > 0 ? count : undefined}
          className="shrink-0"
        />
      }
    >
      <div className="flex flex-col gap-8 border-b border-border px-12 pt-10 pb-11">
        <p className="type-sans-13-bold-145 text-text-primary">
          {t('labelFilter.title')}
        </p>
        {labelList.status !== 'error' && (
          <Input
            leadingIcon={SearchIcon}
            autoComplete="off"
            aria-label={t('labelFilter.find')}
            placeholder={t('labelFilter.find')}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        )}
      </div>
      <div className="flex max-h-[280px] flex-col overflow-y-auto p-4">
        {hasNoMatch ? (
          <p className="p-8 type-sans-13-regular-145 text-text-muted">
            {t('labelFilter.noMatch', {
              query: normalizeText(query, 'singleLine'),
            })}
          </p>
        ) : (
          <LabelOptions
            labelList={labelList}
            shown={found}
            selectedIds={selectedIds}
            onToggle={onToggle}
          />
        )}
      </div>
      <div className="flex items-center justify-between gap-8 border-t border-border px-12 pt-10 pb-9">
        <span className="type-sans-12.5-regular-145 text-text-muted">
          {t('labelFilter.popoverHint')}
        </span>
        <button
          type="button"
          className="shrink-0 rounded-4 type-sans-12.5-medium-145 text-accent outline-none focus-visible:shadow-focus-accent"
          onClick={onClear}
        >
          {t('labelFilter.clear')}
        </button>
      </div>
    </Popover>
  )
}

function LabelSheet({
  labelList,
  selectedIds,
  matchCount,
  onToggle,
  onClear,
}: LabelFilterProps) {
  const { t } = useTranslation('boardView')
  const isPhone = useIsPhoneLayout()
  const [isOpen, setIsOpen] = useState(false)
  const count = selectedIds.length
  return (
    <>
      <IconButton
        variant={isPhone ? 'ghost' : 'boxed'}
        size={isPhone ? 'large' : 'medium'}
        icon={FilterIcon}
        label={
          count > 0
            ? t('labelFilter.titleSelected', { count })
            : t('labelFilter.title')
        }
        isSelected={count > 0}
        badge={count > 0 ? count : undefined}
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
      />
      <BottomSheet
        open={isOpen}
        onOpenChange={setIsOpen}
        title={t('labelFilter.title')}
      >
        <div className="flex items-center justify-between gap-8">
          <span aria-hidden className="type-sans-16-bold-145 text-text-primary">
            {t('labelFilter.title')}
          </span>
          <span className="type-sans-13-regular-145 text-text-muted">
            {t('labelFilter.sheetHint')}
          </span>
        </div>
        <div className="flex flex-col">
          <LabelOptions
            labelList={labelList}
            shown={labelList.labels}
            selectedIds={selectedIds}
            onToggle={onToggle}
          />
        </div>
        <div className="flex gap-8">
          <Button
            variant="secondary"
            className="flex-1 basis-[0]"
            onClick={onClear}
          >
            {t('labelFilter.clear')}
          </Button>
          <Button className="flex-1 basis-[0]" onClick={() => setIsOpen(false)}>
            {t('labelFilter.showCards', { count: matchCount })}
          </Button>
        </div>
      </BottomSheet>
    </>
  )
}

type LabelOptionsProps = {
  labelList: BoardLabelList
  shown: readonly CardLabel[]
  selectedIds: readonly string[]
  onToggle: (labelId: string) => void
}

function LabelOptions({
  labelList,
  shown,
  selectedIds,
  onToggle,
}: LabelOptionsProps) {
  const { t } = useTranslation('boardView')
  if (labelList.status === 'loading') {
    return (
      <div aria-busy="true">
        <OptionListSkeleton />
      </div>
    )
  }
  if (labelList.status === 'error') {
    return (
      <EmptyState
        className="p-16"
        type="error"
        icon={LabelIcon}
        title={t('labelFilter.loadError')}
        actions={
          <Button
            variant="secondary"
            icon={RefreshIcon}
            onClick={labelList.onReload}
          >
            {t('labelFilter.tryAgain')}
          </Button>
        }
      />
    )
  }
  return shown.map((label) => (
    <Option
      key={label.id}
      checked={selectedIds.includes(label.id)}
      onCheckedChange={() => onToggle(label.id)}
    >
      <Label name={label.name} color={label.color} size="small" />
    </Option>
  ))
}
