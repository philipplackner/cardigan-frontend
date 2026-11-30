import { describe, expect, it } from 'vitest'
import type { CardLabel } from '../types'
import { sortCardLabels } from './sortCardLabels'

const label = (name: string): CardLabel => ({
  id: `id-${name}`,
  name,
  color: 'blue',
})
const names = (labels: readonly CardLabel[]) => labels.map((each) => each.name)

describe('sortCardLabels', () => {
  // tests.md: web-card-detail-ui C08
  it.each([
    [
      ['frontend', 'Bug', 'api'],
      ['api', 'Bug', 'frontend'],
    ],
    [
      ['Éclair', 'zebra'],
      ['zebra', 'Éclair'],
    ],
    [
      ['😀', 'Ａ'],
      ['Ａ', '😀'],
    ],
    [
      ['st', 'ßa'],
      ['ßa', 'st'],
    ],
    [[], []],
    [['api'], ['api']],
  ])(
    'sorts %j by the code points of the case-folded names',
    (input, expected) => {
      expect(names(sortCardLabels(input.map(label)))).toEqual(expected)
    },
  )

  // tests.md: web-card-detail-ui C09
  it('returns a sorted copy and leaves a frozen input alone', () => {
    const input = Object.freeze([label('frontend'), label('api')])

    const sorted = sortCardLabels(input)

    expect(names(sorted)).toEqual(['api', 'frontend'])
    expect(names(input)).toEqual(['frontend', 'api'])
  })
})
