import type { Label } from '../types'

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

export function useLabelPickerViewModel(
  _params: LabelPickerParams,
): LabelPickerViewModel {
  throw new Error('not implemented')
}
