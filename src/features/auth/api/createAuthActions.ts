import type { Session } from '@/core/auth/createSession'
import type { LogIn, Register } from '../types'

/** The `logIn` and `register` actions of the auth screens, backed by `session`. They never reject. */
export function createAuthActions(
  _session: Pick<Session, 'logIn' | 'register'>,
): { logIn: LogIn; register: Register } {
  throw new Error('not implemented')
}
