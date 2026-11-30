import { checkText } from '@/core/utils/text'

/** Shared `domain-column` › Column name: 1–30 code points. */
export const COLUMN_NAME_MAX = 30

/** Normalizes and checks a column name. Send the returned `value`. */
export function checkColumnName(value: string) {
  return checkText(value, { kind: 'singleLine', max: COLUMN_NAME_MAX })
}
