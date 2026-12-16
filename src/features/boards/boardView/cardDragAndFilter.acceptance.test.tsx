import { act, screen, waitFor, within } from '@testing-library/react'
// eslint-disable-next-line no-restricted-imports -- user-event can't send coordinates to the document or a lone click
import { fireEvent } from '@testing-library/react'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import {
  createCardDrag,
  isBefore,
  moveCall,
  moveToasts,
  nextTick,
  settle,
  toastCount,
  type DragKey,
} from './testing/cardDrag'
import type { InMemoryBoardViewDataAccess } from './testing/createInMemoryBoardViewDataAccess'
import { labelListWith, renderBoardView } from './testing/renderBoardView'
import {
  CARDIGAN_BOARD_ID,
  sampleCardId,
  sampleCardLabels,
  sampleLabelId,
} from './testing/sampleBoardContent'

type Options = Parameters<typeof renderBoardView>[0]
type Columns = Parameters<
  Parameters<InMemoryBoardViewDataAccess['changeBoard']>[1]
>[0]
type Layout = 'desktop' | 'phone'

const ALL_CARDS = [118, 121, 124, 127, 109, 112, 115, 104, 106, 101, 102, 103]
const API_CARDS = [118, 121, 127, 109, 104, 101]
const COLUMNS = ['To do', 'In progress', 'Review', 'Done']
const LAYOUTS: [Layout][] = [['desktop'], ['phone']]

const labelIds = (...names: string[]) => names.map(sampleLabelId)

const UNUSED = { id: 'unused', name: 'unused', color: 'slate' } as const
const withUnusedLabel = () =>
  labelListWith({ labels: [...sampleCardLabels, UNUSED] })

const withoutCard = (number: number) => (columns: Columns) =>
  columns.map((column) => ({
    ...column,
    cards: column.cards.filter((card) => card.number !== number),
  }))

const withoutColumn = (name: string) => (columns: Columns) =>
  columns.filter((column) => column.name !== name)

const emptied = (name: string) => (columns: Columns) =>
  columns.map((column) =>
    column.name === name ? { ...column, cards: [] } : column,
  )

const beforeLoad =
  (change: (columns: Columns) => Columns): NonNullable<Options>['prepare'] =>
  ({ boardView }) =>
    boardView.changeBoard(CARDIGAN_BOARD_ID, change)

async function setup(options?: Options) {
  const view = await renderBoardView(options)
  await view.loaded()
  return withHelpers(view)
}

function withHelpers(view: Awaited<ReturnType<typeof renderBoardView>>) {
  const { user, content, appBar, boardView } = view
  const header = () =>
    within(
      screen
        .getAllByRole('banner', { hidden: true })
        .find((element) => !screen.getByTestId('app-bar').contains(element))!,
    )
  const searchField = () =>
    screen.getByRole('textbox', { name: 'Search cards' })
  const querySearchField = () =>
    screen.queryByRole('textbox', { name: 'Search cards' })
  const phoneSearchButton = () =>
    appBar().getByRole('button', { name: 'Search cards' })
  const button = (name: string | RegExp) => screen.getByRole('button', { name })
  const queryButton = (name: string | RegExp) =>
    screen.queryByRole('button', { name })
  const filterList = () =>
    screen.getByRole('dialog', { name: 'Filter by label' })
  const queryFilterList = () =>
    screen.queryByRole('dialog', { name: 'Filter by label' })
  const openFilterList = async () => {
    await user.click(button(/^(Labels|Filter by label)/))
    return within(filterList())
  }
  const checkLabel = (name: string) =>
    user.click(within(filterList()).getByRole('checkbox', { name }))
  const menuButton = (column: string) =>
    content().getByRole('button', { name: `Actions for column “${column}”` })
  const pickFromColumnMenu = async (column: string, item: string) => {
    await user.click(menuButton(column))
    const menu = within(await screen.findByRole('menu'))
    await user.click(menu.getByRole('menuitem', { name: item }))
  }
  const quickAddField = () =>
    screen.getByRole('textbox', { name: 'Card title' })
  const openQuickAdd = async (column: string, text: string) => {
    await user.click(
      content().getByRole('button', { name: `Add card to “${column}”` }),
    )
    await user.type(quickAddField(), text)
  }
  const cardDrag = createCardDrag(view)
  return {
    ...view,
    ...cardDrag,
    header,
    searchField,
    querySearchField,
    phoneSearchButton,
    button,
    queryButton,
    filterList,
    queryFilterList,
    openFilterList,
    checkLabel,
    menuButton,
    pickFromColumnMenu,
    quickAddField,
    openQuickAdd,
    dialog: () => within(screen.getByRole('dialog')),
    result: () => screen.getByTestId('filter-result').textContent?.trim(),
    changeBoard: (change: (columns: Columns) => Columns) =>
      boardView.changeBoard(CARDIGAN_BOARD_ID, change),
    clearFilters: () => user.click(button('Clear filters')),
    // Prepares the next moves: each is held, and fails when a kind is given.
    holdMoves: (...failures: ('other' | 'outOfRange' | null)[]) =>
      failures.map((kind) => {
        if (kind) boardView.failNext('moveCard', { kind })
        return boardView.holdNext('moveCard')
      }),
    confirmDeleteBoard: async () => {
      await cardDrag.pickFromBoardMenu('Delete board')
      await user.click(
        within(screen.getByRole('dialog')).getByRole('button', {
          name: 'Delete board',
        }),
      )
    },
    deleteBoardElsewhere: () =>
      act(() => view.boards.deleteBoard(CARDIGAN_BOARD_ID)),
    cardsInStored: async (name: string) => {
      const board = await boardView.loadBoard(CARDIGAN_BOARD_ID)
      return board.columns
        .find((column) => column.name === name)
        ?.cards.map((card) => card.number)
    },
    cachedBoardIds: () =>
      view.queryClient
        .getQueryData<{ id: string }[]>(['boards'])
        ?.map((board) => board.id),
  }
}

type Board = Awaited<ReturnType<typeof setup>>

function expectNoDragShows(board: Board) {
  expect(board.indicators()).toHaveLength(0)
  expect(board.gap()).toBeNull()
  expect(board.copy()).toBeNull()
}

function expectStartOrder(board: Board) {
  expect(board.shownCards()).toEqual(ALL_CARDS)
}

const expectToast = async (message: string) =>
  expect(await screen.findByText(message)).toBeInTheDocument()

function expectCheckboxes(container: HTMLElement, names: string[]) {
  expect(within(container).queryAllByRole('checkbox')).toEqual(
    names.map((name) => within(container).getByRole('checkbox', { name })),
  )
}

function showsLeavePrompt() {
  const event = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

describe('dragging a card', () => {
  // tests.md: web-card-dnd-and-filter A01
  it.each([
    [
      'a press that moves by 2 px',
      (tile: HTMLElement) => {
        fireEvent.mouseDown(tile, { button: 0, clientX: 700, clientY: 420 })
        fireEvent.mouseMove(document, { clientX: 702, clientY: 420 })
        fireEvent.mouseUp(document, { clientX: 702, clientY: 420 })
        fireEvent.click(tile, { clientX: 702, clientY: 420 })
      },
    ],
    ['a lone click event', (tile: HTMLElement) => fireEvent.click(tile)],
  ])('opens the card and moves nothing after %s', async (_, click) => {
    const board = await setup()

    click(board.tile(115))
    await settle()

    expect(board.onOpenCard).toHaveBeenCalledTimes(1)
    expect(board.onOpenCard).toHaveBeenCalledWith(sampleCardId(115))
    expect(board.gap()).toBeNull()
    expect(board.announcement()).toBe('')
    expect(board.sent()).toEqual([])
  })

  // tests.md: web-card-dnd-and-filter A02
  it('shows the gap, the copy and the drop line', async () => {
    const board = await setup()

    await board.pressOn(115, 'Space', 'Right', 'Up')

    expect(board.indicators()).toHaveLength(1)
    const indicator = board.indicatorIn('Review')
    expect(isBefore(board.tile(104), indicator)).toBe(true)
    expect(isBefore(indicator, board.tile(106))).toBe(true)

    expect(screen.getAllByTestId('card-gap')).toHaveLength(1)
    expect(board.column('In progress').getByTestId('card-gap')).toBe(
      board.tile(115),
    )
    expect(board.tile(115)).toHaveFocus()

    expect(screen.getAllByTestId('drag-copy')).toHaveLength(1)
    expect(board.copy()).toHaveTextContent('CRD-115')
    expect(board.copy()?.closest('[aria-hidden="true"]')).not.toBeNull()
    expect(screen.getAllByRole('button', { name: /CRD-115/ })).toHaveLength(1)
    expect(board.sent()).toEqual([])
  })

  // tests.md: web-card-dnd-and-filter A03
  it('announces a drop right after the lift and changes nothing', async () => {
    const board = await setup()

    await board.pressOn(115, 'Space')
    expect(board.gap()).toBe(board.tile(115))
    expect(board.indicators()).toHaveLength(0)
    await board.press('Space')

    expect(board.announcement()).toBe(
      'CRD-115 dropped in In progress, position 3 of 3.',
    )
    expectStartOrder(board)
    expect(board.sent()).toEqual([])
  })

  // tests.md: web-card-dnd-and-filter A03
  it('announces a drop back at the old place and changes nothing', async () => {
    const board = await setup()

    await board.pressOn(115, 'Space')
    expect(board.indicators()).toHaveLength(0)
    await board.press('Right')
    expect(board.indicators()).toHaveLength(1)
    await board.press('Left')
    expect(board.indicators()).toHaveLength(0)
    await board.press('Space')

    expect(board.announcement()).toBe(
      'CRD-115 dropped in In progress, position 3 of 3.',
    )
    expectStartOrder(board)
    expect(board.sent()).toEqual([])
  })

  // tests.md: web-card-dnd-and-filter A04
  it('shows the drop line above the box of an empty column', async () => {
    const board = await setup({ prepare: beforeLoad(emptied('Done')) })

    await board.pressOn(104, 'Space', 'Right')

    const box = board.column('Done').getByText('No cards yet')
    expect(isBefore(board.indicatorIn('Done'), box)).toBe(true)
  })

  // tests.md: web-card-dnd-and-filter A05
  it('sends the final position of a move within a column', async () => {
    const board = await setup()

    await board.pressOn(118, 'Space', 'Down', 'Down', 'Space')

    expect(board.cardsIn('To do')).toEqual([121, 124, 118, 127])
    await settle()
    expect(board.sent()).toEqual([moveCall(118, 'To do', 2)])
  })
})

describe('edge hint', () => {
  function stubScroll(left: number) {
    const stub = (property: 'clientWidth' | 'scrollWidth', value: number) =>
      vi.spyOn(Element.prototype, property, 'get').mockReturnValue(value)
    const width = stub('clientWidth', 390)
    const scrollWidth = stub('scrollWidth', 1240)
    const scrollLeft = vi
      .spyOn(Element.prototype, 'scrollLeft', 'get')
      .mockReturnValue(left)
    onTestFinished(() => {
      width.mockRestore()
      scrollWidth.mockRestore()
      scrollLeft.mockRestore()
    })
    return (next: number) => scrollLeft.mockReturnValue(next)
  }
  const hints = () =>
    ['left', 'right'].filter(
      (side) => screen.queryByTestId(`scroll-hint-${side}`) !== null,
    )

  // tests.md: web-card-dnd-and-filter A06
  it.each([
    [0, ['right']],
    [400, ['left', 'right']],
    [850, ['left']],
  ])(
    'shows on a phone for the sides that can scroll at %i',
    async (left, sides) => {
      stubScroll(left)
      const board = await setup({ isPhone: true })
      expect(hints()).toEqual([])

      await board.pressOn(118, 'Space')
      expect(hints()).toEqual(sides)

      await board.press('Escape')
      expect(hints()).toEqual([])
    },
  )

  // tests.md: web-card-dnd-and-filter A06
  it('follows the scroll position during a drag', async () => {
    const scrollTo = stubScroll(0)
    const board = await setup({ isPhone: true })
    await board.pressOn(118, 'Space')
    expect(hints()).toEqual(['right'])

    scrollTo(850)
    fireEvent.scroll(screen.getByTestId('board-content'))
    await nextTick()

    expect(hints()).toEqual(['left'])
  })

  // tests.md: web-card-dnd-and-filter A07
  it('never shows on desktop', async () => {
    stubScroll(400)
    const board = await setup()

    await board.pressOn(118, 'Space')

    expect(board.gap()).toBe(board.tile(118))
    expect(hints()).toEqual([])
  })
})

describe('dropping while filtered', () => {
  // tests.md: web-card-dnd-and-filter A08
  it.each<[string, string, number, DragKey[], string, number, number[]]>([
    [
      'after the visible card above',
      'api',
      109,
      ['Space', 'Left', 'Down', 'Down', 'Space'],
      'To do',
      2,
      [118, 121, 109, 124, 127],
    ],
    [
      'before the visible card below',
      'web',
      112,
      ['Space', 'Left', 'Space'],
      'To do',
      2,
      [118, 121, 112, 124, 127],
    ],
    [
      'at the end without visible cards',
      'bug',
      104,
      ['Space', 'Right', 'Space'],
      'Done',
      3,
      [101, 102, 103, 104],
    ],
  ])('lands %s', async (_, label, number, keys, column, position, order) => {
    const board = await setup({ filter: { labelIds: labelIds(label) } })

    await board.pressOn(number, ...keys)
    await settle()
    await board.clearFilters()

    expect(board.sent()).toEqual([moveCall(number, column, position)])
    expect(board.cardsIn(column)).toEqual(order)
  })

  // tests.md: web-card-dnd-and-filter A09
  it('changes nothing at the same visible place', async () => {
    const board = await setup({ filter: { labelIds: labelIds('api') } })
    expect(board.cardsIn('To do')).toEqual([118, 121, 127])

    await board.pressOn(127, 'Space', 'Up', 'Down', 'Space')
    await settle()
    expect(board.announcement()).toBe(
      'CRD-127 dropped in To do, position 3 of 3.',
    )
    await board.clearFilters()

    expect(board.sent()).toEqual([])
    expect(board.cardsIn('To do')).toEqual([118, 121, 124, 127])
  })
})

describe('moving a card with the keyboard', () => {
  // tests.md: web-card-dnd-and-filter A10
  it('moves it to the next column and keeps focus on it', async () => {
    const board = await setup()

    await board.move115ToReview()
    await settle()

    expect(board.cardsIn('Review')).toEqual([104, 106, 115])
    expect(board.cardsIn('In progress')).toEqual([109, 112])
    expect(board.sent()).toEqual([moveCall(115, 'Review', 2)])
    expect(board.tile(115)).toHaveFocus()
  })

  // tests.md: web-card-dnd-and-filter A11
  it('drops with Enter without opening the card', async () => {
    const board = await setup()

    await board.pressOn(118, 'Space', 'Down', 'Enter')
    await settle()

    expect(board.cardsIn('To do')).toEqual([121, 118, 124, 127])
    expect(board.onOpenCard).not.toHaveBeenCalled()
    expect(board.tile(118)).toHaveFocus()
  })

  // tests.md: web-card-dnd-and-filter A12
  it('cancels with Escape', async () => {
    const board = await setup()

    await board.pressOn(115, 'Space', 'Right', 'Escape')
    await settle()

    expect(board.cardsIn('In progress')).toEqual([109, 112, 115])
    expect(board.sent()).toEqual([])
    expectNoDragShows(board)
    expect(board.tile(115)).toHaveFocus()
    expect(board.announcement()).toBe(
      'Move canceled. CRD-115 is back in In progress.',
    )
  })

  // tests.md: web-card-dnd-and-filter A13
  it('does nothing for a key at the edge of the board', async () => {
    const board = await setup()

    await board.pressOn(118, 'Space', 'Left', 'Up')

    expect(board.announcement()).toBe(
      'Picked up CRD-118. Position 1 of 4 in To do. Use the arrow keys to move, Space to drop, Escape to cancel.',
    )
    expect(board.indicators()).toHaveLength(0)
  })
})

describe('announcements', () => {
  // tests.md: web-card-dnd-and-filter A14
  it('read a full keyboard move in order', async () => {
    const board = await setup()
    const texts: string[] = []

    await board.pressOn(115, 'Space')
    texts.push(board.announcement())
    for (const key of ['Right', 'Up', 'Space'] as const) {
      await board.press(key)
      texts.push(board.announcement())
    }

    expect(texts).toEqual([
      'Picked up CRD-115. Position 3 of 3 in In progress. Use the arrow keys to move, Space to drop, Escape to cancel.',
      'CRD-115, position 3 of 3 in Review.',
      'CRD-115, position 2 of 3 in Review.',
      'CRD-115 dropped in Review, position 2 of 3.',
    ])
  })

  // tests.md: web-card-dnd-and-filter A15
  it('count visible cards only', async () => {
    const board = await setup({ filter: { text: 'long-press' } })

    await board.pressOn(115, 'Space')
    expect(board.announcement()).toContain('Position 1 of 1 in In progress.')

    await board.press('Left')
    expect(board.announcement()).toBe('CRD-115, position 1 of 1 in To do.')
  })

  // tests.md: web-card-dnd-and-filter A16
  it('are explained in the description of every tile', async () => {
    const board = await setup()

    const tiles = board.content().getAllByRole('button', { name: /^CRD-/ })

    expect(tiles).toHaveLength(12)
    for (const tile of tiles) {
      expect(tile).toHaveAccessibleDescription(
        'Press Space to pick up the card, Enter to open it.',
      )
    }
    expect(board.tile(118)).toHaveAccessibleName(
      'CRD-118, Decide card ordering: fractional ranks vs. integer positions, labels api',
    )
  })
})

describe('a refresh during a drag', () => {
  // tests.md: web-card-dnd-and-filter A17
  it('ends the drag silently when the lifted card is gone', async () => {
    const board = await setup()
    const releaseLoad = board.boardView.holdNext('loadBoard')
    await board.user.click(board.refreshButton())
    await board.pressOn(115, 'Space', 'Right')
    expect(board.indicators()).toHaveLength(1)
    board.changeBoard(withoutCard(115))

    await board.release(releaseLoad)

    await waitFor(() => expect(board.queryTile(115)).toBeNull())
    expectNoDragShows(board)
    expect(board.announcement()).not.toMatch(/Move canceled|dropped/)
    expect(toastCount()).toBe(0)
    expect(board.sent()).toEqual([])

    await board.pressOn(112, 'Space')
    expect(board.announcement()).toMatch(/^Picked up CRD-112\./)
  })

  // tests.md: web-card-dnd-and-filter A88
  it('puts the target back to the old place when its column is gone', async () => {
    const board = await setup()
    const releaseLoad = board.boardView.holdNext('loadBoard')
    await board.user.click(board.refreshButton())
    await board.pressOn(115, 'Space', 'Right')
    board.changeBoard(withoutColumn('Review'))

    await board.release(releaseLoad)

    await waitFor(() =>
      expect(
        board.content().queryByRole('region', { name: 'Review' }),
      ).toBeNull(),
    )
    expect(board.indicators()).toHaveLength(0)
    expect(board.gap()).toBe(board.tile(115))
    expect(board.announcement()).toBe(
      'CRD-115, position 3 of 3 in In progress.',
    )

    await board.press('Space')
    await settle()
    expect(board.sent()).toEqual([])
    expect(board.cardsIn('In progress')).toEqual([109, 112, 115])
  })
})

describe('saving moves', () => {
  // tests.md: web-card-dnd-and-filter A18
  it('shows a move and the new counts before the server answers', async () => {
    const board = await setup()
    const [release] = board.holdMoves(null)

    await board.move115ToReview()

    expect(board.cardsIn('Review')).toEqual([104, 106, 115])
    expect(board.column('Review').getByText('3')).toBeInTheDocument()
    expect(board.cardsIn('In progress')).toEqual([109, 112])
    expect(board.column('In progress').getByText('2')).toBeInTheDocument()
    await board.release(release!)
  })

  // tests.md: web-card-dnd-and-filter A19
  it('sends a second move only after the first has ended', async () => {
    const board = await setup()
    const [first, second] = board.holdMoves(null, null)

    await board.move115ToReview()
    await board.move118Down()
    await settle()

    const expectNewPlaces = () => {
      expect(board.cardsIn('Review')).toEqual([104, 106, 115])
      expect(board.cardsIn('To do')).toEqual([121, 118, 124, 127])
    }
    expectNewPlaces()
    expect(board.sent()).toEqual([moveCall(115, 'Review', 2)])

    await board.release(first!)
    expect(board.sent()).toEqual([
      moveCall(115, 'Review', 2),
      moveCall(118, 'To do', 1),
    ])

    await board.release(second!)
    expectNewPlaces()
    expect(toastCount()).toBe(0)
  })

  // tests.md: web-card-dnd-and-filter A20
  it('sends a move whose neighbor failed with the index of the drop', async () => {
    const board = await setup()
    const [release] = board.holdMoves('other')
    await board.pressOn(115, 'Space', 'Right', 'Up', 'Up', 'Space')
    await board.pressOn(118, 'Space', 'Right', 'Right', 'Down', 'Space')
    expect(board.cardsIn('Review')).toEqual([115, 118, 104, 106])

    await board.release(release!)

    expect(board.sent()).toHaveLength(2)
    expect(board.sent()[1]).toEqual(moveCall(118, 'Review', 1))
    expect(board.cardsIn('In progress')).toEqual([109, 112, 115])
    expect(board.cardsIn('Review')).toEqual([104, 118, 106])
  })

  // tests.md: web-card-dnd-and-filter A21
  it('works the position out when the move is sent', async () => {
    const board = await setup()
    const [release] = board.holdMoves('other')
    await board.pressOn(104, 'Space', 'Right', 'Space')
    await board.pressOn(118, 'Space', 'Right', 'Right', 'Down', 'Space')
    expect(board.cardsIn('Review')).toEqual([106, 118])

    await board.release(release!)

    expect(board.sent()[1]).toEqual(moveCall(118, 'Review', 2))
    expect(board.cardsIn('Review')).toEqual([104, 106, 118])
  })

  // tests.md: web-card-dnd-and-filter A22
  it('shows the order of the server without another load', async () => {
    const board = await setup()
    board.changeBoard((columns) =>
      columns.map((column) =>
        column.name === 'Review'
          ? { ...column, cards: [...column.cards].reverse() }
          : column,
      ),
    )

    await board.move115ToReview()

    await waitFor(() =>
      expect(board.cardsIn('Review')).toEqual([106, 104, 115]),
    )
    await settle()
    expect(board.loads()).toBe(1)
  })

  // tests.md: web-card-dnd-and-filter A23
  it('shows a card of another device after the response and loads the board once', async () => {
    const board = await setup()
    board.changeBoard((columns) =>
      columns.map((column) =>
        column.name === 'Review'
          ? {
              ...column,
              cards: [
                ...column.cards,
                {
                  id: 'elsewhere',
                  number: 200,
                  title: 'Added elsewhere',
                  description: '',
                  position: 2,
                  labels: [],
                },
              ],
            }
          : column,
      ),
    )
    const releaseLoad = board.boardView.holdNext('loadBoard')

    await board.move115ToReview()

    await waitFor(() =>
      expect(board.cardsIn('Review')).toEqual([104, 106, 115, 200]),
    )
    await waitFor(() => expect(board.loads()).toBe(2))

    await board.release(releaseLoad)
    expect(board.loads()).toBe(2)
    expect(board.cardsIn('Review')).toEqual([104, 106, 115, 200])
    expect(toastCount()).toBe(0)
  })

  // tests.md: web-card-dnd-and-filter A24
  it('keeps a saved move when a refresh from before it ends later', async () => {
    const board = await setup()
    const before = await board.boardView.loadBoard(CARDIGAN_BOARD_ID)
    let answerOldLoad!: () => void
    vi.spyOn(board.boardView, 'loadBoard').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answerOldLoad = () => resolve(before)
        }),
    )
    await board.user.click(board.refreshButton())

    await board.move115ToReview()
    await waitFor(() => expect(board.sent()).toHaveLength(1))
    await settle()
    await board.release(answerOldLoad)

    await waitFor(() =>
      expect(board.refreshButton()).not.toHaveAttribute('aria-busy', 'true'),
    )
    expect(board.cardsIn('Review')).toEqual([104, 106, 115])
    expect(board.cardsIn('In progress')).toEqual([109, 112])
  })
})

describe('failed moves', () => {
  // tests.md: web-card-dnd-and-filter A25
  it('show the truth after a lost response and are never repeated', async () => {
    const board = await setup()
    board.boardView.applyThenFailNext('moveCard')

    await board.move115ToReview()

    await expectToast(moveToasts.failed(115, 'In progress'))
    await waitFor(() =>
      expect(board.cardsIn('Review')).toEqual([104, 106, 115]),
    )
    await settle()
    expect(board.sent()).toHaveLength(1)
  })

  // tests.md: web-card-dnd-and-filter A26
  it('go back with a toast before the board has loaded again', async () => {
    const board = await setup()
    board.boardView.failNext('moveCard', { kind: 'other' })
    const releaseLoad = board.boardView.holdNext('loadBoard')

    await board.move115ToReview()

    await expectToast(moveToasts.failed(115, 'In progress'))
    expect(board.cardsIn('In progress')).toEqual([109, 112, 115])
    expect(board.cardsIn('Review')).toEqual([104, 106])
    await board.release(releaseLoad)
  })

  // tests.md: web-card-dnd-and-filter A27
  it('are undone alone, and the board loads after the other moves', async () => {
    const board = await setup()
    const [first, second] = board.holdMoves('other', null)
    await board.move115ToReview()
    await board.move118Down()

    await board.release(first!)
    expect(board.cardsIn('In progress')).toEqual([109, 112, 115])
    expect(board.cardsIn('To do')).toEqual([121, 118, 124, 127])
    expect(board.loads()).toBe(1)

    await board.release(second!)
    expect(board.loads()).toBe(2)
    expect(board.cardsIn('To do')).toEqual([121, 118, 124, 127])
  })

  // tests.md: web-card-dnd-and-filter A28
  it('are hidden by a newer move of the same card', async () => {
    const board = await setup()
    const [first, second] = board.holdMoves('other', null)
    await board.move115ToReview()
    await board.pressOn(115, 'Space', 'Right', 'Space')
    const expectOnlyInDone = () => {
      expect(
        COLUMNS.filter((column) => board.cardsIn(column).includes(115)),
      ).toEqual(['Done'])
      expect(toastCount()).toBe(0)
    }

    await board.release(first!)
    expect(board.sent()).toHaveLength(2)
    expectOnlyInDone()

    await board.release(second!)
    expectOnlyInDone()
  })

  // tests.md: web-card-dnd-and-filter A29
  it('show one toast when both moves of a card fail', async () => {
    const board = await setup()
    const [first, second] = board.holdMoves('other', 'other')
    await board.move115ToReview()
    await board.pressOn(115, 'Space', 'Right', 'Space')

    await board.release(first!)
    expect(board.sent()).toHaveLength(2)
    expect(toastCount()).toBe(0)

    await board.release(second!)
    expect(board.cardsIn('In progress')).toEqual([109, 112, 115])
    expect(
      screen.getAllByText(moveToasts.failed(115, 'In progress')),
    ).toHaveLength(1)
    expect(toastCount()).toBe(1)
  })

  // tests.md: web-card-dnd-and-filter A78
  it('name the current column after it was renamed', async () => {
    const board = await setup()
    const [release] = board.holdMoves('other')
    await board.move115ToReview()
    await board.pickFromColumnMenu('In progress', 'Rename')
    const name = screen.getByRole('textbox', { name: 'Name' })
    await board.user.clear(name)
    await board.user.type(name, 'Doing{Enter}')
    await board.content().findByRole('region', { name: 'Doing' })

    await board.release(release!)

    await expectToast(moveToasts.failed(115, 'Doing'))
    expect(board.cardsIn('Doing')).toEqual([109, 112, 115])
  })
})

describe('stale moves', () => {
  // tests.md: web-card-dnd-and-filter A30
  it('to a deleted column are reported after the reload', async () => {
    const board = await setup()
    board.changeBoard(withoutColumn('Review'))
    const releaseLoad = board.boardView.holdNext('loadBoard')

    await board.move115ToReview()
    await waitFor(() => expect(board.loads()).toBe(2))
    expect(board.cardsIn('In progress')).toEqual([109, 112, 115])
    expect(toastCount()).toBe(0)

    await board.release(releaseLoad)
    await expectToast(moveToasts.stale(115))
    expect(board.content().queryByRole('region', { name: 'Review' })).toBeNull()
    expect(board.cardsIn('In progress')).toEqual([109, 112, 115])
    expect(screen.queryByText(/It’s back in/)).toBeNull()
  })

  // tests.md: web-card-dnd-and-filter A31
  it('of a deleted card remove it and are reported', async () => {
    const board = await setup()
    board.changeBoard(withoutCard(115))

    await board.move115ToReview()

    await expectToast(moveToasts.stale(115))
    expect(board.queryTile(115)).toBeNull()
  })

  // tests.md: web-card-dnd-and-filter A32
  it('show one toast for the last of several', async () => {
    const board = await setup()
    const [first, second] = board.holdMoves('outOfRange', 'outOfRange')
    await board.move115ToReview()
    await board.move118Down()

    await board.release(first!)
    expect(board.sent()).toHaveLength(2)
    expect(toastCount()).toBe(0)

    await board.release(second!)
    await expectToast(moveToasts.stale(118))
    expect(screen.queryByText(moveToasts.stale(115))).toBeNull()
    expectStartOrder(board)
  })

  // tests.md: web-card-dnd-and-filter A75
  it('report the failed reload instead when the reload fails too', async () => {
    const board = await setup()
    board.boardView.failNext('moveCard', { kind: 'outOfRange' })
    board.boardView.failNext('loadBoard', { kind: 'other' })

    await board.move115ToReview()

    await expectToast(moveToasts.refreshFailed)
    expect(board.cardsIn('In progress')).toEqual([109, 112, 115])
    expect(screen.queryByText(/Couldn['’]t move/)).toBeNull()
  })

  // tests.md: web-card-dnd-and-filter A82
  it('don’t drop the other moves', async () => {
    const board = await setup()
    const [release] = board.holdMoves(null)
    board.changeBoard(withoutCard(115))
    await board.move115ToReview()
    await board.move118Down()

    await board.release(release!)

    await expectToast(moveToasts.stale(115))
    expect(board.sent()).toEqual([
      moveCall(115, 'Review', 2),
      moveCall(118, 'To do', 1),
    ])
    expect(board.cardsIn('To do')).toEqual([121, 118, 124, 127])
    expect(board.queryTile(115)).toBeNull()
    expect(board.onBoardGone).not.toHaveBeenCalled()
  })
})

describe('a board that is gone', () => {
  // tests.md: web-card-dnd-and-filter A33
  it('opens the board list with only its own toast', async () => {
    const board = await setup()
    const [release] = board.holdMoves(null)
    await board.move115ToReview()
    await board.move118Down()
    await board.deleteBoardElsewhere()

    await board.release(release!)

    await waitFor(() => expect(board.onBoardGone).toHaveBeenCalledTimes(1))
    await settle()
    expect(board.onBoardGone).toHaveBeenCalledTimes(1)
    expect(board.sent()).toEqual([moveCall(115, 'Review', 2)])
    expect(screen.getAllByText(moveToasts.boardGone)).toHaveLength(1)
    expect(screen.queryByText(/Couldn['’]t move/)).toBeNull()
  })

  // tests.md: web-card-dnd-and-filter A76
  it('replaces the toast of a move that failed before', async () => {
    const board = await setup()
    const [release] = board.holdMoves('other')
    const releaseLoad = board.boardView.holdNext('loadBoard')
    await board.move115ToReview()
    await board.deleteBoardElsewhere()

    await board.release(release!)
    await expectToast(moveToasts.failed(115, 'In progress'))
    expect(board.onBoardGone).not.toHaveBeenCalled()

    await board.release(releaseLoad)
    await waitFor(() => expect(board.onBoardGone).toHaveBeenCalledTimes(1))
    await expectToast(moveToasts.boardGone)
    expect(screen.queryByText(/Couldn['’]t move/)).toBeNull()
  })

  // tests.md: web-card-dnd-and-filter A36
  it('after leaving leaves the list, with one stale toast', async () => {
    const board = await setup({ withBoardList: true })
    const [release] = board.holdMoves(null)
    await board.move115ToReview()
    await board.move118Down()
    board.leaveBoard()
    await board.deleteBoardElsewhere()

    await board.release(release!)

    await expectToast(moveToasts.stale(115))
    await settle()
    expect(board.sent()).toEqual([moveCall(115, 'Review', 2)])
    expect(screen.getAllByText(moveToasts.stale(115))).toHaveLength(1)
    expect(toastCount()).toBe(1)
    expect(board.cachedBoardIds()).toHaveLength(13)
    expect(board.cachedBoardIds()).not.toContain(CARDIGAN_BOARD_ID)
    expect(board.otherPage()).toBeInTheDocument()
    expect(board.onBoardGone).not.toHaveBeenCalled()
  })

  // tests.md: web-card-dnd-and-filter A77
  it('after leaving keeps the toast of a move that failed before', async () => {
    const board = await setup({ withBoardList: true })
    const [release] = board.holdMoves('other')
    await board.move115ToReview()
    board.leaveBoard()
    await board.deleteBoardElsewhere()

    await board.release(release!)

    await waitFor(() =>
      expect(board.cachedBoardIds()).not.toContain(CARDIGAN_BOARD_ID),
    )
    await settle()
    expect(
      screen.getByText(moveToasts.failed(115, 'In progress')),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Couldn't move/)).toBeNull()
    expect(screen.queryByText(moveToasts.boardGone)).toBeNull()
    expect(board.otherPage()).toBeInTheDocument()
    expect(board.onBoardGone).not.toHaveBeenCalled()
  })
})

describe('leaving the board with unsaved moves', () => {
  // tests.md: web-card-dnd-and-filter A34
  it('shows a failure on the other page', async () => {
    const board = await setup()
    const [release] = board.holdMoves('other')
    await board.move115ToReview()
    board.leaveBoard()

    await board.release(release!)

    await expectToast(moveToasts.failed(115, 'In progress'))
    expect(board.otherPage()).toBeInTheDocument()
    expect(board.onBoardGone).not.toHaveBeenCalled()
    expect(board.onNotFound).not.toHaveBeenCalled()
  })

  // tests.md: web-card-dnd-and-filter A35
  it('still sends the waiting moves one after another', async () => {
    const board = await setup()
    const [first, second] = board.holdMoves(null, null)
    await board.move115ToReview()
    await board.move118Down()
    board.leaveBoard()
    await settle()
    expect(board.sent()).toHaveLength(1)

    await board.release(first!)
    expect(board.sent()).toHaveLength(2)

    await board.release(second!)
    expect(await board.cardsInStored('Review')).toEqual([104, 106, 115])
    expect(await board.cardsInStored('To do')).toEqual([121, 118, 124, 127])
    expect(toastCount()).toBe(0)
  })

  // tests.md: web-card-dnd-and-filter A83
  it('shows an unsaved move again after coming back', async () => {
    const board = await setup()
    const [release] = board.holdMoves('other')
    await board.move115ToReview()

    board.leaveBoard()
    expect(board.otherPage()).toBeInTheDocument()
    board.returnToBoard()
    await board.loaded()

    expect(board.cardsIn('Review')).toEqual([104, 106, 115])
    expect(board.cardsIn('In progress')).toEqual([109, 112])

    await board.release(release!)
    await expectToast(moveToasts.failed(115, 'In progress'))
    expect(board.cardsIn('In progress')).toEqual([109, 112, 115])
    expect(board.cardsIn('Review')).toEqual([104, 106])
  })

  // tests.md: web-card-dnd-and-filter A84
  it('loads the board again after a stale move and shows its toast', async () => {
    const board = await setup()
    const [release] = board.holdMoves('outOfRange')
    await board.move115ToReview()
    board.leaveBoard()

    await board.release(release!)

    await expectToast(moveToasts.stale(115))
    expect(board.loads()).toBe(2)
    expect(board.otherPage()).toBeInTheDocument()
    expect(board.onBoardGone).not.toHaveBeenCalled()
  })

  // tests.md: web-card-dnd-and-filter A85
  it('asks before the tab closes until every move has ended', async () => {
    const board = await setup()
    const [first, second] = board.holdMoves(null, null)
    expect(showsLeavePrompt()).toBe(false)

    await board.move115ToReview()
    await board.move118Down()
    expect(showsLeavePrompt()).toBe(true)

    board.leaveBoard()
    expect(showsLeavePrompt()).toBe(true)

    await board.release(first!)
    expect(showsLeavePrompt()).toBe(true)

    await board.release(second!)
    await waitFor(() => expect(showsLeavePrompt()).toBe(false))
  })
})

describe('deleting while moves are unsaved', () => {
  // tests.md: web-card-dnd-and-filter A37
  it('drops the moves of a deleted board silently', async () => {
    const board = await setup()
    const [release] = board.holdMoves('other')
    await board.move115ToReview()
    await board.move118Down()
    await board.confirmDeleteBoard()
    await waitFor(() => expect(board.onBoardGone).toHaveBeenCalled())

    await board.release(release!)

    expect(board.sent()).toEqual([moveCall(115, 'Review', 2)])
    expect(toastCount()).toBe(0)
  })

  // tests.md: web-card-dnd-and-filter A79
  it('waits for the delete of the board and goes on when it fails', async () => {
    const board = await setup()
    const [release] = board.holdMoves(null)
    const releaseDelete = board.boards.holdNext('deleteBoard')
    board.boards.failNext('deleteBoard', { kind: 'other' })
    await board.move115ToReview()
    await board.move118Down()
    await board.confirmDeleteBoard()

    await board.release(release!)
    expect(board.sent()).toEqual([moveCall(115, 'Review', 2)])

    await board.release(releaseDelete)
    await waitFor(() => expect(board.sent()).toHaveLength(2))
    expect(board.sent()[1]).toEqual(moveCall(118, 'To do', 1))
    await settle()
    expect(board.cardsIn('To do')).toEqual([121, 118, 124, 127])
  })

  // tests.md: web-card-dnd-and-filter A86
  it('doesn’t delete a column until the moves are saved', async () => {
    const board = await setup()
    const [release] = board.holdMoves(null)
    await board.pressOn(104, 'Space', 'Right', 'Space')

    await board.pickFromColumnMenu('To do', 'Delete column')
    expect(
      board.dialog().getByRole('button', { name: 'Delete column and 4 cards' }),
    ).toBeDisabled()
    await board.user.click(
      board.dialog().getByRole('button', { name: 'Cancel' }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    await board.pickFromColumnMenu('Review', 'Delete column')
    const submit = () =>
      board.dialog().getByRole('button', { name: 'Delete column and 1 card' })
    expect(submit()).toBeDisabled()
    await board.user.click(submit())
    await settle()
    expect(board.boardView.calls('deleteColumn')).toEqual([])
    expect(board.cardsIn('Review')).toEqual([106])
    expect(await board.cardsInStored('Review')).toEqual([104, 106])

    await board.release(release!)
    await waitFor(() => expect(submit()).toBeEnabled())
    await board.user.click(submit())

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(board.content().queryByRole('region', { name: 'Review' })).toBeNull()
    expect(board.cardsIn('Done')).toContain(104)
  })

  // tests.md: web-card-dnd-and-filter A87
  it('counts a card again when its move out of the column fails', async () => {
    const board = await setup()
    const [release] = board.holdMoves('other')
    await board.pressOn(104, 'Space', 'Right', 'Space')
    await board.pickFromColumnMenu('Review', 'Delete column')
    expect(
      board
        .dialog()
        .getByText('Its 1 card will be deleted too. This can’t be undone.'),
    ).toBeInTheDocument()

    await board.release(release!)

    expect(
      await board
        .dialog()
        .findByText('Its 2 cards will be deleted too. This can’t be undone.'),
    ).toBeInTheDocument()
    expect(
      board.dialog().getByRole('button', { name: 'Delete column and 2 cards' }),
    ).toBeEnabled()
  })

  // tests.md: web-card-dnd-and-filter A38
  it('drops the moves silently when the session ends', async () => {
    const board = await setup()
    const [release] = board.holdMoves('other')
    await board.move115ToReview()
    await board.move118Down()

    act(() => {
      void board.queryClient.cancelQueries()
      board.queryClient.clear()
    })
    board.leaveBoard()
    await board.release(release!)

    expect(board.sent()).toEqual([moveCall(115, 'Review', 2)])
    expect(toastCount()).toBe(0)
  })
})

describe('filter controls', () => {
  const expectInOrder = (elements: Element[]) => {
    for (const [index, element] of elements.slice(1).entries()) {
      expect(isBefore(elements[index]!, element)).toBe(true)
    }
  }

  // tests.md: web-card-dnd-and-filter A39
  it('are in the desktop header before Refresh', async () => {
    const board = await setup()
    const header = board.header()

    expect(header.getByText('Cardigan v1')).toBeInTheDocument()
    expect(header.getByText('CRD')).toBeInTheDocument()
    const field = header.getByRole('textbox', { name: 'Search cards' })
    expect(field).toHaveAttribute('placeholder', 'Search cards')
    expectInOrder([
      header.getByText('12 cards'),
      field,
      header.getByRole('button', { name: 'Labels' }),
      header.getByRole('button', { name: 'Refresh' }),
      header.getByRole('button', { name: 'Board actions' }),
    ])
    expect(board.queryButton('Clear search')).toBeNull()
  })

  // tests.md: web-card-dnd-and-filter A40
  it('are only in the app bar on a phone', async () => {
    const board = await setup({ isPhone: true })
    const appBar = board.appBar()

    expect(appBar.getByText('Cardigan v1')).toBeInTheDocument()
    expect(appBar.getByText('CRD · 12 cards')).toBeInTheDocument()
    expectInOrder([
      appBar.getByRole('button', { name: 'Back' }),
      appBar.getByRole('button', { name: 'Search cards' }),
      appBar.getByRole('button', { name: 'Filter by label' }),
      appBar.getByRole('button', { name: 'Board actions' }),
    ])
    expect(board.phoneSearchButton()).toHaveAttribute('aria-expanded', 'false')
    expect(appBar.queryByRole('button', { name: 'Refresh' })).toBeNull()
    expect(board.querySearchField()).toBeNull()
    expect(board.queryButton('Labels')).toBeNull()
  })

  // tests.md: web-card-dnd-and-filter A41
  it('leave Space on a tile to the keyboard move', async () => {
    const board = await setup()

    await board.pressOn(118, 'Space')

    expect(board.onOpenCard).not.toHaveBeenCalled()
    expect(board.announcement()).toMatch(/^Picked up CRD-118\./)
  })

  // tests.md: web-card-dnd-and-filter A42
  it.each(LAYOUTS)('don’t show on %s while the board loads', async (layout) => {
    let release!: () => void
    const board = withHelpers(
      await renderBoardView({
        withBoardList: true,
        isPhone: layout === 'phone',
        prepare: ({ boardView }) => {
          release = boardView.holdNext('loadBoard')
        },
      }),
    )

    const container = layout === 'phone' ? board.appBar() : board.header()
    expect(container.getByText('Cardigan v1')).toBeInTheDocument()
    expect(board.querySearchField()).toBeNull()
    for (const name of ['Search cards', 'Labels', 'Filter by label']) {
      expect(board.queryButton(name)).toBeNull()
    }
    expect(board.queryButton('Board actions')).toBeNull()
    if (layout === 'desktop') {
      expect(board.refreshButton()).toBeInTheDocument()
    }

    await act(async () => release())
    await board.loaded()

    const loaded = layout === 'phone' ? board.appBar() : board.header()
    if (layout === 'phone') {
      expect(board.phoneSearchButton()).toBeInTheDocument()
    } else {
      expect(board.searchField()).toBeInTheDocument()
    }
    expect(
      loaded.getByRole('button', {
        name: layout === 'phone' ? 'Filter by label' : 'Labels',
      }),
    ).toBeInTheDocument()
    expect(
      loaded.getByRole('button', { name: 'Board actions' }),
    ).toBeInTheDocument()
  })

  // tests.md: web-card-dnd-and-filter A51
  it.each([
    ['desktop', ['api'], 'Labels, 1 label selected', '1'],
    ['phone', ['api', 'bug'], 'Filter by label, 2 labels selected', '2'],
  ] as const)(
    'show the number of selected labels on %s',
    async (layout, names, buttonName, count) => {
      const board = await setup({
        isPhone: layout === 'phone',
        filter: { labelIds: labelIds(...names) },
      })

      expect(
        within(board.button(buttonName)).getByText(count),
      ).toBeInTheDocument()
    },
  )

  // tests.md: web-card-dnd-and-filter A61
  it.each(LAYOUTS)(
    'have no label filter on %s for a user without labels',
    async (layout) => {
      const board = await setup({
        isPhone: layout === 'phone',
        labelList: labelListWith({ labels: [] }),
      })

      expect(board.queryButton(/^Labels/)).toBeNull()
      expect(board.queryButton(/^Filter by label/)).toBeNull()
      if (layout === 'phone') {
        expect(board.phoneSearchButton()).toBeInTheDocument()
      } else {
        expect(board.searchField()).toBeInTheDocument()
      }
    },
  )
})

describe('text search', () => {
  // tests.md: web-card-dnd-and-filter A45
  it.each([
    ['TOKEN REF', [109]],
    ['keyboard', [112]],
    ['crd-11', [118, 112, 115]],
    ['token refresh', [109]],
  ])('finds the cards for %j', async (text, cards) => {
    const board = await setup()

    await board.user.type(board.searchField(), text)

    expect(board.shownCards()).toEqual(cards)
  })

  // tests.md: web-card-dnd-and-filter A46
  it('tells accents apart', async () => {
    const board = await setup({
      prepare: beforeLoad((columns) =>
        columns.map((column) => ({
          ...column,
          cards: column.cards.map((card) =>
            card.number === 118 ? { ...card, title: 'Café menu' } : card,
          ),
        })),
      ),
    })

    await board.user.type(board.searchField(), 'cafe')
    expect(board.shownCards()).not.toContain(118)

    await board.user.clear(board.searchField())
    await board.user.type(board.searchField(), 'café')
    expect(board.shownCards()).toContain(118)
  })

  // tests.md: web-card-dnd-and-filter A47
  it('counts spaces as no filter', async () => {
    const board = await setup()

    await board.user.type(board.searchField(), '   ')

    expect(board.searchField()).toHaveValue('   ')
    expectStartOrder(board)
    expect(board.result()).toBe('')
    expect(board.queryButton('Clear filters')).toBeNull()
    expect(board.button('Add column')).toBeInTheDocument()
  })

  // tests.md: web-card-dnd-and-filter A49
  it('narrows the cards with every letter and label without a request', async () => {
    const onReload = vi.fn()
    const board = await setup({ labelList: labelListWith({ onReload }) })
    const listBoards = vi.spyOn(board.boards, 'listBoards')
    const callCount = () =>
      (
        [
          'loadBoard',
          'createColumn',
          'renameColumn',
          'moveColumn',
          'deleteColumn',
          'createCard',
          'moveCard',
        ] as const
      ).flatMap((method): unknown[] => board.boardView.calls(method)).length
    expect(callCount()).toBe(1)

    await board.user.type(board.searchField(), 'v')
    expect(board.shownCards()).toEqual([118, 121, 112, 106])
    await board.user.type(board.searchField(), 'p')
    expect(board.shownCards()).toEqual([106])
    await board.user.type(board.searchField(), 's')
    expect(board.shownCards()).toEqual([106])
    await board.openFilterList()
    await board.checkLabel('infra')
    expect(board.shownCards()).toEqual([106])

    await settle()
    expect(callCount()).toBe(1)
    expect(listBoards).not.toHaveBeenCalled()
    expect(onReload).not.toHaveBeenCalled()
  })

  // tests.md: web-card-dnd-and-filter A50
  it('is emptied by Clear search, which keeps focus in the field', async () => {
    const board = await setup()
    await board.user.type(board.searchField(), 'token')
    expect(board.shownCards()).toEqual([127, 109])

    await board.user.click(board.button('Clear search'))

    expect(board.searchField()).toHaveValue('')
    expect(board.searchField()).toHaveFocus()
    expect(board.queryButton('Clear search')).toBeNull()
    expectStartOrder(board)
  })
})

describe('the search field on a phone', () => {
  // tests.md: web-card-dnd-and-filter A52
  it('stays open after Clear search, also when it is empty', async () => {
    const board = await setup({ isPhone: true })

    await board.user.click(board.phoneSearchButton())
    expect(board.searchField()).toHaveFocus()
    expect(board.phoneSearchButton()).toHaveAttribute('aria-expanded', 'true')
    expect(board.button('Clear search')).toBeInTheDocument()

    await board.user.type(board.searchField(), 'token')
    expect(board.searchField()).toHaveValue('token')
    expect(board.shownCards()).toEqual([127, 109])
    await board.user.click(board.button('Clear search'))
    expect(board.searchField()).toHaveValue('')

    await board.user.click(board.button('Clear search'))
    expect(board.searchField()).toHaveValue('')
  })

  // tests.md: web-card-dnd-and-filter A53
  it('closes with the app bar button, which clears the text but no labels', async () => {
    const board = await setup({
      isPhone: true,
      filter: { text: 'token', labelIds: labelIds('api') },
    })

    await board.user.click(board.phoneSearchButton())

    expect(board.querySearchField()).toBeNull()
    expect(board.result()).toBe('6 of 12 cards match')
    expect(
      board.button('Filter by label, 1 label selected'),
    ).toBeInTheDocument()
  })

  // tests.md: web-card-dnd-and-filter A54
  it('is open without focus when the board starts with a text', async () => {
    const board = await setup({ isPhone: true, filter: { text: 'token' } })

    expect(board.searchField()).toHaveValue('token')
    expect(board.searchField()).not.toHaveFocus()
  })

  // tests.md: web-card-dnd-and-filter A80
  it('is closed after the search was cleared on desktop', async () => {
    const board = await setup()
    await board.user.type(board.searchField(), 'token')
    await board.user.click(board.button('Clear search'))

    board.setPhone(true)

    expect(board.querySearchField()).toBeNull()
    expect(board.phoneSearchButton()).toHaveAttribute('aria-expanded', 'false')
  })
})

describe('label filter', () => {
  // tests.md: web-card-dnd-and-filter A44
  it('loads the labels with Refresh and drops a deleted label', async () => {
    const onReload = vi.fn()
    const board = await setup({
      filter: { labelIds: labelIds('api', 'bug') },
      labelList: labelListWith({ onReload }),
    })

    await board.user.click(board.refreshButton())
    expect(onReload).toHaveBeenCalledTimes(1)

    board.setLabelList(
      labelListWith({
        labels: [
          ...sampleCardLabels.filter((label) => label.name !== 'bug'),
          { id: 'ops', name: 'ops', color: 'teal' },
        ],
        onReload,
      }),
    )

    expect(board.button('Labels, 1 label selected')).toBeInTheDocument()
    expect(board.onFilterChange).toHaveBeenLastCalledWith({
      text: '',
      labelIds: labelIds('api'),
    })
    expect(board.shownCards()).toEqual(API_CARDS)
    const list = await board.openFilterList()
    expect(list.getByRole('checkbox', { name: 'ops' })).toBeInTheDocument()
  })

  // tests.md: web-card-dnd-and-filter A48
  it.each([
    ['', ['bug', 'docs'], [104, 101]],
    ['token', ['api'], [127, 109]],
    ['token', ['mobile'], [109]],
  ])('shows for %j with %j the right cards', async (text, names, cards) => {
    const board = await setup({
      filter: { text, labelIds: labelIds(...names) },
    })

    expect(board.shownCards()).toEqual(cards)
  })

  // tests.md: web-card-dnd-and-filter A55
  it('filters at once from the popover, which stays open', async () => {
    const labels = ['web', 'api', 'bug'].map((name) =>
      sampleCardLabels.find((label) => label.name === name)!,
    )
    const board = await setup({ labelList: labelListWith({ labels }) })

    const list = await board.openFilterList()

    expect(
      list.getByRole('textbox', { name: 'Find a label' }),
    ).toBeInTheDocument()
    expectCheckboxes(board.filterList(), ['web', 'api', 'bug'])
    expect(
      list.getByText('Shows cards with any selected label'),
    ).toBeInTheDocument()
    expect(list.getByRole('button', { name: 'Clear' })).toBeInTheDocument()

    await board.checkLabel('api')

    expect(
      within(board.filterList()).getByRole('checkbox', { name: 'api' }),
    ).toBeChecked()
    expect(board.result()).toBe('6 of 12 cards match')
  })

  // tests.md: web-card-dnd-and-filter A56
  it('finds a label without filtering the board', async () => {
    const board = await setup()
    const list = await board.openFilterList()
    const field = list.getByRole('textbox', { name: 'Find a label' })

    await board.user.type(field, ' DE ')
    expectCheckboxes(board.filterList(), ['design'])

    await board.user.clear(field)
    await board.user.type(field, ' zzz ')
    expectCheckboxes(board.filterList(), [])
    expect(list.getByText('No labels match “zzz”.')).toBeInTheDocument()
    expectStartOrder(board)
    expect(board.onFilterChange).not.toHaveBeenCalled()
  })

  // tests.md: web-card-dnd-and-filter A57
  it('is cleared in the popover without the text', async () => {
    const board = await setup({
      filter: { text: 'token', labelIds: labelIds('api', 'bug') },
    })
    const list = await board.openFilterList()

    await board.user.click(list.getByRole('button', { name: 'Clear' }))

    for (const box of within(board.filterList()).getAllByRole('checkbox')) {
      expect(box).not.toBeChecked()
    }
    expect(
      screen.getByRole('textbox', { name: 'Search cards', hidden: true }),
    ).toHaveValue('token')
    expect(board.result()).toBe('2 of 12 cards match')
  })

  // tests.md: web-card-dnd-and-filter A58
  it.each([
    ['design', 'Show 1 card', [124]],
    ['unused', 'Show 0 cards', []],
  ])(
    'counts the matches of %s on the button of the sheet, which only closes it',
    async (label, buttonName, cards) => {
      const board = await setup({ isPhone: true, labelList: withUnusedLabel() })
      const sheet = await board.openFilterList()
      expect(sheet.getByText('Any selected label')).toBeInTheDocument()

      await board.checkLabel(label)
      expect(board.shownCards()).toEqual(cards)
      await board.user.click(sheet.getByRole('button', { name: buttonName }))

      await waitFor(() => expect(board.queryFilterList()).toBeNull())
      expect(
        board.button('Filter by label, 1 label selected'),
      ).toBeInTheDocument()
      expect(board.shownCards()).toEqual(cards)
    },
  )

  // tests.md: web-card-dnd-and-filter A59
  it('keeps the choice after Escape and the sheet after Clear', async () => {
    const board = await setup({ isPhone: true })
    const sheet = await board.openFilterList()
    expect(
      sheet.getByRole('button', { name: 'Show 12 cards' }),
    ).toBeInTheDocument()
    await board.checkLabel('api')

    await board.user.keyboard('{Escape}')
    await waitFor(() => expect(board.queryFilterList()).toBeNull())
    expect(board.shownCards()).toEqual(API_CARDS)

    const again = await board.openFilterList()
    expect(again.getByRole('checkbox', { name: 'api' })).toBeChecked()
    await board.user.click(again.getByRole('button', { name: 'Clear' }))

    for (const box of within(board.filterList()).getAllByRole('checkbox')) {
      expect(box).not.toBeChecked()
    }
    expect(
      within(board.filterList()).getByRole('button', { name: 'Show 12 cards' }),
    ).toBeInTheDocument()
  })

  // tests.md: web-card-dnd-and-filter A60
  it.each(LAYOUTS)(
    'shows on %s that the labels load, that they failed and then the labels',
    async (layout) => {
      const onReload = vi.fn()
      const board = await setup({
        isPhone: layout === 'phone',
        labelList: labelListWith({
          status: 'loading',
          labels: [],
          isConfirmed: false,
          onReload,
        }),
      })
      const isBusy = () =>
        board.filterList().matches('[aria-busy="true"]') ||
        board.filterList().querySelector('[aria-busy="true"]') !== null

      await board.openFilterList()
      expect(isBusy()).toBe(true)
      expectCheckboxes(board.filterList(), [])

      board.setLabelList(
        labelListWith({
          status: 'error',
          labels: [],
          isConfirmed: false,
          onReload,
        }),
      )
      const list = within(board.filterList())
      expect(list.getByText("Couldn't load your labels")).toBeInTheDocument()
      await board.user.click(list.getByRole('button', { name: 'Try again' }))
      expect(onReload).toHaveBeenCalledTimes(1)

      board.setLabelList(labelListWith({ onReload }))
      expectCheckboxes(
        board.filterList(),
        sampleCardLabels.map((label) => label.name),
      )
      expect(isBusy()).toBe(false)
    },
  )

  // tests.md: web-card-dnd-and-filter A62
  it.each([
    [
      'loading',
      labelListWith({ status: 'loading', labels: [], isConfirmed: false }),
    ],
    [
      'failed',
      labelListWith({ status: 'error', labels: [], isConfirmed: false }),
    ],
    [
      'old and not confirmed',
      labelListWith({
        labels: sampleCardLabels.filter((label) => label.name !== 'bug'),
        isConfirmed: false,
      }),
    ],
  ])('filters by a given label while the list is %s', async (_, labelList) => {
    const board = await setup({
      filter: { labelIds: labelIds('bug') },
      labelList,
    })
    await settle()

    expect(board.shownCards()).toEqual([104])
    expect(board.onFilterChange).not.toHaveBeenCalled()
  })
})

describe('the board while filtered', () => {
  // tests.md: web-card-dnd-and-filter A63
  it('shows the matches of every column', async () => {
    const board = await setup({ prepare: beforeLoad(emptied('Done')) })

    await board.user.type(board.searchField(), 'token')

    expect(board.cardsIn('To do')).toEqual([127])
    expect(board.column('To do').getByText('1/4')).toBeInTheDocument()
    expect(board.cardsIn('In progress')).toEqual([109])
    expect(board.column('In progress').getByText('1/3')).toBeInTheDocument()
    expect(board.column('Review').getByText('0/2')).toBeInTheDocument()
    expect(board.column('Done').getByText('0/0')).toBeInTheDocument()
    for (const column of ['Review', 'Done']) {
      expect(
        board.column(column).getByText('No matching cards'),
      ).toBeInTheDocument()
    }
    expect(screen.queryByText('No cards yet')).toBeNull()
    expect(board.header().getByText('9 cards')).toBeInTheDocument()
  })

  // tests.md: web-card-dnd-and-filter A64
  it.each<[Layout, string, string[], string]>([
    ['desktop', 'vps', [], '1 of 12 cards match'],
    ['desktop', 'websocket', [], 'No cards match your search'],
    ['desktop', '', [UNUSED.id], 'No cards match'],
    ['desktop', 'websocket', [UNUSED.id], 'No cards match your search'],
    ['phone', 'websocket', [], 'No cards match'],
  ])(
    'says on %s for the text %j and the labels %j "%s"',
    async (layout, text, ids, expected) => {
      const board = await setup({
        isPhone: layout === 'phone',
        filter: { text, labelIds: ids },
        labelList: withUnusedLabel(),
      })

      expect(board.result()).toBe(expected)
      expect(screen.getByTestId('filter-result')).toHaveAttribute(
        'role',
        'status',
      )
    },
  )

  // tests.md: web-card-dnd-and-filter A65
  it('shows the text and the sorted labels on desktop', async () => {
    const board = await setup({
      filter: { text: 'websocket', labelIds: labelIds('web', 'api') },
    })

    const text = screen.getByText('“websocket”')
    const api = screen.getByText('api')
    const web = screen.getByText('web')
    expect(isBefore(text, api)).toBe(true)
    expect(isBefore(api, web)).toBe(true)
    expect(board.queryButton(/^Remove/)).toBeNull()
  })

  // tests.md: web-card-dnd-and-filter A66
  it('removes a label with its chip on a phone', async () => {
    const board = await setup({
      isPhone: true,
      filter: { labelIds: labelIds('web', 'api') },
    })
    const removeApi = board.button('Remove “api” from the filter')
    const removeWeb = board.button('Remove “web” from the filter')
    expect(isBefore(removeApi, removeWeb)).toBe(true)
    expect(isBefore(removeWeb, screen.getByTestId('filter-result'))).toBe(true)
    // Card tiles show label names too
    const outsideCards = (label: string) =>
      screen
        .queryAllByText(label)
        .filter(
          (element) => !screen.getByTestId('board-content').contains(element),
        )
    expect(outsideCards('api')).toHaveLength(1)
    expect(outsideCards('web')).toHaveLength(1)

    await board.user.click(removeApi)

    expect(screen.getAllByRole('button', { name: /^Remove/ })).toEqual([
      board.button('Remove “web” from the filter'),
    ])
    expect(outsideCards('api')).toHaveLength(0)
    expect(outsideCards('web')).toHaveLength(1)
    expect(board.onFilterChange).toHaveBeenLastCalledWith({
      text: '',
      labelIds: labelIds('web'),
    })
  })

  // tests.md: web-card-dnd-and-filter A67
  it('shows everything after Clear filters and keeps the phone field open', async () => {
    const board = await setup({
      isPhone: true,
      filter: { text: 'token', labelIds: labelIds('api') },
    })

    await board.clearFilters()

    expectStartOrder(board)
    expect(board.result()).toBe('')
    expect(board.queryButton('Clear filters')).toBeNull()
    expect(board.searchField()).toHaveValue('')
    expect(board.onFilterChange.mock.calls).toEqual([
      [{ text: '', labelIds: [] }],
    ])
  })

  // tests.md: web-card-dnd-and-filter A68
  it('counts all cards in the delete column dialog', async () => {
    const board = await setup({ filter: { text: 'token' } })
    expect(board.cardsIn('To do')).toEqual([127])

    await board.pickFromColumnMenu('To do', 'Delete column')

    expect(
      board
        .dialog()
        .getByText('Its 4 cards will be deleted too. This can’t be undone.'),
    ).toBeInTheDocument()
  })

  // tests.md: web-card-dnd-and-filter A69
  it('hides the add buttons until the filter is cleared', async () => {
    const board = await setup()
    const addButtons = () => [
      screen.queryAllByRole('button', { name: /^Add card to/ }).length,
      screen.queryAllByRole('button', { name: 'Add column' }).length,
    ]

    await board.user.type(board.searchField(), 'token')
    expect(addButtons()).toEqual([0, 0])

    await board.user.click(board.button('Clear search'))
    expect(addButtons()).toEqual([4, 1])
  })

  // tests.md: web-card-dnd-and-filter A70
  it('keeps an open quick add usable', async () => {
    const board = await setup()
    await board.openQuickAdd('To do', 'Write docs')
    await board.user.type(board.searchField(), 'token')
    const add = async () => {
      act(() => board.quickAddField().focus())
      await board.user.keyboard('{Enter}')
    }

    await add()

    expect(await board.column('To do').findByText('1/5')).toBeInTheDocument()
    expect(await board.cardsInStored('To do')).toHaveLength(5)
    expect(screen.queryByText('Write docs')).toBeNull()
    expect(board.cardsIn('To do')).toEqual([127])
    expect(board.column('To do').getByRole('textbox')).toHaveValue('')

    await waitFor(() => expect(board.quickAddField()).toBeEnabled())
    await board.user.type(board.quickAddField(), 'Token story')
    await add()

    expect(await board.column('To do').findByText('2/6')).toBeInTheDocument()
    expect(board.column('To do').getByText('Token story')).toBeInTheDocument()
  })

  // tests.md: web-card-dnd-and-filter A81
  it('shows no “No matching cards” next to an open quick add', async () => {
    const board = await setup()
    await board.openQuickAdd('To do', 'Write docs')

    await board.user.type(board.searchField(), 'websocket')

    expect(board.column('To do').getByRole('textbox')).toHaveValue('Write docs')
    expect(board.column('To do').queryByText('No matching cards')).toBeNull()
    expect(
      board.column('Review').getByText('No matching cards'),
    ).toBeInTheDocument()

    act(() => board.quickAddField().focus())
    await board.user.keyboard('{Escape}')

    expect(board.column('To do').queryByRole('textbox')).toBeNull()
    expect(
      board.column('To do').getByText('No matching cards'),
    ).toBeInTheDocument()
  })

  // tests.md: web-card-dnd-and-filter A43
  it('focuses the menu button of an added column', async () => {
    const board = await setup({ prepare: beforeLoad(withoutColumn('Review')) })
    await board.user.click(board.button('Add column'))
    await board.user.type(
      screen.getByRole('textbox', { name: 'Name' }),
      'Review',
    )
    board.setFilter({ text: 'token' })
    board.scrollCalls.length = 0

    await board.user.keyboard('{Enter}')

    const review = await board
      .content()
      .findByRole('region', { name: 'Review' })
    expect(
      board
        .content()
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(['To do', 'In progress', 'Done', 'Review'])
    await waitFor(() => expect(board.menuButton('Review')).toHaveFocus())
    expect(
      board.scrollCalls.some(({ element }) => review.contains(element)),
    ).toBe(true)
  })

  // tests.md: web-card-dnd-and-filter A71
  it('keeps the empty state with Add column after the last column was deleted', async () => {
    const board = await setup({
      filter: { text: 'token' },
      prepare: beforeLoad((columns) =>
        columns.filter((column) => column.name === 'To do'),
      ),
    })
    expect(board.queryButton('Add column')).toBeNull()

    await board.pickFromColumnMenu('To do', 'Delete column')
    await board.user.click(
      board.dialog().getByRole('button', { name: 'Delete column and 4 cards' }),
    )

    expect(
      await board
        .content()
        .findByRole('heading', { name: 'This board has no columns' }),
    ).toBeInTheDocument()
    expect(
      board.content().getByRole('button', { name: 'Add column' }),
    ).toBeInTheDocument()
  })
})

describe('the filter and the host', () => {
  // tests.md: web-card-dnd-and-filter A72
  it('starts with the filter of the host', async () => {
    const board = await setup({
      filter: { text: 'token', labelIds: labelIds('api') },
    })

    expect(board.searchField()).toHaveValue('token')
    expect(board.button('Labels, 1 label selected')).toBeInTheDocument()
    expect(board.shownCards()).toEqual([127, 109])
    await settle()
    expect(board.onFilterChange).not.toHaveBeenCalled()
  })

  // tests.md: web-card-dnd-and-filter A73
  it('reports every change', async () => {
    const board = await setup()

    await board.user.type(board.searchField(), 'to')
    await board.openFilterList()
    await board.checkLabel('api')

    expect(board.onFilterChange.mock.calls).toEqual([
      [{ text: 't', labelIds: [] }],
      [{ text: 'to', labelIds: [] }],
      [{ text: 'to', labelIds: labelIds('api') }],
    ])
  })

  // tests.md: web-card-dnd-and-filter A74
  it('follows a different filter of the host', async () => {
    const board = await setup()
    await board.user.type(board.searchField(), 'token')
    await board.openFilterList()
    await board.checkLabel('api')
    await board.user.keyboard('{Escape}')
    await waitFor(() => expect(board.queryFilterList()).toBeNull())
    expect(board.shownCards()).toEqual([127, 109])

    board.setFilter({})
    expectStartOrder(board)
    expect(board.searchField()).toHaveValue('')

    board.setFilter({ text: 'vps' })
    expect(board.shownCards()).toEqual([106])
    expect(board.searchField()).toHaveValue('vps')
  })
})

describe('dragging with the mouse', () => {
  // dnd-kit stops blocking clicks 50 ms after a drag, which would hit the drag of the next test.
  beforeEach(() => new Promise<void>((resolve) => setTimeout(resolve, 60)))

  type Point = { x: number; y: number }

  // jsdom has no layout. Gives the board area, the columns and the tiles the rectangles of tests.md.
  function stubLayout(shift: Point = { x: 0, y: 0 }) {
    const original = Element.prototype.getBoundingClientRect
    const boardArea = screen.getByTestId('board-content')
    const columnRect = (column: Element) => {
      const index = within(boardArea)
        .getAllByRole('region')
        .indexOf(column as HTMLElement)
      return { left: 240 + 316 * index + shift.x, top: 100 + shift.y }
    }
    const tilesOf = (column: Element) => [
      ...column.querySelectorAll('button[aria-label^="CRD-"]'),
    ]
    const spy = vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: Element) {
        if (this === boardArea) return new DOMRect(240, 100, 1200, 800)
        const column = this.closest('section')
        if (!column || !boardArea.contains(column)) return original.call(this)
        const { left, top } = columnRect(column)
        const tiles = tilesOf(column)
        if (this === column) {
          return new DOMRect(left, top, 300, 50 + tiles.length * 110)
        }
        const index = tiles.indexOf(this)
        if (index === -1) return original.call(this)
        return new DOMRect(left, top + 50 + index * 110, 300, 100)
      })
    onTestFinished(() => spy.mockRestore())
  }

  const at = ({ x, y }: Point) => ({ button: 0, clientX: x, clientY: y })

  async function liftAt(tile: HTMLElement, start: Point) {
    fireEvent.mouseDown(tile, at(start))
    fireEvent.mouseMove(document, at({ x: start.x + 10, y: start.y }))
    await settle()
  }

  async function moveTo(point: Point) {
    fireEvent.mouseMove(document, at(point))
    await settle()
  }

  // tests.md: web-card-dnd-and-filter A89
  it('moves the card to the place under the pointer', async () => {
    const board = await setup()
    stubLayout()
    await liftAt(board.tile(115), { x: 700, y: 420 })

    await moveTo({ x: 1000, y: 255 })
    expect(board.indicators()).toHaveLength(1)
    const indicator = board.indicatorIn('Review')
    expect(isBefore(board.tile(104), indicator)).toBe(true)
    expect(isBefore(indicator, board.tile(106))).toBe(true)
    expect(board.announcement()).toBe('')

    fireEvent.mouseUp(document, at({ x: 1000, y: 255 }))
    await settle()

    expect(board.cardsIn('Review')).toEqual([104, 115, 106])
    expect(board.cardsIn('In progress')).toEqual([109, 112])
    expect(board.sent()).toEqual([moveCall(115, 'Review', 1)])
    expect(board.onOpenCard).not.toHaveBeenCalled()
    expect(board.announcement()).toBe('')
  })

  // tests.md: web-card-dnd-and-filter A89
  it('neither moves nor opens a card that is dropped at its old place', async () => {
    const board = await setup()
    stubLayout()
    const start = { x: 700, y: 420 }
    const tile = board.tile(115)
    await liftAt(tile, start)
    await moveTo({ x: 1000, y: 255 })
    expect(board.gap()).toBe(board.tile(115))

    await moveTo(start)
    expect(board.announcement()).toBe('')
    fireEvent.mouseUp(document, at(start))
    fireEvent.click(board.tile(115), at(start))
    await settle()

    expect(board.sent()).toEqual([])
    expectStartOrder(board)
    expect(board.onOpenCard).not.toHaveBeenCalled()
    expect(board.announcement()).toBe('')
  })

  // tests.md: web-card-dnd-and-filter A90
  it.each([
    [
      'the header, with a column behind it',
      { x: 0, y: -200 },
      { x: 700, y: 220 },
      { x: 1000, y: 50 },
    ],
    [
      'the sidebar, with a column behind it',
      { x: -400, y: 0 },
      { x: 300, y: 420 },
      { x: 100, y: 255 },
    ],
  ])('changes nothing with a drop on %s', async (_, shift, start, target) => {
    const board = await setup()
    stubLayout(shift)
    await liftAt(board.tile(115), start)

    await moveTo(target)
    expect(board.gap()).toBe(board.tile(115))
    expect(board.indicators()).toHaveLength(0)

    fireEvent.mouseUp(document, at(target))
    await settle()

    expectNoDragShows(board)
    expectStartOrder(board)
    expect(board.sent()).toEqual([])
    expect(toastCount()).toBe(0)
  })
})
