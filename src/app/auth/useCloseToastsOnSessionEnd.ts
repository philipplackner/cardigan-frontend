import type { Session } from '@/core/auth/createSession'

/** Closes the open toast when the session ends or another user's session starts. */
export function useCloseToastsOnSessionEnd(_session: Session): void {
  throw new Error('not implemented')
}
