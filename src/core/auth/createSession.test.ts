import { describe, expect, it, vi } from 'vitest'
import { expectDataError } from '@/core/api/testing/dataErrorAssertions'
import {
  ann,
  anAuthTokensDto,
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
  type Answer,
} from './testing/authHandlers'
import {
  createInMemoryAuthTabs,
  recordMessages,
} from './testing/createInMemoryAuthTabs'
import {
  openSession,
  probe,
  sessionWithoutToken,
  signedInSession,
  signedInStateOf,
  signedOutSession,
  track,
} from './testing/sessionTestUtils'

const backend = setupFakeBackend()

const credentials = { email: 'ann@example.com', password: 'Correct horse 7' }

describe('ensureSession', () => {
  // tests.md: web-auth-connect C22
  it.each<{ name: string; answer: Answer; status: string }>([
    { name: '200', answer: answers.tokens('access-1'), status: 'signedIn' },
    { name: '503', answer: answers.problem(503), status: 'signedIn' },
    {
      name: 'a rejection',
      answer: answers.rejectedRefresh(),
      status: 'signedOut',
    },
  ])(
    'sends one refresh for all callers when it answers $name',
    async ({ answer, status }) => {
      backend.next(REFRESH, answer)
      backend.always(CURRENT_USER, answers.json(ann))
      const session = openSession()

      const both = await Promise.all([
        session.ensureSession(),
        session.ensureSession(),
      ])
      await settle()
      const later = await session.ensureSession()

      expect(both.map((state) => state.status)).toEqual([status, status])
      expect(later.status).toBe(status)
      expect(later).toBe(session.getState())
      expect(backend.requestsTo(REFRESH)).toHaveLength(1)
    },
  )

  // tests.md: web-auth-connect C22
  it('does not sign the user back in after a logout', async () => {
    const session = await signedInSession(backend)
    backend.next(LOG_OUT, answers.noContent())
    session.logOut()

    const state = await session.ensureSession()
    await settle()

    expect(state).toEqual({ status: 'signedOut', reason: 'none' })
    expect(backend.requestsTo(REFRESH)).toHaveLength(0)
  })

  // tests.md: web-auth-connect C23
  it('signs the user out after the exact rejection', async () => {
    backend.next(REFRESH, answers.problem(401, 'INVALID_REFRESH_TOKEN'))
    const session = openSession()

    const state = await session.ensureSession()

    expect(state).toEqual({ status: 'signedOut', reason: 'none' })
  })

  // tests.md: web-auth-connect C23
  it.each<{ name: string; answer: Answer }>([
    {
      name: '401 UNAUTHENTICATED',
      answer: answers.problem(401, 'UNAUTHENTICATED'),
    },
    {
      name: '401 invalid_refresh_token',
      answer: answers.problem(401, 'invalid_refresh_token'),
    },
    {
      name: '403 INVALID_REFRESH_TOKEN',
      answer: answers.problem(403, 'INVALID_REFRESH_TOKEN'),
    },
    { name: '400', answer: answers.problem(400, 'VALIDATION_FAILED') },
    { name: '429', answer: answers.problem(429, 'RATE_LIMITED') },
    { name: '500', answer: answers.problem(500) },
    { name: 'a network error', answer: answers.networkError() },
    {
      name: '200 without accessToken',
      answer: answers.json({
        accessTokenExpiresAt: anAuthTokensDto().accessTokenExpiresAt,
      }),
    },
  ])('keeps the user signed in after $name', async ({ answer }) => {
    backend.next(REFRESH, answer)
    const session = openSession()

    const state = await session.ensureSession()

    expect(state).toEqual({
      status: 'signedIn',
      sessionId: expect.any(Number) as number,
      hasToken: false,
      email: null,
    })
  })
})

describe('logIn and register', () => {
  const calls = [
    { call: 'logIn', endpoint: LOG_IN, success: answers.loggedIn('access-9') },
    {
      call: 'register',
      endpoint: REGISTER,
      success: answers.registered('access-9'),
    },
  ] as const
  const states = [
    { state: 'signed out', open: signedOutSession },
    { state: 'signed in without a token', open: sessionWithoutToken },
  ]

  // tests.md: web-auth-connect C41
  it.each(
    calls.flatMap((call) => states.map((state) => ({ ...call, ...state }))),
  )(
    'a failed $call changes nothing while $state, and the next one works',
    async ({ call, endpoint, success, open }) => {
      const { openTab } = createInMemoryAuthTabs()
      const session = await open(backend, openTab())
      const messages = recordMessages(openTab())
      const before = session.getState()
      backend.next(endpoint, answers.problem(429, 'RATE_LIMITED'), success)

      const error = await track(session[call](credentials)).error()
      await settle()

      expectDataError(error, { kind: 'tooManyRequests', status: 429 })
      expect(session.getState()).toBe(before)
      expect(messages).toEqual([])

      await session[call](credentials)

      expect(session.getState()).toMatchObject({
        status: 'signedIn',
        hasToken: true,
        email: 'ann@example.com',
      })
    },
  )
})

describe('logOut', () => {
  // tests.md: web-auth-connect C43
  it('does nothing the second time', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const session = await signedInSession(backend, { tabs: openTab() })
    const messages = recordMessages(openTab())
    backend.always(LOG_OUT, answers.noContent())

    session.logOut()
    const stateAfterFirst = session.getState()
    session.logOut()
    await backend.arrived(LOG_OUT)
    await settle()

    expect(stateAfterFirst).toEqual({ status: 'signedOut', reason: 'none' })
    expect(session.getState()).toEqual({ status: 'signedOut', reason: 'none' })
    expect(backend.requestsTo(LOG_OUT)).toHaveLength(1)
    expect(messages).toEqual([{ type: 'ended', reason: 'loggedOut' }])
  })
})

describe('state', () => {
  // tests.md: web-auth-connect C47
  it('is stable between changes, tells listeners and holds no token', async () => {
    backend.next(LOG_IN, answers.loggedIn('access-9'))
    backend.next(LOG_OUT, answers.noContent())
    backend.always(BOARDS, answers.json([]))
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const session = openSession(openTab())
    const first = vi.fn()
    const second = vi.fn()
    session.subscribe(first)
    const unsubscribeSecond = session.subscribe(second)
    const initial = session.getState()
    expect(session.getState()).toBe(initial)

    await session.logIn(credentials)
    const signedIn = session.getState()

    expect(signedIn).not.toBe(initial)
    expect(session.getState()).toBe(signedIn)
    expect(JSON.stringify(signedIn)).not.toContain('access-9')
    expect(first).toHaveBeenCalledTimes(1)
    expect(second).toHaveBeenCalledTimes(1)

    rawTab.post({ type: 'refreshed', accessToken: 'access-10', user: null })
    await settle()
    await probe(session)
    expect(session.getState()).toBe(signedIn)
    rawTab.post({
      type: 'signedIn',
      accessToken: 'access-11',
      user: { id: ann.id, email: ann.email },
    })
    await settle()
    await probe(session)
    expect(session.getState()).toBe(signedIn)
    expect(backend.tokensOf(BOARDS)).toEqual([
      'Bearer access-10',
      'Bearer access-11',
    ])
    expect(first).toHaveBeenCalledTimes(1)
    expect(second).toHaveBeenCalledTimes(1)

    unsubscribeSecond()
    session.logOut()
    const signedOut = session.getState()

    expect(signedOut).not.toBe(signedIn)
    expect(session.getState()).toBe(signedOut)
    expect(first).toHaveBeenCalledTimes(2)
    expect(second).toHaveBeenCalledTimes(1)
    await backend.arrived(LOG_OUT)
  })

  // tests.md: web-auth-connect C48
  it('ignores other tabs after dispose', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const session = await signedInSession(backend, { tabs: openTab() })
    const listener = vi.fn()
    session.subscribe(listener)
    const before = session.getState()
    session.dispose()

    rawTab.post({ type: 'ended', reason: 'loggedOut' })
    await settle()

    expect(session.getState()).toBe(before)
    expect(listener).not.toHaveBeenCalled()
  })
})

describe('email', () => {
  // tests.md: web-auth-connect C49
  it('is requested once, even when the request needs a refresh itself', async () => {
    backend.next(
      REFRESH,
      answers.tokens('access-1'),
      answers.tokens('access-2'),
    )
    backend.always(
      CURRENT_USER,
      answers.onlyFor(['access-2'], answers.json(ann)),
    )
    const session = openSession()

    await session.ensureSession()
    await vi.waitFor(() =>
      expect(session.getState()).toMatchObject({ email: 'ann@example.com' }),
    )
    await settle()

    expect(backend.requestsTo(REFRESH)).toHaveLength(2)
    expect(backend.tokensOf(CURRENT_USER)).toEqual([
      'Bearer access-1',
      'Bearer access-2',
    ])
  })

  // tests.md: web-auth-connect C50
  it("drops a late email of the last user's session", async () => {
    const annsEmail = heldAnswer()
    backend.next(REFRESH, answers.tokens('access-1'))
    backend.next(CURRENT_USER, annsEmail.answer)
    backend.next(LOG_OUT, answers.noContent())
    backend.next(LOG_IN, answers.loggedIn('bob-1', bob))
    const session = openSession()
    await session.ensureSession()
    await backend.arrived(CURRENT_USER)
    session.logOut()
    await session.logIn({ ...credentials, email: bob.email })
    const { sessionId } = signedInStateOf(session)

    annsEmail.release(answers.json(ann))
    await settle()

    expect(signedInStateOf(session)).toMatchObject({
      email: 'bob@example.com',
      sessionId,
    })
  })
})

describe('forgetExpiry', () => {
  // tests.md: web-auth-connect C51
  it('clears the expiry of a signed-out session', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const session = await signedInSession(backend, { tabs: openTab() })
    rawTab.post({ type: 'ended', reason: 'expired' })
    await settle()
    expect(session.getState()).toEqual({
      status: 'signedOut',
      reason: 'expired',
    })

    session.forgetExpiry()

    expect(session.getState()).toEqual({ status: 'signedOut', reason: 'none' })
  })

  // tests.md: web-auth-connect C51
  it('leaves a signed-in session and its token alone', async () => {
    const session = await signedInSession(backend)
    backend.next(BOARDS, answers.json([]))
    const before = session.getState()

    session.forgetExpiry()

    expect(session.getState()).toBe(before)
    await probe(session)
    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer access-1'])

    backend.next(LOG_OUT, answers.noContent())
    session.logOut()
    const signedOut = session.getState()
    expect(signedOut).toEqual({ status: 'signedOut', reason: 'none' })

    session.forgetExpiry()

    expect(session.getState()).toBe(signedOut)
    await backend.arrived(LOG_OUT)
  })
})
