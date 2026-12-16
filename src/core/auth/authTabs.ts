import type { DataErrorKind } from '@/core/api/DataError'
import type { SessionUser } from './authApi'

export type AuthMessage =
  | { type: 'signedIn'; accessToken: string; user: SessionUser }
  | { type: 'refreshed'; accessToken: string; user: SessionUser | null }
  | { type: 'refreshFailed'; kind: DataErrorKind; status?: number }
  | { type: 'ended'; reason: 'loggedOut' | 'expired' }

/** Coordinates the session between this tab and the other tabs of the app. */
export type AuthTabs = {
  /**
   * Runs tasks one at a time across all tabs, in the order they were asked for.
   * `waited` is true when another task held the lock.
   */
  runExclusive<T>(task: (waited: boolean) => Promise<T>): Promise<T>
  /** Reaches all other tabs, not the sender. */
  post(message: AuthMessage): void
  /** Returns the unsubscribe function. */
  subscribe(listener: (message: AuthMessage) => void): () => void
}

/** `AuthTabs` for real browser tabs, with the Web Locks API and a `BroadcastChannel`. */
export function createBrowserAuthTabs(): AuthTabs {
  throw new Error('not implemented')
}
