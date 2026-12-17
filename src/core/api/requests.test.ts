import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { DataError } from './DataError'
import { createRequests, type FetchFn } from './requests'
import { rejectionOf } from './testing/dataErrorAssertions'

describe('createRequests', () => {
  // tests.md: web-auth-connect C16
  it('passes a DataError of the fetch function on unchanged', async () => {
    const failure = new DataError('server', { status: 503 })
    const fetchFn: FetchFn = () => Promise.reject(failure)
    const { requestJson, requestVoid } = createRequests(fetchFn)

    const jsonError = await rejectionOf(
      requestJson('GET', '/boards', z.unknown()),
    )
    const voidError = await rejectionOf(requestVoid('POST', '/boards'))

    expect(jsonError).toBe(failure)
    expect(voidError).toBe(failure)
  })
})
