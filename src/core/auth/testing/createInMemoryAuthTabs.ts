import type { AuthMessage, AuthTabs } from '../authTabs'
import { deferred } from './deferred'

type Listener = (message: AuthMessage) => void

/** `openTab()` returns one `AuthTabs` per simulated tab. They share one lock and one channel. */
export function createInMemoryAuthTabs(): { openTab(): AuthTabs } {
  const tabs: Set<Listener>[] = []
  let lastTask: Promise<void> = Promise.resolve()
  let unfinishedTasks = 0

  async function runExclusive<T>(
    task: (waited: boolean) => Promise<T>,
  ): Promise<T> {
    const waited = unfinishedTasks > 0
    const previousTask = lastTask
    const { promise, resolve: finish } = deferred<void>()
    lastTask = promise
    unfinishedTasks++
    await previousTask
    try {
      return await task(waited)
    } finally {
      unfinishedTasks--
      finish()
    }
  }

  return {
    openTab() {
      const ownListeners = new Set<Listener>()
      tabs.push(ownListeners)
      return {
        runExclusive,
        post(message) {
          const copy = structuredClone(message)
          // Like a BroadcastChannel, never delivers while `post` is still running.
          queueMicrotask(() => {
            for (const listeners of tabs) {
              if (listeners === ownListeners) continue
              for (const listener of [...listeners]) listener(copy)
            }
          })
        },
        subscribe(listener) {
          ownListeners.add(listener)
          return () => ownListeners.delete(listener)
        },
      }
    },
  }
}

/** Takes the lock like another tab that sends an auth request. Resolves once it holds the lock. */
export async function holdLock(
  tab: AuthTabs,
): Promise<{ release: () => void }> {
  const held = deferred<void>()
  const taken = deferred<void>()
  void tab.runExclusive(() => {
    taken.resolve()
    return held.promise
  })
  await taken.promise
  return { release: held.resolve }
}

/** Every message that reaches `tab` from now on. */
export function recordMessages(tab: AuthTabs): AuthMessage[] {
  const messages: AuthMessage[] = []
  tab.subscribe((message) => messages.push(message))
  return messages
}
