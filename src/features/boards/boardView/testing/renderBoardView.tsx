import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSyncExternalStore } from 'react'
import { onTestFinished, vi } from 'vitest'
import { createTestQueryClient } from '@/core/api/queryClient'
import { installMatchMediaStub } from '@/core/testing/matchMediaStub'
import {
  createInMemoryBoardsDataAccess,
  type InMemoryBoardsDataAccess,
} from '../../testing/createInMemoryBoardsDataAccess'
import { BoardViewRoot } from '../components/BoardViewRoot'
import type { BoardViewCallbacks } from '../hooks/useBoardViewModel'
import {
  EMPTY_BOARD_FILTER,
  type BoardFilter,
  type BoardLabelList,
} from '../types'
import { BoardViewTestProviders } from './BoardViewTestProviders'
import {
  installResizeObserverStub,
  installScrollIntoViewStub,
} from './domStubs'
import {
  createInMemoryBoardViewDataAccess,
  type InMemoryBoardViewDataAccess,
} from './createInMemoryBoardViewDataAccess'
import { CARDIGAN_BOARD_ID, sampleCardLabels } from './sampleBoardContent'

/** A label list for tests: ready, confirmed and with the seven Figma labels unless `change` says otherwise. */
export function labelListWith(
  change: Partial<BoardLabelList> = {},
): BoardLabelList {
  return {
    status: 'ready',
    labels: sampleCardLabels,
    isConfirmed: true,
    onReload: () => {},
    ...change,
  }
}

type HostState = {
  boardId: string
  filter: BoardFilter
  labelList: BoardLabelList
  /** False while the user is on another page. */
  isBoardOpen: boolean
}

// What the app layer keeps: the open page, the filter and the labels.
function createHostStore(initial: HostState) {
  let state = initial
  const listeners = new Set<() => void>()
  return {
    get: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    update(change: Partial<HostState>) {
      state = { ...state, ...change }
      listeners.forEach((listener) => listener())
    },
  }
}

type BoardViewHostProps = {
  store: ReturnType<typeof createHostStore>
  callbacks: BoardViewCallbacks
  onFilterChange: (filter: BoardFilter) => void
}

function BoardViewHost({
  store,
  callbacks,
  onFilterChange,
}: BoardViewHostProps) {
  const { boardId, filter, labelList, isBoardOpen } = useSyncExternalStore(
    store.subscribe,
    store.get,
  )
  if (!isBoardOpen) return <h1>Another page</h1>
  return (
    <BoardViewRoot
      boardId={boardId}
      filter={filter}
      onFilterChange={onFilterChange}
      labelList={labelList}
      {...callbacks}
    />
  )
}

type Options = {
  boardId?: string
  /** Prepare the fakes before the first render, for example to hold or fail the first load. */
  prepare?: (fakes: {
    boards: InMemoryBoardsDataAccess
    boardView: InMemoryBoardViewDataAccess
  }) => void
  /** Load the board list first, so the header knows the board's name while it loads. */
  withBoardList?: boolean
  /** The filter the host starts with. None by default. */
  filter?: Partial<BoardFilter>
  /** The user's labels. The seven Figma labels by default. */
  labelList?: BoardLabelList
  isPhone?: boolean
  /** The window width in px at the start, with a height that isn't a phone's. Replaces `isPhone`. */
  width?: number
}

/**
 * Renders `BoardViewRoot` with both in-memory data accesses over one store and spy callbacks, in a
 * host that keeps the filter like the app layer does.
 */
export async function renderBoardView({
  boardId = CARDIGAN_BOARD_ID,
  prepare,
  withBoardList = false,
  filter,
  labelList = labelListWith(),
  isPhone = false,
  width,
}: Options = {}) {
  installResizeObserverStub()
  const scrollCalls = installScrollIntoViewStub()
  const media = installMatchMediaStub(isPhone)
  if (width !== undefined) media.setWidth(width)
  onTestFinished(() => media.restore())
  const boards = createInMemoryBoardsDataAccess()
  const boardView = createInMemoryBoardViewDataAccess(boards)
  const queryClient = createTestQueryClient()
  if (withBoardList) {
    queryClient.setQueryData(['boards'], await boards.listBoards())
  }
  prepare?.({ boards, boardView })
  const callbacks = {
    onOpenCard: vi.fn(),
    onExport: vi.fn(),
    onBack: vi.fn(),
    onBoardGone: vi.fn(),
    onNotFound: vi.fn(),
  }
  const store = createHostStore({
    boardId,
    filter: { ...EMPTY_BOARD_FILTER, ...filter },
    labelList,
    isBoardOpen: true,
  })
  const onFilterChange = vi.fn((next: BoardFilter) =>
    store.update({ filter: next }),
  )
  const user = userEvent.setup()
  render(
    <BoardViewTestProviders
      queryClient={queryClient}
      boards={boards}
      boardView={boardView}
    >
      <BoardViewHost
        store={store}
        callbacks={callbacks}
        onFilterChange={onFilterChange}
      />
    </BoardViewTestProviders>,
  )
  const updateHost = (change: Partial<HostState>) =>
    act(() => store.update(change))
  const content = () => within(screen.getByTestId('board-content'))
  const appBar = () => within(screen.getByTestId('app-bar'))
  const region = (name: string) =>
    // `hidden` because an open sheet hides the board from assistive technology.
    content().getByRole('region', { name, hidden: true })
  const numbersIn = (container: HTMLElement) =>
    within(container)
      .queryAllByRole('button', { name: /^CRD-/, hidden: true })
      .filter((tile) => !tile.closest('[data-testid="drag-copy"]'))
      .map((tile) =>
        Number(/CRD-(\d+)/.exec(tile.getAttribute('aria-label') ?? '')?.[1]),
      )
  return {
    user,
    scrollCalls,
    queryClient,
    boards,
    boardView,
    ...callbacks,
    onFilterChange,
    content,
    appBar,
    column: (name: string) => within(region(name)),
    /** The tile of a card by the number in its display ID. */
    tile: (number: number) =>
      content().getByRole('button', { name: new RegExp(`^CRD-${number},`) }),
    queryTile: (number: number) =>
      content().queryByRole('button', { name: new RegExp(`^CRD-${number},`) }),
    /** The numbers of the cards a column shows, in DOM order. */
    cardsIn: (name: string) => numbersIn(region(name)),
    /** The numbers of all cards the board shows, in DOM order. */
    shownCards: () => numbersIn(screen.getByTestId('board-content')),
    refreshButton: () => screen.getByRole('button', { name: 'Refresh' }),
    rerenderWith: (id: string) => updateHost({ boardId: id }),
    /** Waits until the board's columns show. */
    loaded: () => content().findByRole('region', { name: 'To do' }),
    /** The host gives the board view another filter, for example after Back. */
    setFilter: (next: Partial<BoardFilter>) =>
      updateHost({ filter: { ...EMPTY_BOARD_FILTER, ...next } }),
    setLabelList: (next: BoardLabelList) => updateHost({ labelList: next }),
    /** Switches between the phone and the wide layout, like a window resize. */
    setPhone: (isPhoneNow: boolean) => act(() => media.setPhone(isPhoneNow)),
    /** Resizes the window to a width in px, with a height that isn't a phone's. */
    setWidth: (next: number) => act(() => media.setWidth(next)),
    /** Opens another page of the app. The providers stay. */
    leaveBoard: () => updateHost({ isBoardOpen: false }),
    returnToBoard: () => updateHost({ isBoardOpen: true }),
    otherPage: () => screen.queryByRole('heading', { name: 'Another page' }),
    act,
  }
}

export type BoardViewHarness = Awaited<ReturnType<typeof renderBoardView>>
