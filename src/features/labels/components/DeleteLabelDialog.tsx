import { useTranslation } from 'react-i18next'
import { Button, Dialog } from '@/core/ui'
import { useDeleteLabelDialogViewModel } from '../hooks/useDeleteLabelDialogViewModel'
import type { Label } from '../types'

export type DeleteLabelDialogProps = {
  label: Label
  onClose: () => void
}

export function DeleteLabelDialog({ label, onClose }: DeleteLabelDialogProps) {
  const { t } = useTranslation('labels')
  const { t: tCommon } = useTranslation()
  const { isDeleting, onAction } = useDeleteLabelDialogViewModel({
    label,
    onClose,
  })
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isDeleting) onAction({ type: 'cancel' })
      }}
      title={t('deleteDialog.title', { name: label.name })}
      description={t('deleteDialog.description')}
      actions={
        <>
          <Button
            variant="secondary"
            className="phone:flex-1"
            disabled={isDeleting}
            onClick={() => onAction({ type: 'cancel' })}
          >
            {tCommon('cancel')}
          </Button>
          <Button
            variant="danger"
            className="phone:flex-1"
            isLoading={isDeleting}
            disabled={isDeleting}
            onClick={() => onAction({ type: 'confirm' })}
          >
            {t('deleteDialog.submit')}
          </Button>
        </>
      }
    />
  )
}
