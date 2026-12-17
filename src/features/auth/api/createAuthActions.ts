import type { Session } from '@/core/auth/createSession'
import type { AuthResult, LogIn, Register } from '../types'
import { authFailureFrom } from './authFailure'

/** The `logIn` and `register` actions of the auth screens, backed by `session`. They never reject. */
export function createAuthActions(
  session: Pick<Session, 'logIn' | 'register'>,
): { logIn: LogIn; register: Register } {
  const actionFor =
    (request: 'logIn' | 'register'): LogIn & Register =>
    async (input): Promise<AuthResult> => {
      try {
        await session[request](input)
        return { ok: true }
      } catch (error) {
        return { ok: false, error: authFailureFrom(error, request) }
      }
    }
  return { logIn: actionFor('logIn'), register: actionFor('register') }
}
