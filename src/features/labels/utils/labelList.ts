import { compareFoldedNames, foldCase } from '@/core/utils/foldCase'
import { normalizeText } from '@/core/utils/text'
import type { Label } from '../types'

const folded = (value: string) => foldCase(normalizeText(value, 'singleLine'))

/** Copy of `labels` sorted by `compareFoldedNames`. */
export function sortLabelsByName<T extends { name: string }>(
  labels: readonly T[],
): T[] {
  return [...labels].sort((a, b) => compareFoldedNames(a.name, b.name))
}

/** The loaded label whose folded name equals the folded `name`, ignoring `exceptId`. */
export function findNameClash(
  labels: readonly Label[],
  name: string,
  exceptId?: string,
): Label | undefined {
  const target = foldCase(name)
  return labels.find(
    (label) => label.id !== exceptId && foldCase(label.name) === target,
  )
}

/**
 * Labels whose folded name contains the folded query; both go through `normalizeText(…, 'singleLine')` first
 * (trims, NFC). A blank query returns all, in order.
 */
export function filterLabels(labels: readonly Label[], query: string): Label[] {
  const needle = folded(query)
  if (needle === '') return [...labels]
  return labels.filter((label) => folded(label.name).includes(needle))
}

/** `selected` without labels whose ID is not in `loaded`, keeping order and object identity. */
export function dropGoneLabels(
  selected: readonly Label[],
  loaded: readonly Label[],
): Label[] {
  const loadedIds = new Set(loaded.map((label) => label.id))
  return selected.filter((label) => loadedIds.has(label.id))
}
