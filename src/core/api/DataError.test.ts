import { describe, expect, it } from 'vitest'
import { DataError, isDataError } from './DataError'

describe('DataError', () => {
  // tests.md: web-api-client C11
  it('defaults to no status, no code, no field errors and no wait', () => {
    const error = new DataError('network')

    expect(error).toBeInstanceOf(Error)
    expect(error.name).toBe('DataError')
    expect(error.message).toBe('network')
    expect(error.kind).toBe('network')
    expect(error.status).toBeUndefined()
    expect(error.code).toBeUndefined()
    expect(error.fieldErrors).toEqual([])
    expect(error.retryAfterSeconds).toBeNull()
  })

  // tests.md: web-api-client C11
  it('carries the given options and names the code in the message', () => {
    const error = new DataError('conflict', {
      status: 409,
      code: 'CONFLICT',
      fieldErrors: [{ field: 'key', code: 'ALREADY_USED' }],
      retryAfterSeconds: 3,
    })

    expect(error.message).toBe('conflict (CONFLICT)')
    expect(error.kind).toBe('conflict')
    expect(error.status).toBe(409)
    expect(error.code).toBe('CONFLICT')
    expect(error.fieldErrors).toEqual([{ field: 'key', code: 'ALREADY_USED' }])
    expect(error.retryAfterSeconds).toBe(3)
  })
})

describe('isDataError', () => {
  // tests.md: web-api-client C12
  it.each([
    {
      name: 'a DataError',
      value: () => new DataError('server', { status: 500 }),
      expected: true,
    },
    { name: 'a plain Error', value: () => new Error('x'), expected: false },
    {
      name: 'an AbortError',
      value: () => new DOMException('Aborted', 'AbortError'),
      expected: false,
    },
    {
      name: 'a fetch TypeError',
      value: () => new TypeError('Failed to fetch'),
      expected: false,
    },
    { name: 'null', value: () => null, expected: false },
    { name: 'undefined', value: () => undefined, expected: false },
    { name: 'the string DataError', value: () => 'DataError', expected: false },
  ])('returns $expected for $name', ({ value, expected }) => {
    expect(isDataError(value())).toBe(expected)
  })
})
