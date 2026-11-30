import { describe, expect, it } from 'vitest'
import { checkLabelName, LABEL_NAME_MAX, labelNameErrorKey } from './labelName'

describe('checkLabelName', () => {
  // tests.md: web-labels-ui C09
  it.each([
    [0, 'EMPTY'],
    [1, null],
    [30, null],
    [31, 'TOO_LONG'],
  ] as const)('gives %i letters the error %s', (length, error) => {
    expect(checkLabelName('a'.repeat(length)).error).toBe(error)
  })

  // tests.md: web-labels-ui C09
  it('allows at most 30 code points', () => {
    expect(LABEL_NAME_MAX).toBe(30)
  })

  // tests.md: web-labels-ui C10
  it('counts code points, not UTF-16 units or graphemes', () => {
    expect(checkLabelName('👍'.repeat(30)).error).toBeNull()
    expect(checkLabelName('a' + '👨‍👩‍👧'.repeat(6)).error).toBe('TOO_LONG')
  })

  // tests.md: web-labels-ui C11
  it('normalizes before checking', () => {
    expect(checkLabelName('é'.repeat(30))).toEqual({
      value: 'é'.repeat(30),
      error: null,
    })
    expect(checkLabelName('　bug\u0085')).toEqual({
      value: 'bug',
      error: null,
    })
  })

  // tests.md: web-labels-ui C12
  it.each(['bug\tfix', 'bug\nfix', 'bug\r\nfix', 'a\u0000b', 'a\uD83Db'])(
    'rejects the control character or lone surrogate inside %j',
    (value) => {
      expect(checkLabelName(value).error).toBe('INVALID_CHARACTER')
    },
  )

  // tests.md: web-labels-ui C12
  it('trims tabs and line breaks at the edges', () => {
    expect(checkLabelName('\tbug\n')).toEqual({ value: 'bug', error: null })
  })
})

describe('labelNameErrorKey', () => {
  // tests.md: web-labels-ui C13
  it('gives a local error and its server code the same key, and each error its own key', () => {
    const empty = checkLabelName('').error!
    const tooLong = checkLabelName('a'.repeat(31)).error!
    const control = checkLabelName('a\tb').error!

    expect(labelNameErrorKey(empty)).toBe(labelNameErrorKey('REQUIRED'))
    expect(labelNameErrorKey(tooLong)).toBe(labelNameErrorKey('TOO_LONG'))
    expect(labelNameErrorKey(control)).toBe(
      labelNameErrorKey('INVALID_CHARACTER'),
    )
    expect(
      new Set([
        labelNameErrorKey('REQUIRED'),
        labelNameErrorKey('TOO_LONG'),
        labelNameErrorKey('INVALID_CHARACTER'),
      ]).size,
    ).toBe(3)
  })

  // tests.md: web-labels-ui C15
  it.each(['NEW_CODE', '', 'too_long', '__proto__', 'toString'])(
    'maps the unknown code %j to the control-character key',
    (code) => {
      expect(labelNameErrorKey(code)).toBe(
        labelNameErrorKey('INVALID_CHARACTER'),
      )
    },
  )
})
