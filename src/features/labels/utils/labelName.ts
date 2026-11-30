import type { TextCheck, TextError } from '@/core/utils/text'

export const LABEL_NAME_MAX = 30

/** `common` translation keys for a label name error. `nameErrors.tooLong` takes the limit as `n`. */
export type LabelNameErrorKey =
  'nameErrors.required' | 'nameErrors.tooLong' | 'nameErrors.invalidCharacter'

/** `checkText` with the single-line rule and max 30. */
export function checkLabelName(_value: string): TextCheck {
  throw new Error('not implemented')
}

/** i18n key for a name error, shared by local checks and server codes; unknown codes map to the control-character message. */
export function labelNameErrorKey(
  _error: TextError | string,
): LabelNameErrorKey {
  throw new Error('not implemented')
}
