import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useHasCompactFilter } from '@/core/ui'
import {
  EMPTY_BOARD_FILTER,
  type BoardFilter,
  type BoardLabelList,
} from '../types'
import { dropGoneLabelIds } from '../utils/filterBoard'

export type BoardFilterAction =
  | { type: 'searchChange'; text: string }
  /** The X in the search field. */
  | { type: 'searchClear' }
  /** The search button of the compact controls. */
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

type FilterState = {
  filter: BoardFilter
  /** The host's filter as of the last render. */
  given: BoardFilter
  /** Reported filters that the host hasn't handed back yet, oldest first. */
  reported: readonly BoardFilter[]
  /** Counts only while the text is empty. A text always shows the field. */
  isEmptySearchOpen: boolean
}

function isSameFilter(a: BoardFilter, b: BoardFilter) {
  const ids = new Set(a.labelIds)
  return (
    a.text === b.text &&
    ids.size === new Set(b.labelIds).size &&
    b.labelIds.every((id) => ids.has(id))
  )
}

function withFilter(
  state: FilterState,
  filter: BoardFilter,
  isCompact: boolean,
): FilterState {
  const isTextEmptied = state.filter.text !== '' && filter.text === ''
  return {
    ...state,
    filter,
    isEmptySearchOpen: isTextEmptied ? isCompact : state.isEmptySearchOpen,
  }
}

function withGivenFilter(
  previous: FilterState,
  given: BoardFilter,
  isCompact: boolean,
): FilterState {
  const state = { ...previous, given }
  const newest = state.reported.at(-1)
  if (newest && isSameFilter(given, newest)) return { ...state, reported: [] }
  const echo = state.reported.findIndex((filter) => isSameFilter(given, filter))
  if (echo !== -1) {
    return { ...state, reported: state.reported.slice(echo + 1) }
  }
  if (isSameFilter(given, previous.given)) return state
  return withFilter({ ...state, reported: [] }, given, isCompact)
}

/**
 * Keeps its own copy of the host's filter, so the search field never waits for the host. Reports
 * every change at once and ignores reported values that the host hands back late.
 */
export function useBoardFilter({
  filter: given,
  onFilterChange,
  labelList,
}: BoardFilterParams): {
  filter: BoardFilter
  isSearchOpen: boolean
  onAction: (action: BoardFilterAction) => void
} {
  const isCompact = useHasCompactFilter()
  const [state, setState] = useState<FilterState>({
    filter: given,
    given,
    reported: [],
    isEmptySearchOpen: false,
  })
  if (given !== state.given) setState(withGivenFilter(state, given, isCompact))

  const filter =
    labelList.status === 'ready' && labelList.isConfirmed
      ? dropGoneLabelIds(state.filter, labelList.labels)
      : state.filter
  const isSearchOpen = filter.text !== '' || state.isEmptySearchOpen

  const change = (next: BoardFilter) => {
    if (isSameFilter(next, state.filter)) return
    setState((current) => ({
      ...withFilter(current, next, isCompact),
      reported: [...current.reported, next],
    }))
    onFilterChange(next)
  }

  const reducedFrom = useRef<BoardFilter | null>(null)
  const reportReduced = useEffectEvent(() => {
    if (reducedFrom.current === state.filter) return
    reducedFrom.current = state.filter
    change(filter)
  })
  const hasGoneLabels = filter !== state.filter
  useEffect(() => {
    if (hasGoneLabels) reportReduced()
  }, [hasGoneLabels])

  const toggleSearch = () => {
    change({ ...filter, text: '' })
    setState((current) => ({ ...current, isEmptySearchOpen: !isSearchOpen }))
  }

  const onAction = (action: BoardFilterAction) => {
    switch (action.type) {
      case 'searchChange':
        return change({ ...filter, text: action.text })
      case 'searchClear':
        return change({ ...filter, text: '' })
      case 'searchToggle':
        return toggleSearch()
      case 'labelToggle': {
        const { labelId } = action
        const isSelected = filter.labelIds.includes(labelId)
        return change({
          ...filter,
          labelIds: isSelected
            ? filter.labelIds.filter((id) => id !== labelId)
            : [...filter.labelIds, labelId],
        })
      }
      case 'labelsClear':
        return change({ ...filter, labelIds: [] })
      case 'filterClear':
        return change(EMPTY_BOARD_FILTER)
    }
  }
  return { filter, isSearchOpen, onAction }
}
