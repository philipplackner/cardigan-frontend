import { useState } from 'react'
import { useLabels } from '../api/labelsQueries'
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
  const labels = useLabels()
  const [dialog, setDialog] = useState<LabelsPageDialog>({ kind: 'none' })

  const status: LabelsPageStatus = labels.data
    ? labels.data.length > 0
      ? 'ready'
      : 'empty'
    : labels.isError && !labels.isFetching
      ? 'error'
      : 'loading'

  const onAction = (action: LabelsPageAction) => {
    switch (action.type) {
      case 'retry':
        void labels.refetch()
        return
      case 'openNew':
        setDialog({ kind: 'new' })
        return
      case 'openEdit':
        setDialog({ kind: 'edit', label: action.label })
        return
      case 'openDelete':
        setDialog({ kind: 'delete', label: action.label })
        return
      case 'closeDialog':
        setDialog({ kind: 'none' })
    }
  }

  return {
    status,
    labels: status === 'ready' ? (labels.data ?? []) : [],
    dialog,
    onAction,
  }
}
