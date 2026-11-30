/** Full Unicode case folding (C + F mappings), as shared `domain-label` defines it. */
export function foldCase(_value: string): string {
  throw new Error('not implemented')
}

/** Orders by the code points of the folded names, ascending, locale-independent. */
export function compareFoldedNames(_a: string, _b: string): number {
  throw new Error('not implemented')
}
