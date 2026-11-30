import { compareFoldedNames } from '@/core/utils/foldCase'
import type { CardLabel } from '../types'

/** A copy of `labels` sorted by case-folded name, per shared `domain-label`. */
export function sortCardLabels(labels: readonly CardLabel[]): CardLabel[] {
  return [...labels].sort((a, b) => compareFoldedNames(a.name, b.name))
}
