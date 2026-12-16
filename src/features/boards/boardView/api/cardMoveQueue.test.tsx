import type { QueryClient } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import {
  createQueryClient,
  createTestQueryClient,
} from '@/core/api/queryClient'
import { boardsKeys } from '../../api/boardsQueries'
import { dropCardMoves } from '../../api/cardMoves'
import { createInMemoryBoardsDataAccess } from '../../testing/createInMemoryBoardsDataAccess'
import type { BoardSummary } from '../../types'
import { BoardViewTestProviders } from '../testing/BoardViewTestProviders'
import { createInMemoryBoardViewDataAccess } from '../testing/createInMemoryBoardViewDataAccess'
import {
  CARDIGAN_BOARD_ID,
  cardiganColumns,
  sampleCardId,
  sampleColumnId,
} from '../testing/sampleBoardContent'
import type { BoardDetail, BoardViewErrorKind } from '../types'
import { removeColumn, renameColumn } from '../utils/applyChanges'
import type { CardAnchor, CardMove } from '../utils/cardMoves'
import {
  boardViewKeys,
  boardViewQueryOptions,
  updateCachedBoard,
  useBoardDetail,
} from './boardViewQueries'
import {
  useMoveCard,
  usePendingCardMoves,
  type CardMoveMessages,
} from './cardMoveQueue'

const OTHER_BOARD_ID = '00000000-0000-4000-8000-000000000002'
const GC_TIME_MS = 5 * 60 * 1000

const OTHER: BoardViewErrorKind = { kind: 'other' }
const STALE: BoardViewErrorKind = { kind: 'outOfRange' }
const NOT_FOUND: BoardViewErrorKind = { kind: 'notFound' }

const after = (number: number): CardAnchor => ({
  kind: 'after',
  cardId: sampleCardId(number),
})

function move(
  number: number,
  column: string,
  anchor: CardAnchor,
  index: number,
): CardMove {
  return {
    cardId: sampleCardId(number),
    displayId: `CRD-${number}`,
    columnId: sampleColumnId(column),
    anchor,
    index,
    fromColumnName: cardiganColumns.find((entry) =>
      entry.cards.some((card) => card.number === number),
    )!.name,
  }
}

const move115ToReview = move(115, 'Review', after(106), 2)
const move118Down = move(118, 'To do', after(121), 1)
const move101Down = move(101, 'Done', after(102), 1)
const move104ToDone = move(104, 'Done', after(101), 1)

const createMessages = () => ({
  onFailed: vi.fn<CardMoveMessages['onFailed']>(),
  onStale: vi.fn<CardMoveMessages['onStale']>(),
  onReloadFailed: vi.fn<CardMoveMessages['onReloadFailed']>(),
})

function expectNoMessages(messages: ReturnType<typeof createMessages>) {
  expect(messages.onFailed).not.toHaveBeenCalled()
  expect(messages.onStale).not.toHaveBeenCalled()
  expect(messages.onReloadFailed).not.toHaveBeenCalled()
}

const settle = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)))

const cardNumbers = (board: BoardDetail | undefined, column: string) =>
  board?.columns
    .find((entry) => entry.name === column)
    ?.cards.map((card) => card.number)

// True when the browser would ask before the tab closes
function showsLeavePrompt() {
  const event = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

function endSession(queryClient: QueryClient) {
  void queryClient.cancelQueries()
  queryClient.clear()
}

function setup(queryClient = createTestQueryClient()) {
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
  const cached = (boardId = CARDIGAN_BOARD_ID) =>
    queryClient.getQueryData<BoardDetail>(boardViewKeys.detail(boardId))
  const load = (boardId = CARDIGAN_BOARD_ID) =>
    queryClient.fetchQuery({
      ...boardViewQueryOptions(boardView, boardId),
      staleTime: 0,
    })
  const loads = (boardId = CARDIGAN_BOARD_ID) =>
    boardView.calls('loadBoard').filter(([id]) => id === boardId).length
  const sent = (boardId = CARDIGAN_BOARD_ID) =>
    boardView.calls('moveCard').filter(([id]) => id === boardId)
  const sentCards = (boardId = CARDIGAN_BOARD_ID) =>
    sent(boardId).map(([, cardId]) => cardId)

  // Mounts the queue without a board view: nothing observes the board's query
  function mountQueue(boardId = CARDIGAN_BOARD_ID) {
    const messages = createMessages()
    const hook = renderHook(
      () => ({
        moveCard: useMoveCard(boardId, messages).moveCard,
        pending: usePendingCardMoves(boardId),
      }),
      { wrapper },
    )
    const drop = (...moves: CardMove[]) => {
      for (const each of moves) {
        act(() => hook.result.current.moveCard(each))
      }
    }
    const start = async (...moves: CardMove[]) => {
      drop(...moves)
      await settle()
    }
    return {
      messages,
      drop,
      start,
      pending: () => hook.result.current.pending,
      unmount: hook.unmount,
    }
  }
  const mountBoardView = () =>
    renderHook(() => useBoardDetail(CARDIGAN_BOARD_ID), { wrapper })

  const release = async (releaseHold: () => void) => {
    await act(async () => releaseHold())
    await settle()
  }
  return {
    queryClient,
    boards,
    boardView,
    cached,
    load,
    loads,
    sent,
    sentCards,
    mountQueue,
    mountBoardView,
    release,
  }
}

// A move within the first column of a board other than "Cardigan v1", to the place after `index`
function moveDown(board: BoardDetail, index: number): CardMove {
  const column = board.columns[0]!
  const card = column.cards[index]!
  return {
    cardId: card.id,
    displayId: `${board.key}-${card.number}`,
    columnId: column.id,
    anchor: { kind: 'after', cardId: column.cards[index + 1]!.id },
    index: index + 1,
    fromColumnName: column.name,
  }
}

describe('unsaved moves', () => {
  // tests.md: web-card-dnd-and-filter C21
  it('lists the moves of its board in drop order until each has ended', async () => {
    const { boardView, cached, load, mountQueue, release } = setup()
    const before = await load()
    const otherBoard = await load(OTHER_BOARD_ID)
    const queue = mountQueue()
    const otherQueue = mountQueue(OTHER_BOARD_ID)
    const releaseFirst = boardView.holdNext('moveCard')
    const releaseOther = boardView.holdNext('moveCard')
    const releaseSecond = boardView.holdNext('moveCard')

    await queue.start(move115ToReview, move118Down)
    const otherMove = moveDown(otherBoard, 0)
    await otherQueue.start(otherMove)

    expect(queue.pending()).toEqual([move115ToReview, move118Down])
    expect(otherQueue.pending()).toEqual([otherMove])
    expect(cached()).toEqual(before)

    await release(releaseFirst)

    expect(queue.pending()).toEqual([move118Down])
    expect(cardNumbers(cached(), 'Review')).toEqual([104, 106, 115])
    expect(cardNumbers(cached(), 'In progress')).toEqual([109, 112])
    expect(cardNumbers(cached(), 'To do')).toEqual([118, 121, 124, 127])

    boardView.failNext('moveCard', OTHER)
    await release(releaseSecond)

    expect(queue.pending()).toEqual([])
    expect(otherQueue.pending()).toEqual([otherMove])
    await release(releaseOther)
  })
})

describe('messages of failed moves', () => {
  async function setupFailures(...failures: BoardViewErrorKind[]) {
    const env = setup()
    await env.load()
    const releases = [0, 1, 2].map(() => env.boardView.holdNext('moveCard'))
    for (const failure of failures) env.boardView.failNext('moveCard', failure)
    const queue = env.mountQueue()
    const end = (index: number) => env.release(releases[index]!)
    return { ...env, ...queue, end }
  }

  // tests.md: web-card-dnd-and-filter C22
  it('reports a failed move at once and a stale one after the reload', async () => {
    const { boardView, start, end, messages, loads, release } =
      await setupFailures(STALE, OTHER)
    const releaseLoad = boardView.holdNext('loadBoard')
    await start(move115ToReview, move118Down, move101Down)

    await end(0)
    expectNoMessages(messages)

    await end(1)
    expect(messages.onFailed.mock.calls).toEqual([[move118Down, 'To do']])
    expect(messages.onStale).not.toHaveBeenCalled()
    expect(loads()).toBe(1)

    await end(2)
    expect(loads()).toBe(2)
    expect(messages.onStale).not.toHaveBeenCalled()

    await release(releaseLoad)
    expect(messages.onStale.mock.calls).toEqual([[move115ToReview]])
    expect(messages.onFailed).toHaveBeenCalledTimes(1)
    expect(messages.onReloadFailed).not.toHaveBeenCalled()
    expect(loads()).toBe(2)
  })

  // tests.md: web-card-dnd-and-filter C22
  it('reports only the last of several stale moves', async () => {
    const { start, end, messages } = await setupFailures(STALE, STALE)
    await start(move115ToReview, move118Down, move101Down)

    await end(0)
    await end(1)
    await end(2)

    expect(messages.onStale.mock.calls).toEqual([[move118Down]])
    expect(messages.onFailed).not.toHaveBeenCalled()
    expect(messages.onReloadFailed).not.toHaveBeenCalled()
  })

  // tests.md: web-card-dnd-and-filter C22
  it('reports nothing for a stale move of a card that is moved again, but reloads', async () => {
    const { start, end, messages, loads } = await setupFailures(STALE)
    await start(move115ToReview, move(115, 'Done', after(103), 3))

    await end(0)
    await end(1)

    expectNoMessages(messages)
    expect(loads()).toBe(2)
  })

  // tests.md: web-card-dnd-and-filter C22
  it('names the last saved column, not the one of the first drop', async () => {
    const { boardView, start, end, messages } = await setupFailures()
    const toDone = move(115, 'Done', after(103), 3)
    await start(move115ToReview, toDone)

    await end(0)
    boardView.failNext('moveCard', OTHER)
    await end(1)

    expect(messages.onFailed.mock.calls).toEqual([[toDone, 'Review']])
    expect(messages.onStale).not.toHaveBeenCalled()
    expect(messages.onReloadFailed).not.toHaveBeenCalled()
  })

  // tests.md: web-card-dnd-and-filter C22
  it('reports a failed reload instead of the stale move', async () => {
    const { boardView, start, end, messages } = await setupFailures(STALE)
    boardView.failNext('loadBoard', OTHER)
    await start(move115ToReview)

    await end(0)

    expect(messages.onReloadFailed).toHaveBeenCalledTimes(1)
    expect(messages.onStale).not.toHaveBeenCalled()
    expect(messages.onFailed).not.toHaveBeenCalled()
  })

  // tests.md: web-card-dnd-and-filter C22
  it('doesn’t report a failed reload without a stale move', async () => {
    const { boardView, start, end, messages, loads } =
      await setupFailures(OTHER)
    boardView.failNext('loadBoard', OTHER)
    await start(move115ToReview)

    await end(0)

    expect(loads()).toBe(2)
    expect(messages.onFailed.mock.calls).toEqual([
      [move115ToReview, 'In progress'],
    ])
    expect(messages.onStale).not.toHaveBeenCalled()
    expect(messages.onReloadFailed).not.toHaveBeenCalled()
  })
})

describe('reload', () => {
  // tests.md: web-card-dnd-and-filter C23
  it('loads the board once after several failures and not after a later success', async () => {
    const { boardView, load, loads, mountQueue, release } = setup()
    await load()
    boardView.failNext('moveCard', OTHER)
    boardView.failNext('moveCard', OTHER)
    const queue = mountQueue()

    await queue.start(move115ToReview, move118Down)
    await waitFor(() => expect(queue.pending()).toEqual([]))
    await settle()
    expect(loads()).toBe(2)

    await queue.start(move115ToReview)
    await waitFor(() => expect(queue.pending()).toEqual([]))
    await settle()
    expect(loads()).toBe(2)

    // A move that fails during a reload needs its own one after the last move
    boardView.failNext('moveCard', OTHER)
    const releaseLoad = boardView.holdNext('loadBoard')
    await queue.start(move118Down)
    expect(loads()).toBe(3)
    boardView.failNext('moveCard', STALE)
    const releaseStale = boardView.holdNext('moveCard')
    const releaseLast = boardView.holdNext('moveCard')
    await queue.start(move101Down, move104ToDone)
    await release(releaseStale)
    await release(releaseLoad)
    expect(queue.pending()).toEqual([move104ToDone])
    expect(loads()).toBe(3)
    expect(queue.messages.onStale).not.toHaveBeenCalled()

    await release(releaseLast)
    expect(loads()).toBe(4)
    expect(queue.messages.onStale.mock.calls).toEqual([[move101Down]])

    boardView.failNext('moveCard', OTHER)
    await queue.start(move118Down)
    await waitFor(() => expect(loads()).toBe(5))
    await settle()
    expect(queue.messages.onStale.mock.calls).toEqual([[move101Down]])
    expect(queue.messages.onFailed.mock.calls).toEqual([
      [move115ToReview, 'In progress'],
      [move118Down, 'To do'],
      [move118Down, 'To do'],
      [move118Down, 'To do'],
    ])
    expect(queue.messages.onReloadFailed).not.toHaveBeenCalled()
  })

  // tests.md: web-card-dnd-and-filter C23
  it('keeps a saved move when a load from before the move ends later without a board view', async () => {
    const { queryClient, boardView, cached, load, mountQueue, release } =
      setup()
    const before = await load()
    let answerOldLoad!: () => void
    vi.spyOn(boardView, 'loadBoard').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answerOldLoad = () => resolve(before)
        }),
    )
    load().catch(() => undefined)
    const queue = mountQueue()

    await queue.start(move115ToReview)
    await waitFor(() => expect(queue.pending()).toEqual([]))
    await release(answerOldLoad)

    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(cardNumbers(cached(), 'Review')).toEqual([104, 106, 115])
    expect(cardNumbers(cached(), 'In progress')).toEqual([109, 112])
    expectNoMessages(queue.messages)
  })
})

describe('forgotten moves', () => {
  const endings: [string, BoardViewErrorKind | null][] = [
    ['succeeds', null],
    ['fails without a response', OTHER],
    ['fails with notFound', NOT_FOUND],
  ]

  async function startOnTwoBoards(failure: BoardViewErrorKind | null) {
    const env = setup()
    await env.load()
    const otherBoard = await env.load(OTHER_BOARD_ID)
    const queue = env.mountQueue()
    const otherQueue = env.mountQueue(OTHER_BOARD_ID)
    const releaseFirst = env.boardView.holdNext('moveCard')
    const releaseOther = env.boardView.holdNext('moveCard')
    if (failure) env.boardView.failNext('moveCard', failure)
    await queue.start(move115ToReview, move118Down)
    const otherMoves = [moveDown(otherBoard, 0), moveDown(otherBoard, 2)]
    await otherQueue.start(...otherMoves)
    return { ...env, queue, otherQueue, releaseFirst, releaseOther, otherMoves }
  }

  // tests.md: web-card-dnd-and-filter C24
  it.each(endings)(
    'are silent after dropCardMoves when the running one %s',
    async (_, failure) => {
      const env = await startOnTwoBoards(failure)
      const before = env.cached()

      act(() => dropCardMoves(env.queryClient, CARDIGAN_BOARD_ID))
      await env.release(env.releaseFirst)

      expectNoMessages(env.queue.messages)
      expect(env.sentCards()).toEqual([sampleCardId(115)])
      expect(env.cached()).toBe(before)
      expect(env.loads()).toBe(1)

      await env.release(env.releaseOther)
      expect(env.sentCards(OTHER_BOARD_ID)).toEqual(
        env.otherMoves.map((each) => each.cardId),
      )
      expectNoMessages(env.otherQueue.messages)
    },
  )

  // tests.md: web-card-dnd-and-filter C24
  it.each(endings)(
    'are silent after the end of the session when the running one %s',
    async (_, failure) => {
      const env = await startOnTwoBoards(failure)

      act(() => endSession(env.queryClient))
      await env.release(env.releaseFirst)
      await env.release(env.releaseOther)

      expectNoMessages(env.queue.messages)
      expectNoMessages(env.otherQueue.messages)
      expect(env.sentCards()).toEqual([sampleCardId(115)])
      expect(env.sentCards(OTHER_BOARD_ID)).toEqual([env.otherMoves[0]!.cardId])
      expect(env.cached()).toBeUndefined()
      expect(env.loads()).toBe(1)
    },
  )

  const forget: [string, (queryClient: QueryClient) => void][] = [
    ['the end of the session', endSession],
    ['clear() alone', (queryClient) => queryClient.clear()],
    [
      'dropCardMoves with the removed board',
      (queryClient) => {
        dropCardMoves(queryClient, CARDIGAN_BOARD_ID)
        queryClient.removeQueries({
          queryKey: boardViewKeys.detail(CARDIGAN_BOARD_ID),
        })
      },
    ],
  ]

  // tests.md: web-card-dnd-and-filter C50
  describe.each(forget)('while the reload runs, through %s', (_, forgetAll) => {
    it.each([
      ['succeeds', null],
      ['fails', OTHER],
    ])('report nothing when the reload %s', async (__, failure) => {
      const { queryClient, boardView, cached, load, loads, ...env } = setup()
      await load()
      boardView.failNext('moveCard', STALE)
      const releaseLoad = boardView.holdNext('loadBoard')
      const queue = env.mountQueue()
      await queue.start(move115ToReview)
      await waitFor(() => expect(loads()).toBe(2))

      act(() => forgetAll(queryClient))
      if (failure) boardView.failNext('loadBoard', failure)
      await env.release(releaseLoad)

      expectNoMessages(queue.messages)
      expect(cached()).toBeUndefined()
    })
  })

  // tests.md: web-card-dnd-and-filter C51
  it.each<[string, (queryClient: QueryClient) => void]>([
    [
      'dropCardMoves',
      (queryClient) => dropCardMoves(queryClient, CARDIGAN_BOARD_ID),
    ],
    ['the end of the session', endSession],
  ])(
    'don’t report an earlier stale move later, after %s',
    async (_, forgetAll) => {
      const { queryClient, boardView, cached, load, loads, ...env } = setup()
      await load()
      const releaseFirst = boardView.holdNext('moveCard')
      const releaseSecond = boardView.holdNext('moveCard')
      boardView.failNext('moveCard', STALE)
      const queue = env.mountQueue()
      await queue.start(move115ToReview, move118Down)
      await env.release(releaseFirst)

      act(() => forgetAll(queryClient))
      await env.release(releaseSecond)
      await act(load)
      const later = env.mountQueue()
      await later.start(move115ToReview)

      await waitFor(() =>
        expect(cardNumbers(cached(), 'Review')).toEqual([104, 106, 115]),
      )
      await settle()
      expectNoMessages(queue.messages)
      expectNoMessages(later.messages)
      expect(loads()).toBe(2)
    },
  )
})

describe('sending', () => {
  async function startBehindHeldMove() {
    const env = setup()
    await env.load()
    const releaseFirst = env.boardView.holdNext('moveCard')
    const queue = env.mountQueue()
    await queue.start(move118Down, move104ToDone)
    return { ...env, ...queue, releaseFirst }
  }

  // tests.md: web-card-dnd-and-filter C26
  it.each<[string, (board: BoardDetail) => BoardDetail]>([
    [
      'card',
      (board) => ({
        ...board,
        columns: board.columns.map((column) => ({
          ...column,
          cards: column.cards.filter((card) => card.number !== 104),
        })),
      }),
    ],
    ['target column', (board) => removeColumn(board, sampleColumnId('Done'))],
  ])(
    'doesn’t send a move whose %s is gone and reports it after a reload',
    async (_, change) => {
      const { queryClient, sentCards, loads, release, messages, ...env } =
        await startBehindHeldMove()

      act(() => updateCachedBoard(queryClient, CARDIGAN_BOARD_ID, change))
      await release(env.releaseFirst)

      await waitFor(() =>
        expect(messages.onStale.mock.calls).toEqual([[move104ToDone]]),
      )
      expect(sentCards()).toEqual([sampleCardId(118)])
      expect(loads()).toBe(2)
      expect(messages.onFailed).not.toHaveBeenCalled()
      expect(messages.onReloadFailed).not.toHaveBeenCalled()
    },
  )

  // tests.md: web-card-dnd-and-filter C26
  it('sends the index of the drop when the board isn’t cached', async () => {
    const {
      queryClient,
      sent,
      loads,
      pending,
      messages,
      release,
      releaseFirst,
    } = await startBehindHeldMove()

    act(() =>
      queryClient.removeQueries({
        queryKey: boardViewKeys.detail(CARDIGAN_BOARD_ID),
      }),
    )
    await release(releaseFirst)

    await waitFor(() => expect(sent()).toHaveLength(2))
    expect(sent()[1]).toEqual([
      CARDIGAN_BOARD_ID,
      sampleCardId(104),
      sampleColumnId('Done'),
      1,
    ])
    await waitFor(() => expect(pending()).toEqual([]))
    await settle()
    expectNoMessages(messages)
    expect(loads()).toBe(1)
  })

  // tests.md: web-card-dnd-and-filter C28
  it('reloads the board list after a saved move', async () => {
    const { queryClient, boards, load, mountQueue } = setup()
    await load()
    queryClient.setQueryData(boardsKeys.all, boards.boards())
    const queue = mountQueue()

    await queue.start(move115ToReview)

    await waitFor(() =>
      expect(queryClient.getQueryState(boardsKeys.all)?.isInvalidated).toBe(
        true,
      ),
    )
  })
})

describe('a board that is no longer cached or no longer exists', () => {
  // tests.md: web-card-dnd-and-filter C27
  it('uses the column name of the drop when the board was removed from the cache', async () => {
    const { queryClient, boardView, load, mountQueue, release } = setup()
    await load()
    const releaseMove = boardView.holdNext('moveCard')
    boardView.failNext('moveCard', OTHER)
    const queue = mountQueue()
    await queue.start(move115ToReview)

    act(() =>
      queryClient.removeQueries({
        queryKey: boardViewKeys.detail(CARDIGAN_BOARD_ID),
      }),
    )
    await release(releaseMove)

    expect(queue.messages.onFailed.mock.calls).toEqual([
      [move115ToReview, 'In progress'],
    ])
  })

  // tests.md: web-card-dnd-and-filter C44
  it.each<
    [
      string,
      BoardViewErrorKind,
      boolean,
      { failed: [CardMove, string][]; stale: [CardMove][] },
    ]
  >([
    [
      'nothing for a stale move while the board is open',
      STALE,
      true,
      { failed: [], stale: [] },
    ],
    [
      'only the failure for a failed move while the board is open',
      OTHER,
      true,
      { failed: [[move115ToReview, 'In progress']], stale: [] },
    ],
    [
      'a stale move after the user left',
      STALE,
      false,
      { failed: [], stale: [[move115ToReview]] },
    ],
    [
      'only the failure for a failed move after the user left',
      OTHER,
      false,
      { failed: [[move115ToReview, 'In progress']], stale: [] },
    ],
  ])(
    'when the reload finds no board, reports %s',
    async (_, failure, isBoardViewOpen, expected) => {
      const { queryClient, boards, boardView, cached, load, loads, ...env } =
        setup()
      await load()
      queryClient.setQueryData(boardsKeys.all, boards.boards())
      if (isBoardViewOpen) env.mountBoardView()
      const releaseMove = boardView.holdNext('moveCard')
      boardView.failNext('moveCard', failure)
      const queue = env.mountQueue()
      await queue.start(move115ToReview)

      await boards.deleteBoard(CARDIGAN_BOARD_ID)
      await env.release(releaseMove)
      await waitFor(() => expect(loads()).toBe(2))
      await settle()

      expect(queue.messages.onFailed.mock.calls).toEqual(expected.failed)
      expect(queue.messages.onStale.mock.calls).toEqual(expected.stale)
      expect(queue.messages.onReloadFailed).not.toHaveBeenCalled()
      if (!isBoardViewOpen) {
        expect(cached()).toBeUndefined()
        expect(
          queryClient
            .getQueryData<BoardSummary[]>(boardsKeys.all)
            ?.map((board) => board.id),
        ).not.toContain(CARDIGAN_BOARD_ID)
      }
    },
  )
})

describe('keeping the board cached', () => {
  const waitPastGcTime = () =>
    act(() => vi.advanceTimersByTimeAsync(GC_TIME_MS + 1000))

  async function startAndLeave(...moves: CardMove[]) {
    vi.useFakeTimers()
    onTestFinished(() => {
      vi.useRealTimers()
    })
    const { queryClient, boardView, cached, load, mountQueue } =
      setup(createQueryClient())
    onTestFinished(() => queryClient.clear())
    await load()
    const releases = moves.map(() => boardView.holdNext('moveCard'))
    const queue = mountQueue()
    queue.drop(...moves)
    await act(() => vi.advanceTimersByTimeAsync(100))
    expect(boardView.calls('moveCard')).toHaveLength(1)
    act(() =>
      updateCachedBoard(queryClient, CARDIGAN_BOARD_ID, (board) =>
        renameColumn(board, {
          id: sampleColumnId('In progress'),
          name: 'Doing',
          position: 1,
        }),
      ),
    )
    queue.unmount()
    const release = async (index: number) => {
      await act(async () => releases[index]!())
      await act(() => vi.advanceTimersByTimeAsync(100))
    }
    return { boardView, cached, release, messages: queue.messages }
  }

  // tests.md: web-card-dnd-and-filter C48
  it('names the current column of a later move long after the user left', async () => {
    const { boardView, cached, release, messages } = await startAndLeave(
      move115ToReview,
      move118Down,
    )

    await waitPastGcTime()
    expect(cached()).toBeDefined()
    await release(0)
    await waitPastGcTime()
    expect(cached()).toBeDefined()
    boardView.failNext('moveCard', OTHER)
    await release(1)

    expect(messages.onFailed.mock.calls).toEqual([[move118Down, 'To do']])
  })

  // tests.md: web-card-dnd-and-filter C48
  it('lets go of the board after its last move', async () => {
    const { cached, release } = await startAndLeave(
      move115ToReview,
      move118Down,
    )

    await waitPastGcTime()
    expect(cached()).toBeDefined()
    await release(0)
    await waitPastGcTime()
    expect(cached()).toBeDefined()
    await release(1)
    await waitPastGcTime()

    expect(cached()).toBeUndefined()
  })

  // tests.md: web-card-dnd-and-filter C48
  it('uses the new name of a renamed column long after the user left', async () => {
    const { boardView, cached, release, messages } =
      await startAndLeave(move115ToReview)

    await waitPastGcTime()
    expect(cached()).toBeDefined()
    boardView.failNext('moveCard', OTHER)
    await release(0)

    expect(messages.onFailed.mock.calls).toEqual([[move115ToReview, 'Doing']])
  })
})

describe('leave prompt', () => {
  async function startOnTwoBoards(firstFailure?: BoardViewErrorKind) {
    const env = setup()
    await env.load()
    const otherBoard = await env.load(OTHER_BOARD_ID)
    const releaseFirst = env.boardView.holdNext('moveCard')
    const releaseOther = env.boardView.holdNext('moveCard')
    if (firstFailure) env.boardView.failNext('moveCard', firstFailure)
    const queue = env.mountQueue()
    const otherQueue = env.mountQueue(OTHER_BOARD_ID)
    expect(showsLeavePrompt()).toBe(false)
    await queue.start(move115ToReview)
    await otherQueue.start(moveDown(otherBoard, 0))
    queue.unmount()
    otherQueue.unmount()
    expect(showsLeavePrompt()).toBe(true)

    const expectPromptForNewMove = async () => {
      const releaseNew = env.boardView.holdNext('moveCard')
      const newQueue = env.mountQueue()
      await newQueue.start(move118Down)
      expect(showsLeavePrompt()).toBe(true)
      await env.release(releaseNew)
    }
    return { ...env, releaseFirst, releaseOther, expectPromptForNewMove }
  }

  // tests.md: web-card-dnd-and-filter C49
  it('stays until the last move of every board has ended, not until the reload has', async () => {
    const env = await startOnTwoBoards(OTHER)
    const releaseLoad = env.boardView.holdNext('loadBoard')

    await env.release(env.releaseFirst)
    expect(env.loads()).toBe(2)
    expect(showsLeavePrompt()).toBe(true)

    await env.release(env.releaseOther)
    expect(showsLeavePrompt()).toBe(false)

    await env.expectPromptForNewMove()
    await env.release(releaseLoad)
  })

  // tests.md: web-card-dnd-and-filter C49
  it('goes with the last dropped move while the requests still run', async () => {
    const env = await startOnTwoBoards()

    act(() => dropCardMoves(env.queryClient, CARDIGAN_BOARD_ID))
    expect(showsLeavePrompt()).toBe(true)

    act(() => dropCardMoves(env.queryClient, OTHER_BOARD_ID))
    expect(showsLeavePrompt()).toBe(false)

    await env.expectPromptForNewMove()
    await env.release(env.releaseFirst)
    await env.release(env.releaseOther)
  })

  // tests.md: web-card-dnd-and-filter C49
  it('goes with the session while the requests still run', async () => {
    const env = await startOnTwoBoards()

    act(() => endSession(env.queryClient))
    expect(showsLeavePrompt()).toBe(false)

    await env.expectPromptForNewMove()
    await env.release(env.releaseFirst)
    await env.release(env.releaseOther)
  })
})
