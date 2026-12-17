import { isDataError } from '@/core/api/DataError'
import type { AuthFailure } from '../types'

/** Maps what a log in or register request rejected with to the failure the form shows. */
export function authFailureFrom(
  error: unknown,
  request: 'logIn' | 'register',
): AuthFailure {
  if (!isDataError(error)) return { kind: 'other' }
  if (error.kind === 'tooManyRequests')
    return { kind: 'rateLimited', retryAfterSeconds: error.retryAfterSeconds }
  if (error.code === 'VALIDATION_FAILED')
    return { kind: 'invalidFields', fields: [...error.fieldErrors] }
  if (request === 'logIn') {
    return error.status === 401 && error.code === 'INVALID_CREDENTIALS'
      ? { kind: 'invalidCredentials' }
      : { kind: 'other' }
  }
  const isEmailUsed =
    error.kind === 'conflict' &&
    error.fieldErrors.some(
      ({ field, code }) => field === 'email' && code === 'ALREADY_USED',
    )
  return { kind: isEmailUsed ? 'emailUsed' : 'other' }
}
