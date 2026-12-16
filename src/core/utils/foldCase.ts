import { caseFold } from 'unicode-case-folding'
import { normalizeText, type TextKind } from './text'

/** Full Unicode case folding (C + F mappings), as shared `domain-label` defines it. */
export function foldCase(value: string): string {
  return caseFold(value)
}

/** Orders by the code points of the folded names, ascending, locale-independent. */
export function compareFoldedNames(a: string, b: string): number {
  const left = foldCase(a)
  const right = foldCase(b)
  let i = 0
  let j = 0
  while (i < left.length && j < right.length) {
    const leftPoint = left.codePointAt(i)!
    const rightPoint = right.codePointAt(j)!
    if (leftPoint !== rightPoint) return leftPoint < rightPoint ? -1 : 1
    i += leftPoint > 0xffff ? 2 : 1
    j += rightPoint > 0xffff ? 2 : 1
  }
  return Math.sign(left.length - i - (right.length - j))
}

/** The normalized and folded text, as `containsFolded` compares it. */
export function foldText(value: string, kind: TextKind): string {
  return foldCase(normalizeText(value, kind))
}

/**
 * True when `text` contains `query`, both normalized and ignoring case. `kind` says how to normalize
 * `text`; the query is always single-line. An empty query matches everything.
 */
export function containsFolded(
  text: string,
  query: string,
  kind: TextKind,
): boolean {
  return foldText(text, kind).includes(foldText(query, 'singleLine'))
}
