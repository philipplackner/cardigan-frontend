/** The card's display ID per shared `domain-card`, for example "CRD-109". */
export function displayId(boardKey: string, number: number): string {
  return `${boardKey}-${number}`
}
