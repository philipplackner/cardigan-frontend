import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createCardDrag, moveCall, nextTick, settle } from '../testing/cardDrag'
import { labelListWith, renderBoardView } from '../testing/renderBoardView'
import { CARDIGAN_BOARD_ID } from '../testing/sampleBoardContent'

type Options = Parameters<typeof renderBoardView>[0]

const ALL_CARDS = [118, 121, 124, 127, 109, 112, 115, 104, 106, 101, 102, 103]

async function setup(options?: Options) {
  const view = await renderBoardView(options)
  await view.loaded()
  return view
}

describe('holding Space', () => {
  async function setupDrag() {
    const view = await setup()
    return {
      ...view,
      ...createCardDrag(view),
      // One key press and four repeats, without a key up. The delay lets the board react in between.
      holdSpace: async () => {
        await view.user.setup({ delay: 20 }).keyboard('[Space>5]')
        await nextTick()
      },
      releaseSpace: async () => {
        await view.user.keyboard('[/Space]')
        await nextTick()
      },
    }
  }

  // tests.md: web-card-dnd-and-filter 12.2 Holding Space
  it('keeps the card lifted at its place until the next separate press', async () => {
    const board = await setupDrag()
    const expectLiftedAtItsPlace = () => {
      expect(board.gap()).toBe(board.tile(115))
      expect(board.copy()).toHaveTextContent('CRD-115')
      expect(board.indicators()).toHaveLength(0)
      expect(board.announcement()).toBe(
        'Picked up CRD-115. Position 3 of 3 in In progress. Use the arrow keys to move, Space to drop, Escape to cancel.',
      )
    }
    board.act(() => board.tile(115).focus())

    await board.holdSpace()
    expectLiftedAtItsPlace()

    await board.releaseSpace()
    expectLiftedAtItsPlace()

    await board.press('Space')
    expect(board.gap()).toBeNull()
    expect(board.copy()).toBeNull()
    expect(board.announcement()).toBe(
      'CRD-115 dropped in In progress, position 3 of 3.',
    )
    expect(board.shownCards()).toEqual(ALL_CARDS)
    await settle()
    expect(board.sent()).toEqual([])
    expect(board.onOpenCard).not.toHaveBeenCalled()
  })

  // tests.md: web-card-dnd-and-filter 12.2 Holding Space
  it('drops the card once and doesn’t lift it again', async () => {
    const board = await setupDrag()
    await board.pressOn(115, 'Space', 'Right')

    await board.holdSpace()
    await board.releaseSpace()
    await settle()

    expect(board.gap()).toBeNull()
    expect(board.copy()).toBeNull()
    expect(board.announcement()).toBe(
      'CRD-115 dropped in Review, position 3 of 3.',
    )
    expect(board.cardsIn('Review')).toEqual([104, 106, 115])
    expect(board.sent()).toEqual([moveCall(115, 'Review', 2)])
    expect(board.onOpenCard).not.toHaveBeenCalled()
  })
})

describe('the label popover after a failed first load', () => {
  // tests.md: web-card-dnd-and-filter 12.2 Nothing to search after a failure
  it('shows “Find a label” only once Try again has loaded the labels', async () => {
    const onReload = vi.fn()
    const board = await setup({
      labelList: labelListWith({
        status: 'error',
        labels: [],
        isConfirmed: false,
        onReload,
      }),
    })
    await board.user.click(screen.getByRole('button', { name: 'Labels' }))
    const popover = within(
      screen.getByRole('dialog', { name: 'Filter by label' }),
    )
    const findField = () =>
      popover.queryByRole('textbox', { name: 'Find a label' })
    expect(popover.getByText("Couldn't load your labels")).toBeInTheDocument()
    expect(findField()).toBeNull()

    await board.user.click(popover.getByRole('button', { name: 'Try again' }))
    expect(onReload).toHaveBeenCalledTimes(1)
    board.setLabelList(labelListWith({ onReload }))

    expect(findField()).toBeInTheDocument()
    expect(popover.queryByText("Couldn't load your labels")).toBeNull()
  })
})

describe('late filter values from the app', () => {
  // tests.md: web-card-dnd-and-filter 12.2 The newest text equals an older one
  it('never change the text or the cards when the newest text equals an older one', async () => {
    const board = await setup({
      // Leaves one card without a "t", so "t" and no filter show different cards
      prepare: ({ boardView }) =>
        boardView.changeBoard(CARDIGAN_BOARD_ID, (columns) =>
          columns.map((column) => ({
            ...column,
            cards: column.cards.map((card) =>
              card.number === 106 ? { ...card, title: 'Reverse proxy' } : card,
            ),
          })),
        ),
    })
    // The app hands nothing back by itself
    board.onFilterChange.mockImplementation(() => {})
    const field = screen.getByRole('textbox', { name: 'Search cards' })
    const expectFilteredByT = () => {
      expect(field).toHaveValue('t')
      expect(board.shownCards()).toEqual(
        ALL_CARDS.filter((number) => number !== 106),
      )
    }

    await board.user.type(field, 'to{Backspace}')
    expect(board.onFilterChange.mock.calls.map(([filter]) => filter)).toEqual([
      { text: 't', labelIds: [] },
      { text: 'to', labelIds: [] },
      { text: 't', labelIds: [] },
    ])
    expectFilteredByT()

    for (const text of ['t', 'to', 't']) {
      board.setFilter({ text })
      expectFilteredByT()
    }
    expect(board.onFilterChange).toHaveBeenCalledTimes(3)
  })
})
