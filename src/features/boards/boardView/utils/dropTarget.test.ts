import { describe, expect, it } from 'vitest'
import type { BoardColumn } from '../types'
import {
  autoScrollSpeed,
  scrollableSides,
  targetAtPoint,
  targetForKey,
  targetOfCard,
  type ColumnBox,
  type DropTarget,
  type MoveKey,
} from './dropTarget'

const column = (id: string, cardIds: string[]): BoardColumn => ({
  id,
  name: `Column ${id}`,
  position: 0,
  cards: cardIds.map((cardId, index) => ({
    id: cardId,
    number: index + 1,
    title: `Card ${cardId}`,
    description: '',
    // Positions of the full column, so they differ from the visible index.
    position: index + 5,
    labels: [],
  })),
})

const box = (
  id: string,
  left: number,
  right: number,
  top: number,
  cards: ColumnBox['cards'] = [],
): ColumnBox => ({ id, left, right, top, cards })

describe('targetAtPoint', () => {
  const area = { left: 0, right: 300, top: 50, bottom: 900 }
  const columns = [
    box('one', 0, 300, 50, [
      { id: 'a', top: 100, bottom: 200 },
      { id: 'b', top: 210, bottom: 310 },
      { id: 'c', top: 320, bottom: 420 },
    ]),
  ]

  // tests.md: web-card-dnd-and-filter C12
  it.each([
    ['above the first card', 60, 0],
    ['just above the first middle', 149, 0],
    ['exactly on the first middle', 150, 1],
    ['just below the first middle', 151, 1],
    ['below the second middle', 261, 2],
    ['below the last middle', 371, 3],
    ['at the bottom of the board area', 900, 3],
  ])('lands %s at y = %i', (_, y, index) => {
    expect(targetAtPoint(columns, area, { x: 150, y }, 'other')).toEqual({
      columnId: 'one',
      index,
    })
  })

  // tests.md: web-card-dnd-and-filter C12
  it('doesn’t count the dragged card', () => {
    expect(targetAtPoint(columns, area, { x: 150, y: 371 }, 'b')).toEqual({
      columnId: 'one',
      index: 2,
    })
  })

  // tests.md: web-card-dnd-and-filter C13
  describe('with two columns side by side', () => {
    const wide = { left: 0, right: 616, top: 50, bottom: 900 }
    const two = [
      box('first', 0, 300, 50, [{ id: 'a', top: 100, bottom: 200 }]),
      box('second', 316, 616, 66),
    ]
    const columnAt = (x: number, y: number) =>
      targetAtPoint(two, wide, { x, y }, 'other')?.columnId ?? null

    it.each([
      [0, 'first'],
      [300, 'first'],
      [308, null],
      [316, 'second'],
    ])('finds the column at x = %i', (x, expected) => {
      expect(columnAt(x, 150)).toBe(expected)
    })

    it('lands at the start of the empty column', () => {
      expect(targetAtPoint(two, wide, { x: 316, y: 150 }, 'other')).toEqual({
        columnId: 'second',
        index: 0,
      })
    })

    it.each([
      [49, false, false],
      [50, true, false],
      [65, true, false],
      [66, true, true],
      [900, true, true],
      [901, false, false],
    ])('finds the column at y = %i', (y, isInFirst, isInSecond) => {
      expect(columnAt(150, y)).toBe(isInFirst ? 'first' : null)
      expect(targetAtPoint(two, wide, { x: 466, y }, 'other')).toEqual(
        isInSecond ? { columnId: 'second', index: 0 } : null,
      )
    })

    it('finds nothing without columns', () => {
      expect(targetAtPoint([], wide, { x: 150, y: 150 }, 'other')).toBeNull()
    })
  })

  // tests.md: web-card-dnd-and-filter C13
  it.each([
    [-10, 100, null],
    [50, 40, null],
    [50, 100, 'first'],
    [900, 100, 'second'],
    [950, 100, null],
  ])(
    'ignores the part of a scrolled column outside the board area at (%i, %i)',
    (x, y, expected) => {
      const visible = { left: 0, right: 900, top: 50, bottom: 900 }
      const scrolled = [
        box('first', -200, 100, -300),
        box('second', 800, 1100, 50),
      ]

      expect(
        targetAtPoint(scrolled, visible, { x, y }, 'other')?.columnId ?? null,
      ).toBe(expected)
    },
  )
})

describe('targetForKey', () => {
  const columns = [
    column('P', ['A', 'B', 'C', 'D']),
    column('Q', ['E']),
    column('R', []),
  ]
  const at = (columnId: string, index: number): DropTarget => ({
    columnId,
    index,
  })

  // tests.md: web-card-dnd-and-filter C14
  it.each<[MoveKey, DropTarget, DropTarget]>([
    ['ArrowUp', at('P', 0), at('P', 0)],
    ['ArrowDown', at('P', 0), at('P', 1)],
    ['ArrowUp', at('P', 2), at('P', 1)],
    ['ArrowDown', at('P', 2), at('P', 3)],
    ['ArrowUp', at('P', 3), at('P', 2)],
    ['ArrowDown', at('P', 3), at('P', 3)],
    ['ArrowLeft', at('P', 0), at('P', 0)],
    ['ArrowLeft', at('P', 2), at('P', 2)],
    ['ArrowRight', at('P', 2), at('Q', 1)],
    ['ArrowRight', at('P', 0), at('Q', 0)],
    ['ArrowRight', at('Q', 1), at('R', 0)],
    ['ArrowRight', at('R', 0), at('R', 0)],
    ['ArrowLeft', at('R', 0), at('Q', 0)],
  ])('%s moves %o to %o', (key, from, to) => {
    expect(targetForKey(columns, 'C', from, key)).toEqual(to)
  })
})

describe('targetOfCard', () => {
  const visible = [column('one', ['A']), column('two', ['B', 'D'])]

  // tests.md: web-card-dnd-and-filter C15
  it.each([
    ['the first card', 'A', { columnId: 'one', index: 0 }],
    ['a card after hidden ones', 'D', { columnId: 'two', index: 1 }],
    ['a card that isn’t visible', 'C', null],
  ])('gives the visible place of %s', (_, cardId, target) => {
    expect(targetOfCard(visible, cardId)).toEqual(target)
  })
})

describe('scrollableSides', () => {
  // tests.md: web-card-dnd-and-filter C16
  it.each([
    [0, 1240, { left: false, right: true }],
    [0.5, 1240, { left: false, right: true }],
    [1, 1240, { left: false, right: true }],
    [400, 1240, { left: true, right: true }],
    [849, 1240, { left: true, right: false }],
    [849.5, 1240, { left: true, right: false }],
    [850, 1240, { left: true, right: false }],
    [0, 390, { left: false, right: false }],
  ])('for left %d of a width of %d', (left, scrollWidth, sides) => {
    expect(scrollableSides({ left, clientWidth: 390, scrollWidth })).toEqual(
      sides,
    )
  })
})

describe('autoScrollSpeed', () => {
  const speed = (pointer: number) => autoScrollSpeed(pointer, 300, 1300) + 0

  // tests.md: web-card-dnd-and-filter C45
  it.each([500, 800, 1100])('stands still at %i', (pointer) => {
    expect(speed(pointer)).toBe(0)
  })

  // tests.md: web-card-dnd-and-filter C45
  it.each([
    [300, -12],
    [299, -12],
    [-5000, -12],
    [1300, 12],
    [1301, 12],
    [9000, 12],
  ])('runs at full speed at %i', (pointer, expected) => {
    expect(speed(pointer)).toBe(expected)
  })

  // tests.md: web-card-dnd-and-filter C45
  it('gets faster towards the start', () => {
    expect(speed(400)).toBeLessThan(0)
    expect(speed(400)).toBeGreaterThan(-12)
    expect(speed(350)).toBeLessThan(speed(400))
  })

  // tests.md: web-card-dnd-and-filter C45
  it('gets faster towards the end', () => {
    expect(speed(1200)).toBeGreaterThan(0)
    expect(speed(1200)).toBeLessThan(12)
    expect(speed(1250)).toBeGreaterThan(speed(1200))
  })
})
