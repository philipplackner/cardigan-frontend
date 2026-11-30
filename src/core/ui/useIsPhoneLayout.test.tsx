import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PHONE_MEDIA_QUERY, useIsPhoneLayout } from './useIsPhoneLayout'

type ChangeListener = (event: MediaQueryListEvent) => void

// core can't import the shared stub in features/labels/testing, so this is a small local copy.
function installMatchMedia(initial: boolean) {
  const queries: string[] = []
  const listeners = new Set<ChangeListener>()
  let matches = initial
  const list = {
    get matches() {
      return matches
    },
    media: PHONE_MEDIA_QUERY,
    onchange: null,
    addEventListener: (_type: string, listener: ChangeListener) =>
      listeners.add(listener),
    removeEventListener: (_type: string, listener: ChangeListener) =>
      listeners.delete(listener),
    addListener: (listener: ChangeListener) => listeners.add(listener),
    removeListener: (listener: ChangeListener) => listeners.delete(listener),
    dispatchEvent: () => true,
  }
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => {
      queries.push(query)
      return list as unknown as MediaQueryList
    },
  })
  return {
    queries,
    listeners,
    fire(next: boolean) {
      matches = next
      for (const listener of [...listeners]) {
        listener({
          matches: next,
          media: PHONE_MEDIA_QUERY,
        } as MediaQueryListEvent)
      }
    },
  }
}

afterEach(() => {
  delete (window as { matchMedia?: unknown }).matchMedia
})

describe('useIsPhoneLayout', () => {
  // tests.md: web-labels-ui C23
  it('returns what matchMedia answers for PHONE_MEDIA_QUERY', () => {
    const phone = installMatchMedia(true)
    const first = renderHook(() => useIsPhoneLayout())
    expect(first.result.current).toBe(true)
    first.unmount()

    const wide = installMatchMedia(false)
    const second = renderHook(() => useIsPhoneLayout())
    expect(second.result.current).toBe(false)

    expect(PHONE_MEDIA_QUERY).toBe('(width < 640px), (height < 480px)')
    expect(phone.queries.length).toBeGreaterThan(0)
    expect(wide.queries.length).toBeGreaterThan(0)
    for (const query of [...phone.queries, ...wide.queries]) {
      expect(query).toBe(PHONE_MEDIA_QUERY)
    }
  })

  // tests.md: web-labels-ui C24
  it('follows changes and unsubscribes on unmount', () => {
    const media = installMatchMedia(false)
    const { result, unmount } = renderHook(() => useIsPhoneLayout())
    expect(result.current).toBe(false)

    act(() => media.fire(true))
    expect(result.current).toBe(true)

    act(() => media.fire(false))
    expect(result.current).toBe(false)

    unmount()
    expect(media.listeners.size).toBe(0)
  })
})
