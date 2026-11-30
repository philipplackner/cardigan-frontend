import type { ReactNode } from 'react'
import type { Label } from '../types'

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
export function LabelsField(_props: LabelsFieldProps): ReactNode {
  throw new Error('not implemented')
}
