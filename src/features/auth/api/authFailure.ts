import type { AuthFailure } from '../types'

/** Maps what a log in or register request rejected with to the failure the form shows. */
export function authFailureFrom(
  _error: unknown,
  _request: 'logIn' | 'register',
): AuthFailure {
  throw new Error('not implemented')
}
