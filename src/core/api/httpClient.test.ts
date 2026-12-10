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
import { z } from 'zod'
import { isDataError } from './DataError'
import { currentUserDtoSchema } from './generated/zod.gen'
import {
  apiUrl,
  DEFAULT_TIMEOUT_MS,
  requestJson,
  requestVoid,
} from './httpClient'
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
  vi.restoreAllMocks()
  vi.useRealTimers()
})
afterAll(() => server.close())

const boardsUrl = `${testApiBaseUrl}/boards`
const boardUrl = `${testApiBaseUrl}/boards/b1`

function track(promise: Promise<unknown>) {
  const state = { settled: false }
  const outcome = promise.then(
    (value: unknown) => {
      state.settled = true
      return { ok: true as const, value }
    },
    (error: unknown) => {
      state.settled = true
      return { ok: false as const, error }
    },
  )
  return {
    isSettled: () => state.settled,
    error: async () => {
      const result = await outcome
      if (result.ok) throw new Error('Expected a rejection')
      return result.error
    },
  }
}

// MSW needs a few zero-length timer ticks to deliver some answers under fake timers.
async function settleWithoutTimeout(call: ReturnType<typeof track>) {
  for (let i = 0; i < 20 && !call.isSettled(); i++) {
    await vi.advanceTimersByTimeAsync(0)
  }
}

describe('apiUrl', () => {
  // tests.md: web-api-client C15
  it.each([
    { path: '/users/me', expected: `${testApiBaseUrl}/users/me` },
    {
      path: '/boards/a%2Fb%20c',
      expected: `${testApiBaseUrl}/boards/a%2Fb%20c`,
    },
  ])(
    'joins the base and $path without encoding again',
    ({ path, expected }) => {
      expect(apiUrl(path)).toBe(expected)
    },
  )

  // tests.md: web-api-client C16
  it('leaves out only null and undefined query values', () => {
    const params = new URL(
      apiUrl('/boards', {
        a: 0,
        b: false,
        c: '',
        d: null,
        e: undefined,
        f: 7,
        g: true,
      }),
    ).searchParams

    expect(params.get('a')).toBe('0')
    expect(params.get('b')).toBe('false')
    expect(params.get('c')).toBe('')
    expect(params.get('f')).toBe('7')
    expect(params.get('g')).toBe('true')
    expect(params.has('d')).toBe(false)
    expect(params.has('e')).toBe(false)
  })

  // tests.md: web-api-client C17
  it.each([
    { name: 'reserved characters', search: 'a&b=c#d?e+f%g' },
    { name: 'an emoji with a skin tone', search: '👍🏽 ok' },
    { name: 'a combining accent', search: 'é' },
    { name: 'right-to-left text', search: 'שלום' },
  ])('round-trips $name in a query value', ({ search }) => {
    const params = new URL(apiUrl('/boards', { search })).searchParams

    expect(params.get('search')).toBe(search)
    expect([...params.keys()]).toEqual(['search'])
  })
})

describe('request bodies', () => {
  // tests.md: web-api-client C18
  it.each([
    {
      name: 'unicode and nested falsy values',
      body: {
        name: 'Bö ard 👍🏽 שלום',
        nested: { n: 0, f: false, s: '' },
        list: [],
      },
    },
    { name: 'an empty object', body: {} },
  ])('sends $name as JSON', async ({ body }) => {
    const received: { contentType: string | null; text: string }[] = []
    server.use(
      http.post(boardsUrl, async ({ request }) => {
        received.push({
          contentType: request.headers.get('content-type'),
          text: await request.text(),
        })
        return HttpResponse.json(aCurrentUserDto())
      }),
    )

    await requestJson('POST', '/boards', currentUserDtoSchema, { body })

    expect(received).toHaveLength(1)
    expect(received[0]?.contentType).toBe('application/json')
    expect(JSON.parse(received[0]?.text ?? '')).toEqual(body)
  })
})

describe('requestVoid', () => {
  // tests.md: web-api-client C19
  it('resolves with nothing on a 204 and sends the given method', async () => {
    const methods: string[] = []
    server.use(
      http.delete(boardUrl, ({ request }) => {
        methods.push(request.method)
        return new HttpResponse(null, { status: 204 })
      }),
    )

    const result = await requestVoid('DELETE', '/boards/b1')

    expect(result).toBeUndefined()
    expect(methods).toEqual(['DELETE'])
  })

  // tests.md: web-api-client C20
  it('maps an error response like requestJson', async () => {
    server.use(
      http.delete(boardUrl, () =>
        problemResponse(404, aProblem(404, { code: 'NOT_FOUND' })),
      ),
    )

    const error = await rejectionOf(requestVoid('DELETE', '/boards/b1'))

    expectDataError(error, { kind: 'notFound', status: 404, code: 'NOT_FOUND' })
  })
})

describe('cancellation', () => {
  // tests.md: web-api-client C21
  it('rejects with the reason of a signal aborted before the call', async () => {
    server.use(currentUserHandlers.neverAnswers())
    const controller = new AbortController()
    const reason = new Error('user left')
    controller.abort(reason)

    const error = await rejectionOf(
      requestJson('GET', '/users/me', currentUserDtoSchema, {
        signal: controller.signal,
      }),
    )

    expect(error).toBe(reason)
  })

  // tests.md: web-api-client C21
  it('rejects with the reason of a signal aborted while waiting', async () => {
    let reachedServer: () => void = () => {}
    const requestArrived = new Promise<void>((resolve) => {
      reachedServer = resolve
    })
    server.use(
      http.get(currentUserUrl, async () => {
        reachedServer()
        await delay('infinite')
        return HttpResponse.json(aCurrentUserDto())
      }),
    )
    const controller = new AbortController()
    const reason = new Error('user left')

    const call = rejectionOf(
      requestJson('GET', '/users/me', currentUserDtoSchema, {
        signal: controller.signal,
      }),
    )
    await requestArrived
    controller.abort(reason)

    expect(await call).toBe(reason)
  })
})

describe('responses', () => {
  // tests.md: web-api-client C22
  it('treats a 201 as success', async () => {
    const user = aCurrentUserDto()
    server.use(
      http.post(currentUserUrl, () => HttpResponse.json(user, { status: 201 })),
    )

    const result = await requestJson('POST', '/users/me', currentUserDtoSchema)

    expect(result).toEqual(user)
  })

  // tests.md: web-api-client C23
  it("returns the schema's output, not the JSON on the wire", async () => {
    server.use(currentUserHandlers.ok({ n: '5' }))
    const schema = z.object({ n: z.string().transform(Number) })

    const result = await requestJson('GET', '/users/me', schema)

    expect(result).toEqual({ n: 5 })
  })

  // tests.md: web-api-client C24
  it.each([
    { name: 'an empty 200', status: 200, body: '' },
    { name: 'a truncated 200', status: 200, body: '{"id":' },
    { name: 'a JSON null 200', status: 200, body: 'null' },
    { name: 'a 204 without body', status: 204, body: null },
  ])('fails as serialization for $name', async ({ status, body }) => {
    server.use(
      http.get(
        currentUserUrl,
        () =>
          new HttpResponse(body, {
            status,
            headers:
              body === null ? {} : { 'content-type': 'application/json' },
          }),
      ),
    )

    const error = await rejectionOf(
      requestJson('GET', '/users/me', currentUserDtoSchema),
    )

    expectDataError(error, {
      kind: 'serialization' as const,
      status: undefined,
    })
  })
})

describe('timeout', () => {
  // tests.md: web-api-client C25
  it('defaults to 30 seconds', () => {
    expect(DEFAULT_TIMEOUT_MS).toBe(30_000)
  })

  // tests.md: web-api-client C25
  it.each([
    { name: 'the default timeout', timeoutMs: undefined, limit: 30_000 },
    { name: 'a timeout of one second', timeoutMs: 1_000, limit: 1_000 },
  ])('fires exactly at $name', async ({ timeoutMs, limit }) => {
    vi.useFakeTimers()
    server.use(currentUserHandlers.neverAnswers())

    const call = track(
      requestJson('GET', '/users/me', currentUserDtoSchema, { timeoutMs }),
    )
    await vi.advanceTimersByTimeAsync(limit - 1)
    expect(call.isSettled()).toBe(false)
    await vi.advanceTimersByTimeAsync(1)

    expectDataError(await call.error(), { kind: 'timeout' })
  })

  // tests.md: web-api-client C26
  it('fails as timeout when a caller signal was given but never aborted', async () => {
    vi.useFakeTimers()
    server.use(currentUserHandlers.neverAnswers())
    const controller = new AbortController()

    const call = track(
      requestJson('GET', '/users/me', currentUserDtoSchema, {
        signal: controller.signal,
      }),
    )
    await vi.advanceTimersByTimeAsync(30_000)

    expectDataError(await call.error(), { kind: 'timeout' })
  })

  function stalledBody() {
    return http.get(
      currentUserUrl,
      () =>
        new HttpResponse(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('{"id":'))
            },
          }),
          {
            status: 200,
            headers: {
              'content-type': 'application/json',
              // Without a declared length undici hits assert(!this.aborted) when MSW closes the socket.
              'content-length': '64',
            },
          },
        ),
    )
  }

  // tests.md: web-api-client C27
  it('times out when the body stalls after the headers', async () => {
    vi.useFakeTimers()
    server.use(stalledBody())

    const call = track(requestJson('GET', '/users/me', currentUserDtoSchema))
    await vi.advanceTimersByTimeAsync(30_000)

    expectDataError(await call.error(), { kind: 'timeout' })
  })

  // tests.md: web-api-client C28
  it('rejects with the abort reason when the caller aborts while the body stalls', async () => {
    vi.useFakeTimers()
    server.use(stalledBody())
    const controller = new AbortController()

    const call = track(
      requestJson('GET', '/users/me', currentUserDtoSchema, {
        signal: controller.signal,
      }),
    )
    await vi.advanceTimersByTimeAsync(1_000)
    controller.abort()
    await settleWithoutTimeout(call)

    const error = await call.error()
    expect(error).toBe(controller.signal.reason)
    expect((error as Error).name).toBe('AbortError')
    expect(isDataError(error)).toBe(false)
  })

  // tests.md: web-api-client C29
  it.each([
    {
      name: 'requestJson success',
      handler: () => currentUserHandlers.ok(),
      call: (signal: AbortSignal) =>
        requestJson('GET', '/users/me', currentUserDtoSchema, { signal }),
      abort: false,
    },
    {
      name: 'requestJson HTTP error',
      handler: () =>
        currentUserHandlers.problem(404, aProblem(404, { code: 'NOT_FOUND' })),
      call: (signal: AbortSignal) =>
        requestJson('GET', '/users/me', currentUserDtoSchema, { signal }),
      abort: false,
    },
    {
      name: 'requestJson serialization error',
      handler: () =>
        http.get(
          currentUserUrl,
          () =>
            new HttpResponse('<html>', {
              status: 200,
              headers: { 'content-type': 'text/html' },
            }),
        ),
      call: (signal: AbortSignal) =>
        requestJson('GET', '/users/me', currentUserDtoSchema, { signal }),
      abort: false,
    },
    {
      name: 'requestJson network error',
      handler: () => currentUserHandlers.networkError(),
      call: (signal: AbortSignal) =>
        requestJson('GET', '/users/me', currentUserDtoSchema, { signal }),
      abort: false,
    },
    {
      name: 'requestJson abort',
      handler: () => currentUserHandlers.neverAnswers(),
      call: (signal: AbortSignal) =>
        requestJson('GET', '/users/me', currentUserDtoSchema, { signal }),
      abort: true,
    },
    {
      name: 'requestVoid success',
      handler: () =>
        http.delete(boardUrl, () => new HttpResponse(null, { status: 204 })),
      call: (signal: AbortSignal) =>
        requestVoid('DELETE', '/boards/b1', { signal }),
      abort: false,
    },
    {
      name: 'requestVoid HTTP error',
      handler: () =>
        http.delete(boardUrl, () =>
          problemResponse(404, aProblem(404, { code: 'NOT_FOUND' })),
        ),
      call: (signal: AbortSignal) =>
        requestVoid('DELETE', '/boards/b1', { signal }),
      abort: false,
    },
    {
      name: 'requestVoid network error',
      handler: () => http.delete(boardUrl, () => HttpResponse.error()),
      call: (signal: AbortSignal) =>
        requestVoid('DELETE', '/boards/b1', { signal }),
      abort: false,
    },
    {
      name: 'requestVoid abort',
      handler: () =>
        http.delete(boardUrl, async () => {
          await delay('infinite')
          return new HttpResponse(null, { status: 204 })
        }),
      call: (signal: AbortSignal) =>
        requestVoid('DELETE', '/boards/b1', { signal }),
      abort: true,
    },
  ])('clears its timer after $name', async ({ handler, call, abort }) => {
    vi.useFakeTimers()
    // MSW keeps timers of its own, so the client's timer is told apart by its delay.
    const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout')
    const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout')
    server.use(handler())
    const controller = new AbortController()

    const tracked = track(call(controller.signal))
    await settleWithoutTimeout(tracked)
    if (abort) {
      controller.abort()
      await settleWithoutTimeout(tracked)
    }
    expect(tracked.isSettled()).toBe(true)

    const clientTimers = setTimeoutSpy.mock.calls
      .map((args, index) => ({
        delay: args[1],
        result: setTimeoutSpy.mock.results[index],
      }))
      .filter((timer) => timer.delay === DEFAULT_TIMEOUT_MS)
      .map((timer) => timer.result?.value as unknown)
    const cleared = clearTimeoutSpy.mock.calls.map((args) => args[0] as unknown)
    expect(clientTimers.length).toBeGreaterThan(0)
    for (const timer of clientTimers) {
      expect(cleared).toContain(timer)
    }
  })
})

describe('no automatic repeats', () => {
  const problemFor =
    (status: number, headers: Record<string, string> = {}) =>
    () =>
      problemResponse(status, aProblem(status, { code: 'ERROR' }), headers)

  // tests.md: web-api-client C30
  it.each(
    [
      { name: '500', kind: 'server' as const, respond: problemFor(500) },
      { name: '503', kind: 'server' as const, respond: problemFor(503) },
      {
        name: '429 with Retry-After 1',
        kind: 'tooManyRequests' as const,
        respond: problemFor(429, { 'retry-after': '1' }),
      },
      {
        name: 'an HTML 200',
        kind: 'serialization' as const,
        respond: () =>
          new HttpResponse('<html>', {
            status: 200,
            headers: { 'content-type': 'text/html' },
          }),
      },
      {
        name: 'no answer',
        kind: 'timeout' as const,
        respond: async () => {
          await delay('infinite')
          return new HttpResponse(null, { status: 204 })
        },
      },
    ].flatMap((row) => [
      { ...row, method: 'GET', reader: 'requestJson' },
      { ...row, method: 'POST', reader: 'requestJson' },
      ...(row.kind === 'serialization'
        ? []
        : [{ ...row, method: 'POST', reader: 'requestVoid' }]),
    ]),
  )(
    'sends a $method with $reader only once after $name',
    async ({ method, reader, kind, respond }) => {
      vi.useFakeTimers()
      const body = method === 'POST' ? { name: 'B' } : undefined
      let calls = 0
      server.use(
        http.all(boardsUrl, () => {
          calls++
          return respond()
        }),
      )

      const call = track(
        reader === 'requestJson'
          ? requestJson(method, '/boards', currentUserDtoSchema, { body })
          : requestVoid(method, '/boards', { body }),
      )
      await settleWithoutTimeout(call)
      await vi.advanceTimersByTimeAsync(30_000)
      await vi.advanceTimersByTimeAsync(30_000)

      expect(call.isSettled()).toBe(true)
      expectDataError(await call.error(), { kind })
      expect(calls).toBe(1)
    },
  )
})
