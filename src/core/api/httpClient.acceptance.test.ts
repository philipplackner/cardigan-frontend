import { delay, http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { isDataError } from './DataError'
import { currentUserDtoSchema, labelDtoSchema } from './generated/zod.gen'
import { requestJson, requestVoid } from './httpClient'
import {
  aCurrentUserDto,
  aProblem,
  currentUserHandlers,
  currentUserUrl,
  problemResponse,
  testApiBaseUrl,
} from './testing/currentUserHandlers'
import { expectDataError, rejectionOf } from './testing/dataErrorAssertions'

const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  server.resetHandlers()
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})
afterAll(() => server.close())

const boardsUrl = `${testApiBaseUrl}/boards`

function getCurrentUser() {
  return requestJson('GET', '/users/me', currentUserDtoSchema)
}

// Attaches the handlers at once, so a rejection during fake time is not reported as unhandled.
function track(promise: Promise<unknown>) {
  return promise.then(
    (value: unknown) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  )
}

async function errorOf(tracked: ReturnType<typeof track>) {
  const result = await tracked
  if (result.ok) throw new Error('Expected a rejection')
  return result.error
}

describe('successful responses', () => {
  // tests.md: web-api-client A01
  it('returns the documented values of GET /users/me', async () => {
    const user = {
      id: '3f2b8c1e-9a4d-4e2f-8b1a-0c9d7e6f5a43',
      email: 'ada@example.com',
      createdAt: '2026-12-10T08:15:30Z',
    }
    server.use(currentUserHandlers.ok(user))

    const result = await getCurrentUser()

    expect(result).toEqual(user)
  })

  // tests.md: web-api-client A02
  it('drops a response field the contract does not document', async () => {
    server.use(
      currentUserHandlers.ok({ ...aCurrentUserDto(), nickname: 'ada' }),
    )

    const result = await getCurrentUser()

    expect(Object.keys(result).sort()).toEqual(['createdAt', 'email', 'id'])
  })

  // tests.md: web-api-client A03
  it('fails as serialization when a required field is missing', async () => {
    const { id, createdAt } = aCurrentUserDto()
    server.use(currentUserHandlers.ok({ id, createdAt }))

    const error = await rejectionOf(getCurrentUser())

    expectDataError(error, { kind: 'serialization', status: undefined })
  })

  // tests.md: web-api-client A04
  it('fails as serialization for a 200 HTML body', async () => {
    server.use(
      http.get(
        currentUserUrl,
        () =>
          new HttpResponse('<html>', {
            status: 200,
            headers: { 'content-type': 'text/html' },
          }),
      ),
    )

    const error = await rejectionOf(getCurrentUser())

    expectDataError(error, { kind: 'serialization' })
  })

  // tests.md: web-api-client A32
  it('passes on a label color the contract does not list as a string', async () => {
    server.use(
      http.get(`${testApiBaseUrl}/labels/l1`, () =>
        HttpResponse.json({
          id: '7c1d9e2a-4b3f-4a8e-9d6c-2e5f8a1b3c47',
          name: 'Bug',
          color: 'ultraviolet',
          createdAt: '2026-12-10T08:15:30Z',
          updatedAt: '2026-12-10T09:00:00Z',
        }),
      ),
    )

    const result = await requestJson('GET', '/labels/l1', labelDtoSchema)

    expect(result.color).toBe('ultraviolet')
  })
})

describe('failures', () => {
  // tests.md: web-api-client A05
  it('fails as network when the server cannot be reached', async () => {
    server.use(currentUserHandlers.networkError())

    const error = await rejectionOf(getCurrentUser())

    expectDataError(error, { kind: 'network', status: undefined })
  })

  // tests.md: web-api-client A06
  it('rejects a cancelled request with the abort error itself', async () => {
    server.use(currentUserHandlers.neverAnswers())
    const controller = new AbortController()

    const call = rejectionOf(
      requestJson('GET', '/users/me', currentUserDtoSchema, {
        signal: controller.signal,
      }),
    )
    controller.abort()
    const error = await call

    expect(error).toBe(controller.signal.reason)
    expect((error as Error).name).toBe('AbortError')
    expect(isDataError(error)).toBe(false)
  })

  // tests.md: web-api-client A23
  it('sends a POST that fails with network exactly once', async () => {
    let calls = 0
    server.use(
      http.post(boardsUrl, () => {
        calls++
        return HttpResponse.error()
      }),
    )

    const error = await rejectionOf(
      requestVoid('POST', '/boards', { body: { name: 'B' } }),
    )

    expectDataError(error, { kind: 'network' })
    expect(calls).toBe(1)
  })
})

describe('error responses', () => {
  // tests.md: web-api-client A07
  it('maps 401 UNAUTHENTICATED to unauthorized', async () => {
    server.use(
      currentUserHandlers.problem(
        401,
        aProblem(401, { code: 'UNAUTHENTICATED', fieldErrors: [] }),
      ),
    )

    const error = await rejectionOf(getCurrentUser())

    expectDataError(error, {
      kind: 'unauthorized',
      status: 401,
      code: 'UNAUTHENTICATED',
      fieldErrors: [],
    })
  })

  // tests.md: web-api-client A08
  it('maps 500 INTERNAL_ERROR to server', async () => {
    server.use(
      currentUserHandlers.problem(
        500,
        aProblem(500, { code: 'INTERNAL_ERROR' }),
      ),
    )

    const error = await rejectionOf(getCurrentUser())

    expectDataError(error, {
      kind: 'server',
      status: 500,
      code: 'INTERNAL_ERROR',
    })
  })

  // tests.md: web-api-client A09
  it('keeps kind conflict and an unknown code for a 409', async () => {
    server.use(
      currentUserHandlers.problem(
        409,
        aProblem(409, { code: 'BOARD_ARCHIVED' }),
      ),
    )

    const error = await rejectionOf(getCurrentUser())

    expectDataError(error, {
      kind: 'conflict',
      status: 409,
      code: 'BOARD_ARCHIVED',
    })
  })

  // tests.md: web-api-client A10
  it('maps 415 to unknown with its status', async () => {
    server.use(
      currentUserHandlers.problem(
        415,
        aProblem(415, { code: 'UNSUPPORTED_MEDIA_TYPE' }),
      ),
    )

    const error = await rejectionOf(getCurrentUser())

    expectDataError(error, { kind: 'unknown', status: 415 })
  })

  // tests.md: web-api-client A11
  it('carries field errors with exactly their fields, codes and limits', async () => {
    server.use(
      http.post(boardsUrl, () =>
        problemResponse(
          400,
          aProblem(400, {
            code: 'VALIDATION_FAILED',
            fieldErrors: [
              { field: 'name', code: 'TOO_LONG', max: 100 },
              { field: 'key', code: 'INVALID_FORMAT' },
            ],
          }),
        ),
      ),
    )

    const error = await rejectionOf(
      requestVoid('POST', '/boards', { body: { name: 'x', key: 'C1' } }),
    )

    expectDataError(error, {
      kind: 'badRequest',
      code: 'VALIDATION_FAILED',
      fieldErrors: [
        { field: 'name', code: 'TOO_LONG', max: 100 },
        { field: 'key', code: 'INVALID_FORMAT' },
      ],
    })
  })

  // tests.md: web-api-client A12
  it('maps a 502 HTML proxy page to server with no code', async () => {
    server.use(
      http.get(
        currentUserUrl,
        () =>
          new HttpResponse('<html><body>Bad Gateway</body></html>', {
            status: 502,
            headers: { 'content-type': 'text/html' },
          }),
      ),
    )

    const error = await rejectionOf(getCurrentUser())

    expectDataError(error, {
      kind: 'server',
      status: 502,
      code: undefined,
      fieldErrors: [],
    })
  })

  // tests.md: web-api-client A13
  it('gives only the status kind for an incomplete problem body', async () => {
    server.use(currentUserHandlers.problem(409, { code: 'CONFLICT' }))

    const error = await rejectionOf(getCurrentUser())

    expectDataError(error, {
      kind: 'conflict',
      status: 409,
      code: undefined,
      fieldErrors: [],
    })
  })

  // tests.md: web-api-client A14
  it('discards code and all field errors when one field error is broken', async () => {
    server.use(
      http.post(boardsUrl, () =>
        problemResponse(400, {
          ...aProblem(400, { code: 'VALIDATION_FAILED' }),
          fieldErrors: [
            { field: 'name', code: 'REQUIRED' },
            { code: 'TOO_LONG', max: 100 },
          ],
        }),
      ),
    )

    const error = await rejectionOf(
      requestVoid('POST', '/boards', { body: { name: '' } }),
    )

    expectDataError(error, {
      kind: 'badRequest',
      status: 400,
      code: undefined,
      fieldErrors: [],
    })
  })

  // tests.md: web-api-client A15
  it('never carries title or detail', async () => {
    server.use(
      currentUserHandlers.problem(
        400,
        aProblem(400, {
          code: 'VALIDATION_FAILED',
          title: 'TITLE-MARKER',
          detail: 'DETAIL-MARKER',
          fieldErrors: [],
        }),
      ),
    )

    const error = await rejectionOf(getCurrentUser())

    expectDataError(error, {})
    expect(error.message).toBe('badRequest (VALIDATION_FAILED)')
    const ownProperties = JSON.stringify(
      Object.fromEntries(
        Object.getOwnPropertyNames(error).map((name) => [
          name,
          (error as unknown as Record<string, unknown>)[name],
        ]),
      ),
    )
    for (const marker of ['TITLE-MARKER', 'DETAIL-MARKER']) {
      expect(String(error)).not.toContain(marker)
      expect(error.message).not.toContain(marker)
      expect(ownProperties).not.toContain(marker)
    }
  })

  // tests.md: web-api-client A16
  it('trims and upper-cases a field code but not the top-level code', async () => {
    server.use(
      http.post(boardsUrl, () =>
        problemResponse(
          400,
          aProblem(400, {
            code: 'VALIDATION_FAILED',
            fieldErrors: [{ field: 'name', code: ' too_long ', max: 100 }],
          }),
        ),
      ),
    )

    const error = await rejectionOf(
      requestVoid('POST', '/boards', { body: { name: 'x' } }),
    )

    expectDataError(error, {
      code: 'VALIDATION_FAILED',
      fieldErrors: [{ field: 'name', code: 'TOO_LONG', max: 100 }],
    })
  })

  // tests.md: web-api-client A17
  it('keeps a lower-case top-level code exactly as sent', async () => {
    server.use(
      currentUserHandlers.problem(409, aProblem(409, { code: 'conflict' })),
    )

    const error = await rejectionOf(getCurrentUser())

    expectDataError(error, { kind: 'conflict', code: 'conflict' })
  })
})

describe('Retry-After', () => {
  const rateLimited = (headers: Record<string, string>) =>
    currentUserHandlers.problem(
      429,
      aProblem(429, { code: 'RATE_LIMITED' }),
      headers,
    )

  // tests.md: web-api-client A18
  it('carries a 42 second wait from Retry-After: 42', async () => {
    server.use(rateLimited({ 'retry-after': '42' }))

    const error = await rejectionOf(getCurrentUser())

    expectDataError(error, { kind: 'tooManyRequests', retryAfterSeconds: 42 })
  })

  // tests.md: web-api-client A19
  it.each<{ name: string; headers: Record<string, string> }>([
    { name: 'no header', headers: {} },
    { name: '0', headers: { 'retry-after': '0' } },
    { name: '-5', headers: { 'retry-after': '-5' } },
    { name: '1.5', headers: { 'retry-after': '1.5' } },
    { name: '86401', headers: { 'retry-after': '86401' } },
    {
      name: '99999999999999999999',
      headers: { 'retry-after': '99999999999999999999' },
    },
    {
      name: 'an HTTP date',
      headers: { 'retry-after': 'Wed, 21 Oct 2026 07:28:00 GMT' },
    },
  ])('gives no wait for $name', async ({ headers }) => {
    server.use(rateLimited(headers))

    const error = await rejectionOf(getCurrentUser())

    expectDataError(error, {
      kind: 'tooManyRequests',
      retryAfterSeconds: null,
    })
  })
})

describe('timeout', () => {
  // tests.md: web-api-client A20
  it('fails as timeout when there is no answer for 30 seconds', async () => {
    vi.useFakeTimers()
    server.use(currentUserHandlers.neverAnswers())

    const call = track(getCurrentUser())
    await vi.advanceTimersByTimeAsync(30_000)

    expectDataError(await errorOf(call), {
      kind: 'timeout',
      status: undefined,
    })
  })

  // tests.md: web-api-client A21
  it('lets a 60 second answer through with a 120 second timeout', async () => {
    vi.useFakeTimers()
    const user = aCurrentUserDto()
    server.use(
      http.get(currentUserUrl, async () => {
        await delay(60_000)
        return HttpResponse.json(user)
      }),
    )

    const call = track(
      requestJson('GET', '/users/me', currentUserDtoSchema, {
        timeoutMs: 120_000,
      }),
    )
    await vi.advanceTimersByTimeAsync(60_000)

    expect(await call).toEqual({ ok: true, value: user })
  })

  // tests.md: web-api-client A22
  it('rejects with the abort error, not timeout, when aborted after 5 seconds', async () => {
    vi.useFakeTimers()
    server.use(currentUserHandlers.neverAnswers())
    const controller = new AbortController()

    const call = track(
      requestJson('GET', '/users/me', currentUserDtoSchema, {
        signal: controller.signal,
      }),
    )
    await vi.advanceTimersByTimeAsync(5_000)
    controller.abort()
    await vi.advanceTimersByTimeAsync(30_000)
    const error = await errorOf(call)

    expect(error).toBe(controller.signal.reason)
    expect((error as Error).name).toBe('AbortError')
    expect(isDataError(error)).toBe(false)
  })
})

describe('API base path', () => {
  // tests.md: web-api-client A24
  it('resolves the base path /api/v1 against the page origin', async () => {
    vi.stubEnv('VITE_API_BASE_URL', '/api/v1')
    vi.stubGlobal('location', { origin: 'https://cardigan.example' })
    vi.resetModules()
    const { apiUrl } = await import('./httpClient')

    expect(apiUrl('/users/me')).toBe('https://cardigan.example/api/v1/users/me')
  })

  // tests.md: web-api-client A25
  it('fails loading the API client for a protocol-relative base', async () => {
    let requests = 0
    server.use(
      http.all('*', () => {
        requests++
        return HttpResponse.error()
      }),
    )
    vi.stubEnv('VITE_API_BASE_URL', '//evil.example/api')
    vi.resetModules()

    const error = await rejectionOf(import('./config'))

    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toContain('VITE_API_BASE_URL')
    expect(requests).toBe(0)
  })

  // tests.md: web-api-client A26
  it.each([
    { name: 'a backslash host', base: '/\\evil.example/api' },
    { name: 'the bare root', base: '/' },
    { name: 'a tab', base: '/\t/evil.example/api' },
    { name: 'a carriage return', base: '/\r/evil.example/api' },
    { name: 'a line feed', base: '/\n/evil.example/api' },
  ])('fails loading the API client for $name', async ({ base }) => {
    vi.stubEnv('VITE_API_BASE_URL', base)
    vi.resetModules()

    const error = await rejectionOf(import('./config'))

    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toContain('VITE_API_BASE_URL')
  })

  // tests.md: web-api-client A27
  it('fails loading the API client without a base and names the setting', async () => {
    vi.stubEnv('VITE_API_BASE_URL', undefined)
    vi.resetModules()

    const error = await rejectionOf(import('./config'))

    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toContain('VITE_API_BASE_URL')
  })
})

describe('request encoding', () => {
  // tests.md: web-api-client A28
  it('leaves out an absent query parameter and encodes a present one', async () => {
    const urls: string[] = []
    server.use(
      http.get(boardsUrl, ({ request }) => {
        urls.push(request.url)
        return new HttpResponse(null, { status: 204 })
      }),
    )

    await requestVoid('GET', '/boards', {
      query: { search: 'a b', label: undefined },
    })

    expect(urls).toHaveLength(1)
    const url = new URL(urls[0] ?? '')
    expect(url.search).toMatch(/[?&]search=a(\+|%20)b(&|$)/)
    expect(url.searchParams.has('label')).toBe(false)
  })

  // tests.md: web-api-client A29
  it('sends a JSON body as JSON with application/json', async () => {
    const received: {
      method: string
      contentType: string | null
      body: unknown
    }[] = []
    server.use(
      http.post(boardsUrl, async ({ request }) => {
        received.push({
          method: request.method,
          contentType: request.headers.get('content-type'),
          body: await request.json(),
        })
        return new HttpResponse(null, { status: 204 })
      }),
    )

    await requestVoid('POST', '/boards', { body: { name: 'Work' } })

    expect(received).toEqual([
      {
        method: 'POST',
        contentType: 'application/json',
        body: { name: 'Work' },
      },
    ])
  })

  // tests.md: web-api-client A30
  it('sends form data as multipart with a boundary', async () => {
    const received: {
      contentType: string
      fileName: string
      fileText: string
    }[] = []
    server.use(
      http.post(`${testApiBaseUrl}/boards/import`, async ({ request }) => {
        const form = await request.formData()
        const file = form.get('file')
        received.push({
          contentType: request.headers.get('content-type') ?? '',
          fileName: file instanceof File ? file.name : '',
          fileText: file instanceof File ? await file.text() : '',
        })
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const formData = new FormData()
    formData.append(
      'file',
      new File(['{"a":1}'], 'board.json', { type: 'application/json' }),
    )

    await requestVoid('POST', '/boards/import', { body: formData })

    expect(received).toHaveLength(1)
    expect(received[0]?.contentType).toMatch(/^multipart\/form-data/)
    expect(received[0]?.contentType).toContain('boundary=')
    expect(received[0]?.fileName).toBe('board.json')
    expect(received[0]?.fileText).toBe('{"a":1}')
  })

  // tests.md: web-api-client A31
  it('sends a GET without body and without content type', async () => {
    const received: { contentType: string | null; text: string }[] = []
    server.use(
      http.get(currentUserUrl, async ({ request }) => {
        received.push({
          contentType: request.headers.get('content-type'),
          text: await request.text(),
        })
        return HttpResponse.json(aCurrentUserDto())
      }),
    )

    await getCurrentUser()

    expect(received).toEqual([{ contentType: null, text: '' }])
  })
})
