import { checkText, type TextCheck } from './text'

/** Shared `domain-card` › Card title: 1–200 code points. */
export const CARD_TITLE_MAX = 200

/** Normalizes and checks a card title. Send the returned `value`. */
export function checkCardTitle(value: string): TextCheck {
  return checkText(value, { kind: 'singleLine', max: CARD_TITLE_MAX })
}
