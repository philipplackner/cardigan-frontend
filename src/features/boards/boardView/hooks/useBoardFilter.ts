import type { BoardFilter, BoardLabelList } from '../types'

export type BoardFilterAction =
  | { type: 'searchChange'; text: string }
  /** The X in the search field. */
  | { type: 'searchClear' }
  /** The search button in the phone app bar. */
  | { type: 'searchToggle' }
  | { type: 'labelToggle'; labelId: string }
  | { type: 'labelsClear' }
  /** "Clear filters" */
  | { type: 'filterClear' }

/** The filter and the labels as the host of the board view passes them. */
export type BoardFilterParams = {
  filter: BoardFilter
  onFilterChange: (filter: BoardFilter) => void
  labelList: BoardLabelList
}

/**
 * Keeps its own copy of the host's filter, so the search field never waits for the host. Reports
 * every change at once and ignores reported values that the host hands back late.
 */
export function useBoardFilter(_params: BoardFilterParams): {
  filter: BoardFilter
  isSearchOpen: boolean
  onAction: (action: BoardFilterAction) => void
} {
  throw new Error('not implemented')
}
