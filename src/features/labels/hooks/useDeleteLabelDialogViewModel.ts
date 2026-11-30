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

export function useDeleteLabelDialogViewModel(
  _params: DeleteLabelDialogParams,
): DeleteLabelDialogViewModel {
  throw new Error('not implemented')
}
