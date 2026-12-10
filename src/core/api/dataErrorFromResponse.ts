import type { DataError, DataErrorKind } from './DataError'

export const MAX_RETRY_AFTER_SECONDS = 86_400

/** Never throws. Reads the body at most once. */
export function dataErrorFromResponse(_response: Response): Promise<DataError> {
  throw new Error('not implemented')
}

export function kindForStatus(_status: number): DataErrorKind {
  throw new Error('not implemented')
}

/**
 * Whole seconds from 1 to `MAX_RETRY_AFTER_SECONDS` from a `Retry-After` value, else `null`.
 * Accepts only `/^\d+$/`.
 */
export function parseRetryAfter(_value: string | null): number | null {
  throw new Error('not implemented')
}
