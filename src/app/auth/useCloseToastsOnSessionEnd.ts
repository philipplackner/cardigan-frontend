import { useEffect } from 'react'
import type { Session, SessionState } from '@/core/auth/createSession'
import { useToast } from '@/core/ui'

function hasSessionEnded(before: SessionState, now: SessionState) {
  return (
    before.status === 'signedIn' &&
    (now.status !== 'signedIn' || now.sessionId !== before.sessionId)
  )
}

/** Closes the open toast when the session ends or another user's session starts. */
export function useCloseToastsOnSessionEnd(session: Session): void {
  const { dismiss } = useToast()
  useEffect(() => {
    let previous = session.getState()
    return session.subscribe(() => {
      const before = previous
      previous = session.getState()
      if (hasSessionEnded(before, previous)) dismiss()
    })
  }, [session, dismiss])
}
