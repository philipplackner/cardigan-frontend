import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, EditIcon, LabelChip } from '@/core/ui'
import type { Label } from '../types'
import { sortLabelsByName } from '../utils/labelList'
import { LabelPicker } from './LabelPicker'

export type LabelsFieldProps = {
  /** The selected labels, as the host holds them. */
  labels: readonly Label[]
  /** Gets the whole new selection after a toggle or after gone labels were dropped. */
  onChange: (labels: Label[]) => void
  /** Disables "Edit labels"; the chips stay visible. */
  disabled: boolean
  /** "Manage labels" and "Go to Labels" call it. */
  onManageLabels: () => void
}

/** The selected labels as chips, the "Edit labels" button and the label picker. */
export function LabelsField({
  labels,
  onChange,
  disabled,
  onManageLabels,
}: LabelsFieldProps) {
  const { t } = useTranslation('labels')
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div className="flex min-w-[0] flex-wrap items-center gap-6">
      {labels.length > 0 ? (
        <ul className="contents">
          {sortLabelsByName(labels).map((label) => (
            <li
              key={label.id}
              aria-label={t('field.chip', { name: label.name })}
              className="flex min-w-[0]"
            >
              <LabelChip name={label.name} color={label.color} />
            </li>
          ))}
        </ul>
      ) : (
        <span className="type-sans-13.5-regular-145 text-text-muted">
          {t('field.noLabels')}
        </span>
      )}
      <LabelPicker
        open={isOpen && !disabled}
        onOpenChange={setIsOpen}
        renderTrigger={(onClick) => (
          <Button
            variant="ghost"
            size="small"
            icon={EditIcon}
            disabled={disabled}
            onClick={onClick}
          >
            {t('field.editLabels')}
          </Button>
        )}
        labels={labels}
        onChange={onChange}
        onManageLabels={onManageLabels}
      />
    </div>
  )
}
