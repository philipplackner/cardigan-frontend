import { useQuery } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useState } from 'react'
import { useLabelsDataAccess } from '../api/LabelsDataAccessContext'
import { labelsQueryOptions } from '../api/labelsQueries'
import type { Label } from '../types'
import { dropGoneLabels, filterLabels } from '../utils/labelList'

export type LabelPickerStatus = 'loading' | 'error' | 'empty' | 'ready'

export type LabelPickerAction =
  | { type: 'changeQuery'; value: string }
  | { type: 'toggle'; label: Label }
  | { type: 'retry' }

export type LabelPickerOption = { label: Label; checked: boolean }

export type LabelPickerParams = {
  open: boolean
  labels: readonly Label[]
  onChange: (labels: Label[]) => void
}

export type LabelPickerViewModel = {
  /** `loading` and `error` only when nothing is cached. */
  status: LabelPickerStatus
  query: string
  /** Filtered by the query, in server order. */
  options: LabelPickerOption[]
  noMatch: boolean
  onAction: (action: LabelPickerAction) => void
}

export function useLabelPickerViewModel({
  open,
  labels,
  onChange,
}: LabelPickerParams): LabelPickerViewModel {
  // Never fetches on mount: the field loads nothing until the picker opens.
  const loaded = useQuery({
    ...labelsQueryOptions(useLabelsDataAccess()),
    enabled: false,
  })
  const [query, setQuery] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (!open) setQuery('')
  }

  const dropGone = useEffectEvent((data: Label[]) => {
    const kept = dropGoneLabels(labels, data)
    if (kept.length !== labels.length) onChange(kept)
  })

  const load = useEffectEvent(() => {
    void loaded.refetch().then((result) => {
      if (result.isSuccess) dropGone(result.data)
    })
  })

  useEffect(() => {
    if (open) load()
  }, [open, retryCount])

  const data = loaded.data
  const status: LabelPickerStatus = data
    ? data.length > 0
      ? 'ready'
      : 'empty'
    : loaded.isError && !loaded.isFetching
      ? 'error'
      : 'loading'

  const selectedIds = new Set(labels.map((label) => label.id))
  const options = filterLabels(data ?? [], query).map((label) => ({
    label,
    checked: selectedIds.has(label.id),
  }))

  const onAction = (action: LabelPickerAction) => {
    switch (action.type) {
      case 'changeQuery':
        setQuery(action.value)
        return
      case 'toggle': {
        const { id } = action.label
        onChange(
          selectedIds.has(id)
            ? labels.filter((label) => label.id !== id)
            : [...labels, action.label],
        )
        return
      }
      case 'retry':
        setRetryCount((count) => count + 1)
    }
  }

  return {
    status,
    query,
    options,
    noMatch: status === 'ready' && options.length === 0,
    onAction,
  }
}
