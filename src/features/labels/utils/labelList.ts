import type { Label } from '../types'

/** Copy of `labels` sorted by `compareFoldedNames`. */
export function sortLabelsByName<T extends { name: string }>(
  _labels: readonly T[],
): T[] {
  throw new Error('not implemented')
}

/** The loaded label whose folded name equals the folded `name`, ignoring `exceptId`. */
export function findNameClash(
  _labels: readonly Label[],
  _name: string,
  _exceptId?: string,
): Label | undefined {
  throw new Error('not implemented')
}

/** Labels whose folded name contains the folded query; both go through `normalizeText(…, 'singleLine')` first (trims, NFC). A blank query returns all, in order. */
export function filterLabels(
  _labels: readonly Label[],
  _query: string,
): Label[] {
  throw new Error('not implemented')
}

/** `selected` without labels whose ID is not in `loaded`, keeping order and object identity. */
export function dropGoneLabels(
  _selected: readonly Label[],
  _loaded: readonly Label[],
): Label[] {
  throw new Error('not implemented')
}
