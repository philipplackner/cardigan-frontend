import { act, screen, waitFor, within } from '@testing-library/react'
// eslint-disable-next-line no-restricted-imports -- user-event can't send coordinates, touches or a lone key up
import { fireEvent } from '@testing-library/react'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import {
  createCardDrag,
  isBefore,
  moveCall,
  moveToasts,
  settle,
  toastCount,
} from '../testing/cardDrag'
import { renderBoardView } from '../testing/renderBoardView'
import { CARDIGAN_BOARD_ID, sampleLabelId } from '../testing/sampleBoardContent'
import type { BoardColumn } from '../types'

async function setup(options?: Parameters<typeof renderBoardView>[0]) {
  const view = await renderBoardView(options)
  await view.loaded()
  return { ...view, ...createCardDrag(view) }
}

const withoutCard = (number: number) => (columns: BoardColumn[]) =>
  columns.map((column) => ({
    ...column,
    cards: column.cards.filter((card) => card.number !== number),
  }))

describe('a keyboard move', () => {
  // adversary: web-card-dnd-and-filter specs/web-card-drag-drop > What shows during a drag;
  // design.md > 7
  it('shows the drop line at the new place in the card’s own column', async () => {
    const view = await setup()

    await view.pressOn(118, 'Space', 'Down')

    const line = view.indicatorIn('To do')
    expect(isBefore(view.tile(121), line)).toBe(true)
    expect(isBefore(line, view.tile(124))).toBe(true)

    await view.press('Down', 'Down')
    expect(isBefore(view.tile(127), view.indicatorIn('To do'))).toBe(true)
  })

  // adversary: web-card-dnd-and-filter design.md > 7 Space and the tile;
  // specs/web-board-view > Opening a card
  it('prevents the click that some browsers send when Space goes up', async () => {
    const view = await setup()

    // `fireEvent` returns false when the default was prevented.
    expect(fireEvent.keyUp(view.tile(115), { key: ' ', code: 'Space' })).toBe(
      false,
    )
    expect(
      fireEvent.keyUp(view.tile(115), { key: 'Enter', code: 'Enter' }),
    ).toBe(true)
  })

  describe('during a refresh', () => {
    async function refreshDuring(
      keys: ('Space' | 'Right' | 'Up')[],
      change: (columns: BoardColumn[]) => BoardColumn[],
    ) {
      const view = await setup()
      const releaseLoad = view.boardView.holdNext('loadBoard')
      await view.user.click(view.refreshButton())
      await view.pressOn(115, ...keys)
      const before = view.announcement()
      view.boardView.changeBoard(CARDIGAN_BOARD_ID, change)
      await view.release(releaseLoad)
      return { ...view, before }
    }

    // adversary: web-card-dnd-and-filter specs/web-card-drag-drop > Board changes during a
    // drag
    it('keeps a target that still exists', async () => {
      const view = await refreshDuring(
        ['Space', 'Right', 'Up', 'Up'],
        withoutCard(106),
      )

      expect(view.announcement()).toBe(view.before)
      expect(isBefore(view.indicatorIn('Review'), view.tile(104))).toBe(true)

      await view.press('Space')
      expect(view.sent()).toEqual([moveCall(115, 'Review', 0)])
    })
  })
})

describe('a pointer drag', () => {
  // dnd-kit stops blocking clicks 50 ms after a drag, which would hit the next test.
  beforeEach(() => new Promise<void>((resolve) => setTimeout(resolve, 60)))

  type Point = { x: number; y: number }

  // The rectangles of tests.md, Conventions: board area x 240–1440, y 100–900.
  function stubLayout() {
    const original = Element.prototype.getBoundingClientRect
    const area = screen.getByTestId('board-content')
    const spy = vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: Element) {
        if (this === area) return new DOMRect(240, 100, 1200, 800)
        const column = this.closest('section')
        if (!column || !area.contains(column)) return original.call(this)
        const left =
          240 + 316 * [...area.querySelectorAll('section')].indexOf(column)
        const tiles = [...column.querySelectorAll('button[aria-label^="CRD-"]')]
        if (this === column) return new DOMRect(left, 100, 300, 500)
        const index = tiles.indexOf(this)
        if (index === -1) return original.call(this)
        return new DOMRect(left, 150 + index * 110, 300, 100)
      })
    onTestFinished(() => spy.mockRestore())
    return area
  }

  const at = ({ x, y }: Point) => ({ button: 0, clientX: x, clientY: y })
  const wait = (ms: number) =>
    act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

  async function lift(tile: HTMLElement, { x, y }: Point) {
    fireEvent.mouseDown(tile, at({ x, y }))
    fireEvent.mouseMove(document, at({ x: x + 10, y }))
    await settle()
  }

  // adversary: web-card-dnd-and-filter specs/web-card-drag-drop > Drags without
  // announcements
  it('announces nothing when Escape cancels it', async () => {
    const view = await setup()
    stubLayout()
    await lift(view.tile(115), { x: 700, y: 420 })
    expect(view.gap()).toBe(view.tile(115))

    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' })
    await settle()

    expect(view.gap()).toBeNull()
    expect(view.announcement()).toBe('')
    expect(view.sent()).toEqual([])
  })

  // adversary: web-card-dnd-and-filter design.md > 6
  it('leaves focus where it is', async () => {
    const view = await setup()
    stubLayout()
    act(() => view.refreshButton().focus())
    await lift(view.tile(115), { x: 700, y: 420 })
    fireEvent.mouseMove(document, at({ x: 1000, y: 255 }))
    await settle()

    fireEvent.mouseUp(document, at({ x: 1000, y: 255 }))
    await settle()

    expect(view.cardsIn('Review')).toEqual([104, 115, 106])
    expect(view.refreshButton()).toHaveFocus()
  })

  // adversary: web-card-dnd-and-filter specs/web-card-drag-drop > Auto-scroll
  it('scrolls the board near its edge until the drop', async () => {
    const view = await setup()
    const area = stubLayout()
    await lift(view.tile(115), { x: 700, y: 420 })
    expect(area.scrollLeft).toBe(0)

    fireEvent.mouseMove(document, at({ x: 1435, y: 420 }))
    await wait(150)
    expect(area.scrollLeft).toBeGreaterThan(0)

    fireEvent.mouseUp(document, at({ x: 1435, y: 420 }))
    await settle()
    const end = area.scrollLeft
    await wait(100)
    expect(area.scrollLeft).toBe(end)
  })

  // adversary: web-card-dnd-and-filter specs/web-card-drag-drop > Auto-scroll > Reaching a
  // hidden column, Dragging by touch
  it('scrolls the board for a finger that lifts a card near the edge and stays there', async () => {
    const view = await setup()
    const area = stubLayout()
    const tile = view.tile(101)
    const point = { x: 1430, y: 200 }
    const touch = {
      identifier: 1,
      target: tile,
      clientX: point.x,
      clientY: point.y,
    }
    fireEvent.touchStart(tile, { touches: [touch], changedTouches: [touch] })
    await wait(300)
    expect(view.gap()).toBe(view.tile(101))

    await wait(200)
    const scrolled = area.scrollLeft
    fireEvent.touchEnd(tile, { touches: [], changedTouches: [touch] })
    await settle()

    expect(scrolled).toBeGreaterThan(0)
  })
})

describe('messages', () => {
  // adversary: web-card-dnd-and-filter specs/web-card-drag-drop > Board gone during a move
  it('a refresh that finds no board drops the waiting moves', async () => {
    const view = await setup()
    const releaseMove = view.boardView.holdNext('moveCard')
    await view.move115ToReview()
    await view.move118Down()
    await act(() => view.boards.deleteBoard(CARDIGAN_BOARD_ID))

    await view.user.click(view.refreshButton())
    await waitFor(() => expect(view.onBoardGone).toHaveBeenCalledTimes(1))
    view.leaveBoard()
    await view.release(releaseMove)

    expect(view.sent()).toEqual([moveCall(115, 'Review', 2)])
    expect(screen.getByText(moveToasts.boardGone)).toBeInTheDocument()
    expect(toastCount()).toBe(1)
  })

  // adversary: web-card-dnd-and-filter specs/web-board-view > Stale data recovery > Board
  // gone during recovery; design.md > 3 Reload
  it('a missing column isn’t reported while a failed move replaces its reload', async () => {
    const view = await setup()
    view.boardView.failNext('moveCard', { kind: 'other' })
    const releaseMove = view.boardView.holdNext('moveCard')
    await view.move115ToReview()
    await view.user.click(
      view.content().getByRole('button', { name: 'Add card to “Done”' }),
    )
    view.boardView.changeBoard(CARDIGAN_BOARD_ID, (columns) =>
      columns.filter((column) => column.name !== 'Done'),
    )
    const releaseFirstLoad = view.boardView.holdNext('loadBoard')
    const releaseSecondLoad = view.boardView.holdNext('loadBoard')
    await view.user.type(
      screen.getByRole('textbox', { name: 'Card title' }),
      'Write docs{Enter}',
    )
    await settle()
    expect(view.loads()).toBe(2)

    await view.release(releaseMove)
    expect(view.loads()).toBe(3)
    const columnGone = '“Done” no longer exists. The board was reloaded.'
    expect(screen.queryByText(columnGone)).toBeNull()

    await act(() => view.boards.deleteBoard(CARDIGAN_BOARD_ID))
    await view.release(releaseFirstLoad)
    await view.release(releaseSecondLoad)

    await waitFor(() => expect(view.onBoardGone).toHaveBeenCalledTimes(1))
    expect(screen.queryByText(columnGone)).toBeNull()
    expect(screen.getByText(moveToasts.boardGone)).toBeInTheDocument()
  })
})

describe('the filter', () => {
  const filterBar = () => screen.getByTestId('filter-result').parentElement!

  // adversary: web-card-dnd-and-filter specs/web-board-filter > Compact search field,
  // Filtering works without requests
  it('narrows the cards with every letter typed into the compact search field', async () => {
    const view = await setup({ isPhone: true })
    await view.user.click(screen.getByRole('button', { name: 'Search cards' }))
    const field = screen.getByRole('textbox', { name: 'Search cards' })

    await view.user.type(field, 'vp')
    expect(field).toHaveValue('vp')
    expect(view.shownCards()).toEqual([106])
    expect(view.onFilterChange.mock.calls.map(([{ text }]) => text)).toEqual([
      'v',
      'vp',
    ])
  })

  // adversary: web-card-dnd-and-filter specs/web-board-filter > Active filters, Text search
  it.each(['', '  '])(
    'shows no quoted text in the wide bar for a label and the text %j',
    async (text) => {
      await setup({ filter: { text, labelIds: [sampleLabelId('api')] } })

      expect(within(filterBar()).getByText('api')).toBeInTheDocument()
      expect(filterBar()).not.toHaveTextContent(/[“”]/)
    },
  )

  // adversary: web-card-dnd-and-filter specs/web-board-filter > Active filters
  it('shows the labels only above the bar with compact controls', async () => {
    await setup({
      isPhone: true,
      filter: { labelIds: [sampleLabelId('api')] },
    })

    const remove = screen.getByRole('button', {
      name: 'Remove “api” from the filter',
    })
    expect(isBefore(remove, filterBar())).toBe(true)
    expect(within(filterBar()).queryByText('api')).toBeNull()
  })

  // adversary: web-card-dnd-and-filter specs/web-board-filter > Wide filter controls,
  // Compact filter controls
  it.each([
    [false, 'Labels'],
    [true, 'Filter by label'],
  ])(
    'shows no count without selected labels, compact: %s',
    async (isPhone, name) => {
      await setup({ isPhone })

      expect(screen.getByRole('button', { name })).not.toHaveTextContent(/\d/)
    },
  )
})
