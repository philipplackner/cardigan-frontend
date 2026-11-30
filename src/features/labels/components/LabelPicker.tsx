import type { ReactNode } from 'react'
import type { Label } from '../types'

export type LabelPickerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The button that opens the picker. The popover anchors to it. */
  trigger: ReactNode
  labels: readonly Label[]
  onChange: (labels: Label[]) => void
  onManageLabels: () => void
}

/** A popover on tablet and desktop, a bottom sheet on phone, chosen by `useIsPhoneLayout`. */
export function LabelPicker(_props: LabelPickerProps): ReactNode {
  throw new Error('not implemented')
}
