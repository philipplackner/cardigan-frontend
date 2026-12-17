import { inspect } from 'node:util'
import { act, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { requestJson, requestVoid } from '@/core/api/httpClient'
import {
  expectDataError,
  rejectionOf,
} from '@/core/api/testing/dataErrorAssertions'
import {
  advanceTime,
  ann,
  anAuthSessionDto,
  answers,
  BOARDS,
  bob,
  CURRENT_USER,
  heldAnswer,
  LOG_IN,
  LOG_OUT,
  REFRESH,
  REGISTER,
  settle,
  setupFakeBackend,
  stopClock,
  type Answer,
} from '@/core/auth/testing/authHandlers'
import {
  createInMemoryAuthTabs,
  holdLock,
} from '@/core/auth/testing/createInMemoryAuthTabs'
import {
  probe as probeThrough,
  track,
} from '@/core/auth/testing/sessionTestUtils'
import {
  answerSignedInPageLoad,
  cachedQuery,
  expectAppShellShows,
  expectLogInShows,
  expectNoBanner,
  fillLogIn,
  followLink,
  GENERAL_FAILURE,
  loadQuery,
  openSignedIn,
  openSignedOut,
  pressLogIn,
  pressLogOut,
  probe,
  redirectOf,
  SESSION_EXPIRED,
  submitLogIn,
  submitRegister,
  urlOf,
  viewOf,
  withRedirect,
} from './testing/authRouteUtils'
import { renderAppAt } from './testing/renderAppAt'

const backend = setupFakeBackend()

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const LABELS = 'GET /labels'
const CREATE_BOARD = 'POST /boards'
const COOKIE_TRANSPORT = { refreshTokenTransport: 'COOKIE' }
const annUser = { id: ann.id, email: ann.email }
const bobUser = { id: bob.id, email: bob.email }

type App = ReturnType<typeof renderAppAt>

function expectExpiredBanner(app: App) {
  expect(viewOf(app).sessionExpiredBanner()).toHaveTextContent(SESSION_EXPIRED)
}

function expectNoEmail(app: App) {
  expect(viewOf(app).queryByText(/@/)).not.toBeInTheDocument()
}

function slowRequest() {
  return requestJson('GET', '/labels', z.unknown())
}

async function openTwoSignedInTabs(firstPath = '/', secondPath = '/') {
  const { openTab } = createInMemoryAuthTabs()
  const first = await openSignedIn(backend, firstPath, { tabs: openTab() })
  const second = await openSignedIn(backend, secondPath, { tabs: openTab() })
  return { first, second }
}

async function openSignedInWithRawTab(path = '/') {
  const { openTab } = createInMemoryAuthTabs()
  const rawTab = openTab()
  const app = await openSignedIn(backend, path, { tabs: openTab() })
  return { app, rawTab }
}

async function openExpired() {
  const app = await openSignedIn(backend, '/?q=bug#top')
  backend.next(BOARDS, answers.unauthenticated())
  backend.next(REFRESH, answers.rejectedRefresh())
  const error = await rejectionOf(probe())
  await expectLogInShows(app)
  return { app, error }
}

function reload(app: App, path = urlOf(app)) {
  app.close()
  backend.forgetRequests()
  return renderAppAt(path)
}

describe('log in and register', () => {
  // tests.md: web-auth-connect A01
  it('signs in with the token from the log in response', async () => {
    backend.next(LOG_IN, answers.loggedIn('access-9'))
    backend.next(BOARDS, answers.json([]))
    const app = await openSignedOut(backend, '/login')

    await submitLogIn(app)
    await expectAppShellShows(app)
    await probe()

    expect(backend.requestsTo(LOG_IN)).toHaveLength(1)
    expect(backend.requestsTo(LOG_IN)[0]?.body).toMatchObject(COOKIE_TRANSPORT)
    expect(urlOf(app)).toBe('/')
    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer access-9'])
  })

  // tests.md: web-auth-connect A02
  it('signs in with the register response, without a log in request', async () => {
    backend.next(REGISTER, answers.registered('access-9'))
    backend.next(BOARDS, answers.json([]))
    const app = await openSignedOut(backend, '/register')

    await submitRegister(app)
    await expectAppShellShows(app)
    await probe()

    expect(urlOf(app)).toBe('/')
    expect(backend.requestsTo(LOG_IN)).toHaveLength(0)
    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer access-9'])
  })

  // tests.md: web-auth-connect A03
  it('shows a wrong password and sends no refresh', async () => {
    backend.next(LOG_IN, answers.problem(401, 'INVALID_CREDENTIALS'))
    const app = await openSignedOut(backend, '/login')

    await submitLogIn(app)

    expect(await viewOf(app).findByRole('alert')).toHaveTextContent(
      'Email or password is incorrect.',
    )
    await settle()
    expect(urlOf(app)).toBe('/login')
    expect(backend.requestsTo(REFRESH)).toHaveLength(0)
  })

  // tests.md: web-auth-connect A04
  it('shows a used email under the email field', async () => {
    backend.next(
      REGISTER,
      answers.problem(409, 'CONFLICT', {
        fieldErrors: [{ field: 'email', code: 'ALREADY_USED' }],
      }),
    )
    const app = await openSignedOut(backend, '/register')

    await submitRegister(app)

    await waitFor(() =>
      expect(viewOf(app).getByLabelText('Email')).toHaveAccessibleDescription(
        'An account with this email already exists.',
      ),
    )
    expect(viewOf(app).errorBanner()).not.toBeInTheDocument()
  })

  // tests.md: web-auth-connect A05
  it('shows how long a rate limit lasts', async () => {
    backend.next(
      LOG_IN,
      answers.problem(429, 'RATE_LIMITED', {
        headers: { 'retry-after': '12' },
      }),
    )
    const app = await openSignedOut(backend, '/login')

    await submitLogIn(app)

    expect(await viewOf(app).findByRole('alert')).toHaveTextContent(
      'Too many attempts. Try again in 12 seconds.',
    )
  })

  // tests.md: web-auth-connect A06
  it('shows the general banner for a conflict on another field', async () => {
    backend.next(REGISTER, answers.problem(409, 'CONFLICT'))
    const app = await openSignedOut(backend, '/register')

    await submitRegister(app)

    expect(await viewOf(app).findByRole('alert')).toHaveTextContent(
      GENERAL_FAILURE,
    )
    const email = viewOf(app).getByLabelText('Email')
    expect(email).not.toBeInvalid()
    expect(email).not.toHaveAccessibleDescription()
  })

  // tests.md: web-auth-connect A07
  it('signs nobody in when the response has no access token', async () => {
    const { accessTokenExpiresAt, user } = anAuthSessionDto()
    backend.next(LOG_IN, answers.json({ accessTokenExpiresAt, user }))
    const app = await openSignedOut(backend, '/login')

    await submitLogIn(app)
    expect(await viewOf(app).findByRole('alert')).toHaveTextContent(
      GENERAL_FAILURE,
    )

    await app.router.navigate({ to: '/' })
    await settle()
    await expectLogInShows(app)
  })

  // tests.md: web-auth-connect A08
  it('leaves no trace of the session outside memory', async () => {
    const consoleSpies = (
      [
        'log',
        'info',
        'warn',
        'error',
        'debug',
        'trace',
        'dir',
        'table',
      ] as const
    ).map((method) => vi.spyOn(console, method))
    backend.next(LOG_IN, answers.loggedIn('access-9'))
    const app = await openSignedOut(backend, '/login')

    await submitLogIn(app)
    await expectAppShellShows(app)
    await settle()

    expect(localStorage).toHaveLength(0)
    expect(document.cookie).toBe('')
    const logged = consoleSpies.flatMap((spy) => spy.mock.calls.flat())
    const traces = [
      JSON.stringify(Object.entries(sessionStorage)),
      urlOf(app),
      window.location.href,
      ...logged.map((value) => inspect(value)),
    ].join('\n')
    expect(traces).not.toContain('access-9')
    expect(traces).not.toContain('ann@example.com')
  })

  // tests.md: web-auth-connect A52
  it('shows the account from the log in response in the sidebar', async () => {
    backend.next(LOG_IN, answers.loggedIn('access-9'))
    const app = await openSignedOut(backend, '/login')

    await submitLogIn(app)

    expect(await viewOf(app).findByText('ann@example.com')).toBeInTheDocument()
    expect(viewOf(app).getByText('A')).toBeInTheDocument()
    expect(
      viewOf(app).getByRole('button', { name: 'Log out' }),
    ).toBeInTheDocument()
    await settle()
    expect(backend.requestsTo(CURRENT_USER)).toHaveLength(0)
  })

  // tests.md: web-auth-connect A19
  it('ignores an expiry time in the past', async () => {
    backend.next(
      LOG_IN,
      answers.json(
        anAuthSessionDto({
          accessToken: 'access-9',
          accessTokenExpiresAt: new Date(Date.now() - 3_600_000).toISOString(),
        }),
      ),
    )
    backend.next(BOARDS, answers.json([]))
    const app = await openSignedOut(backend, '/login')
    await submitLogIn(app)
    await expectAppShellShows(app)

    await probe()

    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer access-9'])
    expect(backend.requestsTo(REFRESH)).toHaveLength(0)
  })
})

describe('page load', () => {
  // tests.md: web-auth-connect A09
  it('restores the session, the page and the email', async () => {
    answerSignedInPageLoad(backend)

    const app = renderAppAt('/?q=bug#top')

    expect(await viewOf(app).findByText('ann@example.com')).toBeInTheDocument()
    await expectAppShellShows(app)
    await settle()
    expect(
      backend.requests().map(({ method, path }) => `${method} ${path}`),
    ).toEqual([REFRESH, CURRENT_USER])
    expect(backend.requestsTo(REFRESH)[0]?.body).toEqual(COOKIE_TRANSPORT)
    expect(backend.tokensOf(CURRENT_USER)).toEqual(['Bearer access-1'])
    expect(urlOf(app)).toBe('/?q=bug#top')
  })

  // tests.md: web-auth-connect A10
  it('shows plain log in on a first visit', async () => {
    backend.next(REFRESH, answers.rejectedRefresh())

    const app = renderAppAt('/')

    await expectLogInShows(app)
    expect(urlOf(app)).toBe('/login')
    expectNoBanner(app)
  })

  // tests.md: web-auth-connect A11
  it.each([
    { path: '/', form: 'Log in to Cardigan' },
    { path: '/login', form: 'Log in to Cardigan' },
    { path: '/register', form: 'Create your account' },
  ])(
    'shows a blank page at $path until the session is known',
    async ({ path, form }) => {
      const heldRefresh = heldAnswer()
      backend.next(REFRESH, heldRefresh.answer)

      const app = renderAppAt(path)
      await backend.arrived(REFRESH)
      await settle()

      expect(viewOf(app).navigation()).not.toBeInTheDocument()
      expect(viewOf(app).anyForm()).not.toBeInTheDocument()
      expect(viewOf(app).queryByRole('textbox')).not.toBeInTheDocument()
      expect(viewOf(app).queryByLabelText('Password')).not.toBeInTheDocument()

      heldRefresh.release(answers.rejectedRefresh())
      expect(
        await viewOf(app).findByRole('form', { name: form }),
      ).toBeInTheDocument()
    },
  )

  // tests.md: web-auth-connect A12
  it('keeps the user in the app when the backend is down', async () => {
    backend.next(REFRESH, answers.problem(503))

    const app = renderAppAt('/')

    await expectAppShellShows(app)
    await settle()
    expect(
      viewOf(app).getByRole('button', { name: 'Log out' }),
    ).toBeInTheDocument()
    expectNoEmail(app)
    expect(urlOf(app)).toBe('/')
    expectNoBanner(app)
  })

  // tests.md: web-auth-connect A13
  it('refreshes before the next request when the first refresh failed', async () => {
    backend.next(REFRESH, answers.problem(503), answers.tokens('access-2'))
    backend.always(CURRENT_USER, answers.json(ann))
    backend.next(BOARDS, answers.json(['Board']))
    const app = renderAppAt('/')
    await expectAppShellShows(app)

    const result = await probe()

    expect(result).toEqual(['Board'])
    expect(backend.requestsTo(REFRESH)).toHaveLength(2)
    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer access-2'])
    const refreshEnd = backend.requestsTo(REFRESH)[1]!.endedAt
    expect(refreshEnd).not.toBeNull()
    expect(backend.requestsTo(BOARDS)[0]!.startedAt).toBeGreaterThan(
      refreshEnd!,
    )
  })

  // tests.md: web-auth-connect A14
  it.each([
    { path: '/login', form: 'Log in to Cardigan' },
    { path: '/register', form: 'Create your account' },
  ])(
    "shows the form at $path when the backend can't be reached",
    async ({ path, form }) => {
      backend.next(REFRESH, answers.networkError())

      const app = renderAppAt(path)

      expect(
        await viewOf(app).findByRole('form', { name: form }),
      ).toBeInTheDocument()
      await settle()
      expectNoBanner(app)
      expect(urlOf(app)).toBe(path)
    },
  )

  // tests.md: web-auth-connect A57
  it('stays silent when the email fails to load and loads it after a refresh', async () => {
    backend.next(
      REFRESH,
      answers.tokens('access-1'),
      answers.tokens('access-2'),
    )
    backend.next(CURRENT_USER, answers.problem(500), answers.json(ann))
    const app = renderAppAt('/')
    await expectAppShellShows(app)
    await backend.arrived(CURRENT_USER)
    await settle()

    expect(viewOf(app).navigation()).toBeInTheDocument()
    expectNoEmail(app)
    expectNoBanner(app)
    expect(backend.requestsTo(CURRENT_USER)).toHaveLength(1)

    backend.always(BOARDS, answers.onlyFor(['access-2']))
    await probe()

    expect(await viewOf(app).findByText('ann@example.com')).toBeInTheDocument()
    expect(backend.requestsTo(CURRENT_USER)).toHaveLength(2)
  })
})

describe('refresh and retry', () => {
  // tests.md: web-auth-connect A15
  it('refreshes an expired token and retries the request', async () => {
    await openSignedIn(backend)
    backend.always(
      BOARDS,
      answers.onlyFor(['access-2'], answers.json(['Board'])),
    )
    backend.next(REFRESH, answers.tokens('access-2'))

    const result = await probe()

    expect(result).toEqual(['Board'])
    expect(
      backend
        .requests()
        .map(({ path, authorization }) => [path, authorization]),
    ).toEqual([
      ['/boards', 'Bearer access-1'],
      ['/auth/refresh', null],
      ['/boards', 'Bearer access-2'],
    ])
  })

  // tests.md: web-auth-connect A16
  it('shares one refresh between requests that fail together', async () => {
    await openSignedIn(backend)
    const paths = ['/boards', '/labels', '/boards/1'] as const
    const held = heldAnswer()
    for (const path of paths) {
      backend.next(`GET ${path}`, held.answer)
      backend.always(`GET ${path}`, answers.onlyFor(['access-2']))
    }
    backend.next(REFRESH, answers.tokens('access-2'))

    const calls = paths.map((path) => requestJson('GET', path, z.unknown()))
    for (const path of paths) await backend.arrived(`GET ${path}`)
    held.release(answers.unauthenticated())
    const results = await Promise.all(calls)

    expect(results).toEqual([[], [], []])
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
    for (const path of paths)
      expect(backend.requestsTo(`GET ${path}`)).toHaveLength(2)
  })

  // tests.md: web-auth-connect A17
  it('sends the same body again', async () => {
    await openSignedIn(backend)
    backend.always(
      CREATE_BOARD,
      answers.onlyFor(['access-2'], answers.json({}, 201)),
    )
    backend.next(REFRESH, answers.tokens('access-2'))
    const body = { name: 'Wörk 👍🏽' }

    await requestVoid('POST', '/boards', { body })

    const sent = backend.requestsTo(CREATE_BOARD)
    expect(sent).toHaveLength(2)
    for (const request of sent)
      expect(request).toMatchObject({
        method: 'POST',
        body,
        contentType: 'application/json',
      })
  })

  // tests.md: web-auth-connect A18
  it("doesn't refresh again for a late 401 with an old token", async () => {
    await openSignedIn(backend)
    const heldSlow = heldAnswer()
    backend.next(LABELS, heldSlow.answer, answers.onlyFor(['access-2']))
    backend.always(BOARDS, answers.onlyFor(['access-2']))
    backend.next(REFRESH, answers.tokens('access-2'))
    const slowCall = track(slowRequest())
    await backend.arrived(LABELS)
    await probe()

    heldSlow.release(answers.unauthenticated())
    const result = await slowCall.value()

    expect(result).toEqual([])
    expect(backend.tokensOf(LABELS)).toEqual([
      'Bearer access-1',
      'Bearer access-2',
    ])
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
  })

  // tests.md: web-auth-connect A64
  it('waits with a late 401 for a newer refresh', async () => {
    const app = await openSignedIn(backend)
    const heldSlow = heldAnswer()
    const heldRefresh = heldAnswer()
    backend.next(LABELS, heldSlow.answer)
    backend.always(LABELS, answers.onlyFor(['access-3']))
    backend.next(REFRESH, answers.tokens('access-2'), heldRefresh.answer)
    const slowCall = track(slowRequest())
    await backend.arrived(LABELS)
    backend.always(BOARDS, answers.onlyFor(['access-2']))
    await probe()
    backend.always(BOARDS, answers.onlyFor(['access-3']))
    const newerCall = track(probe())
    await backend.arrived(REFRESH, 2)

    heldSlow.release(answers.unauthenticated())
    await settle()
    expect(backend.requestsTo(LABELS)).toHaveLength(1)
    heldRefresh.release(answers.tokens('access-3'))

    expect(await slowCall.value()).toEqual([])
    await newerCall.value()
    expect(backend.tokensOf(LABELS)).toEqual([
      'Bearer access-1',
      'Bearer access-3',
    ])
    expect(backend.requestsTo(REFRESH)).toHaveLength(2)
    await settle()
    await expectAppShellShows(app)
  })

  // tests.md: web-auth-connect A20
  it.each<{ name: string; answer: Answer }>([
    { name: '403', answer: answers.problem(403, 'FORBIDDEN') },
    { name: '404', answer: answers.problem(404, 'NOT_FOUND') },
    { name: '500', answer: answers.problem(500) },
    { name: 'a network error', answer: answers.networkError() },
  ])('neither refreshes nor repeats after $name', async ({ answer }) => {
    const app = await openSignedIn(backend)
    backend.always(BOARDS, answer)

    await rejectionOf(loadQuery(app, '/boards'))
    await settle()

    expect(backend.requestsTo(BOARDS)).toHaveLength(1)
    expect(backend.requestsTo(REFRESH)).toHaveLength(0)
  })

  // tests.md: web-auth-connect A54
  it('fails a change made offline at once and never sends it later', async () => {
    const app = await openSignedIn(backend)
    backend.always(CREATE_BOARD, answers.networkError())
    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    window.dispatchEvent(new Event('offline'))

    try {
      const mutation = app.queryClient
        .getMutationCache()
        .build(app.queryClient, {
          mutationFn: () => requestVoid('POST', '/boards'),
        })
      const call = track(mutation.execute(undefined))
      await waitFor(() => expect(call.isSettled()).toBe(true))
      expectDataError(await call.error(), { kind: 'network' })
    } finally {
      onLine.mockReturnValue(true)
      window.dispatchEvent(new Event('online'))
    }
    await settle()

    expect(backend.requestsTo(CREATE_BOARD)).toHaveLength(1)
    expect(backend.requestsTo(REFRESH)).toHaveLength(0)
  })
})

describe('the end of a session', () => {
  // tests.md: web-auth-connect A21
  it('opens log in with the banner and the page to return to', async () => {
    const { app, error } = await openExpired()

    expectDataError(error, { kind: 'unauthorized' })
    expectExpiredBanner(app)
    expect(app.router.state.location.pathname).toBe('/login')
    expect(redirectOf(app)).toBe('/?q=bug#top')
  })

  // tests.md: web-auth-connect A22
  it('comes when the retry answers 401 again', async () => {
    const app = await openSignedIn(backend)
    backend.always(BOARDS, answers.unauthenticated())
    backend.next(REFRESH, answers.tokens('access-2'))

    const error = await rejectionOf(probe())

    expectDataError(error, { kind: 'unauthorized' })
    await expectLogInShows(app)
    expectExpiredBanner(app)
    await settle()
    expect(backend.requestsTo(BOARDS)).toHaveLength(2)
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
    expect(backend.requestsTo(LOG_OUT)).toHaveLength(0)
  })

  // tests.md: web-auth-connect A66
  it('comes when a request that refreshed first answers 401', async () => {
    backend.next(REFRESH, answers.problem(503), answers.tokens('access-2'))
    backend.always(CURRENT_USER, answers.json(ann))
    backend.always(BOARDS, answers.unauthenticated())
    const app = renderAppAt('/?q=bug#top')
    await expectAppShellShows(app)
    backend.forgetRequests()

    const error = await rejectionOf(probe())

    expectDataError(error, { kind: 'unauthorized' })
    await expectLogInShows(app)
    expectExpiredBanner(app)
    await settle()
    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer access-2'])
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
    expect(backend.requestsTo(LOG_OUT)).toHaveLength(0)
  })

  // tests.md: web-auth-connect A23
  it("doesn't come after a server error on refresh", async () => {
    const app = await openSignedIn(backend, '/?q=bug#top')
    backend.always(BOARDS, answers.unauthenticated())
    backend.next(REFRESH, answers.problem(503))

    const error = await rejectionOf(probe())
    await settle()

    expectDataError(error, { kind: 'server', status: 503 })
    await expectAppShellShows(app)
    expect(urlOf(app)).toBe('/?q=bug#top')
    expect(backend.requestsTo(BOARDS)).toHaveLength(1)
  })

  // tests.md: web-auth-connect A24
  it("doesn't come after a 401 page from a proxy", async () => {
    const app = await openSignedIn(backend)
    backend.always(BOARDS, answers.unauthenticated())
    backend.next(REFRESH, answers.html(401))

    const error = await rejectionOf(probe())
    await settle()

    expectDataError(error, { kind: 'unauthorized' })
    await expectAppShellShows(app)
    expect(viewOf(app).getByText('ann@example.com')).toBeInTheDocument()
  })

  // tests.md: web-auth-connect A25
  it('is avoided by a later refresh after a failed one', async () => {
    await openSignedIn(backend)
    backend.always(BOARDS, answers.onlyFor(['access-2']))
    backend.next(REFRESH, answers.networkError(), answers.tokens('access-2'))

    const error = await rejectionOf(probe())
    const result = await probe()

    expectDataError(error, { kind: 'network' })
    expect(result).toEqual([])
    expect(backend.requestsTo(REFRESH)).toHaveLength(2)
  })
})

describe('cancelling and timeouts', () => {
  // tests.md: web-auth-connect A26
  it('cancels only one of two requests that wait for a refresh', async () => {
    await openSignedIn(backend)
    const heldRefresh = heldAnswer()
    backend.always(BOARDS, answers.onlyFor(['access-2']))
    backend.always(LABELS, answers.onlyFor(['access-2']))
    backend.next(REFRESH, heldRefresh.answer)
    const controller = new AbortController()
    const reason = { cancelledBy: 'the test' }
    const first = track(
      requestJson('GET', '/boards', z.unknown(), { signal: controller.signal }),
    )
    const second = track(slowRequest())
    await backend.arrived(BOARDS)
    await backend.arrived(LABELS)
    await backend.arrived(REFRESH)
    await settle()

    controller.abort(reason)
    await settle()

    expect(first.isSettled()).toBe(true)
    expect(await first.error()).toBe(reason)
    expect(second.isSettled()).toBe(false)
    const [refreshRequest] = backend.requestsTo(REFRESH)
    expect(refreshRequest!.signal.aborted).toBe(false)

    heldRefresh.release(answers.tokens('access-2'))
    expect(await second.value()).toEqual([])
    await settle()
    expect(backend.tokensOf(LABELS)).toEqual([
      'Bearer access-1',
      'Bearer access-2',
    ])
    expect(backend.requestsTo(BOARDS)).toHaveLength(1)
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
  })

  // tests.md: web-auth-connect A27
  it('times out 30 seconds after the start when the refresh hangs', async () => {
    const app = await openSignedIn(backend)
    backend.next(BOARDS, answers.after(10_000, answers.unauthenticated()))
    backend.next(REFRESH, answers.never())
    stopClock()

    const call = track(probe())
    await settle()
    await advanceTime(10_000)
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
    await advanceTime(19_999)
    expect(call.isSettled()).toBe(false)
    await advanceTime(1)

    expect(call.isSettled()).toBe(true)
    expectDataError(await call.error(), { kind: 'timeout' })
    expect(viewOf(app).navigation()).toBeInTheDocument()
    expect(viewOf(app).anyForm()).not.toBeInTheDocument()
  })
})

describe('several tabs', () => {
  // tests.md: web-auth-connect A28
  it('send one refresh when both get a 401', async () => {
    const { first } = await openTwoSignedInTabs()
    const held = heldAnswer()
    backend.next(BOARDS, held.answer, held.answer)
    backend.always(BOARDS, answers.onlyFor(['access-2']))
    backend.next(REFRESH, answers.tokens('access-2'))

    const firstCall = probeThrough(first.session)
    const secondCall = probe()
    await backend.arrived(BOARDS, 2)
    held.release(answers.unauthenticated())

    expect((await firstCall).status).toBe(200)
    expect(await secondCall).toEqual([])
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
    expect(backend.tokensOf(BOARDS)).toEqual([
      'Bearer access-1',
      'Bearer access-1',
      'Bearer access-2',
      'Bearer access-2',
    ])
  })

  // tests.md: web-auth-connect A29
  it('send one refresh when they load together', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const heldRefresh = heldAnswer()
    backend.next(REFRESH, heldRefresh.answer)
    backend.always(CURRENT_USER, answers.json(ann))
    const first = renderAppAt('/', { tabs: openTab() })
    const second = renderAppAt('/', { tabs: openTab() })
    await backend.arrived(REFRESH)
    await settle()

    heldRefresh.release(answers.tokens('access-1'))

    for (const app of [first, second]) {
      await expectAppShellShows(app)
      expect(
        await viewOf(app).findByText('ann@example.com'),
      ).toBeInTheDocument()
    }
    await settle()
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
  })

  // tests.md: web-auth-connect A30
  it('refresh themselves when the refreshing tab is gone', async () => {
    const { rawTab } = await openSignedInWithRawTab()
    const lock = await holdLock(rawTab)
    backend.always(BOARDS, answers.onlyFor(['access-2']))
    backend.next(REFRESH, answers.tokens('access-2'))
    const call = track(probe())
    await backend.arrived(BOARDS)
    await settle()
    expect(backend.requestsTo(REFRESH)).toHaveLength(0)

    lock.release()

    expect(await call.value()).toEqual([])
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
    expect(backend.tokensOf(BOARDS)).toEqual([
      'Bearer access-1',
      'Bearer access-2',
    ])
  })

  // tests.md: web-auth-connect A31
  it('share a failed refresh', async () => {
    const { first, second } = await openTwoSignedInTabs()
    const heldRefresh = heldAnswer()
    backend.always(BOARDS, answers.unauthenticated())
    backend.next(REFRESH, heldRefresh.answer)
    const firstCall = track(probeThrough(first.session))
    await backend.arrived(REFRESH)
    const secondCall = track(probe())
    await backend.arrived(BOARDS, 2)
    await settle()

    heldRefresh.release(answers.problem(503))

    expectDataError(await secondCall.error(), { kind: 'server', status: 503 })
    await firstCall.error()
    await settle()
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
    await expectAppShellShows(first)
    await expectAppShellShows(second)
  })

  // tests.md: web-auth-connect A65
  it("wait with a late 401 for another tab's newer refresh", async () => {
    const { first, second } = await openTwoSignedInTabs()
    const heldSlow = heldAnswer()
    const heldRefresh = heldAnswer()
    backend.next(LABELS, heldSlow.answer)
    backend.always(LABELS, answers.onlyFor(['access-3']))
    const slowCall = track(slowRequest())
    await backend.arrived(LABELS)
    backend.always(BOARDS, answers.onlyFor(['access-2']))
    backend.next(REFRESH, answers.tokens('access-2'), heldRefresh.answer)
    await probe()
    await settle()
    backend.always(BOARDS, answers.onlyFor(['access-3']))
    backend.forgetRequests()
    const firstCall = track(probeThrough(first.session))
    await backend.arrived(REFRESH)
    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer access-2'])

    heldSlow.release(answers.unauthenticated())
    await settle()
    expect(backend.requestsTo(LABELS)).toHaveLength(0)
    heldRefresh.release(answers.tokens('access-3'))

    expect(await slowCall.value()).toEqual([])
    expect((await firstCall.value()).status).toBe(200)
    await settle()
    expect(backend.tokensOf(LABELS)).toEqual(['Bearer access-3'])
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
    await expectAppShellShows(first)
    await expectAppShellShows(second)
  })

  // tests.md: web-auth-connect A33
  it("log in after another tab's refresh has finished", async () => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const app = await openSignedOut(backend, '/login', { tabs: openTab() })
    const lock = await holdLock(rawTab)
    backend.next(LOG_IN, answers.loggedIn('access-9'))

    await submitLogIn(app)
    await settle()
    expect(
      viewOf(app).getByRole('button', { name: 'Logging in…' }),
    ).toBeInTheDocument()
    expect(backend.requestsTo(LOG_IN)).toHaveLength(0)

    lock.release()

    await expectAppShellShows(app)
    expect(backend.requestsTo(LOG_IN)).toHaveLength(1)
  })

  // tests.md: web-auth-connect A39
  it('are all signed out by a logout', async () => {
    const { first, second } = await openTwoSignedInTabs('/', '/?q=bug#top')
    backend.always(LOG_OUT, answers.noContent())

    await pressLogOut(first)

    await expectLogInShows(second)
    await settle()
    expect(urlOf(second)).toBe('/login')
    expect(viewOf(second).sessionExpiredBanner()).not.toBeInTheDocument()
    expect(backend.requestsTo(LOG_OUT)).toHaveLength(1)
  })

  // tests.md: web-auth-connect A40
  it('are signed in by a log in and open their own pages', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const first = await openSignedOut(backend, '/login', { tabs: openTab() })
    const second = await openSignedOut(
      backend,
      withRedirect('/login', '/boards/1'),
      { tabs: openTab() },
    )
    backend.next(LOG_IN, answers.loggedIn('access-9'))
    backend.next(BOARDS, answers.json([]))

    await submitLogIn(first)

    await expectAppShellShows(first)
    expect(urlOf(first)).toBe('/')
    await waitFor(() => expect(urlOf(second)).toBe('/boards/1'))
    await probe()
    await settle()
    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer access-9'])
    expect(backend.requestsTo(LOG_IN)).toHaveLength(1)
    expect(backend.requestsTo(REFRESH)).toHaveLength(0)
  })

  // tests.md: web-auth-connect A41
  it('switch to another user who logs in elsewhere', async () => {
    const { app, rawTab } = await openSignedInWithRawTab('/?q=bug#top')
    backend.next(LABELS, answers.json(["Ann's label"]))
    backend.next(BOARDS, answers.json([]))
    await loadQuery(app, '/labels')

    rawTab.post({ type: 'signedIn', accessToken: 'bob-1', user: bobUser })

    expect(await viewOf(app).findByText('bob@example.com')).toBeInTheDocument()
    await waitFor(() => expect(urlOf(app)).toBe('/'))
    expect(cachedQuery(app, '/labels')).toBeUndefined()
    await probe()
    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer bob-1'])
  })

  // tests.md: web-auth-connect A53
  it('stay where they are when the same user logs in elsewhere', async () => {
    const { app, rawTab } = await openSignedInWithRawTab('/?q=bug#top')
    backend.next(LABELS, answers.json(["Ann's label"]))
    backend.next(BOARDS, answers.json([]))
    await loadQuery(app, '/labels')

    rawTab.post({ type: 'signedIn', accessToken: 'access-5', user: annUser })
    await settle()
    await probe()

    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer access-5'])
    expect(urlOf(app)).toBe('/?q=bug#top')
    expect(cachedQuery(app, '/labels')).toEqual(["Ann's label"])
  })

  // tests.md: web-auth-connect A67
  it('treat a log in elsewhere as another user while theirs is unknown', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    backend.next(REFRESH, answers.tokens('access-1'))
    backend.next(CURRENT_USER, answers.problem(500))
    const app = renderAppAt('/?q=bug#top', { tabs: openTab() })
    await expectAppShellShows(app)
    await backend.arrived(CURRENT_USER)
    await settle()
    backend.next(LABELS, answers.json(['A label']))
    await loadQuery(app, '/labels')

    rawTab.post({ type: 'signedIn', accessToken: 'access-5', user: annUser })

    expect(await viewOf(app).findByText('ann@example.com')).toBeInTheDocument()
    await waitFor(() => expect(urlOf(app)).toBe('/'))
    expect(cachedQuery(app, '/labels')).toBeUndefined()
  })

  // tests.md: web-auth-connect A56
  it('all show the banner when the session expires', async () => {
    const { first } = await openTwoSignedInTabs('/?q=bug#top', '/')
    backend.always(BOARDS, answers.unauthenticated())
    backend.next(REFRESH, answers.rejectedRefresh())

    await rejectionOf(probe())

    await expectLogInShows(first)
    expectExpiredBanner(first)
    expect(redirectOf(first)).toBe('/?q=bug#top')
    await settle()
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
  })

  // tests.md: web-auth-connect A68
  it.each([
    { state: 'not known', endedFirst: false },
    { state: 'signed out', endedFirst: true },
  ])(
    'stay on an unknown URL after a log in elsewhere while the session is $state',
    async ({ endedFirst }) => {
      const { openTab } = createInMemoryAuthTabs()
      const rawTab = openTab()
      backend.always(REFRESH, answers.rejectedRefresh())
      const app = renderAppAt('/does-not-exist', { tabs: openTab() })
      await settle()
      if (endedFirst) {
        rawTab.post({ type: 'ended', reason: 'loggedOut' })
        await settle()
      }

      rawTab.post({ type: 'signedIn', accessToken: 'access-5', user: annUser })
      await settle()

      expect(urlOf(app)).toBe('/does-not-exist')
      expect(viewOf(app).navigation()).not.toBeInTheDocument()
      expect(viewOf(app).anyForm()).not.toBeInTheDocument()
    },
  )

  // tests.md: web-auth-connect A69
  it('keep an open log in form when another tab finds the session expired', async () => {
    const { openTab } = createInMemoryAuthTabs()
    backend.next(REFRESH, answers.problem(503), answers.problem(503))
    const first = renderAppAt(withRedirect('/login', '/boards/1'), {
      tabs: openTab(),
    })
    await expectLogInShows(first)
    const second = renderAppAt('/', { tabs: openTab() })
    await expectAppShellShows(second)
    await fillLogIn(first, {
      email: 'ann@example.com',
      password: 'Typed 12345',
    })
    backend.next(REFRESH, answers.rejectedRefresh())
    backend.next(LOG_IN, answers.loggedIn('access-9'))

    await rejectionOf(probe())
    await expectLogInShows(second)
    expectExpiredBanner(second)
    await settle()

    expect(viewOf(first).getByLabelText('Email')).toHaveValue('ann@example.com')
    expect(viewOf(first).getByLabelText('Password')).toHaveValue('Typed 12345')
    expect(redirectOf(first)).toBe('/boards/1')
    expect(viewOf(first).sessionExpiredBanner()).not.toBeInTheDocument()

    await pressLogIn(first)

    await waitFor(() => expect(urlOf(first)).toBe('/boards/1'))
  })

  // tests.md: web-auth-connect A70
  it('leave an unknown URL when a signed-in user logs out elsewhere', async () => {
    const { first, second } = await openTwoSignedInTabs()
    backend.always(LOG_OUT, answers.noContent())
    first.router.history.push('/does-not-exist')
    await waitFor(() =>
      expect(viewOf(first).navigation()).not.toBeInTheDocument(),
    )

    await pressLogOut(second)

    await expectLogInShows(first)
    expect(urlOf(first)).toBe('/login')
    expect(viewOf(first).sessionExpiredBanner()).not.toBeInTheDocument()
  })
})

describe('log out', () => {
  // tests.md: web-auth-connect A32
  it.each<{ name: string; answer: Answer }>([
    { name: '200', answer: answers.tokens('access-2') },
    { name: '503', answer: answers.problem(503) },
    { name: 'a rejection', answer: answers.rejectedRefresh() },
  ])('wins over a running refresh that answers $name', async ({ answer }) => {
    const app = await openSignedIn(backend)
    const heldRefresh = heldAnswer()
    backend.always(BOARDS, answers.unauthenticated())
    backend.next(REFRESH, heldRefresh.answer)
    backend.next(LOG_OUT, answers.noContent())
    const call = track(probe())
    await backend.arrived(REFRESH)

    await pressLogOut(app)
    await expectLogInShows(app)
    await settle()
    expect(backend.requestsTo(LOG_OUT)).toHaveLength(0)
    heldRefresh.release(answer)
    await backend.arrived(LOG_OUT)
    await call.error()
    await settle()

    const [refreshRequest] = backend.requestsTo(REFRESH)
    const [logOutRequest] = backend.requestsTo(LOG_OUT)
    expect(logOutRequest!.startedAt).toBeGreaterThan(refreshRequest!.endedAt!)
    await expectLogInShows(app)
    expect(viewOf(app).sessionExpiredBanner()).not.toBeInTheDocument()
    expect(backend.requestsTo(BOARDS)).toHaveLength(1)
  })

  // tests.md: web-auth-connect A34
  it('ends the session at once and tells the backend', async () => {
    const app = await openSignedIn(backend, '/?q=bug#top')
    const heldLogOut = heldAnswer()
    backend.next(LOG_OUT, heldLogOut.answer)

    // why: userEvent waits after the click, so log in could already be open.
    act(() => viewOf(app).getByRole('button', { name: 'Log out' }).click())

    expect(viewOf(app).navigation()).not.toBeInTheDocument()
    expect(viewOf(app).queryByRole('dialog')).not.toBeInTheDocument()
    await expectLogInShows(app)
    expect(urlOf(app)).toBe('/login')
    expect(viewOf(app).sessionExpiredBanner()).not.toBeInTheDocument()
    await backend.arrived(LOG_OUT)
    await settle()
    const sent = backend.requestsTo(LOG_OUT)
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ body: COOKIE_TRANSPORT, endedAt: null })

    heldLogOut.release(answers.noContent())
    await settle()
  })

  // tests.md: web-auth-connect A35
  it.each<{ name: string; answer: Answer }>([
    { name: 'a network error', answer: answers.networkError() },
    { name: '500', answer: answers.problem(500) },
  ])('hides that the request failed with $name', async ({ answer }) => {
    const onUnhandledRejection = vi.fn()
    process.on('unhandledRejection', onUnhandledRejection)
    const app = await openSignedIn(backend)
    backend.always(LOG_OUT, answer)

    await pressLogOut(app)
    await backend.arrived(LOG_OUT)
    await settle()
    process.off('unhandledRejection', onUnhandledRejection)

    await expectLogInShows(app)
    expectNoBanner(app)
    expect(backend.requestsTo(LOG_OUT)).toHaveLength(1)
    expect(localStorage).toHaveLength(0)
    expect(onUnhandledRejection).not.toHaveBeenCalled()
  })

  // tests.md: web-auth-connect A36
  it('is undone by a reload when the request failed', async () => {
    const app = await openSignedIn(backend)
    backend.next(LOG_OUT, answers.networkError())
    await pressLogOut(app)
    await backend.arrived(LOG_OUT)
    await settle()
    answerSignedInPageLoad(backend, { accessToken: 'access-2' })

    const reloaded = reload(app, '/')

    await expectAppShellShows(reloaded)
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
    await viewOf(reloaded).findByText('ann@example.com')
  })

  // tests.md: web-auth-connect A37
  it('leaves nothing of the last user for the next one', async () => {
    const app = await openSignedIn(backend)
    backend.next(BOARDS, answers.json(["Ann's board"]), answers.json([]))
    backend.next(LOG_OUT, answers.noContent())
    backend.next(LOG_IN, answers.loggedIn('bob-1', bob))
    await loadQuery(app, '/boards')

    await pressLogOut(app)
    await submitLogIn(app, { email: bob.email })

    expect(await viewOf(app).findByText('bob@example.com')).toBeInTheDocument()
    expect(viewOf(app).queryByText('ann@example.com')).not.toBeInTheDocument()
    expect(cachedQuery(app, '/boards')).toBeUndefined()
    await loadQuery(app, '/boards')
    expect(backend.tokensOf(BOARDS)).toEqual([
      'Bearer access-1',
      'Bearer bob-1',
    ])
  })

  // tests.md: web-auth-connect A38
  it('never lets a waiting request go out as the next user', async () => {
    const app = await openSignedIn(backend)
    const heldRefresh = heldAnswer()
    backend.always(BOARDS, answers.unauthenticated())
    backend.next(REFRESH, heldRefresh.answer)
    backend.next(LOG_OUT, answers.noContent())
    backend.next(LOG_IN, answers.loggedIn('bob-1', bob))
    const call = track(probe())
    await backend.arrived(REFRESH)

    await pressLogOut(app)
    await submitLogIn(app, { email: bob.email })
    heldRefresh.release(answers.tokens('access-2'))
    await viewOf(app).findByText('bob@example.com')

    expectDataError(await call.error(), { kind: 'unauthorized' })
    await settle()
    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer access-1'])
    expect(viewOf(app).getByText('bob@example.com')).toBeInTheDocument()
  })
})

describe('where the user lands', () => {
  // tests.md: web-auth-connect A42
  it('sends a signed-out user to log in with the full target', async () => {
    backend.next(REFRESH, answers.rejectedRefresh())

    const app = renderAppAt('/?q=bug#top')

    await expectLogInShows(app)
    expect(app.router.state.location.pathname).toBe('/login')
    expect(redirectOf(app)).toBe('/?q=bug#top')
  })

  // tests.md: web-auth-connect A43
  it('returns to the requested page and leaves no form in the history', async () => {
    backend.next(LOG_IN, answers.loggedIn('access-9'))
    const app = await openSignedOut(
      backend,
      withRedirect('/login', '/boards/1?q=bug#top'),
    )

    await submitLogIn(app)

    await waitFor(() => expect(urlOf(app)).toBe('/boards/1?q=bug#top'))
    expect(app.router.history.length).toBe(1)
  })

  // tests.md: web-auth-connect A44
  it('keeps the target when the user registers instead', async () => {
    backend.next(REGISTER, answers.registered('access-9'))
    const app = await openSignedOut(
      backend,
      withRedirect('/login', '/boards/1'),
    )

    await followLink(app, 'Create one')
    await waitFor(() => expect(viewOf(app).registerForm()).toBeInTheDocument())
    await submitRegister(app)

    await waitFor(() => expect(urlOf(app)).toBe('/boards/1'))
  })

  // tests.md: web-auth-connect A45
  it('opens the board list after an explicit logout', async () => {
    const app = await openSignedIn(backend, '/?q=bug#top')
    backend.next(LOG_OUT, answers.noContent())
    backend.next(LOG_IN, answers.loggedIn('access-9'))

    await pressLogOut(app)
    await submitLogIn(app)

    await expectAppShellShows(app)
    expect(urlOf(app)).toBe('/')
  })

  // tests.md: web-auth-connect A46
  it.each([
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/\t/evil.example',
    '/.//evil.example',
    '//app.invalid/boards',
    'javascript:alert(1)',
    'boards/1',
  ])('ignores the redirect %j to another site', async (redirect) => {
    backend.next(LOG_IN, answers.loggedIn('access-9'))
    const app = await openSignedOut(backend, withRedirect('/login', redirect))

    await submitLogIn(app)

    await expectAppShellShows(app)
    expect(urlOf(app)).toBe('/')
  })

  // tests.md: web-auth-connect A47
  it.each(['/login', '/login/', '/login?redirect=/login', '/register'])(
    'ignores the redirect %j to an auth page',
    async (redirect) => {
      backend.next(LOG_IN, answers.loggedIn('access-9'))
      const app = await openSignedOut(backend, withRedirect('/login', redirect))

      await submitLogIn(app)

      await expectAppShellShows(app)
      expect(urlOf(app)).toBe('/')
    },
  )

  // tests.md: web-auth-connect A48
  it('never shows the log in form to a signed-in user', async () => {
    answerSignedInPageLoad(backend)
    let formAppeared = false
    const observer = new MutationObserver(() => {
      formAppeared ||= document.querySelector('form') !== null
    })
    observer.observe(document.body, { childList: true, subtree: true })

    const app = renderAppAt('/login')

    await expectAppShellShows(app)
    await viewOf(app).findByText('ann@example.com')
    expect(urlOf(app)).toBe('/')
    expect(formAppeared).toBe(false)

    await app.router.navigate({ href: '/login' })
    await settle()

    observer.disconnect()
    await expectAppShellShows(app)
    expect(urlOf(app)).toBe('/')
    expect(formAppeared).toBe(false)
  })

  // tests.md: web-auth-connect A49
  it('sends a signed-in user from register to the redirect', async () => {
    answerSignedInPageLoad(backend)

    const app = renderAppAt(withRedirect('/register', '/boards/1'))

    await waitFor(() => expect(urlOf(app)).toBe('/boards/1'))
    await settle()
    expect(viewOf(app).anyForm()).not.toBeInTheDocument()

    await app.router.navigate({ href: withRedirect('/register', '/boards/2') })
    await settle()

    expect(urlOf(app)).toBe('/boards/2')
    expect(viewOf(app).anyForm()).not.toBeInTheDocument()
  })

  // tests.md: web-auth-connect A55
  it('leaves an unknown URL blank for a signed-out user', async () => {
    backend.always(REFRESH, answers.rejectedRefresh())

    const app = renderAppAt('/does-not-exist')
    await settle()

    expect(urlOf(app)).toBe('/does-not-exist')
    expect(viewOf(app).navigation()).not.toBeInTheDocument()
    expect(viewOf(app).anyForm()).not.toBeInTheDocument()
  })
})

describe('the session expired banner', () => {
  // tests.md: web-auth-connect A50
  it('is gone after a visit to register', async () => {
    const { app } = await openExpired()
    expectExpiredBanner(app)

    await followLink(app, 'Create one')
    await waitFor(() => expect(viewOf(app).registerForm()).toBeInTheDocument())
    await followLink(app, 'Log in')

    await expectLogInShows(app)
    expect(viewOf(app).sessionExpiredBanner()).not.toBeInTheDocument()
  })

  // tests.md: web-auth-connect A51
  it('is gone after a reload, and the redirect stays', async () => {
    const { app } = await openExpired()
    expectExpiredBanner(app)
    backend.next(REFRESH, answers.rejectedRefresh())

    const reloaded = reload(app)

    await expectLogInShows(reloaded)
    expect(viewOf(reloaded).sessionExpiredBanner()).not.toBeInTheDocument()
    expect(redirectOf(reloaded)).toBe('/?q=bug#top')
  })
})
