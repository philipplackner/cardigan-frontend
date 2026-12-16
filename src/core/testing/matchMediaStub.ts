type ChangeListener = (event: MediaQueryListEvent) => void

export type MatchMediaStub = {
  /** Every query passed to `matchMedia`, in call order. */
  queries: string[]
  /** Switches between a phone (390 px) and a wide window (1440 px) and notifies every listener. */
  setPhone(isPhone: boolean): void
  /** Sets the window width in px, with a height that isn't a phone's, and notifies every listener. */
  setWidth(width: number): void
  /** The number of change listeners currently subscribed. */
  listenerCount(): number
  /** Puts back the `matchMedia` that was there before. */
  restore(): void
}

type Viewport = { width: number; height: number }

const PHONE: Viewport = { width: 390, height: 844 }
const WIDE: Viewport = { width: 1440, height: 900 }

const COMPARE: Record<string, (a: number, b: number) => boolean> = {
  '<': (a, b) => a < b,
  '<=': (a, b) => a <= b,
  '>': (a, b) => a > b,
  '>=': (a, b) => a >= b,
}

function matchesFeature(feature: string, viewport: Viewport): boolean {
  const range = /^\((width|height) *(<=|>=|<|>) *([\d.]+)px\)$/.exec(feature)
  if (range) {
    const [, side, operator, limit] = range
    return COMPARE[operator!]!(viewport[side as keyof Viewport], Number(limit))
  }
  const bound = /^\((min|max)-(width|height): *([\d.]+)px\)$/.exec(feature)
  if (bound) {
    const [, kind, side, limit] = bound
    const compare = COMPARE[kind === 'min' ? '>=' : '<=']!
    return compare(viewport[side as keyof Viewport], Number(limit))
  }
  throw new Error(`The matchMedia stub doesn't understand "${feature}"`)
}

function matchesQuery(media: string, viewport: Viewport): boolean {
  if (!/width|height/.test(media)) return false
  return media.split(',').some((part) => {
    const [, negation, features] = /^(not +)?(.*)$/.exec(part.trim())!
    const isMatch = features!
      .split(/ +and +/)
      .every((feature) => matchesFeature(feature, viewport))
    return negation ? !isMatch : isMatch
  })
}

/**
 * jsdom lacks `matchMedia`. Installs a stub that answers width and height queries for a phone or a wide
 * window, and every other query with `false`. `setPhone` and `setWidth` change the window and fire
 * `change` like a resize does.
 */
export function installMatchMediaStub(isPhone: boolean): MatchMediaStub {
  const previous = Object.getOwnPropertyDescriptor(window, 'matchMedia')
  const queries: string[] = []
  const listeners = new Set<{ media: string; listener: ChangeListener }>()
  let viewport = isPhone ? PHONE : WIDE

  const matches = (media: string) => matchesQuery(media, viewport)

  function resize(next: Viewport) {
    viewport = next
    for (const { media, listener } of [...listeners]) {
      listener({ matches: matches(media), media } as MediaQueryListEvent)
    }
  }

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
    setPhone: (isPhoneNow) => resize(isPhoneNow ? PHONE : WIDE),
    setWidth: (width) => resize({ width, height: WIDE.height }),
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
