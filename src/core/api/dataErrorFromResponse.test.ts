import { describe, expect, it } from 'vitest'
import type { Problem } from '@/core/api/generated/types.gen'
import {
  dataErrorFromResponse,
  kindForStatus,
  MAX_RETRY_AFTER_SECONDS,
  parseRetryAfter,
} from './dataErrorFromResponse'
import {
  aProblem,
  aProblemWithout,
  problemResponse,
} from './testing/currentUserHandlers'
import { expectDataError } from './testing/dataErrorAssertions'

describe('kindForStatus', () => {
  // tests.md: web-api-client C01
  it.each([
    [400, 'badRequest'],
    [422, 'badRequest'],
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'notFound'],
    [408, 'timeout'],
    [409, 'conflict'],
    [413, 'payloadTooLarge'],
    [429, 'tooManyRequests'],
    [500, 'server'],
    [502, 'server'],
    [503, 'server'],
    [599, 'server'],
    [302, 'unknown'],
    [402, 'unknown'],
    [405, 'unknown'],
    [410, 'unknown'],
    [415, 'unknown'],
    [418, 'unknown'],
    [421, 'unknown'],
    [499, 'unknown'],
    [600, 'unknown'],
  ])('maps %i to %s', (status, kind) => {
    expect(kindForStatus(status)).toBe(kind)
  })
})

describe('dataErrorFromResponse', () => {
  // tests.md: web-api-client C02
  it.each([
    { status: 401, code: 'RATE_LIMITED', kind: 'unauthorized' },
    { status: 400, code: 'NOT_FOUND', kind: 'badRequest' },
    { status: 429, code: 'INTERNAL_ERROR', kind: 'tooManyRequests' },
    { status: 500, code: 'CONFLICT', kind: 'server' },
  ] as const)(
    'takes the kind from HTTP $status, not from the code $code',
    async ({ status, code, kind }) => {
      const response = problemResponse(status, aProblem(status, { code }))

      const error = await dataErrorFromResponse(response)

      expectDataError(error, { kind, status, code })
    },
  )

  // tests.md: web-api-client C02
  it('takes kind and status from the HTTP status, not from the body status', async () => {
    const response = problemResponse(
      503,
      aProblem(409, { status: 409, code: 'CONFLICT' }),
    )

    const error = await dataErrorFromResponse(response)

    expectDataError(error, { kind: 'server', status: 503, code: 'CONFLICT' })
  })

  // tests.md: web-api-client C03
  it('keeps field error limits as sent, including a min of 0', async () => {
    const response = problemResponse(
      400,
      aProblem(400, {
        code: 'VALIDATION_FAILED',
        fieldErrors: [
          { field: 'position', code: 'OUT_OF_RANGE', min: 0, max: 2 },
          { field: 'labelIds[2]', code: 'INVALID_FORMAT' },
        ],
      }),
    )

    const error = await dataErrorFromResponse(response)

    expectDataError(error, {
      fieldErrors: [
        { field: 'position', code: 'OUT_OF_RANGE', min: 0, max: 2 },
        { field: 'labelIds[2]', code: 'INVALID_FORMAT' },
      ],
    })
  })

  // tests.md: web-api-client C04
  it.each([
    { name: 'a string', fieldErrors: 'oops' },
    { name: 'null', fieldErrors: null },
    { name: 'an entry without code', fieldErrors: [{ field: 'name' }] },
    {
      name: 'an entry with a numeric code',
      fieldErrors: [{ field: 'name', code: 5 }],
    },
    {
      name: 'an entry with a null field',
      fieldErrors: [{ field: null, code: 'REQUIRED' }],
    },
    {
      name: 'a max given as a string',
      fieldErrors: [{ field: 'name', code: 'TOO_LONG', max: '100' }],
    },
    {
      name: 'a fractional max',
      fieldErrors: [{ field: 'name', code: 'TOO_LONG', max: 1.5 }],
    },
    {
      name: 'a null min',
      fieldErrors: [{ field: 'key', code: 'TOO_SHORT', min: null }],
    },
  ])(
    'drops code and field errors when fieldErrors is $name',
    async ({ fieldErrors }) => {
      const response = problemResponse(400, {
        ...aProblem(400, { code: 'VALIDATION_FAILED' }),
        fieldErrors,
      })

      const error = await dataErrorFromResponse(response)

      expectDataError(error, {
        kind: 'badRequest',
        status: 400,
        code: undefined,
        fieldErrors: [],
      })
    },
  )

  const problemFields: (keyof Problem)[] = [
    'type',
    'title',
    'status',
    'detail',
    'code',
    'fieldErrors',
  ]

  // tests.md: web-api-client C05
  it.each([
    { name: 'an empty body', body: '' },
    { name: 'an HTML body', body: '<html>' },
    { name: 'truncated JSON', body: '{"code":' },
    { name: 'JSON null', body: 'null' },
    { name: 'a JSON array', body: '[]' },
    { name: 'a JSON string', body: '"CONFLICT"' },
    { name: 'a JSON number', body: '42' },
    { name: 'an empty object', body: '{}' },
    ...problemFields.map((field) => ({
      name: `a problem without ${field}`,
      body: aProblemWithout(409, field),
    })),
    {
      name: 'a numeric code',
      body: { ...aProblem(409), code: 409 },
    },
    {
      name: 'a string status',
      body: { ...aProblem(409, { code: 'CONFLICT' }), status: '409' },
    },
    {
      name: 'a null title',
      body: { ...aProblem(409, { code: 'CONFLICT' }), title: null },
    },
    {
      name: 'a numeric detail',
      body: { ...aProblem(409, { code: 'CONFLICT' }), detail: 5 },
    },
  ])('gives the status kind only for $name', async ({ body }) => {
    const response = problemResponse(409, body)

    const error = await dataErrorFromResponse(response)

    expectDataError(error, {
      kind: 'conflict',
      status: 409,
      code: undefined,
      fieldErrors: [],
    })
  })

  // tests.md: web-api-client C06
  it('ignores unknown extra fields in the problem and its field errors', async () => {
    const response = problemResponse(409, {
      ...aProblem(409, { code: 'CONFLICT' }),
      instance: '/api/v1/boards',
      traceId: 'abc',
      fieldErrors: [
        { field: 'key', code: 'ALREADY_USED', rejectedValue: 'C1' },
      ],
    })

    const error = await dataErrorFromResponse(response)

    expectDataError(error, {
      code: 'CONFLICT',
      fieldErrors: [{ field: 'key', code: 'ALREADY_USED' }],
    })
  })

  // tests.md: web-api-client C07
  it('does not throw when the body was already read', async () => {
    const response = problemResponse(500, aProblem(500))
    await response.text()

    const error = await dataErrorFromResponse(response)

    expectDataError(error, {
      kind: 'server',
      status: 500,
      code: undefined,
      fieldErrors: [],
    })
  })

  // tests.md: web-api-client C07
  it('does not throw when reading the body fails', async () => {
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.error(new Error('connection reset'))
      },
    })
    const response = new Response(body, {
      status: 500,
      headers: { 'content-type': 'application/problem+json' },
    })

    const error = await dataErrorFromResponse(response)

    expectDataError(error, {
      kind: 'server',
      status: 500,
      code: undefined,
      fieldErrors: [],
    })
  })

  // tests.md: web-api-client C08
  it('trims and upper-cases field codes only, keeping fields and the top-level code as sent', async () => {
    const response = problemResponse(
      400,
      aProblem(400, {
        code: ' Validation_Failed ',
        fieldErrors: [
          { field: 'displayName', code: '\tinvalid_format\n' },
          { field: 'labelIds[2]', code: 'Too_Long', max: 5 },
          { field: 'key', code: 'REQUIRED' },
        ],
      }),
    )

    const error = await dataErrorFromResponse(response)

    expectDataError(error, {
      code: ' Validation_Failed ',
      fieldErrors: [
        { field: 'displayName', code: 'INVALID_FORMAT' },
        { field: 'labelIds[2]', code: 'TOO_LONG', max: 5 },
        { field: 'key', code: 'REQUIRED' },
      ],
    })
  })

  // tests.md: web-api-client C10
  it('reads Retry-After for a 503 with an HTML body', async () => {
    const response = new Response('<html>', {
      status: 503,
      headers: { 'content-type': 'text/html', 'retry-after': '10' },
    })

    const error = await dataErrorFromResponse(response)

    expectDataError(error, { kind: 'server', retryAfterSeconds: 10 })
  })

  // tests.md: web-api-client C10
  it('reads Retry-After for a 429 with an empty body', async () => {
    const response = new Response(null, {
      status: 429,
      headers: { 'retry-after': '7' },
    })

    const error = await dataErrorFromResponse(response)

    expectDataError(error, {
      kind: 'tooManyRequests',
      retryAfterSeconds: 7,
      code: undefined,
    })
  })
})

describe('parseRetryAfter', () => {
  // tests.md: web-api-client C09
  it('caps the wait at one day', () => {
    expect(MAX_RETRY_AFTER_SECONDS).toBe(86_400)
  })

  // tests.md: web-api-client C09
  it.each([
    { value: '42', expected: 42 },
    { value: '1', expected: 1 },
    { value: '0042', expected: 42 },
    { value: '86400', expected: 86_400 },
    { value: '86401', expected: null },
    { value: '99999999999999999999', expected: null },
    { value: '0', expected: null },
    { value: null, expected: null },
    { value: '', expected: null },
    { value: ' ', expected: null },
    { value: ' 42', expected: null },
    { value: '42 ', expected: null },
    { value: '-5', expected: null },
    { value: '+5', expected: null },
    { value: '1.5', expected: null },
    { value: '1e3', expected: null },
    { value: '0x10', expected: null },
    { value: '42abc', expected: null },
    { value: '٤٢', expected: null },
    { value: 'Wed, 21 Oct 2026 07:28:00 GMT', expected: null },
  ])('parses $value as $expected', ({ value, expected }) => {
    expect(parseRetryAfter(value)).toBe(expected)
  })
})
