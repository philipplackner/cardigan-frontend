import {
  act,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { createTestQueryClient } from '@/core/api/queryClient'
import { useDeleteBoard } from '../../api/boardsQueries'
import { createInMemoryBoardsDataAccess } from '../../testing/createInMemoryBoardsDataAccess'
import { boardViewQueryOptions } from '../api/boardViewQueries'
import { useMoveCard } from '../api/cardMoveQueue'
import { BoardViewTestProviders } from '../testing/BoardViewTestProviders'
import {
  createCardDrag,
  isBefore,
  moveCall,
  moveToasts,
  settle,
  toastCount,
} from '../testing/cardDrag'
import { createInMemoryBoardViewDataAccess } from '../testing/createInMemoryBoardViewDataAccess'
import { labelListWith, renderBoardView } from '../testing/renderBoardView'
import {
  CARDIGAN_BOARD_ID,
  sampleCardId,
  sampleColumnId,
} from '../testing/sampleBoardContent'
import type { BoardColumn } from '../types'
import type { CardMove } from '../utils/cardMoves'

const OTHER_BOARD_ID = '00000000-0000-4000-8000-000000000002'

type Options = Parameters<typeof renderBoardView>[0]

async function setup(options?: Options) {
  const view = await renderBoardView(options)
  await view.loaded()
  return { ...view, ...createCardDrag(view) }
}

const rename = (name: string, newName: string) => (columns: BoardColumn[]) =>
  columns.map((column) =>
    column.name === name ? { ...column, name: newName } : column,
  )

const withoutCard = (number: number) => (columns: BoardColumn[]) =>
  columns.map((column) => ({
    ...column,
    cards: column.cards.filter((card) => card.number !== number),
  }))

describe('deleting the board while moves are unsaved', () => {
  async function setupWithDelete() {
    const view = await setup()
    const releaseMove = view.boardView.holdNext('moveCard')
    const releaseDelete = view.boards.holdNext('deleteBoard')
    const confirmDelete = async () => {
      await view.pickFromBoardMenu('Delete board')
      await view.user.click(
        within(screen.getByRole('dialog')).getByRole('button', {
          name: 'Delete board',
        }),
      )
    }
    return { ...view, releaseMove, releaseDelete, confirmDelete }
  }

  // tests.md: web-card-dnd-and-filter C25
  it('never sends a move that waited for the delete', async () => {
    const view = await setupWithDelete()
    await view.move115ToReview()
    await view.move118Down()
    await view.confirmDelete()

    await view.release(view.releaseMove)
    expect(view.sent()).toEqual([moveCall(115, 'Review', 2)])

    await view.release(view.releaseDelete)
    await waitFor(() => expect(view.onBoardGone).toHaveBeenCalledTimes(1))
    expect(view.sent()).toHaveLength(1)
    expect(toastCount()).toBe(0)
  })

  // tests.md: web-card-dnd-and-filter C25
  it('drops the moves when a rename finds no board', async () => {
    const view = await setup()
    const releaseMove = view.boardView.holdNext('moveCard')
    await view.move115ToReview()
    await view.move118Down()
    await act(() => view.boards.deleteBoard(CARDIGAN_BOARD_ID))
    await view.pickFromBoardMenu('Rename board')
    const dialog = within(screen.getByRole('dialog'))
    const name = dialog.getByRole('textbox', { name: 'Name' })
    await view.user.clear(name)
    await view.user.type(name, 'Cardigan v2')
    await view.user.click(dialog.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(view.onBoardGone).toHaveBeenCalledTimes(1))

    await view.release(releaseMove)

    expect(view.sent()).toEqual([moveCall(115, 'Review', 2)])
    expect(toastCount()).toBe(1)
    expect(
      screen.getByText('“Cardigan v1” no longer exists.'),
    ).toBeInTheDocument()
  })

  // tests.md: web-card-dnd-and-filter C25
  it('still reports a move that fails while the delete runs', async () => {
    const view = await setupWithDelete()
    view.boardView.failNext('moveCard', { kind: 'other' })
    await view.move115ToReview()
    await view.move118Down()
    await view.confirmDelete()

    await view.release(view.releaseMove)

    expect(
      screen.getByText(moveToasts.failed(115, 'In progress')),
    ).toBeInTheDocument()
    expect(view.onBoardGone).not.toHaveBeenCalled()
    await view.release(view.releaseDelete)
  })

  describe('without a mounted board view', () => {
    const move = (
      number: number,
      column: string,
      afterCard: number,
      index: number,
    ): CardMove => ({
      cardId: sampleCardId(number),
      displayId: `CRD-${number}`,
      columnId: sampleColumnId(column),
      anchor: { kind: 'after', cardId: sampleCardId(afterCard) },
      index,
      fromColumnName: number === 115 ? 'In progress' : 'To do',
    })

    async function startMovesAndDelete(
      deletedBoardId: string,
      prepare?: (
        boards: ReturnType<typeof createInMemoryBoardsDataAccess>,
      ) => void,
    ) {
      const queryClient = createTestQueryClient()
      const boards = createInMemoryBoardsDataAccess()
      const boardView = createInMemoryBoardViewDataAccess(boards)
      prepare?.(boards)
      const messages = {
        onFailed: vi.fn(),
        onStale: vi.fn(),
        onReloadFailed: vi.fn(),
      }
      await queryClient.fetchQuery(
        boardViewQueryOptions(boardView, CARDIGAN_BOARD_ID),
      )
      const { result } = renderHook(
        () => ({
          queue: useMoveCard(CARDIGAN_BOARD_ID, messages),
          deleteBoard: useDeleteBoard(),
        }),
        {
          wrapper: ({ children }: { children: ReactNode }) => (
            <BoardViewTestProviders
              queryClient={queryClient}
              boards={boards}
              boardView={boardView}
            >
              {children}
            </BoardViewTestProviders>
          ),
        },
      )
      const releaseMove = boardView.holdNext('moveCard')
      const releaseDelete = boards.holdNext('deleteBoard')
      act(() => result.current.queue.moveCard(move(115, 'Review', 106, 2)))
      act(() => result.current.queue.moveCard(move(118, 'To do', 121, 1)))
      await settle()
      act(() => result.current.deleteBoard.mutate(deletedBoardId))
      await settle()
      const release = async (releaseHold: () => void) => {
        await act(async () => releaseHold())
        await settle()
      }
      return {
        queryClient,
        boardView,
        messages,
        releaseMove: () => release(releaseMove),
        releaseDelete: () => release(releaseDelete),
      }
    }

    // tests.md: web-card-dnd-and-filter C25
    it('sends the waiting move at once while another board is deleted', async () => {
      const { boardView, releaseMove, releaseDelete } =
        await startMovesAndDelete(OTHER_BOARD_ID)

      await releaseMove()

      expect(boardView.calls('moveCard')).toEqual([
        moveCall(115, 'Review', 2),
        moveCall(118, 'To do', 1),
      ])
      await releaseDelete()
    })

    // tests.md: web-card-dnd-and-filter C25
    it.each(['fails', 'succeeds'])(
      'never sends the waiting move when the session ends during the delete, which then %s',
      async (ending) => {
        const { queryClient, boardView, messages, releaseMove, releaseDelete } =
          await startMovesAndDelete(CARDIGAN_BOARD_ID, (boards) => {
            if (ending === 'fails') {
              boards.failNext('deleteBoard', { kind: 'other' })
            }
          })
        await releaseMove()

        act(() => queryClient.clear())
        await releaseDelete()

        expect(boardView.calls('moveCard')).toEqual([
          moveCall(115, 'Review', 2),
        ])
        expect(boardView.calls('loadBoard')).toHaveLength(1)
        expect(messages.onFailed).not.toHaveBeenCalled()
        expect(messages.onStale).not.toHaveBeenCalled()
        expect(messages.onReloadFailed).not.toHaveBeenCalled()
      },
    )
  })
})

describe('a lifted card', () => {
  // tests.md: web-card-dnd-and-filter C33
  it('that a filter hides ends the drag and keeps an open form', async () => {
    const view = await setup()
    await view.user.click(
      view.content().getByRole('button', { name: 'Add column' }),
    )
    const nameField = () => screen.getByRole('textbox', { name: 'Name' })
    await view.user.type(nameField(), 'Blocked')
    await view.pressOn(115, 'Space', 'Right')
    expect(view.indicators()).toHaveLength(1)

    view.setFilter({ text: 'vps' })
    await settle()

    expect(view.indicators()).toHaveLength(0)
    expect(view.announcement()).not.toMatch(/Move canceled|dropped/)
    expect(view.sent()).toEqual([])
    expect(nameField()).toHaveValue('Blocked')

    view.setFilter({})
    expect(view.cardsIn('In progress')).toEqual([109, 112, 115])
    await view.pressOn(115, 'Space')
    expect(view.gap()).toBe(view.tile(115))
    expect(view.announcement()).toMatch(/^Picked up CRD-115\./)
  })

  // tests.md: web-card-dnd-and-filter C37
  it('keeps the keys for the drag until it ends', async () => {
    const view = await setup()
    const keyDowns: KeyboardEvent[] = []
    const record = (event: KeyboardEvent) => keyDowns.push(event)
    window.addEventListener('keydown', record, { capture: true })
    onTestFinished(() =>
      window.removeEventListener('keydown', record, { capture: true }),
    )
    await view.pressOn(118, 'Space')

    await view.press('Tab')
    expect(view.tile(118)).toHaveFocus()

    view.scrollCalls.length = 0
    await view.press('Right')
    expect(keyDowns.at(-1)).toMatchObject({
      key: 'ArrowRight',
      defaultPrevented: true,
    })
    const inProgress = view
      .content()
      .getByRole('region', { name: 'In progress' })
    expect(
      view.scrollCalls
        .filter(({ element }) => inProgress.contains(element))
        .map(({ options }) => options),
    ).toContainEqual({ block: 'nearest', inline: 'nearest' })

    await view.press('Escape', 'Tab')
    expect(view.tile(118)).not.toHaveFocus()
    expect(document.body).not.toHaveFocus()
  })
})

describe('focus after an undone move', () => {
  // tests.md: web-card-dnd-and-filter C34
  it('follows the card back to its old column', async () => {
    const view = await setup()
    const release = view.boardView.holdNext('moveCard')
    view.boardView.failNext('moveCard', { kind: 'other' })
    await view.move115ToReview()
    expect(view.cardsIn('Review')).toEqual([104, 106, 115])

    await view.release(release)

    await waitFor(() =>
      expect(view.cardsIn('In progress')).toEqual([109, 112, 115]),
    )
    await waitFor(() => expect(view.tile(115)).toHaveFocus())
  })

  // tests.md: web-card-dnd-and-filter C34
  it('stays where the user moved it', async () => {
    const view = await setup()
    const release = view.boardView.holdNext('moveCard')
    view.boardView.failNext('moveCard', { kind: 'other' })
    await view.move115ToReview()
    act(() => view.refreshButton().focus())

    await view.release(release)

    expect(
      screen.getByText(moveToasts.failed(115, 'In progress')),
    ).toBeInTheDocument()
    expect(view.cardsIn('In progress')).toEqual([109, 112, 115])
    expect(view.refreshButton()).toHaveFocus()
  })
})

describe('failed moves', () => {
  // tests.md: web-card-dnd-and-filter C47
  it('show only the message of the last one', async () => {
    const view = await setup()
    const releases = [1, 2].map(() => {
      view.boardView.failNext('moveCard', { kind: 'other' })
      return view.boardView.holdNext('moveCard')
    })
    await view.move115ToReview()
    await view.move118Down()

    await view.release(releases[0]!)
    expect(
      screen.getByText(moveToasts.failed(115, 'In progress')),
    ).toBeInTheDocument()

    await view.release(releases[1]!)
    expect(
      screen.getByText(moveToasts.failed(118, 'To do')),
    ).toBeInTheDocument()
    expect(screen.queryByText(moveToasts.failed(115, 'In progress'))).toBeNull()
    expect(toastCount()).toBe(1)
  })

  // tests.md: web-card-dnd-and-filter C36
  it('load the board again without the labels', async () => {
    const onReload = vi.fn()
    const view = await setup({ labelList: labelListWith({ onReload }) })
    view.boardView.failNext('moveCard', { kind: 'other' })

    await view.move115ToReview()

    await waitFor(() => expect(view.loads()).toBe(2))
    await settle()
    expect(onReload).not.toHaveBeenCalled()
  })
})

describe('a column with an open quick add', () => {
  // tests.md: web-card-dnd-and-filter C46
  it('shows the drop line before the form when no card matches', async () => {
    const view = await setup()
    await view.user.click(
      view.content().getByRole('button', { name: 'Add card to “Done”' }),
    )
    const field = () => screen.getByRole('textbox', { name: 'Card title' })
    await view.user.type(field(), 'Write docs')
    view.setFilter({ text: 'vps' })
    expect(view.shownCards()).toEqual([106])

    await view.pressOn(106, 'Space', 'Right')

    expect(isBefore(view.indicatorIn('Done'), field())).toBe(true)
    expect(view.column('Done').getByRole('textbox')).toBe(field())
    expect(view.column('Done').queryByText('No matching cards')).toBeNull()

    await view.press('Space')

    expect(view.cardsIn('Done')).toEqual([106])
    expect(field()).toHaveValue('Write docs')
  })
})

describe('a board that changes during a keyboard move', () => {
  type Keys = ('Space' | 'Right')[]
  type View = Awaited<ReturnType<typeof setup>>

  async function liftDuringRefresh(keys: Keys) {
    const view = await setup()
    return { ...view, ...(await liftOn(view, 115, keys)) }
  }

  async function liftOn(view: View, number: number, keys: Keys) {
    const releaseLoad = view.boardView.holdNext('loadBoard')
    await view.user.click(view.refreshButton())
    await view.pressOn(number, ...keys)
    const changeAndLoad = async (
      change: (columns: BoardColumn[]) => BoardColumn[],
    ) => {
      view.boardView.changeBoard(CARDIGAN_BOARD_ID, change)
      await view.release(releaseLoad)
      await waitFor(() =>
        expect(view.refreshButton()).not.toHaveAttribute('aria-busy', 'true'),
      )
    }
    return { changeAndLoad }
  }

  // tests.md: web-card-dnd-and-filter C53
  it('moves a target past the new end to the end and announces it', async () => {
    const view = await liftDuringRefresh(['Space', 'Right'])

    await view.changeAndLoad(withoutCard(106))

    expect(view.announcement()).toBe('CRD-115, position 2 of 2 in Review.')
    expect(isBefore(view.tile(104), view.indicatorIn('Review'))).toBe(true)

    await view.press('Space')
    await waitFor(() =>
      expect(view.sent()).toEqual([moveCall(115, 'Review', 1)]),
    )
    await settle()

    // In the card's own column
    const second = await liftOn(view, 127, ['Space'])
    expect(view.announcement()).toMatch(/^Picked up CRD-127\. Position 4 of 4 /)

    await second.changeAndLoad(withoutCard(124))

    expect(view.announcement()).toBe('CRD-127, position 3 of 3 in To do.')
    expect(view.indicators()).toHaveLength(0)

    await view.press('Space')
    await settle()
    expect(view.sent()).toHaveLength(1)
  })

  // tests.md: web-card-dnd-and-filter C53
  it('names a renamed target column at the drop', async () => {
    const view = await liftDuringRefresh(['Space', 'Right'])
    const before = view.announcement()
    expect(before).toBe('CRD-115, position 3 of 3 in Review.')

    await view.changeAndLoad(rename('Review', 'QA'))
    expect(view.column('QA')).toBeDefined()
    expect(view.announcement()).toBe(before)

    await view.press('Space')
    expect(view.announcement()).toBe('CRD-115 dropped in QA, position 3 of 3.')
  })

  // tests.md: web-card-dnd-and-filter C53
  it('names a renamed source column after a cancel', async () => {
    const view = await liftDuringRefresh(['Space'])
    const before = view.announcement()
    expect(before).toMatch(/^Picked up CRD-115\./)

    await view.changeAndLoad(rename('In progress', 'Doing'))
    expect(view.column('Doing')).toBeDefined()
    expect(view.announcement()).toBe(before)

    await view.press('Escape')
    expect(view.announcement()).toBe('Move canceled. CRD-115 is back in Doing.')
  })

  // tests.md: web-card-dnd-and-filter C53
  it('goes on without an announcement when another column changes', async () => {
    const view = await liftDuringRefresh(['Space', 'Right'])
    const before = view.announcement()

    await view.changeAndLoad((columns) =>
      columns.map((column) =>
        column.name === 'Done'
          ? {
              ...column,
              cards: [
                ...column.cards,
                {
                  id: 'elsewhere',
                  number: 200,
                  title: 'Added elsewhere',
                  description: '',
                  position: 3,
                  labels: [],
                },
              ],
            }
          : column,
      ),
    )
    expect(view.cardsIn('Done')).toEqual([101, 102, 103, 200])
    expect(view.announcement()).toBe(before)
    expect(view.gap()).toBe(view.tile(115))

    await view.press('Space')
    await waitFor(() =>
      expect(view.sent()).toEqual([moveCall(115, 'Review', 2)]),
    )
    await settle()

    // With a target that isn't at the end of its column
    const second = await liftOn(view, 118, ['Space', 'Right'])
    expect(view.announcement()).toBe('CRD-118, position 1 of 3 in In progress.')

    await second.changeAndLoad(withoutCard(200))

    expect(view.cardsIn('Done')).toEqual([101, 102, 103])
    expect(view.announcement()).toBe('CRD-118, position 1 of 3 in In progress.')
    expect(isBefore(view.indicatorIn('In progress'), view.tile(109))).toBe(true)

    await view.press('Space')
    await waitFor(() =>
      expect(view.sent()).toEqual([
        moveCall(115, 'Review', 2),
        moveCall(118, 'In progress', 0),
      ]),
    )
  })
})
