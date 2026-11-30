import type { ReactNode } from 'react'
import type {
  LabelsPageAction,
  LabelsPageState,
} from '../hooks/useLabelsPageViewModel'

export type LabelsPageScreenProps = {
  state: LabelsPageState
  onAction: (action: LabelsPageAction) => void
  onBack: () => void
}

/** The Labels page without its dialogs. A header on tablet and desktop, app bar content on phone. */
export function LabelsPageScreen(_props: LabelsPageScreenProps): ReactNode {
  throw new Error('not implemented')
}
