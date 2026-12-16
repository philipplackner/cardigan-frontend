import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { useAutoScroll } from './useAutoScroll'

type Point = { x: number; y: number }

// The board area is x 100–1100, y 100–600, and its scroll position is whole pixels, as in browsers.
function setup({ isActive = true } = {}) {
  let frames = new Map<number, FrameRequestCallback>()
  let nextId = 1
  let now = 1000
  const request = vi
    .spyOn(window, 'requestAnimationFrame')
    .mockImplementation((callback) => {
      frames.set(nextId, callback)
      return nextId++
    })
  const cancel = vi
    .spyOn(window, 'cancelAnimationFrame')
    .mockImplementation((id) => void frames.delete(id))
  onTestFinished(() => {
    request.mockRestore()
    cancel.mockRestore()
  })

  const area = document.createElement('div')
  area.getBoundingClientRect = () => new DOMRect(100, 100, 1000, 500)
  const position = { scrollLeft: 5000, scrollTop: 5000 }
  for (const side of ['scrollLeft', 'scrollTop'] as const) {
    Object.defineProperty(area, side, {
      get: () => position[side],
      set: (value: number) => (position[side] = Math.trunc(value)),
    })
  }
  const areaRef = { current: area }
  const { rerender, unmount } = renderHook(
    (active: boolean) => useAutoScroll({ areaRef, isActive: active }),
    { initialProps: isActive },
  )
  onTestFinished(unmount)

  const moveMouse = ({ x, y }: Point) =>
    act(() => {
      window.dispatchEvent(
        new MouseEvent('mousemove', { clientX: x, clientY: y }),
      )
    })
  const moveFinger = ({ x, y }: Point) =>
    act(() => {
      const event = new Event('touchmove')
      Object.assign(event, { touches: [{ clientX: x, clientY: y }] })
      window.dispatchEvent(event)
    })
  // How far the board scrolls in `ms` on a display with this refresh rate
  const run = (ms: number, hertz = 60) => {
    const before = { ...position }
    const step = 1000 / hertz
    for (let passed = 0; passed < ms - 0.001; passed += step) {
      now += step
      const due = frames
      frames = new Map()
      for (const callback of due.values()) callback(now)
    }
    return {
      x: position.scrollLeft - before.scrollLeft,
      y: position.scrollTop - before.scrollTop,
    }
  }
  return { moveMouse, moveFinger, run, setActive: rerender }
}

const middle = { x: 600, y: 350 }
// Full speed is 12 px per 1/60 s (design.md > 7), so 720 px per second.
const FULL = 720

describe('useAutoScroll', () => {
  // adversary: web-card-dnd-and-filter specs/web-card-drag-drop > Auto-scroll, Auto-scroll
  // speed; design.md > 7
  it.each([
    ['right edge', { x: 1110, y: 350 }, { x: FULL, y: 0 }],
    ['left edge', { x: 0, y: 350 }, { x: -FULL, y: 0 }],
    ['bottom edge', { x: 600, y: 900 }, { x: 0, y: FULL }],
    ['top edge', { x: 600, y: 10 }, { x: 0, y: -FULL }],
  ])('scrolls at full speed past the %s', (_, point, perSecond) => {
    const { moveMouse, run } = setup()
    moveMouse(point)
    run(50)

    const { x, y } = run(1000)

    expect(Math.abs(x - perSecond.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(y - perSecond.y)).toBeLessThanOrEqual(1)
  })

  // adversary: web-card-dnd-and-filter specs/web-card-drag-drop > Auto-scroll speed
  it.each([
    ['full speed', 1200, FULL],
    ['half speed', 1000, FULL / 2],
    ['less than 1 px per frame', 910, FULL / 20],
  ])('goes equally far at %s on every display', (_, x, perSecond) => {
    const distances = [30, 60, 120, 240].map((hertz) => {
      const { moveMouse, run } = setup()
      moveMouse({ x, y: 350 })
      run(100, hertz)
      return run(1000, hertz).x
    })

    for (const distance of distances) {
      expect(Math.abs(distance - perSecond)).toBeLessThanOrEqual(2)
    }
  })

  // adversary: web-card-dnd-and-filter design.md > 7
  it('doesn’t jump after a pause', () => {
    const { moveMouse, run } = setup()
    moveMouse({ x: 1200, y: 350 })
    run(50)

    expect(run(1000, 1).x).toBe(36)
  })

  // adversary: web-card-dnd-and-filter specs/web-card-drag-drop > Auto-scroll, Dragging by
  // touch
  it('follows a finger', () => {
    const { moveFinger, run } = setup()
    moveFinger({ x: 1200, y: 350 })

    expect(run(1000).x).toBeGreaterThan(FULL / 2)
  })

  // adversary: web-card-dnd-and-filter specs/web-card-drag-drop > Auto-scroll
  it('stops when the pointer returns and when the drag ends', () => {
    const { moveMouse, run, setActive } = setup()
    moveMouse({ x: 1200, y: 350 })
    expect(run(200).x).toBeGreaterThan(0)

    moveMouse(middle)
    expect(run(200)).toEqual({ x: 0, y: 0 })

    moveMouse({ x: 1200, y: 350 })
    expect(run(200).x).toBeGreaterThan(0)
    setActive(false)
    expect(run(200)).toEqual({ x: 0, y: 0 })
  })

  // adversary: web-card-dnd-and-filter specs/web-card-drag-drop > Auto-scroll
  it('does nothing without a drag and starts with one', () => {
    const { moveMouse, run, setActive } = setup({ isActive: false })
    moveMouse({ x: 1200, y: 350 })
    expect(run(200)).toEqual({ x: 0, y: 0 })

    setActive(true)
    moveMouse({ x: 1200, y: 350 })
    expect(run(200).x).toBeGreaterThan(0)
  })
})
