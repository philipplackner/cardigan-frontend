import type { FetchFn } from '@/core/api/requests'
import type { Credentials } from './authApi'
import type { AuthTabs } from './authTabs'

/** How long a tab that waited for the lock waits for the result of the tab that held it. */
export const SHARED_RESULT_WAIT_MS = 1000

export type SessionState =
  | { status: 'unknown' }
  /**
   * `hasToken` is false only after a temporary failure on page load.
   * `sessionId` changes with every new user session.
   */
  | {
      status: 'signedIn'
      sessionId: number
      hasToken: boolean
      email: string | null
    }
  | { status: 'signedOut'; reason: 'none' | 'expired' }

/** The app-wide session. Signed-in screens use `useSession()` instead. */
export type Session = {
  /** Returns the same object until something changes. */
  getState(): SessionState
  /** Calls the listener after every state change. Returns the unsubscribe function. */
  subscribe(listener: () => void): () => void
  /** Restores the session once per page load. Never rejects and never resolves with 'unknown'. */
  ensureSession(): Promise<SessionState>
  /** Rejects with `DataError`. */
  logIn(credentials: Credentials): Promise<void>
  /** Rejects with `DataError`. */
  register(credentials: Credentials): Promise<void>
  /** Ends the session at once, then tells the backend. Never throws. */
  logOut(): void
  /** Turns reason 'expired' into 'none'. */
  forgetExpiry(): void
  /** Sends a request with the access token. Refreshes and retries once after a 401. */
  fetchWithAuth: FetchFn
  /** Stops listening to other tabs. */
  dispose(): void
}

/** Creates the session of one tab. It starts as 'unknown' until `ensureSession` is called. */
export function createSession(_options: { tabs: AuthTabs }): Session {
  throw new Error('not implemented')
}
