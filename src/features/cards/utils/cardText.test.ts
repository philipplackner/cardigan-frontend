import { describe, expect, it } from 'vitest'
import { CARD_DESCRIPTION_MAX, checkCardDescription } from './cardText'

describe('checkCardDescription', () => {
  // tests.md: web-card-detail-ui C16
  it('allows an empty or whitespace-only description', () => {
    expect(checkCardDescription('').error).toBeNull()
    expect(checkCardDescription(' \n ').error).toBeNull()
  })

  // tests.md: web-card-detail-ui C16
  it('allows 10,000 characters and rejects one more', () => {
    expect(CARD_DESCRIPTION_MAX).toBe(10000)
    expect(checkCardDescription('a'.repeat(10000)).error).toBeNull()
    expect(checkCardDescription('a'.repeat(10001)).error).toBe('TOO_LONG')
  })

  // tests.md: web-card-detail-ui C16
  it('allows line breaks and tabs but rejects other control characters', () => {
    expect(checkCardDescription('One\n\nTwo\tthree\r\nfour').error).toBeNull()
    expect(checkCardDescription('a\u0000b').error).toBe('INVALID_CHARACTER')
  })
})
