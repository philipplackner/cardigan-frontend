import { act, screen, waitFor, within } from '@testing-library/react'
// eslint-disable-next-line no-restricted-imports -- user-event can't send coordinates
import { fireEvent } from '@testing-library/react'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { createCardDrag, moveToasts, settle } from '../testing/cardDrag'
import { renderBoardView } from '../testing/renderBoardView'

type Slide = { name: string; x: number; y: number }

// Slides stand still at their start until they are canceled or ended by the test.
const running = new Map<Element, { x: number; y: number }>()

// Rectangles like in the mouse tests: columns 316 px apart, tiles 110 px apart from y 150.
function stubRects() {
  const original = Element.prototype.getBoundingClientRect
  const tileRect = (tile: Element, left: number, top: number) => {
    const { x, y } = running.get(tile) ?? { x: 0, y: 0 }
    return new DOMRect(left + x, top + y, 300, 100)
  }
  const spy = vi
    .spyOn(Element.prototype, 'getBoundingClientRect')
    .mockImplementation(function (this: Element) {
      const area = screen.getByTestId('board-content')
      if (this === area) return new DOMRect(240, 100, 1200, 800)
      if (this.matches('[data-testid="drag-copy"]')) {
        return new DOMRect(850, 205, 300, 100)
      }
      const column = this.closest('section')
      if (!column || !area.contains(column)) return original.call(this)
      const left =
        240 + 316 * [...area.querySelectorAll('section')].indexOf(column)
      if (this === column) return new DOMRect(left, 100, 300, 500)
      const tiles = [...column.querySelectorAll('[data-card-id]')]
      const index = this.matches('[data-add-card]')
        ? tiles.length
        : tiles.indexOf(this)
      if (index === -1) return original.call(this)
      return tileRect(this, left, 150 + index * 110)
    })
  onTestFinished(() => spy.mockRestore())
}

// jsdom has no `animate`. Records where each element starts, relative to its new place.
function stubAnimate() {
  const slides: Slide[] = []
  const cancel = vi.fn()
  const nameOf = (element: Element) =>
    element.matches('section')
      ? within(element as HTMLElement).getByRole('heading').textContent
      : (/^CRD-\d+/.exec(element.getAttribute('aria-label') ?? '')?.[0] ??
        element.textContent)
  const animate = function (this: Element, keyframes: Keyframe[]) {
    const [, x, y] = /translate\((.+)px, (.+)px\)/.exec(
      String(keyframes[0]!.transform),
    )!
    const offset = { x: Number(x), y: Number(y) }
    slides.push({ name: nameOf(this), ...offset })
    running.set(this, offset)
    return {
      cancel: () => {
        running.delete(this)
        cancel()
      },
    } as unknown as Animation
  }
  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    value: animate,
  })
  onTestFinished(() => {
    delete (Element.prototype as { animate?: unknown }).animate
    running.clear()
  })
  return { slides, cancel }
}

async function setup() {
  const view = await renderBoardView()
  await view.loaded()
  stubRects()
  return { ...view, ...createCardDrag(view), ...stubAnimate() }
}

const point = (clientX: number, clientY: number) => ({
  button: 0,
  clientX,
  clientY,
})

async function dragWithMouse(tile: HTMLElement, x: number, y: number) {
  fireEvent.mouseDown(tile, point(700, 420))
  fireEvent.mouseMove(document, point(710, 420))
  await settle()
  fireEvent.mouseMove(document, point(x, y))
  await settle()
  fireEvent.mouseUp(document, point(x, y))
  await settle()
}

const isCard = ({ name }: Slide) => name.startsWith('CRD-')

describe('motion on the board', () => {
  // dnd-kit stops blocking clicks 50 ms after a drag, which would hit the next test.
  beforeEach(() => new Promise<void>((resolve) => setTimeout(resolve, 60)))

  // tests.md: web-card-dnd-and-filter 14 Pointer drop
  it('slides a dropped card from where it was let go and makes room for it', async () => {
    const view = await setup()

    await dragWithMouse(view.tile(115), 1000, 255)

    expect(view.cardsIn('Review')).toEqual([104, 115, 106])
    const last = (name: string) =>
      view.slides.filter((slide) => slide.name === name).at(-1)
    // The new place is (872, 260), the copy was at (850, 205).
    expect(view.slides).toContainEqual({ name: 'CRD-115', x: -22, y: -55 })
    expect(last('CRD-106')).toEqual({ name: 'CRD-106', x: 0, y: -110 })
    expect(last('CRD-104')).toBeUndefined()
  })

  // tests.md: web-card-dnd-and-filter 14 Pointer drop
  it('slides a card back that was dropped outside all columns', async () => {
    const view = await setup()

    await dragWithMouse(view.tile(115), 1000, 20)

    // The old place is (556, 370).
    expect(view.slides).toEqual([{ name: 'CRD-115', x: 294, y: -165 }])
    expect(view.sent()).toEqual([])
  })

  // tests.md: web-card-dnd-and-filter 14 Keyboard drop, Undone move
  it('slides a card from its old place after a keyboard drop and back after a failure', async () => {
    const view = await setup()
    view.boardView.failNext('moveCard', { kind: 'other' })
    const releaseMove = view.boardView.holdNext('moveCard')

    await view.move115ToReview()
    await settle()
    expect(view.slides.filter(isCard)).toEqual([
      { name: 'CRD-115', x: -316, y: 0 },
    ])

    view.slides.length = 0
    running.clear()
    await view.release(releaseMove)
    expect(
      screen.getByText(moveToasts.failed(115, 'In progress')),
    ).toBeVisible()
    expect(view.slides.filter(isCard)).toEqual([
      { name: 'CRD-115', x: 316, y: 0 },
    ])
  })

  // tests.md: web-card-dnd-and-filter 14 Columns slide
  it('slides moved columns past each other with their cards', async () => {
    const view = await setup()

    await view.user.click(
      view
        .content()
        .getByRole('button', { name: 'Actions for column “To do”' }),
    )
    await view.user.click(
      await screen.findByRole('menuitem', { name: 'Move right' }),
    )

    await waitFor(() =>
      expect(view.slides).toEqual([
        { name: 'In progress', x: 316, y: 0 },
        { name: 'To do', x: -316, y: 0 },
      ]),
    )
  })

  // tests.md: web-card-dnd-and-filter 14 Filter
  it('slides nothing when a filter hides and shows cards', async () => {
    const view = await setup()

    view.setFilter({ text: 'token' })
    expect(view.shownCards()).toEqual([127, 109])
    view.setFilter({ text: '' })
    expect(view.shownCards()).toHaveLength(12)

    expect(view.slides).toEqual([])
  })

  // tests.md: web-card-dnd-and-filter 14 Next card
  it('ends the slide with the next lift and starts none while a card is lifted', async () => {
    const view = await setup()
    view.boardView.failNext('moveCard', { kind: 'other' })
    const releaseMove = view.boardView.holdNext('moveCard')
    await view.move115ToReview()
    await settle()
    const count = view.slides.length
    expect(count).toBeGreaterThan(0)
    expect(view.cancel).not.toHaveBeenCalled()

    await view.pressOn(118, 'Space')
    expect(view.gap()).toBe(view.tile(118))
    expect(view.cancel).toHaveBeenCalledTimes(count)

    await view.release(releaseMove)
    expect(view.cardsIn('In progress')).toEqual([109, 112, 115])
    expect(view.slides).toHaveLength(count)
  })

  // tests.md: web-card-dnd-and-filter 14 Reduced motion
  it('slides nothing when the user prefers reduced motion', async () => {
    const view = await setup()
    const matchMedia = window.matchMedia.bind(window)
    const spy = vi
      .spyOn(window, 'matchMedia')
      .mockImplementation((query) =>
        query === '(prefers-reduced-motion: reduce)'
          ? ({ matches: true } as MediaQueryList)
          : matchMedia(query),
      )
    onTestFinished(() => spy.mockRestore())

    await view.move115ToReview()
    await act(() => settle())

    expect(view.cardsIn('Review')).toEqual([104, 106, 115])
    expect(view.slides).toEqual([])
  })
})
