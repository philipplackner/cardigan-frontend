import type { ReactNode } from 'react'

export type LabelsPageRootProps = {
  /** Leaves the page. The phone app bar's Back button calls it. */
  onBack: () => void
}

/** The Labels page: list, dialogs and their data. */
export function LabelsPageRoot(_props: LabelsPageRootProps): ReactNode {
  throw new Error('not implemented')
}
