import type { ReactNode } from 'react'
import type { BoardLabelList } from '../types'

type LabelFilterProps = {
  labelList: BoardLabelList
  selectedIds: readonly string[]
  /** For the sheet's "Show n cards". All cards without a filter. */
  matchCount: number
  onToggle: (labelId: string) => void
  onClear: () => void
}

/**
 * The label filter button with its popover, or on phone the app bar icon with its sheet. Renders
 * nothing when the labels have loaded and there are none.
 */
export function LabelFilter(_props: LabelFilterProps): ReactNode {
  throw new Error('not implemented')
}
