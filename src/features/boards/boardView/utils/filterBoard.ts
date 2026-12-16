import type {
  BoardCard,
  BoardColumn,
  BoardDetail,
  BoardFilter,
  CardLabel,
} from '../types'

/** True when the filter narrows the cards. A blank text counts as none. */
export function isFilterActive(_filter: BoardFilter): boolean {
  throw new Error('not implemented')
}

/** True when the card matches the text and has at least one of the selected labels. */
export function cardMatches(
  _card: BoardCard,
  _boardKey: string,
  _filter: BoardFilter,
): boolean {
  throw new Error('not implemented')
}

/** All columns with only their matching cards. Returns `board.columns` itself when the filter is inactive. */
export function filterColumns(
  _board: BoardDetail,
  _filter: BoardFilter,
): readonly BoardColumn[] {
  throw new Error('not implemented')
}

/** Drops label IDs that aren't in `labels`. Returns the same object when nothing changes. */
export function dropGoneLabelIds(
  _filter: BoardFilter,
  _labels: readonly CardLabel[],
): BoardFilter {
  throw new Error('not implemented')
}

/**
 * Selected labels with name and color, sorted with `sortLabels`. IDs known neither to `labels` nor to
 * a card are left out.
 */
export function selectedLabels(
  _filter: BoardFilter,
  _labels: readonly CardLabel[],
  _board: BoardDetail,
): CardLabel[] {
  throw new Error('not implemented')
}
