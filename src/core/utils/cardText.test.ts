import { describe, expect, it } from 'vitest'
import { CARD_TITLE_MAX, checkCardTitle } from './cardText'

describe('checkCardTitle', () => {
  // tests.md: web-card-detail-ui C26
  it('keeps the limit of 200 and the single-line rule after the move to core', () => {
    expect(CARD_TITLE_MAX).toBe(200)
    expect(checkCardTitle('a'.repeat(200)).error).toBeNull()
    expect(checkCardTitle('a'.repeat(201)).error).toBe('TOO_LONG')
    expect(checkCardTitle('Fix\nlogin').error).toBe('INVALID_CHARACTER')
    expect(checkCardTitle('  ').error).toBe('EMPTY')
  })
})
