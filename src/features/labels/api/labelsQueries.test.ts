import { describe, expect, it } from 'vitest'
import { LabelsError } from '../types'
import { labelsErrorOf } from './labelsQueries'

describe('labelsErrorOf', () => {
  // tests.md: web-labels-ui C22
  it('reads the kind of a LabelsError', () => {
    expect(labelsErrorOf(new LabelsError({ kind: 'notFound' }))).toEqual({
      kind: 'notFound',
    })
  })

  // tests.md: web-labels-ui C22
  it.each<[string, unknown]>([
    ['an Error', new Error('x')],
    ['a string', 'x'],
    ['undefined', undefined],
    [
      'a plain object shaped like a LabelsError',
      { error: { kind: 'notFound' } },
    ],
  ])('counts %s as other', (_, error) => {
    expect(labelsErrorOf(error)).toEqual({ kind: 'other' })
  })
})
