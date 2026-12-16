import type { QueryClient } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createTestQueryClient } from '@/core/api/queryClient'
import { boardsKeys, useDeleteBoard } from '../../api/boardsQueries'
import { dropCardMoves } from '../../api/cardMoves'
import { createInMemoryBoardsDataAccess } from '../../testing/createInMemoryBoardsDataAccess'
import type { BoardSummary } from '../../types'
import { BoardViewTestProviders } from '../testing/BoardViewTestProviders'
import { createInMemoryBoardViewDataAccess } from '../testing/createInMemoryBoardViewDataAccess'
import {
  CARDIGAN_BOARD_ID,
  sampleCardId,
  sampleColumnId,
} from '../testing/sampleBoardContent'
import type { BoardDetail, BoardViewErrorKind } from '../types'
import type { CardMove } from '../utils/cardMoves'
import {
  boardViewKeys,
  boardViewQueryOptions,
  useBoardDetail,
} from './boardViewQueries'
import { useMoveCard, type CardMoveMessages } from './cardMoveQueue'

const OTHER_BOARD_ID = '00000000-0000-4000-8000-000000000002'
const OTHER: BoardViewErrorKind = { kind: 'other' }
const STALE: BoardViewErrorKind = { kind: 'outOfRange' }
const NOT_FOUND: BoardViewErrorKind = { kind: 'notFound' }

const move = (
  number: number,
  column: string,
  afterCard: number,
  index: number,
  fromColumnName: string,
): CardMove => ({
  cardId: sampleCardId(number),
  displayId: `CRD-${number}`,
  columnId: sampleColumnId(column),
  anchor: { kind: 'after', cardId: sampleCardId(afterCard) },
  index,
  fromColumnName,
})

const move115ToReview = move(115, 'Review', 106, 2, 'In progress')
const move118Down = move(118, 'To do', 121, 1, 'To do')

const settle = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)))

function showsLeavePrompt() {
  const event = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

async function setup() {
  const queryClient: QueryClient = createTestQueryClient()
  const boards = createInMemoryBoardsDataAccess()
  const boardView = createInMemoryBoardViewDataAccess(boards)
  const wrapper = ({ children }: { children: ReactNode }) => (
    <BoardViewTestProviders
      queryClient={queryClient}
      boards={boards}
      boardView={boardView}
    >
      {children}
    </BoardViewTestProviders>
  )
  const load = (boardId = CARDIGAN_BOARD_ID) =>
    queryClient.fetchQuery({
      ...boardViewQueryOptions(boardView, boardId),
      staleTime: 0,
    })
  const mountQueue = () => {
    const messages = {
      onFailed: vi.fn<CardMoveMessages['onFailed']>(),
      onStale: vi.fn<CardMoveMessages['onStale']>(),
      onReloadFailed: vi.fn<CardMoveMessages['onReloadFailed']>(),
    }
    const { result } = renderHook(
      () => useMoveCard(CARDIGAN_BOARD_ID, messages),
      { wrapper },
    )
    const start = async (...moves: CardMove[]) => {
      for (const each of moves) act(() => result.current.moveCard(each))
      await settle()
    }
    const calls = () => ({
      failed: messages.onFailed.mock.calls.map(([each]) => each.displayId),
      stale: messages.onStale.mock.calls.map(([each]) => each.displayId),
      reloadFailed: messages.onReloadFailed.mock.calls.length,
    })
    return { start, calls }
  }
  return {
    queryClient,
    boards,
    boardView,
    load,
    mountQueue,
    mountBoard: (boardId: string) =>
      renderHook(() => useBoardDetail(boardId), { wrapper }),
    mountDeleteBoard: () =>
      renderHook(() => useDeleteBoard(), { wrapper }).result,
    cached: (boardId = CARDIGAN_BOARD_ID) =>
      queryClient.getQueryData<BoardDetail>(boardViewKeys.detail(boardId)),
    loads: () =>
      boardView.calls('loadBoard').filter(([id]) => id === CARDIGAN_BOARD_ID)
        .length,
    sentCards: () => boardView.calls('moveCard').map(([, cardId]) => cardId),
    release: async (releaseHold: () => void) => {
      await act(async () => releaseHold())
      await settle()
    },
  }
}

const NOTHING = { failed: [], stale: [], reloadFailed: 0 }

describe('waiting moves after a 404', () => {
  // adversary: web-card-dnd-and-filter specs/web-card-drag-drop > Other moves after a stale
  // move; Board gone during a move
  it('are still sent when asking for the board gets no answer', async () => {
    const env = await setup()
    await env.load()
    env.boardView.failNext('moveCard', NOT_FOUND)
    env.boardView.failNext('loadBoard', OTHER)
    const queue = env.mountQueue()

    await queue.start(move115ToReview, move118Down)

    await waitFor(() => expect(queue.calls().stale).toEqual(['CRD-115']))
    expect(env.sentCards()).toEqual([sampleCardId(115), sampleCardId(118)])
    expect(queue.calls()).toEqual({ ...NOTHING, stale: ['CRD-115'] })
  })
})

describe('a stale move whose reload is replaced', () => {
  async function startReloadOfStaleMove() {
    const env = await setup()
    await env.load()
    env.boardView.failNext('moveCard', STALE)
    const releaseFirstLoad = env.boardView.holdNext('loadBoard')
    const releaseSecondLoad = env.boardView.holdNext('loadBoard')
    const queue = env.mountQueue()
    await queue.start(move115ToReview)
    expect(env.loads()).toBe(2)
    return { ...env, queue, releaseFirstLoad, releaseSecondLoad }
  }

  // adversary: web-card-dnd-and-filter design.md > 3 Reload; specs/web-card-drag-drop >
  // Stale card move
  it('is reported once, after the load that a later failed move starts', async () => {
    const env = await startReloadOfStaleMove()
    env.boardView.failNext('moveCard', OTHER)
    await env.queue.start(move118Down)
    expect(env.loads()).toBe(3)

    await env.release(env.releaseFirstLoad)
    expect(env.queue.calls().stale).toEqual([])

    await env.release(env.releaseSecondLoad)
    expect(env.queue.calls()).toEqual({
      failed: ['CRD-118'],
      stale: ['CRD-115'],
      reloadFailed: 0,
    })
  })

  // adversary: web-card-dnd-and-filter specs/web-card-drag-drop > Stale card move
  it('gives way to a later stale move', async () => {
    const env = await startReloadOfStaleMove()
    env.boardView.failNext('moveCard', STALE)
    await env.queue.start(move118Down)

    await env.release(env.releaseFirstLoad)
    await env.release(env.releaseSecondLoad)

    expect(env.queue.calls()).toEqual({ ...NOTHING, stale: ['CRD-118'] })
  })

  // adversary: web-card-dnd-and-filter design.md > 3 Reload, Success;
  // specs/web-card-drag-drop > Stale card move
  it('reports the failure of the load that a saved move restarts on the open board', async () => {
    const env = await setup()
    await env.load()
    env.mountBoard(CARDIGAN_BOARD_ID)
    env.boardView.failNext('moveCard', STALE)
    const releaseFirstLoad = env.boardView.holdNext('loadBoard')
    const releaseSecondLoad = env.boardView.holdNext('loadBoard')
    const queue = env.mountQueue()
    await queue.start(move115ToReview)
    await queue.start(move118Down)
    expect(env.loads()).toBe(3)

    await env.release(releaseFirstLoad)
    expect(queue.calls()).toEqual(NOTHING)

    env.boardView.failNext('loadBoard', OTHER)
    await env.release(releaseSecondLoad)
    expect(queue.calls()).toEqual({ ...NOTHING, reloadFailed: 1 })
  })
})

describe('a reload that ends while moves are unsaved', () => {
  // adversary: web-card-dnd-and-filter specs/web-card-drag-drop > Stale card move; design.md
  // > 3 `CardMoveMessages`
  it('reports its stale move only once, also when a later move fails', async () => {
    const env = await setup()
    await env.load()
    env.boardView.failNext('moveCard', STALE)
    env.boardView.failNext('moveCard', OTHER)
    const queue = env.mountQueue()
    await queue.start(move115ToReview)
    await waitFor(() => expect(queue.calls().stale).toEqual(['CRD-115']))

    await queue.start(move118Down)
    await waitFor(() => expect(env.loads()).toBe(3))
    await settle()

    expect(queue.calls()).toEqual({
      failed: ['CRD-118'],
      stale: ['CRD-115'],
      reloadFailed: 0,
    })
  })
})

describe('another board', () => {
  // adversary: web-card-dnd-and-filter specs/web-card-drag-drop > Board gone after leaving
  it('that is open doesn’t hide that the board of the move is gone', async () => {
    const env = await setup()
    env.mountBoard(OTHER_BOARD_ID)
    await waitFor(() => expect(env.cached(OTHER_BOARD_ID)).toBeDefined())
    await env.load()
    env.queryClient.setQueryData(boardsKeys.all, env.boards.boards())
    const releaseMove = env.boardView.holdNext('moveCard')
    const queue = env.mountQueue()
    await queue.start(move115ToReview)

    await env.boards.deleteBoard(CARDIGAN_BOARD_ID)
    await env.release(releaseMove)

    expect(queue.calls()).toEqual({ ...NOTHING, stale: ['CRD-115'] })
    expect(
      env.queryClient
        .getQueryData<BoardSummary[]>(boardsKeys.all)
        ?.map((board) => board.id),
    ).not.toContain(CARDIGAN_BOARD_ID)
  })

  // adversary: web-card-dnd-and-filter specs/web-card-drag-drop > Leaving the board with
  // waiting moves
  it('still loads when a move of the board the user left fails', async () => {
    const env = await setup()
    await env.load()
    env.boardView.failNext('moveCard', OTHER)
    const releaseMove = env.boardView.holdNext('moveCard')
    const queue = env.mountQueue()
    await queue.start(move115ToReview)
    const releaseOtherLoad = env.boardView.holdNext('loadBoard')
    const { result } = env.mountBoard(OTHER_BOARD_ID)

    await env.release(releaseMove)
    expect(env.loads()).toBe(2)
    await env.release(releaseOtherLoad)

    await waitFor(() => expect(result.current.data?.id).toBe(OTHER_BOARD_ID))
  })
})

describe('forgotten moves', () => {
  // adversary: web-card-dnd-and-filter specs/web-card-drag-drop > Session end drops moves
  it('stay silent while a move of the next session runs on the same board', async () => {
    const env = await setup()
    await env.load()
    env.boardView.failNext('moveCard', OTHER)
    const releaseOld = env.boardView.holdNext('moveCard')
    const releaseNew = env.boardView.holdNext('moveCard')
    const oldQueue = env.mountQueue()
    await oldQueue.start(move115ToReview)
    act(() => env.queryClient.clear())
    await act(() => env.load())
    const newQueue = env.mountQueue()
    await newQueue.start(move118Down)

    await env.release(releaseOld)
    await env.release(releaseNew)

    expect(env.sentCards()).toEqual([sampleCardId(115), sampleCardId(118)])
    expect(oldQueue.calls()).toEqual(NOTHING)
    expect(newQueue.calls()).toEqual(NOTHING)
    expect(env.loads()).toBe(2)
  })

  // adversary: web-card-dnd-and-filter specs/web-card-drag-drop > Board deleted on this
  // device
  it('are silent after a delete of the board without a board view', async () => {
    const env = await setup()
    await env.load()
    env.boardView.failNext('moveCard', OTHER)
    const releaseMove = env.boardView.holdNext('moveCard')
    const queue = env.mountQueue()
    const deleteBoard = env.mountDeleteBoard()
    await queue.start(move115ToReview, move118Down)
    await act(() => deleteBoard.current.mutateAsync(CARDIGAN_BOARD_ID))

    await env.release(releaseMove)

    expect(env.sentCards()).toEqual([sampleCardId(115)])
    expect(queue.calls()).toEqual(NOTHING)
  })

  // adversary: web-card-dnd-and-filter design.md > 3 Reload, Forgotten moves are silent
  it('don’t report through a reload that still runs', async () => {
    const env = await setup()
    await env.load()
    env.boardView.failNext('moveCard', STALE)
    const releaseLoad = env.boardView.holdNext('loadBoard')
    const queue = env.mountQueue()
    await queue.start(move115ToReview)
    expect(env.loads()).toBe(2)

    act(() => dropCardMoves(env.queryClient, CARDIGAN_BOARD_ID))
    await env.release(releaseLoad)

    expect(queue.calls()).toEqual(NOTHING)
  })
})

// adversary: web-card-dnd-and-filter design.md > 3 Sending; specs/web-card-drag-drop > Saved
// moves apply the response > Normal move
it('a saved move of a board that isn’t cached reports nothing and loads nothing', async () => {
  const env = await setup()
  await env.load()
  const releaseMove = env.boardView.holdNext('moveCard')
  const queue = env.mountQueue()
  await queue.start(move115ToReview)
  act(() =>
    env.queryClient.removeQueries({
      queryKey: boardViewKeys.detail(CARDIGAN_BOARD_ID),
    }),
  )

  await env.release(releaseMove)

  expect(queue.calls()).toEqual(NOTHING)
  expect(env.loads()).toBe(1)
  expect(env.cached()).toBeUndefined()
})

// adversary: web-card-dnd-and-filter specs/web-card-drag-drop > Leaving the board with waiting
// moves > Closing the tab after the save
it('the leave prompt ends with the last move although another change still runs', async () => {
  const env = await setup()
  await env.load()
  const releaseMove = env.boardView.holdNext('moveCard')
  const releaseDelete = env.boards.holdNext('deleteBoard')
  const queue = env.mountQueue()
  const deleteBoard = env.mountDeleteBoard()
  await queue.start(move115ToReview)
  act(() => deleteBoard.current.mutate(OTHER_BOARD_ID))
  await settle()
  expect(showsLeavePrompt()).toBe(true)

  await env.release(releaseMove)

  expect(showsLeavePrompt()).toBe(false)
  await env.release(releaseDelete)
})
