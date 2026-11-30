import type { ReactNode } from 'react'
import type { Label } from '../types'

export type LabelDialogProps = {
  /** The label to edit. Absent for the New label dialog. */
  label?: Label
  onClose: () => void
}

/** The New label or Edit label dialog. */
export function LabelDialog(_props: LabelDialogProps): ReactNode {
  throw new Error('not implemented')
}
