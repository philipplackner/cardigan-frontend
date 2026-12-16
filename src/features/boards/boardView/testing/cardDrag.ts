import { act, screen, within } from '@testing-library/react'
import { onTestFinished } from 'vitest'
import type { BoardViewHarness } from './renderBoardView'
import {
  CARDIGAN_BOARD_ID,
  sampleCardId,
  sampleColumnId,
} from './sampleBoardContent'

// `[Code]` sets `event.code`, which the keyboard sensor reads.
const KEYS = {
  Space: '[Space]',
  Enter: '[Enter]',
  Escape: '[Escape]',
  Tab: '[Tab]',
  Up: '[ArrowUp]',
  Down: '[ArrowDown]',
  Left: '[ArrowLeft]',
  Right: '[ArrowRight]',
}

export type DragKey = keyof typeof KEYS

/** Lets pending promises and zero-delay timers run. The keyboard sensor needs this after the lift. */
export const nextTick = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))

/** Waits long enough for everything that isn't held to end, to check that something did not happen. */
export const settle = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)))

/** True when `first` comes before `second` in the document. */
export const isBefore = (first: Element, second: Element) =>
  (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !==
  0

/** The arguments of a `moveCard` call for a card and a column of "Cardigan v1". */
export const moveCall = (
  number: number,
  column: string,
  position: number,
): [string, string, string, number] => [
  CARDIGAN_BOARD_ID,
  sampleCardId(number),
  sampleColumnId(column),
  position,
]

/** The messages of failed and stale card moves and of a missing board. */
export const moveToasts = {
  failed: (number: number, column: string) =>
    `Couldn’t move CRD-${number}. It’s back in ${column}.`,
  stale: (number: number) =>
    `Couldn't move CRD-${number}. The board changed on another device, so it was reloaded.`,
  refreshFailed:
    "Couldn't refresh the board. Check your connection and try again.",
  boardGone: 'This board no longer exists.',
}

/** The number of toasts that show. Every toast has a close button. */
export const toastCount = () =>
  screen.queryAllByRole('button', { name: 'Close', hidden: true }).length

/** Moves cards with the keyboard and reads what a drag shows, announces and sends. */
export function createCardDrag(view: BoardViewHarness) {
  // A lifted card outlives its test in the sensor's document listeners, which would take keys of the next test.
  onTestFinished(() => {
    document.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        code: 'Escape',
        bubbles: true,
      }),
    )
  })
  const press = async (...keys: DragKey[]) => {
    for (const key of keys) {
      await view.user.keyboard(KEYS[key])
      await nextTick()
    }
  }
  const pressOn = async (number: number, ...keys: DragKey[]) => {
    act(() => view.tile(number).focus())
    await press(...keys)
  }
  return {
    press,
    pressOn,
    /** Moves 115 to the end of "Review". */
    move115ToReview: () => pressOn(115, 'Space', 'Right', 'Space'),
    /** Moves 118 to the second place of "To do". */
    move118Down: () => pressOn(118, 'Space', 'Down', 'Space'),
    announcement: () =>
      screen.getByTestId('card-move-announcer').textContent ?? '',
    sent: () => view.boardView.calls('moveCard'),
    loads: () => view.boardView.calls('loadBoard').length,
    indicators: () => screen.queryAllByTestId('drop-indicator'),
    indicatorIn: (column: string) =>
      view.column(column).getByTestId('drop-indicator'),
    gap: () => screen.queryByTestId('card-gap'),
    copy: () => screen.queryByTestId('drag-copy'),
    /** Calls the release function of a held request and waits for what follows. */
    release: async (releaseHold: () => void) => {
      await act(async () => releaseHold())
      await settle()
    },
    /** Opens "Board actions" of the wide header and picks an item. */
    pickFromBoardMenu: async (item: string) => {
      const button = screen
        .getAllByRole('button', { name: 'Board actions' })
        .find((each) => !screen.getByTestId('app-bar').contains(each))!
      await view.user.click(button)
      const menu = within(await screen.findByRole('menu'))
      await view.user.click(menu.getByRole('menuitem', { name: item }))
    },
  }
}
