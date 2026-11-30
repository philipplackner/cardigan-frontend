import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  BottomSheet,
  Button,
  EmptyState,
  Input,
  Label as LabelBadge,
  LabelIcon,
  Option,
  Popover,
  RefreshIcon,
  SearchIcon,
  Skeleton,
  useIsPhoneLayout,
} from '@/core/ui'
import { normalizeText } from '@/core/utils/text'
import {
  useLabelPickerViewModel,
  type LabelPickerViewModel,
} from '../hooks/useLabelPickerViewModel'
import type { Label } from '../types'

const SKELETON_ROWS = 4

export type LabelPickerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * Renders the button that opens the picker. The popover anchors to it. On phone the button gets
   * `onClick` to open the sheet; on wider layouts the popover wires the button itself.
   */
  renderTrigger: (onClick?: () => void) => ReactNode
  labels: readonly Label[]
  onChange: (labels: Label[]) => void
  onManageLabels: () => void
}

/** A popover on tablet and desktop, a bottom sheet on phone, chosen by `useIsPhoneLayout`. */
export function LabelPicker({
  open,
  onOpenChange,
  renderTrigger,
  labels,
  onChange,
  onManageLabels,
}: LabelPickerProps) {
  const { t } = useTranslation('labels')
  const isPhone = useIsPhoneLayout()
  const viewModel = useLabelPickerViewModel({ open, labels, onChange })
  const manageLabels = () => {
    onOpenChange(false)
    onManageLabels()
  }

  if (isPhone) {
    return (
      <>
        {renderTrigger(() => onOpenChange(true))}
        <BottomSheet
          open={open}
          onOpenChange={onOpenChange}
          title={t('picker.title')}
        >
          <div className="flex items-center justify-between gap-8">
            <span
              aria-hidden
              className="type-sans-17-semibold-130-ls-1 text-text-primary"
            >
              {t('picker.title')}
            </span>
            <Button variant="ghost" size="small" onClick={manageLabels}>
              {t('picker.manageLabels')}
            </Button>
          </div>
          <PickerContent viewModel={viewModel} onManageLabels={manageLabels} />
          <Button onClick={() => onOpenChange(false)}>
            {t('picker.done')}
          </Button>
        </BottomSheet>
      </>
    )
  }

  return (
    <Popover
      trigger={renderTrigger()}
      open={open}
      onOpenChange={onOpenChange}
      align="start"
      label={t('picker.title')}
    >
      <div className="flex flex-col gap-8 p-8">
        <PickerContent viewModel={viewModel} onManageLabels={manageLabels} />
      </div>
      <div className="flex items-center justify-between gap-8 border-t border-border py-6 pr-6 pl-12">
        <span className="type-sans-12-regular-145 text-text-muted">
          {t('picker.sharedNote')}
        </span>
        <Button variant="ghost" size="small" onClick={manageLabels}>
          {t('picker.manageLabels')}
        </Button>
      </div>
    </Popover>
  )
}

type PickerContentProps = {
  viewModel: LabelPickerViewModel
  onManageLabels: () => void
}

function PickerContent({ viewModel, onManageLabels }: PickerContentProps) {
  const { t } = useTranslation('labels')
  const { status, query, options, noMatch, onAction } = viewModel

  if (status === 'empty') {
    return (
      <EmptyState
        className="p-16"
        icon={LabelIcon}
        title={t('picker.empty.title')}
        description={t('picker.empty.description')}
        actions={
          <Button variant="secondary" onClick={onManageLabels}>
            {t('picker.empty.action')}
          </Button>
        }
      />
    )
  }

  if (status === 'error') {
    return (
      <EmptyState
        className="p-16"
        type="error"
        icon={LabelIcon}
        title={t('picker.loadError')}
        actions={
          <Button
            variant="secondary"
            icon={RefreshIcon}
            onClick={() => onAction({ type: 'retry' })}
          >
            {t('picker.tryAgain')}
          </Button>
        }
      />
    )
  }

  return (
    <>
      <Input
        leadingIcon={SearchIcon}
        aria-label={t('picker.search')}
        placeholder={t('picker.search')}
        value={query}
        onChange={(event) =>
          onAction({ type: 'changeQuery', value: event.target.value })
        }
      />
      {status === 'loading' ? (
        <div aria-busy className="flex flex-col gap-4">
          {Array.from({ length: SKELETON_ROWS }, (_, index) => (
            <div
              key={index}
              aria-hidden
              className="flex items-center gap-10 p-8 phone:px-6 phone:py-12"
            >
              <Skeleton className="size-16 rounded-4" />
              <Skeleton className="h-12 w-[120px]" />
            </div>
          ))}
        </div>
      ) : noMatch ? (
        <p className="p-8 type-sans-13-regular-145 text-text-muted">
          {t('picker.noMatch', { query: normalizeText(query, 'singleLine') })}
        </p>
      ) : (
        <div className="flex max-h-[280px] flex-col overflow-y-auto">
          {options.map(({ label, checked }) => (
            <Option
              key={label.id}
              checked={checked}
              onCheckedChange={() => onAction({ type: 'toggle', label })}
            >
              <LabelBadge name={label.name} color={label.color} />
            </Option>
          ))}
        </div>
      )}
    </>
  )
}
