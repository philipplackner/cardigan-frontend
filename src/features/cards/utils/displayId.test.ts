import { describe, expect, it } from 'vitest'
import { displayId } from './displayId'

describe('displayId', () => {
  // tests.md: web-card-detail-ui C07
  it.each([
    ['CRD', 109, 'CRD-109'],
    ['CRD', 1, 'CRD-1'],
    ['CRD', 10000, 'CRD-10000'],
  ])(
    'joins %s and %i as %s without padding or grouping',
    (key, number, expected) => {
      expect(displayId(key, number)).toBe(expected)
    },
  )
})
