import { useSyncExternalStore } from 'react'
import type { Session, SessionState } from '@/core/auth/createSession'

/** The current state of `session`. Renders again after every change. */
export function useSessionState(session: Session): SessionState {
  return useSyncExternalStore(
    (listener) => session.subscribe(listener),
    () => session.getState(),
  )
}
