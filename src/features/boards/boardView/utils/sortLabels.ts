import { compareFoldedNames } from '@/core/utils/foldCase'
import type { CardLabel } from '../types'

/** Labels sorted by case-folded name, as shared `domain-card` › Card labels are a set sorted by name. */
export function sortLabels(labels: readonly CardLabel[]): CardLabel[] {
  return [...labels].sort((a, b) => compareFoldedNames(a.name, b.name))
}
