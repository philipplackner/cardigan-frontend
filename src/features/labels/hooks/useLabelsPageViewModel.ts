import type { Label } from '../types'

export type LabelsPageStatus = 'loading' | 'error' | 'empty' | 'ready'

export type LabelsPageDialog =
  | { kind: 'none' }
  | { kind: 'new' }
  | { kind: 'edit'; label: Label }
  | { kind: 'delete'; label: Label }

export type LabelsPageAction =
  | { type: 'retry' }
  | { type: 'openNew' }
  | { type: 'openEdit'; label: Label }
  | { type: 'openDelete'; label: Label }
  | { type: 'closeDialog' }

export type LabelsPageState = {
  status: LabelsPageStatus
  /** Empty unless `status` is `ready`. */
  labels: Label[]
  dialog: LabelsPageDialog
}

export type LabelsPageViewModel = LabelsPageState & {
  onAction: (action: LabelsPageAction) => void
}

export function useLabelsPageViewModel(): LabelsPageViewModel {
  throw new Error('not implemented')
}
