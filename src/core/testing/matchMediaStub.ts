import { PHONE_MEDIA_QUERY } from '@/core/ui'

type ChangeListener = (event: MediaQueryListEvent) => void

export type MatchMediaStub = {
  /** Every query passed to `matchMedia`, in call order. */
  queries: string[]
  /** Switches between phone and not phone and notifies every listener of `PHONE_MEDIA_QUERY`. */
  setPhone(isPhone: boolean): void
  /** The number of change listeners currently subscribed. */
  listenerCount(): number
  /** Puts back the `matchMedia` that was there before. */
  restore(): void
}

/**
 * jsdom lacks `matchMedia`. Installs a stub that answers `PHONE_MEDIA_QUERY` with `isPhone` and every
 * other query with `false`. `setPhone` changes the answer and fires `change` like a resize does.
 */
export function installMatchMediaStub(isPhone: boolean): MatchMediaStub {
  const previous = Object.getOwnPropertyDescriptor(window, 'matchMedia')
  const queries: string[] = []
  const listeners = new Set<{ media: string; listener: ChangeListener }>()
  let phone = isPhone

  const matches = (media: string) => media === PHONE_MEDIA_QUERY && phone

  function createList(media: string): MediaQueryList {
    const entries = new Map<
      ChangeListener,
      { media: string; listener: ChangeListener }
    >()
    const add = (listener: ChangeListener) => {
      if (entries.has(listener)) return
      const entry = { media, listener }
      entries.set(listener, entry)
      listeners.add(entry)
    }
    const remove = (listener: ChangeListener) => {
      const entry = entries.get(listener)
      if (!entry) return
      entries.delete(listener)
      listeners.delete(entry)
    }
    const list = {
      media,
      get matches() {
        return matches(media)
      },
      onchange: null,
      addEventListener: (type: string, listener: unknown) => {
        if (type === 'change' && typeof listener === 'function') {
          add(listener as ChangeListener)
        }
      },
      removeEventListener: (type: string, listener: unknown) => {
        if (type === 'change' && typeof listener === 'function') {
          remove(listener as ChangeListener)
        }
      },
      addListener: (listener: ChangeListener | null) => {
        if (listener) add(listener)
      },
      removeListener: (listener: ChangeListener | null) => {
        if (listener) remove(listener)
      },
      dispatchEvent: () => true,
    }
    return list as unknown as MediaQueryList
  }

  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (media: string) => {
      queries.push(media)
      return createList(media)
    },
  })

  return {
    queries,
    setPhone(isPhoneNow) {
      phone = isPhoneNow
      for (const { media, listener } of [...listeners]) {
        listener({ matches: matches(media), media } as MediaQueryListEvent)
      }
    },
    listenerCount: () => listeners.size,
    restore() {
      if (previous) {
        Object.defineProperty(window, 'matchMedia', previous)
      } else {
        delete (window as { matchMedia?: unknown }).matchMedia
      }
    },
  }
}
