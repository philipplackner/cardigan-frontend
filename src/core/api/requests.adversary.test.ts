import { describe, it } from 'vitest'
import { z } from 'zod'
import { createRequests } from './requests'
import { expectDataError, rejectionOf } from './testing/dataErrorAssertions'

describe('requestJson', () => {
  // adversary: web-auth-connect web-api-client spec › a body that is not JSON; design.md › D12
  it.each(['', '<html></html>'])(
    'fails for the body %j even when the schema accepts anything',
    async (body) => {
      const { requestJson } = createRequests(() =>
        Promise.resolve(new Response(body, { status: 200 })),
      )

      const error = await rejectionOf(
        requestJson('GET', '/boards', z.unknown()),
      )

      expectDataError(error, { kind: 'serialization' })
    },
  )
})
