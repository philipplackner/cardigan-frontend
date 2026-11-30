import { describe, expect, it } from 'vitest'
import { compareFoldedNames, foldCase } from './foldCase'

describe('foldCase', () => {
  // tests.md: web-labels-ui C01
  it.each([
    ['Straße', 'strasse'],
    ['ΣΑΣ', 'σασ'],
    ['ς', 'σ'],
    ['ﬁ', 'fi'],
    ['İ', 'i̇'],
  ])('folds %j to %j with the full mappings', (value, folded) => {
    expect(foldCase(value)).toBe(folded)
  })

  // tests.md: web-labels-ui C02
  it('folds without a locale, so I becomes i and never dotless ı', () => {
    expect(foldCase('I')).toBe('i')
    expect(foldCase('BUG')).toBe('bug')
  })

  // tests.md: web-labels-ui C03
  it('leaves already folded and caseless text unchanged', () => {
    expect(foldCase('看板 👍 a_1')).toBe('看板 👍 a_1')
    expect(foldCase('')).toBe('')
  })
})

describe('compareFoldedNames', () => {
  // tests.md: web-labels-ui C04
  it('orders by folded name, locale-independent', () => {
    expect(['frontend', 'Bug', 'api'].sort(compareFoldedNames)).toEqual([
      'api',
      'Bug',
      'frontend',
    ])
    expect(['Zebra', 'Äpfel', 'apple'].sort(compareFoldedNames)).toEqual([
      'apple',
      'Zebra',
      'Äpfel',
    ])
    expect(compareFoldedNames('a', 'ab')).toBeLessThan(0)
    expect(compareFoldedNames('Straße', 'STRASSE')).toBe(0)
  })

  // tests.md: web-labels-ui C05
  it('compares code points, not UTF-16 units', () => {
    expect(compareFoldedNames('\u{1D538}', '～')).toBeGreaterThan(0)
    expect(compareFoldedNames('～', '\u{1D538}')).toBeLessThan(0)
  })

  // tests.md: web-labels-ui C06
  it('puts the longer name after a folded prefix', () => {
    expect(compareFoldedNames('STRASSEN', 'straße')).toBeGreaterThan(0)
  })
})
