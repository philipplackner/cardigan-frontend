import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/core/ui'
import { labelsErrorOf, useDeleteLabel } from '../api/labelsQueries'
import type { Label } from '../types'

export type DeleteLabelDialogAction = { type: 'confirm' } | { type: 'cancel' }

export type DeleteLabelDialogParams = {
  label: Label
  onClose: () => void
}

export type DeleteLabelDialogViewModel = {
  isDeleting: boolean
  onAction: (action: DeleteLabelDialogAction) => void
}

export function useDeleteLabelDialogViewModel({
  label,
  onClose,
}: DeleteLabelDialogParams): DeleteLabelDialogViewModel {
  const { t } = useTranslation('labels')
  const toast = useToast()
  const deleteLabel = useDeleteLabel()
  // The pending state renders a frame late, so a fast double click would send twice without this.
  const isSending = useRef(false)

  const confirm = () => {
    if (isSending.current) return
    isSending.current = true
    deleteLabel.mutate(label.id, {
      onSuccess: onClose,
      onError: (error) => {
        if (labelsErrorOf(error).kind === 'sessionEnded') return
        toast.show({
          type: 'error',
          message: t('deleteDialog.failed', { name: label.name }),
        })
      },
      onSettled: () => {
        isSending.current = false
      },
    })
  }

  return {
    isDeleting: deleteLabel.isPending,
    onAction: (action) => {
      if (action.type === 'confirm') confirm()
      else if (!isSending.current) onClose()
    },
  }
}
