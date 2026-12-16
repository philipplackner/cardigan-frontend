import { http, HttpResponse, type JsonBodyType } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'
import type { ApiFieldError } from '@/core/api/DataError'
import type {
  AuthSessionDto,
  AuthTokensDto,
  CurrentUserDto,
} from '@/core/api/generated/types.gen'
import {
  aCurrentUserDto,
  aProblem,
  problemResponse,
  testApiBaseUrl,
} from '@/core/api/testing/currentUserHandlers'
import { deferred } from './deferred'

export type Endpoint = `${'GET' | 'POST'} /${string}`

export const LOG_IN = 'POST /auth/login'
export const REGISTER = 'POST /auth/register'
export const REFRESH = 'POST /auth/refresh'
export const LOG_OUT = 'POST /auth/logout'
export const CURRENT_USER = 'GET /users/me'
/** The protected request of the probe. */
export const BOARDS = 'GET /boards'

export type RecordedRequest = {
  method: string
  /** Without the API base URL and the query string. */
  path: string
  /** The parsed JSON body, `undefined` without a body. */
  body: unknown
  authorization: string | null
  contentType: string | null
  signal: AbortSignal
  /** Position among all starts and ends of the test. */
  startedAt: number
  /** `null` until the answer was sent. */
  endedAt: number | null
}

export type Answer = (request: RecordedRequest) => Response | Promise<Response>

export const ann: CurrentUserDto = aCurrentUserDto({
  id: '3f2b8c1e-9a4d-4e2f-8b1a-0c9d7e6f5a43',
  email: 'ann@example.com',
})
export const bob: CurrentUserDto = aCurrentUserDto({
  id: '8d1e5b7c-2f6a-4c3d-9e8b-7a6f5d4c3b2a',
  email: 'bob@example.com',
})
export const carol: CurrentUserDto = aCurrentUserDto({
  id: 'b4c9d2e6-1a3f-4b5c-8d7e-6f9a0b1c2d3e',
  email: 'carol@example.com',
})

export function anAuthSessionDto(
  overrides: Partial<AuthSessionDto> = {},
): AuthSessionDto {
  return {
    accessToken: 'access-1',
    accessTokenExpiresAt: '2099-12-10T08:30:30Z',
    user: ann,
    ...overrides,
  }
}

export function anAuthTokensDto(
  overrides: Partial<AuthTokensDto> = {},
): AuthTokensDto {
  return {
    accessToken: 'access-1',
    accessTokenExpiresAt: '2099-12-10T08:30:30Z',
    ...overrides,
  }
}

export const answers = {
  json:
    (body: JsonBodyType, status = 200): Answer =>
    () =>
      HttpResponse.json(body, { status }),
  noContent: (): Answer => () => new HttpResponse(null, { status: 204 }),
  /** 200 for log in. */
  loggedIn: (accessToken: string, user: CurrentUserDto = ann): Answer =>
    answers.json(anAuthSessionDto({ accessToken, user })),
  /** 201 for register. */
  registered: (accessToken: string, user: CurrentUserDto = ann): Answer =>
    answers.json(anAuthSessionDto({ accessToken, user }), 201),
  tokens: (accessToken: string): Answer =>
    answers.json(anAuthTokensDto({ accessToken })),
  /** A complete problem body. */
  problem:
    (
      status: number,
      code = 'INTERNAL_ERROR',
      {
        fieldErrors = [],
        headers = {},
      }: {
        fieldErrors?: ApiFieldError[]
        headers?: Record<string, string>
      } = {},
    ): Answer =>
    () =>
      problemResponse(status, aProblem(status, { code, fieldErrors }), headers),
  rejectedRefresh: (): Answer => answers.problem(401, 'INVALID_REFRESH_TOKEN'),
  unauthenticated: (): Answer => answers.problem(401, 'UNAUTHENTICATED'),
  html:
    (status: number): Answer =>
    () =>
      new Response('<html><body>Sign in</body></html>', {
        status,
        headers: { 'content-type': 'text/html' },
      }),
  networkError: (): Answer => () => HttpResponse.error(),
  /** Like `answer` for requests with one of `tokens`, 401 `UNAUTHENTICATED` for all others. */
  onlyFor:
    (tokens: string[], answer: Answer = answers.json([])): Answer =>
    (request) =>
      tokens.some((token) => request.authorization === `Bearer ${token}`)
        ? answer(request)
        : answers.unauthenticated()(request),
  after:
    (ms: number, answer: Answer): Answer =>
    async (request) => {
      await new Promise((resolve) => setTimeout(resolve, ms))
      return answer(request)
    },
  never: (): Answer => () => new Promise<Response>(() => {}),
}

/** An answer that stays open until the test releases it. */
export function heldAnswer() {
  const { promise, resolve } = deferred<Answer>()
  return {
    answer: (async (request) => (await promise)(request)) satisfies Answer,
    release: (answer: Answer) => resolve(answer),
  }
}

const realSetTimeout = globalThis.setTimeout

/**
 * Lets everything that can finish without more time finish, so a test can check that something
 * did not happen. Under fake timers the clock doesn't move.
 */
export async function settle() {
  for (let i = 0; i < 25; i++) {
    await new Promise((resolve) => realSetTimeout(resolve, 1))
    // Not the async version: a 0 ms timer that fetch sets during it would only fire 1 ms later.
    if (vi.isFakeTimers()) vi.advanceTimersByTime(0)
  }
}

/** Stops the clock for timers. Turn it back on with `vi.useRealTimers()` after the test. */
export function stopClock() {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
  })
}

/** Moves the fake clock and lets everything that follows from it finish. */
export async function advanceTime(ms: number) {
  vi.advanceTimersByTime(ms)
  await settle()
}

function endpointOf(request: Request): Endpoint {
  const path = new URL(request.url).pathname.replace(/^\/api\/v1/, '')
  return `${request.method} ${path}` as Endpoint
}

export type FakeBackend = {
  handle(request: Request): Promise<Response>
  /** Answers the next requests to `endpoint`, one answer each. Goes before `always`. */
  next(endpoint: Endpoint, ...nextAnswers: Answer[]): void
  /** Answers every request to `endpoint` that has no `next` answer. */
  always(endpoint: Endpoint, answer: Answer): void
  /** The recorded requests in the order they were sent. */
  requests(): RecordedRequest[]
  requestsTo(endpoint: Endpoint): RecordedRequest[]
  /** The `Authorization` headers of the requests to `endpoint`, in order. */
  tokensOf(endpoint: Endpoint): (string | null)[]
  /** Resolves when `count` requests to `endpoint` have arrived. Not for use under fake time. */
  arrived(endpoint: Endpoint, count?: number): Promise<void>
  /** Request counts start again from zero. */
  forgetRequests(): void
  /** Requests to endpoints without an answer. */
  undeclared(): Endpoint[]
  reset(): void
}

function createFakeBackend(): FakeBackend {
  let requests: RecordedRequest[] = []
  let undeclared: Endpoint[] = []
  let queued = new Map<Endpoint, Answer[]>()
  let always = new Map<Endpoint, Answer>()
  let clock = 0

  async function handle(request: Request): Promise<Response> {
    const endpoint = endpointOf(request)
    const answer = queued.get(endpoint)?.shift() ?? always.get(endpoint)
    const record: RecordedRequest = {
      method: request.method,
      path: endpoint.slice(request.method.length + 1),
      body: undefined,
      authorization: request.headers.get('authorization'),
      contentType: request.headers.get('content-type'),
      signal: request.signal,
      startedAt: ++clock,
      endedAt: null,
    }
    requests.push(record)
    const text = await request.text()
    if (text !== '') record.body = JSON.parse(text)
    if (!answer) {
      undeclared.push(endpoint)
      return HttpResponse.error()
    }
    const response = await answer(record)
    record.endedAt = ++clock
    return response
  }

  function requestsTo(endpoint: Endpoint): RecordedRequest[] {
    return requests.filter(
      ({ method, path }) => `${method} ${path}` === endpoint,
    )
  }

  return {
    handle,
    next(endpoint, ...nextAnswers) {
      queued.set(endpoint, [...(queued.get(endpoint) ?? []), ...nextAnswers])
    },
    always(endpoint, answer) {
      always.set(endpoint, answer)
    },
    requests: () => requests,
    requestsTo,
    tokensOf: (endpoint) =>
      requestsTo(endpoint).map(({ authorization }) => authorization),
    arrived: (endpoint, count = 1) =>
      vi.waitFor(
        () => {
          const actual = requestsTo(endpoint).length
          if (actual < count)
            throw new Error(`${actual} of ${count} requests to ${endpoint}`)
        },
        { interval: 5 },
      ),
    forgetRequests() {
      requests = []
    },
    undeclared: () => undeclared,
    reset() {
      requests = []
      undeclared = []
      queued = new Map()
      always = new Map()
      clock = 0
    },
  }
}

/**
 * Call it once at the top of a test file. Every test starts with an empty backend, and a request
 * the test didn't declare fails it, also when the app ignores the failure.
 */
export function setupFakeBackend(): FakeBackend {
  const backend = createFakeBackend()
  const server = setupServer(
    http.all(`${testApiBaseUrl}/*`, ({ request }) => backend.handle(request)),
  )
  beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
  afterEach(() => {
    const undeclared = backend.undeclared()
    backend.reset()
    if (undeclared.length > 0)
      throw new Error(`Undeclared requests: ${undeclared.join(', ')}`)
  })
  afterAll(() => server.close())
  return backend
}
