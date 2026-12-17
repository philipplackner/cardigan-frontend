import { describe, expect, it } from 'vitest'
import type { BoardColumn } from '../types'
import { isRearranged, moveOffsets, type BoardPlaces } from './boardMotion'

const column = (id: string, cardIds: string[]): BoardColumn => ({
  id,
  name: id,
  position: 0,
  cards: cardIds.map((cardId, position) => ({
    id: cardId,
    number: position,
    title: cardId,
    description: '',
    position,
    labels: [],
  })),
})

// tests.md: web-card-dnd-and-filter 14
describe('isRearranged', () => {
  const before = [column('P', ['A', 'B']), column('Q', ['C']), column('R', [])]

  it.each([
    ['another order', [['A', 'B'].reverse(), ['C'], []], true],
    ['another column', [['A'], ['C', 'B'], []], true],
    ['an empty column that gets a card', [['A', 'B'], [], ['C']], true],
    ['the same order', [['A', 'B'], ['C'], []], false],
    ['an added card', [['B', 'A', 'D'], ['C'], []], false],
    ['a removed card', [['B'], ['C'], []], false],
    ['a replaced card', [['B', 'A'], ['D'], []], false],
  ])('for %s', (_, [p, q, r], expected) => {
    const after = [column('P', p!), column('Q', q!), column('R', r!)]

    expect(isRearranged(before, after)).toBe(expected)
  })

  it('for moved columns, but not for an added or removed one', () => {
    const [p, q, r] = before as [BoardColumn, BoardColumn, BoardColumn]

    expect(isRearranged(before, [q, p, r])).toBe(true)
    expect(isRearranged(before, [q, p])).toBe(false)
    expect(isRearranged(before, [q, p, r, column('S', [])])).toBe(false)
  })
})

// tests.md: web-card-dnd-and-filter 14
describe('moveOffsets', () => {
  const places = (
    columns: Record<string, [number, number]>,
    items: Record<string, [string, number, number]>,
  ): BoardPlaces => ({
    columns: new Map(
      Object.entries(columns).map(([id, [left, top]]) => [id, { left, top }]),
    ),
    items: new Map(
      Object.entries(items).map(([id, [columnId, left, top]]) => [
        id,
        { columnId, left, top },
      ]),
    ),
  })

  it('lead from the new place back to the old one', () => {
    const before = places(
      { P: [0, 0], Q: [300, 0] },
      { A: ['P', 0, 50], B: ['P', 0, 150], C: ['Q', 300, 50] },
    )
    const after = places(
      { P: [0, 0], Q: [300, 0] },
      { A: ['Q', 300, 150], B: ['P', 0, 50], C: ['Q', 300, 50] },
    )

    const offsets = moveOffsets(before, after)

    expect([...offsets.columns]).toEqual([])
    expect([...offsets.items]).toEqual([
      ['A', { x: -300, y: -100 }],
      ['B', { x: 0, y: 100 }],
    ])
  })

  it('of a card are relative to its moved column', () => {
    const before = places(
      { P: [0, 0], Q: [300, 0] },
      { A: ['P', 0, 50], B: ['P', 0, 150] },
    )
    const after = places(
      { P: [300, 0], Q: [0, 0] },
      { A: ['P', 300, 50], B: ['Q', 0, 50] },
    )

    const offsets = moveOffsets(before, after)

    expect([...offsets.columns]).toEqual([
      ['P', { x: -300, y: 0 }],
      ['Q', { x: 300, y: 0 }],
    ])
    expect([...offsets.items]).toEqual([['B', { x: -300, y: 100 }]])
  })

  it('leave out new, gone and barely moved items', () => {
    const before = places({ P: [0, 0] }, { A: ['P', 0, 50], B: ['P', 0, 150] })
    const after = places(
      { P: [0, 0], Q: [300, 0] },
      { A: ['P', 0.3, 50], C: ['Q', 300, 50] },
    )

    const offsets = moveOffsets(before, after)

    expect(offsets.columns.size + offsets.items.size).toBe(0)
  })
})
