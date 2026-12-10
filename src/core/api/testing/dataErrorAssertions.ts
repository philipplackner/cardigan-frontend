import { expect } from 'vitest'
import { type DataError, isDataError } from '@/core/api/DataError'

type DataErrorFields = Pick<
  DataError,
  'kind' | 'status' | 'code' | 'fieldErrors' | 'retryAfterSeconds'
>

/** Resolves with the rejection reason of `promise`; fails when it resolves. */
export async function rejectionOf(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    (value: unknown) => {
      throw new Error(`Expected a rejection, got ${JSON.stringify(value)}`)
    },
    (error: unknown) => error,
  )
}

/**
 * Asserts that `error` is a `DataError` whose listed fields strictly equal `expected`.
 * Fields left out of `expected` are not checked.
 */
export function expectDataError(
  error: unknown,
  expected: Partial<DataErrorFields>,
): asserts error is DataError {
  expect(isDataError(error)).toBe(true)
  const actual = Object.fromEntries(
    Object.keys(expected).map((key) => [
      key,
      (error as unknown as Record<string, unknown>)[key],
    ]),
  )
  expect(actual).toStrictEqual(expected)
}
