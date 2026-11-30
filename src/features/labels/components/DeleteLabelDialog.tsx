import type { ReactNode } from 'react'
import type { Label } from '../types'

export type DeleteLabelDialogProps = {
  label: Label
  onClose: () => void
}

export function DeleteLabelDialog(_props: DeleteLabelDialogProps): ReactNode {
  throw new Error('not implemented')
}
