import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Button,
  Dialog,
  Field,
  Input,
  Label as LabelBadge,
  LABEL_COLORS,
  LabelChip,
  Swatch,
  SwatchGroup,
} from '@/core/ui'
import { useLabelDialogViewModel } from '../hooks/useLabelDialogViewModel'
import type { Label } from '../types'

export type LabelDialogProps = {
  /** The label to edit. Absent for the New label dialog. */
  label?: Label
  onClose: () => void
}

/** The New label or Edit label dialog. */
export function LabelDialog({ label, onClose }: LabelDialogProps) {
  const { t } = useTranslation('labels')
  const { t: tCommon } = useTranslation()
  const { name, color, nameError, isSaving, canSubmit, onAction } =
    useLabelDialogViewModel({ label, onClose })
  const formId = useId()
  const colorLabelId = useId()
  const isEdit = label !== undefined

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isSaving) onAction({ type: 'cancel' })
      }}
      title={isEdit ? t('dialog.editTitle') : t('dialog.newTitle')}
      actions={
        <>
          <Button
            variant="secondary"
            className="phone:flex-1"
            disabled={isSaving}
            onClick={() => onAction({ type: 'cancel' })}
          >
            {tCommon('cancel')}
          </Button>
          <Button
            type="submit"
            form={formId}
            className="phone:flex-1"
            isLoading={isSaving}
            disabled={!canSubmit}
          >
            {isEdit ? t('dialog.save') : t('dialog.create')}
          </Button>
        </>
      }
    >
      {/* The swatches stay outside the form: inside one, Radix adds hidden inputs that need ResizeObserver. */}
      <form
        id={formId}
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          onAction({ type: 'submit' })
        }}
      >
        <Field label={t('dialog.nameLabel')} error={nameError ?? undefined}>
          <Input
            value={name}
            onChange={(event) =>
              onAction({ type: 'changeName', value: event.target.value })
            }
            disabled={isSaving}
            autoComplete="off"
          />
        </Field>
      </form>
      <div className="flex flex-col gap-8">
        <span
          id={colorLabelId}
          className="type-sans-12.5-medium-100 text-text-primary phone:type-sans-13.5-medium-100"
        >
          {t('dialog.colorLabel')}
        </span>
        <SwatchGroup
          aria-labelledby={colorLabelId}
          value={color}
          onValueChange={(next) =>
            onAction({ type: 'changeColor', color: next })
          }
          disabled={isSaving}
        >
          {LABEL_COLORS.map((each) => (
            <Swatch key={each} color={each} label={t(`colors.${each}`)} />
          ))}
        </SwatchGroup>
        <span className="type-sans-12-regular-145 text-text-muted">
          {t(`colors.${color}`)}
        </span>
      </div>
      <div
        role="group"
        aria-label={t('dialog.preview')}
        className="flex flex-col gap-8"
      >
        <span
          aria-hidden
          className="type-sans-12.5-medium-100 text-text-primary phone:type-sans-13.5-medium-100"
        >
          {t('dialog.preview')}
        </span>
        <div className="flex min-w-[0] items-center gap-12 rounded-8 border border-border bg-background-column p-12">
          <LabelChip name={name} color={color} />
          <LabelBadge name={name} color={color} />
        </div>
      </div>
    </Dialog>
  )
}
