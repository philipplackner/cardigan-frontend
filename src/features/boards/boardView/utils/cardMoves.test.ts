import { describe, expect, it } from 'vitest'
import type { BoardCard, BoardColumn, BoardDetail, MovedCard } from '../types'
import {
  applyCardMove,
  applyMovedCards,
  planCardMove,
  positionOfMove,
  replayCardMoves,
  type CardAnchor,
  type CardMove,
} from './cardMoves'

const card = (id: string, position: number): BoardCard => ({
  id,
  number: id.charCodeAt(0),
  title: `Card ${id}`,
  description: `About ${id}`,
  position,
  labels: [],
})

function boardOf(columns: Record<string, string[]>): BoardDetail {
  return {
    id: 'board',
    name: 'Board',
    key: 'BRD',
    columns: Object.entries(columns).map(([name, ids], position) => ({
      id: name,
      name: `Column ${name}`,
      position,
      cards: ids.map(card),
    })),
  }
}

const cardIds = (board: BoardDetail, columnId: string) =>
  board.columns
    .find((column) => column.id === columnId)
    ?.cards.map((entry) => entry.id)

const cardPositions = (board: BoardDetail, columnId: string) =>
  board.columns
    .find((column) => column.id === columnId)
    ?.cards.map((entry) => entry.position)

const onlyCards = (board: BoardDetail, visible: string[]): BoardColumn[] =>
  board.columns.map((column) => ({
    ...column,
    cards: column.cards.filter((entry) => visible.includes(entry.id)),
  }))

const move = (
  cardId: string,
  columnId: string,
  anchor: CardAnchor,
  index = 0,
): CardMove => ({
  cardId,
  displayId: `BRD-${cardId.charCodeAt(0)}`,
  columnId,
  anchor,
  index,
  fromColumnName: 'Column todo',
})

const after = (cardId: string): CardAnchor => ({ kind: 'after', cardId })
const before = (cardId: string): CardAnchor => ({ kind: 'before', cardId })
const end: CardAnchor = { kind: 'end' }

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze)
    Object.freeze(value)
  }
  return value
}

// A response with the cards of the given columns, in the order they are listed
const response = (columns: Record<string, string[]>): MovedCard[] =>
  Object.entries(columns).flatMap(([columnId, ids]) =>
    ids.map((id, position) => ({ ...card(id, position), columnId })),
  )

describe('planCardMove', () => {
  // tests.md: web-card-dnd-and-filter C01
  it.each<[string, string[], string[], number, CardAnchor, number, string[]]>([
    [
      'after the visible card above, before the hidden ones',
      ['A', 'B', 'C', 'D'],
      ['A', 'D'],
      1,
      after('A'),
      1,
      ['A', 'X', 'B', 'C', 'D'],
    ],
    [
      'before the visible card below when none is above',
      ['A', 'B', 'C'],
      ['B'],
      0,
      before('B'),
      1,
      ['A', 'X', 'B', 'C'],
    ],
    [
      'at the end when no card is visible',
      ['A', 'B'],
      [],
      0,
      end,
      2,
      ['A', 'B', 'X'],
    ],
    ['at the end of an empty column', [], [], 0, end, 0, ['X']],
    [
      'after the card above when all are visible',
      ['A', 'B'],
      ['A', 'B'],
      1,
      after('A'),
      1,
      ['A', 'X', 'B'],
    ],
  ])('lands %s', (_, cards, visible, index, anchor, fullIndex, order) => {
    const board = boardOf({ one: ['X', 'Y'], two: cards })
    const plan = planCardMove(board, onlyCards(board, ['X', 'Y', ...visible]), {
      cardId: 'X',
      columnId: 'two',
      index,
    })

    expect(plan).toEqual({
      cardId: 'X',
      displayId: 'BRD-88',
      columnId: 'two',
      anchor,
      index: fullIndex,
      fromColumnName: 'Column one',
    })
    expect(cardIds(applyCardMove(board, plan!), 'two')).toEqual(order)
  })

  // tests.md: web-card-dnd-and-filter C02
  it.each([
    ['the old visible place', { cardId: 'C', columnId: 'one', index: 1 }],
    ['an unknown card', { cardId: 'Z', columnId: 'one', index: 0 }],
    ['an unknown column', { cardId: 'C', columnId: 'gone', index: 0 }],
  ])('plans nothing for %s', (_, drop) => {
    const board = boardOf({ one: ['A', 'B', 'C'] })

    expect(planCardMove(board, onlyCards(board, ['A', 'C']), drop)).toBeNull()
  })

  // tests.md: web-card-dnd-and-filter C02
  it('plans a drop above the only other visible card', () => {
    const board = boardOf({ one: ['A', 'B', 'C'] })

    expect(
      planCardMove(board, onlyCards(board, ['A', 'C']), {
        cardId: 'C',
        columnId: 'one',
        index: 0,
      }),
    ).toMatchObject({ cardId: 'C', columnId: 'one', anchor: before('A') })
  })
})

describe('positionOfMove', () => {
  // tests.md: web-card-dnd-and-filter C03
  it.each<[string, Record<string, string[]>]>([
    ['first in the column', { two: ['X', 'A', 'B'] }],
    ['in the middle of the column', { two: ['A', 'X', 'B'] }],
    ['last in the column', { two: ['A', 'B', 'X'] }],
    ['in another column', { one: ['X'], two: ['A', 'B'] }],
  ])('gives the final index for a card that is %s', (_, columns) => {
    const board = boardOf(columns)
    const positions = [after('A'), after('B'), before('A'), end].map((anchor) =>
      positionOfMove(board, move('X', 'two', anchor)),
    )

    expect(positions).toEqual([1, 2, 0, 2])
  })

  // tests.md: web-card-dnd-and-filter C04
  it.each([
    ['doesn’t exist', after('gone')],
    ['is in another column', after('Y')],
    ['below doesn’t exist', before('gone')],
    ['below is in another column', before('Y')],
  ])('limits the index of the drop when the anchor card %s', (_, anchor) => {
    const board = boardOf({ one: ['X', 'Y'], two: ['A', 'B'], empty: [] })
    const positionFor = (columnId: string, index: number) =>
      positionOfMove(board, move('X', columnId, anchor, index))

    expect([0, 1, 2, 5].map((index) => positionFor('two', index))).toEqual([
      0, 1, 2, 2,
    ])
    expect(positionFor('empty', 3)).toBe(0)
  })

  // tests.md: web-card-dnd-and-filter C04
  it('has no position for a missing card or column', () => {
    const board = boardOf({ one: ['X'], two: ['A', 'B'] })

    expect(positionOfMove(board, move('gone', 'two', after('A')))).toBeNull()
    expect(positionOfMove(board, move('X', 'gone', end))).toBeNull()
  })
})

describe('applyCardMove', () => {
  const frozenBoard = () =>
    deepFreeze(boardOf({ one: ['A', 'X', 'B'], two: ['C', 'D'], three: ['E'] }))

  // tests.md: web-card-dnd-and-filter C05
  it('keeps positions dense in both columns and leaves the input as it was', () => {
    const board = frozenBoard()
    const moved = applyCardMove(board, move('X', 'two', after('C'), 1))

    expect(cardIds(moved, 'one')).toEqual(['A', 'B'])
    expect(cardPositions(moved, 'one')).toEqual([0, 1])
    expect(cardIds(moved, 'two')).toEqual(['C', 'X', 'D'])
    expect(cardPositions(moved, 'two')).toEqual([0, 1, 2])
    expect(moved.columns[2]).toEqual(board.columns[2])
    expect(board).toEqual(
      boardOf({ one: ['A', 'X', 'B'], two: ['C', 'D'], three: ['E'] }),
    )
  })

  // tests.md: web-card-dnd-and-filter C05
  it('returns the same board for a missing card or column', () => {
    const board = frozenBoard()

    expect(applyCardMove(board, move('gone', 'two', end))).toBe(board)
    expect(applyCardMove(board, move('X', 'gone', end))).toBe(board)
  })
})

describe('replayCardMoves', () => {
  const start = () => boardOf({ todo: ['A', 'B'], review: ['C', 'D'] })
  const moves = [
    move('A', 'review', after('C'), 1),
    move('B', 'review', after('A'), 2),
  ]

  // tests.md: web-card-dnd-and-filter C06
  it('returns the same board without moves', () => {
    const board = start()

    expect(replayCardMoves(board, [])).toBe(board)
  })

  // tests.md: web-card-dnd-and-filter C06
  it('applies the moves in order, and again without a change', () => {
    const once = replayCardMoves(start(), moves)
    const twice = replayCardMoves(once, moves)

    expect(cardIds(once, 'review')).toEqual(['C', 'A', 'B', 'D'])
    expect(cardIds(once, 'todo')).toEqual([])
    expect(cardIds(twice, 'review')).toEqual(['C', 'A', 'B', 'D'])
  })

  // tests.md: web-card-dnd-and-filter C06
  it('keeps cards next to their anchors on a changed board', () => {
    const changed = boardOf({ todo: ['A', 'B'], review: ['E', 'C', 'D'] })

    expect(cardIds(replayCardMoves(changed, moves), 'review')).toEqual([
      'E',
      'C',
      'A',
      'B',
      'D',
    ])
  })
})

describe('applyMovedCards', () => {
  // tests.md: web-card-dnd-and-filter C07
  it('sorts both columns of a shuffled response by position', () => {
    const board = boardOf({ todo: ['A', 'B', 'F'], review: ['C'], done: ['D'] })
    const cards = response({ todo: ['B', 'F'], review: ['C', 'A'] }).reverse()

    const result = applyMovedCards(
      board,
      move('A', 'review', after('C'), 1),
      cards,
    )

    expect(cardIds(result.board, 'todo')).toEqual(['B', 'F'])
    expect(cardIds(result.board, 'review')).toEqual(['C', 'A'])
    expect(result.board.columns[2]).toEqual(board.columns[2])
    expect(result.isStale).toBe(false)
  })

  // tests.md: web-card-dnd-and-filter C07
  it('changes only the one column of a move within it', () => {
    const board = boardOf({ todo: ['A', 'B'], review: ['C'], done: ['D'] })

    const result = applyMovedCards(
      board,
      move('A', 'todo', after('B'), 1),
      response({ todo: ['B', 'A'] }),
    )

    expect(cardIds(result.board, 'todo')).toEqual(['B', 'A'])
    expect(result.board.columns.slice(1)).toEqual(board.columns.slice(1))
    expect(result.isStale).toBe(false)
  })

  // tests.md: web-card-dnd-and-filter C07
  it('shows a card only in the column that the response names', () => {
    const board = boardOf({ todo: ['A', 'B'], review: ['C'], done: ['D', 'E'] })

    const result = applyMovedCards(
      board,
      move('A', 'review', after('C'), 1),
      response({ todo: ['B'], review: ['C', 'A', 'D'] }),
    )

    expect(cardIds(result.board, 'review')).toEqual(['C', 'A', 'D'])
    expect(cardIds(result.board, 'done')).toEqual(['E'])
  })

  // tests.md: web-card-dnd-and-filter C08
  it.each<[string, Record<string, string[]>, boolean]>([
    ['the expected cards', { todo: ['B'], review: ['C', 'A'] }, false],
    ['another order', { todo: ['B'], review: ['A', 'C'] }, false],
    ['an extra card', { todo: ['B'], review: ['C', 'A', 'D'] }, true],
    ['a missing card', { todo: ['B'], review: ['A'] }, true],
    [
      'an unknown column',
      { todo: ['B'], review: ['C', 'A'], gone: ['D'] },
      true,
    ],
    ['no cards of the source column', { review: ['C', 'A'] }, true],
  ])('says for a response with %s if the board is stale', (_, cards, stale) => {
    const board = boardOf({ todo: ['A', 'B'], review: ['C'] })

    const result = applyMovedCards(
      board,
      move('A', 'review', after('C'), 1),
      response(cards),
    )

    expect(result.isStale).toBe(stale)
  })

  // tests.md: web-card-dnd-and-filter C08
  it('expects no cards of a source column that became empty', () => {
    const board = boardOf({ todo: ['A'], review: ['C'] })

    const result = applyMovedCards(
      board,
      move('A', 'review', after('C'), 1),
      response({ review: ['C', 'A'] }),
    )

    expect(result.isStale).toBe(false)
    expect(cardIds(result.board, 'todo')).toEqual([])
  })
})
