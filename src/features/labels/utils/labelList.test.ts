import { describe, expect, it } from 'vitest'
import type { Label } from '../types'
import {
  dropGoneLabels,
  filterLabels,
  findNameClash,
  sortLabelsByName,
} from './labelList'

const label = (name: string, id = name): Label => ({
  id,
  name,
  color: 'blue',
})
const names = (labels: readonly { name: string }[]) =>
  labels.map((each) => each.name)

describe('sortLabelsByName', () => {
  // tests.md: web-labels-ui C16
  it('returns a sorted copy with the same objects and leaves the input alone', () => {
    const b = { name: 'b', extra: 1 }
    const a = { name: 'a', extra: 2 }
    const given = Object.freeze([b, a])

    const sorted = sortLabelsByName(given)

    expect(sorted).not.toBe(given)
    expect(sorted).toHaveLength(2)
    expect(sorted[0]).toBe(a)
    expect(sorted[1]).toBe(b)
    expect(sorted[0]?.extra).toBe(2)
    expect(names(given)).toEqual(['b', 'a'])
  })

  // tests.md: web-labels-ui C17
  it('orders by folded code points and keeps the given order of fold-equal names', () => {
    expect(
      names(sortLabelsByName(['frontend', 'Bug', 'api'].map((n) => label(n)))),
    ).toEqual(['api', 'Bug', 'frontend'])
    expect(
      names(sortLabelsByName(['STRASSE', 'Straße'].map((n) => label(n)))),
    ).toEqual(['STRASSE', 'Straße'])
  })
})

describe('findNameClash', () => {
  const bug = label('Bug', 'b')
  const strasse = label('Straße', 's')
  const loaded = [bug, strasse]

  // tests.md: web-labels-ui C18
  it.each<[string, string, string | undefined, Label | undefined]>([
    ['a different case', 'bug', undefined, bug],
    ['full case folding', 'STRASSE', undefined, strasse],
    ['the edited label left out', 'bug', 'b', undefined],
    ['another label left out', 'bug', 's', bug],
    ['a name that only contains part of another', 'bu', undefined, undefined],
  ])('finds the clash for %s', (_, name, exceptId, expected) => {
    expect(findNameClash(loaded, name, exceptId)).toBe(expected)
  })

  // tests.md: web-labels-ui C18
  it('finds nothing in an empty list', () => {
    expect(findNameClash([], 'bug')).toBeUndefined()
  })
})

describe('filterLabels', () => {
  const loaded = ['api', 'Bug', 'debug', 'Straße', 'a.b'].map((n) => label(n))

  // tests.md: web-labels-ui C19
  it.each([
    ['BUG', ['Bug', 'debug']],
    ['SS', ['Straße']],
    ['.', ['a.b']],
    ['a.b', ['a.b']],
  ])('matches %j as a folded, literal contains', (query, expected) => {
    expect(names(filterLabels(loaded, query))).toEqual(expected)
  })

  // tests.md: web-labels-ui C19
  it('composes a decomposed query before folding', () => {
    const withCafe = [...loaded, label('Café')]

    expect(names(filterLabels(withCafe, 'café'))).toEqual(['Café'])
  })

  // tests.md: web-labels-ui C20
  it.each(['', '   ', '\t', '　'])(
    'returns every label in order for the blank query %j',
    (query) => {
      const given = Object.freeze([...loaded])

      expect(filterLabels(given, query)).toEqual([...loaded])
      expect(given).toEqual(loaded)
    },
  )

  // tests.md: web-labels-ui C20
  it('treats a zero-width space as text, not as blank', () => {
    expect(filterLabels(loaded, '​')).toEqual([])
  })
})

describe('dropGoneLabels', () => {
  const z: Label = { id: '1', name: 'zeta', color: 'red' }
  const a: Label = { id: '2', name: 'alpha', color: 'blue' }
  const old: Label = { id: '3', name: 'old', color: 'teal' }
  const loaded: Label[] = [
    { id: '1', name: 'omega', color: 'red' },
    { id: '2', name: 'alpha', color: 'blue' },
    { id: '9', name: 'old', color: 'teal' },
  ]

  // tests.md: web-labels-ui C21
  it('drops by ID and keeps the order and the selected objects', () => {
    const result = dropGoneLabels([z, a, old], loaded)

    expect(result).toHaveLength(2)
    expect(result[0]).toBe(z)
    expect(result[1]).toBe(a)
  })

  // tests.md: web-labels-ui C21
  it('drops everything when nothing is loaded and keeps an empty selection empty', () => {
    expect(dropGoneLabels([z, a, old], [])).toEqual([])
    expect(dropGoneLabels([], loaded)).toEqual([])
  })
})
