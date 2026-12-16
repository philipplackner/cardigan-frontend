import { expect, it } from 'vitest'
import type { BoardDetail, MovedCard } from '../types'
import { applyMovedCards } from './cardMoves'

const card = (id: string, position: number) => ({
  id,
  number: id.charCodeAt(0),
  title: `Card ${id}`,
  description: '',
  position,
  labels: [],
})

// adversary: web-card-dnd-and-filter specs/web-card-drag-drop > Saved moves apply the response
it('a moved card that a refresh took off the board comes back and asks for a load', () => {
  const board: BoardDetail = {
    id: 'board',
    name: 'Board',
    key: 'BRD',
    columns: [
      { id: 'todo', name: 'To do', position: 0, cards: [card('B', 0)] },
      { id: 'review', name: 'Review', position: 1, cards: [card('C', 0)] },
    ],
  }
  const cards: MovedCard[] = [
    { ...card('B', 0), columnId: 'todo' },
    { ...card('C', 0), columnId: 'review' },
    { ...card('A', 1), columnId: 'review' },
  ]

  const result = applyMovedCards(
    board,
    {
      cardId: 'A',
      displayId: 'BRD-65',
      columnId: 'review',
      anchor: { kind: 'after', cardId: 'C' },
      index: 1,
      fromColumnName: 'To do',
    },
    cards,
  )

  expect(
    result.board.columns.map((column) => column.cards.map(({ id }) => id)),
  ).toEqual([['B'], ['C', 'A']])
  expect(result.isStale).toBe(true)
})
