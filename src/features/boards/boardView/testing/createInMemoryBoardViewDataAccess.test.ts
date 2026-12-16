import { describe, expect, it } from 'vitest'
import { createInMemoryBoardsDataAccess } from '../../testing/createInMemoryBoardsDataAccess'
import { sampleBoards } from '../../testing/sampleBoards'
import {
  BoardViewError,
  type BoardDetail,
  type BoardViewDataAccess,
} from '../types'
import { createInMemoryBoardViewDataAccess } from './createInMemoryBoardViewDataAccess'
import {
  CARDIGAN_BOARD_ID,
  sampleCardId,
  sampleColumnId,
} from './sampleBoardContent'

function setup() {
  const boards = createInMemoryBoardsDataAccess()
  const boardView = createInMemoryBoardViewDataAccess(boards)
  return { boards, boardView }
}

async function rejection(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (reason: unknown) => reason,
  )
  expect(error).toBeInstanceOf(BoardViewError)
  return (error as BoardViewError).error
}

const positions = (board: BoardDetail) =>
  board.columns.map((column) => column.position)
const names = (board: BoardDetail) => board.columns.map((column) => column.name)

describe('createInMemoryBoardViewDataAccess', () => {
  it('seeds every sample board with its name, key and card count', async () => {
    const { boardView } = setup()
    for (const sample of sampleBoards) {
      const board = await boardView.loadBoard(sample.id)
      expect(board).toMatchObject({ name: sample.name, key: sample.key })
      const cards = board.columns.flatMap((column) => column.cards)
      expect(cards).toHaveLength(sample.cardCount)
    }
  })

  it('seeds Cardigan v1 with the Figma columns', async () => {
    const board = await setup().boardView.loadBoard(CARDIGAN_BOARD_ID)

    expect(names(board)).toEqual(['To do', 'In progress', 'Review', 'Done'])
    expect(board.columns[0]?.cards.map((card) => card.number)).toEqual([
      118, 121, 124, 127,
    ])
  })

  it('keeps column positions 0..n-1 after create, move and delete', async () => {
    const { boardView } = setup()
    const id = CARDIGAN_BOARD_ID
    const created = await boardView.createColumn(id, 'Blocked')
    expect(created.position).toBe(4)
    expect(positions(await boardView.loadBoard(id))).toEqual([0, 1, 2, 3, 4])

    const moved = await boardView.moveColumn(id, created.id, 0)
    expect(moved.map((entry) => entry.position).sort()).toEqual([0, 1, 2, 3, 4])
    const afterMove = await boardView.loadBoard(id)
    expect(names(afterMove)).toEqual([
      'Blocked',
      'To do',
      'In progress',
      'Review',
      'Done',
    ])
    expect(positions(afterMove)).toEqual([0, 1, 2, 3, 4])

    await boardView.deleteColumn(id, afterMove.columns[2]!.id)
    const afterDelete = await boardView.loadBoard(id)
    expect(names(afterDelete)).toEqual(['Blocked', 'To do', 'Review', 'Done'])
    expect(positions(afterDelete)).toEqual([0, 1, 2, 3])
  })

  it('rejects a move to n or below 0 with outOfRange', async () => {
    const { boardView } = setup()
    const board = await boardView.loadBoard(CARDIGAN_BOARD_ID)
    const columnId = board.columns[0]!.id

    expect(
      await rejection(boardView.moveColumn(board.id, columnId, 4)),
    ).toEqual({ kind: 'outOfRange' })
    expect(
      await rejection(boardView.moveColumn(board.id, columnId, -1)),
    ).toEqual({ kind: 'outOfRange' })
  })

  it('rejects unknown boards and columns with notFound', async () => {
    const { boardView } = setup()

    expect(await rejection(boardView.loadBoard('missing'))).toEqual({
      kind: 'notFound',
    })
    expect(
      await rejection(
        boardView.createCard(CARDIGAN_BOARD_ID, 'missing', 'Write docs'),
      ),
    ).toEqual({ kind: 'notFound' })
  })

  it('appends new cards with the next number and a dense position', async () => {
    const { boardView } = setup()
    const board = await boardView.loadBoard(CARDIGAN_BOARD_ID)
    const review = board.columns[2]!

    const card = await boardView.createCard(board.id, review.id, ' Write docs ')

    expect(card).toMatchObject({
      number: 128,
      title: 'Write docs',
      position: 2,
    })
  })

  it('rejects invalid names with field errors', async () => {
    const { boardView } = setup()

    expect(
      await rejection(
        boardView.createColumn(CARDIGAN_BOARD_ID, 'a'.repeat(31)),
      ),
    ).toEqual({
      kind: 'invalid',
      fields: [{ field: 'name', code: 'TOO_LONG', max: 30 }],
    })
  })

  it('rejects a forced failure once with the given error, without changing anything', async () => {
    const { boardView } = setup()
    boardView.failNext('createColumn', { kind: 'other' })

    expect(
      await rejection(boardView.createColumn(CARDIGAN_BOARD_ID, 'Blocked')),
    ).toEqual({ kind: 'other' })
    expect(names(await boardView.loadBoard(CARDIGAN_BOARD_ID))).not.toContain(
      'Blocked',
    )
    await expect(
      boardView.createColumn(CARDIGAN_BOARD_ID, 'Blocked'),
    ).resolves.toMatchObject({ name: 'Blocked' })
  })

  it('applies a call and then loses its response', async () => {
    const { boardView } = setup()
    boardView.applyThenFailNext('createColumn')

    expect(
      await rejection(boardView.createColumn(CARDIGAN_BOARD_ID, 'Blocked')),
    ).toEqual({ kind: 'other' })
    expect(names(await boardView.loadBoard(CARDIGAN_BOARD_ID))).toContain(
      'Blocked',
    )
  })

  it('holds a call until released', async () => {
    const { boardView } = setup()
    const release = boardView.holdNext('loadBoard')
    let done = false
    const load = boardView.loadBoard(CARDIGAN_BOARD_ID).then(() => {
      done = true
    })

    await Promise.resolve()
    expect(done).toBe(false)
    release()
    await load
    expect(done).toBe(true)
  })

  it('shares its boards with the boards fake', async () => {
    const { boards, boardView } = setup()
    const board = await boardView.loadBoard(CARDIGAN_BOARD_ID)

    await boardView.createCard(board.id, board.columns[0]!.id, 'Write docs')
    const listed = await boards.listBoards()
    expect(listed.find((entry) => entry.id === board.id)?.cardCount).toBe(13)

    await boards.renameBoard(board.id, 'Cardigan v2')
    expect((await boardView.loadBoard(board.id)).name).toBe('Cardigan v2')

    await boards.deleteBoard(board.id)
    expect(await rejection(boardView.loadBoard(board.id))).toEqual({
      kind: 'notFound',
    })
  })

  it('gives a board created through the boards fake the default columns', async () => {
    const { boards, boardView } = setup()
    const created = await boards.createBoard({ name: 'New', key: 'NEW' })

    const board = await boardView.loadBoard(created.id)

    expect(names(board)).toEqual(['To do', 'In progress', 'Done'])
    expect(board.columns.every((column) => column.cards.length === 0)).toBe(
      true,
    )
  })

  it('changes the stored board as another device would', async () => {
    const { boardView } = setup()
    boardView.changeBoard(CARDIGAN_BOARD_ID, (columns) => [
      columns[3]!,
      ...columns.slice(0, 3),
    ])

    const board = await boardView.loadBoard(CARDIGAN_BOARD_ID)
    expect(names(board)).toEqual(['Done', 'To do', 'In progress', 'Review'])
    expect(positions(board)).toEqual([0, 1, 2, 3])
  })
})

type MoveCardCall = Parameters<BoardViewDataAccess['moveCard']>

describe('moveCard of the in-memory data access', () => {
  const REVIEW = sampleColumnId('Review')
  const TO_DO = sampleColumnId('To do')
  const IN_PROGRESS = sampleColumnId('In progress')

  // tests.md: web-card-dnd-and-filter C09
  it('resolves with all cards of the source and the target column', async () => {
    const { boardView } = setup()

    const cards = await boardView.moveCard(
      CARDIGAN_BOARD_ID,
      sampleCardId(115),
      REVIEW,
      1,
    )

    const listed = cards.map((card) => [
      card.columnId,
      card.number,
      card.position,
    ])
    expect(listed).toHaveLength(5)
    expect(listed).toEqual(
      expect.arrayContaining([
        [IN_PROGRESS, 109, 0],
        [IN_PROGRESS, 112, 1],
        [REVIEW, 104, 0],
        [REVIEW, 115, 1],
        [REVIEW, 106, 2],
      ]),
    )
    const before = await setup().boardView.loadBoard(CARDIGAN_BOARD_ID)
    const descriptions = new Map(
      before.columns
        .flatMap((column) => column.cards)
        .map((card) => [card.id, card.description]),
    )
    expect(descriptions.get(sampleCardId(112))).toContain('keyboard')
    for (const card of cards) {
      expect(card.description).toBe(descriptions.get(card.id))
    }
    const stored = await boardView.loadBoard(CARDIGAN_BOARD_ID)
    expect(stored.columns[2]?.cards.map((card) => card.number)).toEqual([
      104, 115, 106,
    ])
  })

  // tests.md: web-card-dnd-and-filter C09
  it('lists every card once for a move within a column', async () => {
    const cards = await setup().boardView.moveCard(
      CARDIGAN_BOARD_ID,
      sampleCardId(118),
      TO_DO,
      2,
    )

    expect(
      [...cards]
        .sort((a, b) => a.position - b.position)
        .map((card) => [card.columnId, card.number, card.position]),
    ).toEqual([
      [TO_DO, 121, 0],
      [TO_DO, 124, 1],
      [TO_DO, 118, 2],
      [TO_DO, 127, 3],
    ])
  })

  // tests.md: web-card-dnd-and-filter C10
  it.each([
    ['the end of another column', 115, 2],
    ['the last place of its own column', 104, 1],
  ])('accepts %s', async (_, number, position) => {
    await expect(
      setup().boardView.moveCard(
        CARDIGAN_BOARD_ID,
        sampleCardId(number),
        REVIEW,
        position,
      ),
    ).resolves.toEqual(expect.any(Array))
  })

  // tests.md: web-card-dnd-and-filter C10
  it.each<[string, MoveCardCall, 'outOfRange' | 'notFound']>([
    [
      'past the end of another column',
      [CARDIGAN_BOARD_ID, sampleCardId(115), REVIEW, 3],
      'outOfRange',
    ],
    [
      'below 0',
      [CARDIGAN_BOARD_ID, sampleCardId(115), REVIEW, -1],
      'outOfRange',
    ],
    [
      'past the last place of its own column',
      [CARDIGAN_BOARD_ID, sampleCardId(104), REVIEW, 2],
      'outOfRange',
    ],
    ['of an unknown card', [CARDIGAN_BOARD_ID, 'gone', REVIEW, 0], 'notFound'],
    [
      'to an unknown column',
      [CARDIGAN_BOARD_ID, sampleCardId(115), 'gone', 0],
      'notFound',
    ],
    ['on an unknown board', ['gone', sampleCardId(115), REVIEW, 0], 'notFound'],
  ])('rejects a move %s and changes nothing', async (_, args, kind) => {
    const { boardView } = setup()
    const before = await boardView.loadBoard(CARDIGAN_BOARD_ID)

    expect(await rejection(boardView.moveCard(...args))).toEqual({ kind })
    expect(await boardView.loadBoard(CARDIGAN_BOARD_ID)).toEqual(before)
  })

  const moves: [MoveCardCall, MoveCardCall, MoveCardCall] = [
    [CARDIGAN_BOARD_ID, sampleCardId(115), REVIEW, 0],
    [CARDIGAN_BOARD_ID, sampleCardId(118), REVIEW, 1],
    [CARDIGAN_BOARD_ID, sampleCardId(121), REVIEW, 2],
  ]

  // tests.md: web-card-dnd-and-filter C11
  it('rejects several prepared calls in a row, each with its own kind', async () => {
    const { boardView } = setup()
    boardView.failNext('moveCard', { kind: 'other' })
    boardView.failNext('moveCard', { kind: 'outOfRange' })

    expect(await rejection(boardView.moveCard(...moves[0]))).toEqual({
      kind: 'other',
    })
    expect(await rejection(boardView.moveCard(...moves[1]))).toEqual({
      kind: 'outOfRange',
    })
    await expect(boardView.moveCard(...moves[2])).resolves.toEqual(
      expect.any(Array),
    )
    expect(boardView.calls('moveCard')).toEqual(moves)
  })

  // tests.md: web-card-dnd-and-filter C11
  it('loses the responses of several prepared calls in a row', async () => {
    const { boardView } = setup()
    boardView.applyThenFailNext('moveCard')
    boardView.applyThenFailNext('moveCard')

    for (const move of moves.slice(0, 2)) {
      expect(await rejection(boardView.moveCard(...move))).toEqual({
        kind: 'other',
      })
    }
    await boardView.moveCard(...moves[2])

    const stored = await boardView.loadBoard(CARDIGAN_BOARD_ID)
    expect(stored.columns[2]?.cards.map((card) => card.number)).toEqual([
      115, 118, 121, 104, 106,
    ])
  })

  // tests.md: web-card-dnd-and-filter C11
  it('holds several calls until each is released', async () => {
    const { boardView } = setup()
    const releases = [
      boardView.holdNext('moveCard'),
      boardView.holdNext('moveCard'),
    ]
    const ended: number[] = []
    const calls = moves.map((move, index) =>
      boardView.moveCard(...move).then(() => ended.push(index)),
    )

    await calls[2]
    expect(ended).toEqual([2])
    expect(boardView.calls('moveCard')).toEqual(moves)
    releases[0]!()
    await calls[0]
    expect(ended).toEqual([2, 0])
    releases[1]!()
    await calls[1]
    expect(ended).toEqual([2, 0, 1])
  })
})
