import { checkText, type TextCheck, type TextError } from '@/core/utils/text'

export const LABEL_NAME_MAX = 30

/** `common` translation keys for a label name error. `nameErrors.tooLong` takes the limit as `n`. */
export type LabelNameErrorKey =
  'nameErrors.required' | 'nameErrors.tooLong' | 'nameErrors.invalidCharacter'

/** `checkText` with the single-line rule and max 30. */
export function checkLabelName(value: string): TextCheck {
  return checkText(value, { kind: 'singleLine', max: LABEL_NAME_MAX })
}

/**
 * i18n key for a name error, shared by local checks and server codes; unknown codes map to the
 * control-character message.
 */
export function labelNameErrorKey(
  error: TextError | string,
): LabelNameErrorKey {
  switch (error) {
    case 'EMPTY':
    case 'REQUIRED':
      return 'nameErrors.required'
    case 'TOO_LONG':
      return 'nameErrors.tooLong'
    default:
      return 'nameErrors.invalidCharacter'
  }
}
