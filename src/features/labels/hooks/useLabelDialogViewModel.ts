import type { LabelColor } from '@/core/ui'
import type { Label } from '../types'

export type LabelDialogAction =
  | { type: 'changeName'; value: string }
  | { type: 'changeColor'; color: LabelColor }
  | { type: 'submit' }
  | { type: 'cancel' }

export type LabelDialogParams = {
  /** The label to edit. Absent for the New label dialog. */
  label?: Label
  onClose: () => void
}

export type LabelDialogViewModel = {
  /** Starts as `''` for a new label, or the label's name. */
  name: string
  /** Starts as `'red'` for a new label, or the label's color. */
  color: LabelColor
  /** Translated text, shown only after the first submit. */
  nameError: string | null
  isSaving: boolean
  /** False while a name error shows, a save runs, or the reload after a failed create runs. */
  canSubmit: boolean
  onAction: (action: LabelDialogAction) => void
}

export function useLabelDialogViewModel(
  _params: LabelDialogParams,
): LabelDialogViewModel {
  throw new Error('not implemented')
}
