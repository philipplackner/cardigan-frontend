import { foldText } from '@/core/utils/foldCase'
import type {
  BoardCard,
  BoardColumn,
  BoardDetail,
  BoardFilter,
  CardLabel,
} from '../types'
import { sortLabels } from './sortLabels'

type FoldedFields = { title: string; description: string }

// Typing would otherwise fold every long description again after each letter.
const foldedFields = new WeakMap<BoardCard, FoldedFields>()

function foldedFieldsOf(card: BoardCard): FoldedFields {
  const cached = foldedFields.get(card)
  if (cached) return cached
  const fields = {
    title: foldText(card.title, 'singleLine'),
    description: foldText(card.description, 'multiLine'),
  }
  foldedFields.set(card, fields)
  return fields
}

const foldQuery = (filter: BoardFilter) => foldText(filter.text, 'singleLine')

function matches(
  card: BoardCard,
  boardKey: string,
  query: string,
  labelIds: readonly string[],
): boolean {
  if (
    labelIds.length > 0 &&
    !card.labels.some((label) => labelIds.includes(label.id))
  ) {
    return false
  }
  if (query === '') return true
  const { title, description } = foldedFieldsOf(card)
  const displayId = foldText(`${boardKey}-${card.number}`, 'singleLine')
  return [title, description, displayId].some((field) => field.includes(query))
}

/** True when the filter narrows the cards. A blank text counts as none. */
export function isFilterActive(filter: BoardFilter): boolean {
  return filter.labelIds.length > 0 || foldQuery(filter) !== ''
}

/** True when the card matches the text and has at least one of the selected labels. */
export function cardMatches(
  card: BoardCard,
  boardKey: string,
  filter: BoardFilter,
): boolean {
  return matches(card, boardKey, foldQuery(filter), filter.labelIds)
}

/** All columns with only their matching cards. Returns `board.columns` itself when the filter is inactive. */
export function filterColumns(
  board: BoardDetail,
  filter: BoardFilter,
): readonly BoardColumn[] {
  if (!isFilterActive(filter)) return board.columns
  const query = foldQuery(filter)
  return board.columns.map((column) => ({
    ...column,
    cards: column.cards.filter((card) =>
      matches(card, board.key, query, filter.labelIds),
    ),
  }))
}

/** Drops label IDs that aren't in `labels`. Returns the same object when nothing changes. */
export function dropGoneLabelIds(
  filter: BoardFilter,
  labels: readonly CardLabel[],
): BoardFilter {
  const known = new Set(labels.map((label) => label.id))
  const labelIds = filter.labelIds.filter((id) => known.has(id))
  return labelIds.length === filter.labelIds.length
    ? filter
    : { ...filter, labelIds }
}

/**
 * Selected labels with name and color, sorted with `sortLabels`. IDs known neither to `labels` nor to
 * a card are left out.
 */
export function selectedLabels(
  filter: BoardFilter,
  labels: readonly CardLabel[],
  board: BoardDetail,
): CardLabel[] {
  const onCards = board.columns
    .flatMap((column) => column.cards)
    .flatMap((card) => card.labels)
  // The list comes last, because it has the newest names.
  const known = new Map(
    [...onCards, ...labels].map((label) => [label.id, label]),
  )
  return sortLabels(
    filter.labelIds.flatMap((id) => {
      const label = known.get(id)
      return label ? [label] : []
    }),
  )
}
