import { checkText, type TextCheck } from '@/core/utils/text'

/** Shared `domain-card` › Card description: 0–10,000 code points. */
export const CARD_DESCRIPTION_MAX = 10_000

/**
 * Normalizes and checks a card description (multi-line). An empty or whitespace-only description
 * returns `error: null`. Send the returned `value`.
 */
export function checkCardDescription(value: string): TextCheck {
  const check = checkText(value, {
    kind: 'multiLine',
    max: CARD_DESCRIPTION_MAX,
  })
  return check.error === 'EMPTY' ? { ...check, error: null } : check
}
