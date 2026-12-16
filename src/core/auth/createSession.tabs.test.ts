import { afterEach, describe, expect, it, vi } from 'vitest'
import { expectDataError } from '@/core/api/testing/dataErrorAssertions'
import type { AuthTabs } from './authTabs'
import type { Session } from './createSession'
import {
  advanceTime,
  ann,
  answers,
  BOARDS,
  bob,
  carol,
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
} from './testing/authHandlers'
import {
  createInMemoryAuthTabs,
  holdLock,
  recordMessages,
} from './testing/createInMemoryAuthTabs'
import {
  openSession,
  probe,
  sessionWithoutToken,
  sessionWithoutUser,
  signedInSession,
  signedInStateOf,
  signedOutSession,
  track,
} from './testing/sessionTestUtils'

const backend = setupFakeBackend()

afterEach(() => {
  vi.useRealTimers()
})

const credentials = { email: 'ann@example.com', password: 'Correct horse 7' }
const annUser = { id: ann.id, email: ann.email }
const bobUser = { id: bob.id, email: bob.email }

async function expiredSession(tabs: AuthTabs, rawTab: AuthTabs) {
  const session = await signedInSession(backend, { tabs })
  rawTab.post({ type: 'ended', reason: 'expired' })
  await settle()
  return session
}

function rawTabWith(open: (tabs: AuthTabs, rawTab: AuthTabs) => unknown) {
  const { openTab } = createInMemoryAuthTabs()
  const rawTab = openTab()
  return { rawTab, opened: open(openTab(), rawTab) as Promise<Session> }
}

describe('a tab that waits for another tab', () => {
  async function waitingForRawTab() {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const session = await signedInSession(backend, { tabs: openTab() })
    const lock = await holdLock(rawTab)
    stopClock()
    backend.always(BOARDS, answers.onlyFor(['access-2']))
    const call = track(probe(session))
    await settle()
    lock.release()
    await settle()
    return { rawTab, call }
  }

  // tests.md: web-auth-connect C34
  it('uses a token that arrives 999 ms after the lock', async () => {
    const { rawTab, call } = await waitingForRawTab()

    await advanceTime(999)
    rawTab.post({ type: 'refreshed', accessToken: 'access-2', user: null })
    await settle()

    expect(call.isSettled()).toBe(true)
    expect((await call.value()).status).toBe(200)
    expect(backend.requestsTo(REFRESH)).toHaveLength(0)
    expect(backend.tokensOf(BOARDS)).toEqual([
      'Bearer access-1',
      'Bearer access-2',
    ])
  })

  // tests.md: web-auth-connect C34
  it('refreshes itself after 1,000 ms without a message', async () => {
    await waitingForRawTab()
    backend.next(REFRESH, answers.tokens('access-2'))

    await advanceTime(999)
    expect(backend.requestsTo(REFRESH)).toHaveLength(0)

    await advanceTime(1)

    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
  })

  // tests.md: web-auth-connect C35
  it("refreshes after another tab's failed log in", async () => {
    const { openTab } = createInMemoryAuthTabs()
    const tabA = await signedInSession(backend, { tabs: openTab() })
    const tabB = openSession(openTab())
    const heldLogIn = heldAnswer()
    backend.next(LOG_IN, heldLogIn.answer)
    backend.next(REFRESH, answers.tokens('access-2'))
    backend.always(BOARDS, answers.onlyFor(['access-2']))
    const logIn = track(tabB.logIn(credentials))
    await backend.arrived(LOG_IN)
    const call = track(probe(tabA))
    await backend.arrived(BOARDS)
    await settle()

    heldLogIn.release(answers.problem(401, 'INVALID_CREDENTIALS'))
    await logIn.error()
    const response = await call.value()

    expect(response.status).toBe(200)
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
    const [logInRequest] = backend.requestsTo(LOG_IN)
    const [refreshRequest] = backend.requestsTo(REFRESH)
    expect(refreshRequest!.startedAt).toBeGreaterThan(logInRequest!.endedAt!)
    expect(tabA.getState()).toMatchObject({ status: 'signedIn' })
  })

  // tests.md: web-auth-connect C36
  it("doesn't reuse an old failure", async () => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const session = await signedInSession(backend, { tabs: openTab() })
    rawTab.post({ type: 'refreshFailed', kind: 'server', status: 503 })
    await settle()
    const lock = await holdLock(rawTab)
    backend.next(REFRESH, answers.tokens('access-2'))
    backend.always(BOARDS, answers.onlyFor(['access-2']))
    const call = track(probe(session))
    await backend.arrived(BOARDS)
    await settle()

    lock.release()
    const response = await call.value()

    expect(response.status).toBe(200)
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
  })

  async function tabsWaitingForOneRefresh(count: number) {
    const { openTab } = createInMemoryAuthTabs()
    const sessions: Session[] = []
    for (let i = 0; i < count; i++)
      sessions.push(await signedInSession(backend, { tabs: openTab() }))
    const heldRefresh = heldAnswer()
    backend.next(REFRESH, heldRefresh.answer)
    backend.always(BOARDS, answers.unauthenticated())
    const calls = []
    for (const [index, session] of sessions.entries()) {
      calls.push(track(probe(session)))
      await backend.arrived(BOARDS, index + 1)
      await settle()
    }
    return { sessions, heldRefresh, calls }
  }

  // tests.md: web-auth-connect C37
  it.each<{ name: string; answer: Answer; kind: 'server' | 'network' }>([
    { name: '503', answer: answers.problem(503), kind: 'server' },
    {
      name: 'a network error',
      answer: answers.networkError(),
      kind: 'network',
    },
  ])('shares $name with every waiting tab', async ({ answer, kind }) => {
    const { heldRefresh, calls } = await tabsWaitingForOneRefresh(3)

    heldRefresh.release(answer)
    const errors = await Promise.all(calls.map((call) => call.error()))
    await settle()

    for (const error of errors)
      expectDataError(error, {
        kind,
        status: kind === 'server' ? 503 : undefined,
      })
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
  })

  // tests.md: web-auth-connect C38
  it("doesn't refresh after a rejection", async () => {
    const { sessions, heldRefresh, calls } = await tabsWaitingForOneRefresh(2)

    heldRefresh.release(answers.rejectedRefresh())
    const responses = await Promise.all(calls.map((call) => call.value()))
    await settle()

    expect(responses.map(({ status }) => status)).toEqual([401, 401])
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
    const expired = { status: 'signedOut', reason: 'expired' }
    expect(sessions.map((session) => session.getState())).toEqual([
      expired,
      expired,
    ])
  })

  // tests.md: web-auth-connect C39
  it('shares a rejection while loading without an expired state', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const tabA = openSession(openTab())
    const tabB = openSession(openTab())
    const heldRefresh = heldAnswer()
    backend.next(REFRESH, heldRefresh.answer)
    const restored = Promise.all([tabA.ensureSession(), tabB.ensureSession()])
    await backend.arrived(REFRESH)
    await settle()

    heldRefresh.release(answers.rejectedRefresh())
    const states = await restored

    const signedOut = { status: 'signedOut', reason: 'none' }
    expect(states).toEqual([signedOut, signedOut])
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
  })
})

describe('logging out', () => {
  // tests.md: web-auth-connect C40
  it.each<{ name: string; answer: Answer }>([
    { name: 'succeeds', answer: answers.tokens('access-2') },
    { name: 'is rejected', answer: answers.rejectedRefresh() },
  ])(
    'posts nothing for a running refresh that $name afterwards',
    async ({ answer }) => {
      const { openTab } = createInMemoryAuthTabs()
      const session = await signedInSession(backend, { tabs: openTab() })
      const messages = recordMessages(openTab())
      const heldRefresh = heldAnswer()
      backend.next(BOARDS, answers.unauthenticated())
      backend.next(REFRESH, heldRefresh.answer)
      backend.next(LOG_OUT, answers.noContent())
      const call = track(probe(session))
      await backend.arrived(REFRESH)
      session.logOut()

      heldRefresh.release(answer)
      await call.value()
      await backend.arrived(LOG_OUT)
      await settle()

      expect(messages).toEqual([{ type: 'ended', reason: 'loggedOut' }])
    },
  )

  async function logOutWhileRawTabHoldsTheLock() {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const session = await signedInSession(backend, { tabs: openTab() })
    const lock = await holdLock(rawTab)
    session.logOut()
    await settle()
    return { rawTab, session, lock }
  }

  // tests.md: web-auth-connect C75
  it('sends no logout request after a newer log in', async () => {
    backend.always(BOARDS, answers.json([]))
    const { rawTab, session, lock } = await logOutWhileRawTabHoldsTheLock()

    rawTab.post({ type: 'signedIn', accessToken: 'access-7', user: annUser })
    lock.release()
    await settle()

    expect(backend.requestsTo(LOG_OUT)).toHaveLength(0)
    expect(session.getState()).toMatchObject({
      status: 'signedIn',
      hasToken: true,
      email: 'ann@example.com',
    })
    await probe(session)
    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer access-7'])
  })

  // tests.md: web-auth-connect C75
  it('sends the logout request once the lock is free', async () => {
    backend.always(LOG_OUT, answers.noContent())
    const { lock } = await logOutWhileRawTabHoldsTheLock()
    expect(backend.requestsTo(LOG_OUT)).toHaveLength(0)

    lock.release()
    await backend.arrived(LOG_OUT)
    await settle()

    expect(backend.requestsTo(LOG_OUT)).toHaveLength(1)
  })
})

describe('auth requests of two tabs', () => {
  // tests.md: web-auth-connect C42
  it('run one after another in the order they were started', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const tabA = await signedInSession(backend, { tabs: openTab() })
    const tabB = await signedInSession(backend, { tabs: openTab() })
    backend.always(BOARDS, answers.unauthenticated())
    const heldRefresh = heldAnswer()
    backend.next(REFRESH, heldRefresh.answer)
    backend.next(LOG_OUT, answers.after(30, answers.noContent()))
    backend.next(
      REGISTER,
      answers.after(30, answers.registered('carol-1', carol)),
    )
    backend.next(LOG_IN, answers.after(30, answers.loggedIn('bob-1', bob)))
    const call = track(probe(tabA))
    await backend.arrived(REFRESH)

    tabB.logOut()
    const registered = tabB.register({ ...credentials, email: carol.email })
    const loggedIn = tabA.logIn({ ...credentials, email: bob.email })
    await settle()
    heldRefresh.release(answers.tokens('access-2'))
    await Promise.all([registered, loggedIn])
    await call.value()
    await settle()

    const authRequests = backend
      .requests()
      .filter(({ path }) => path.startsWith('/auth/'))
    expect(authRequests.map(({ path }) => path)).toEqual([
      '/auth/refresh',
      '/auth/logout',
      '/auth/register',
      '/auth/login',
    ])
    for (const [index, request] of authRequests.slice(1).entries())
      expect(request.startedAt).toBeGreaterThan(authRequests[index]!.endedAt!)
    for (const tab of [tabA, tabB])
      expect(tab.getState()).toMatchObject({
        status: 'signedIn',
        email: 'bob@example.com',
      })
  })
})

describe('a signedIn message', () => {
  // tests.md: web-auth-connect C44
  it.each<{
    state: string
    open: (tabs: AuthTabs, rawTab: AuthTabs) => Session | Promise<Session>
    user: { id: string; email: string }
    keepsSession: boolean
  }>([
    {
      state: 'unknown',
      open: (tabs) => openSession(tabs),
      user: annUser,
      keepsSession: false,
    },
    {
      state: 'expired',
      open: expiredSession,
      user: annUser,
      keepsSession: false,
    },
    {
      state: 'signed in as the same user',
      open: (tabs) => signedInSession(backend, { tabs }),
      user: annUser,
      keepsSession: true,
    },
    {
      state: 'signed in as another user',
      open: (tabs) => signedInSession(backend, { tabs }),
      user: bobUser,
      keepsSession: false,
    },
    {
      state: 'signed in with an unknown user',
      open: (tabs) => sessionWithoutUser(backend, tabs),
      user: annUser,
      keepsSession: false,
    },
  ])('signs in a tab that is $state', async ({ open, user, keepsSession }) => {
    const { rawTab, opened } = rawTabWith(open)
    const session = await opened
    const before = session.getState()
    backend.next(BOARDS, answers.json([]))

    rawTab.post({ type: 'signedIn', accessToken: 'access-7', user })
    await settle()

    const state = signedInStateOf(session)
    expect(state).toMatchObject({ hasToken: true, email: user.email })
    const previousId = before.status === 'signedIn' ? before.sessionId : null
    expect(state.sessionId === previousId).toBe(keepsSession)
    await probe(session)
    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer access-7'])
  })
})

describe('a refreshed message', () => {
  const refreshed = { type: 'refreshed', accessToken: 'access-7' } as const

  // tests.md: web-auth-connect C45
  it('signs in a tab that is unknown', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const session = openSession(openTab())
    backend.always(CURRENT_USER, answers.json(ann))

    rawTab.post({ ...refreshed, user: null })
    await settle()

    expect(session.getState()).toMatchObject({
      status: 'signedIn',
      hasToken: true,
    })
  })

  // tests.md: web-auth-connect C45
  it('leaves a signed-out tab signed out', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const session = await signedOutSession(backend, openTab())
    backend.next(BOARDS, answers.unauthenticated())

    rawTab.post({ ...refreshed, user: null })
    await settle()

    expect(session.getState()).toEqual({ status: 'signedOut', reason: 'none' })
    await probe(session)
    expect(backend.tokensOf(BOARDS)).toEqual([null])
  })

  // tests.md: web-auth-connect C45
  it('replaces the token of a signed-in tab and keeps its user', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const session = await signedInSession(backend, { tabs: openTab() })
    const { sessionId } = signedInStateOf(session)
    backend.next(BOARDS, answers.json([]))

    rawTab.post({ ...refreshed, user: null })
    await settle()

    expect(session.getState()).toEqual({
      status: 'signedIn',
      sessionId,
      hasToken: true,
      email: 'ann@example.com',
    })
    await probe(session)
    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer access-7'])
  })

  // tests.md: web-auth-connect C45
  it('gives a tab without a token its token', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const session = await sessionWithoutToken(backend, openTab())
    backend.always(CURRENT_USER, answers.json(ann))

    rawTab.post({ ...refreshed, user: null })
    await settle()

    expect(signedInStateOf(session).hasToken).toBe(true)
  })

  // tests.md: web-auth-connect C45
  it('starts a new session for another user', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const session = await signedInSession(backend, { tabs: openTab() })
    const { sessionId } = signedInStateOf(session)

    rawTab.post({ ...refreshed, user: bobUser })
    await settle()

    const state = signedInStateOf(session)
    expect(state.sessionId).not.toBe(sessionId)
    expect(state.email).toBe('bob@example.com')
  })

  // tests.md: web-auth-connect C45
  it('takes over the user of a tab that does not know it, in the same session', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const session = await sessionWithoutUser(backend, openTab())
    const { sessionId } = signedInStateOf(session)

    rawTab.post({ ...refreshed, user: annUser })
    await settle()

    expect(signedInStateOf(session)).toMatchObject({
      sessionId,
      email: 'ann@example.com',
    })
    expect(backend.requestsTo(CURRENT_USER)).toHaveLength(0)
  })

  // tests.md: web-auth-connect C66
  it('loads an email that could not be loaded before', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const session = await sessionWithoutUser(backend, openTab())
    const { sessionId } = signedInStateOf(session)
    backend.always(CURRENT_USER, answers.json(ann))

    rawTab.post({ ...refreshed, user: null })
    await settle()

    expect(backend.tokensOf(CURRENT_USER)).toEqual(['Bearer access-7'])
    expect(signedInStateOf(session)).toMatchObject({
      sessionId,
      email: 'ann@example.com',
    })
    expect(backend.requestsTo(REFRESH)).toHaveLength(0)
  })
})

describe('refreshFailed and ended messages', () => {
  const none = { status: 'signedOut', reason: 'none' }
  const expired = { status: 'signedOut', reason: 'expired' }

  // tests.md: web-auth-connect C46
  it.each<{
    state: string
    open: (tabs: AuthTabs, rawTab: AuthTabs) => Session | Promise<Session>
    reason: 'loggedOut' | 'expired'
    expected: object
  }>([
    {
      state: 'unknown',
      open: (tabs) => openSession(tabs),
      reason: 'loggedOut',
      expected: none,
    },
    {
      state: 'unknown',
      open: (tabs) => openSession(tabs),
      reason: 'expired',
      expected: none,
    },
    {
      state: 'signed in',
      open: (tabs) => signedInSession(backend, { tabs }),
      reason: 'loggedOut',
      expected: none,
    },
    {
      state: 'signed in',
      open: (tabs) => signedInSession(backend, { tabs }),
      reason: 'expired',
      expected: expired,
    },
    {
      state: 'expired',
      open: expiredSession,
      reason: 'loggedOut',
      expected: expired,
    },
    {
      state: 'expired',
      open: expiredSession,
      reason: 'expired',
      expected: expired,
    },
  ])(
    'only $reason changes a tab that is $state',
    async ({ open, reason, expected }) => {
      const { rawTab, opened } = rawTabWith(open)
      const session = await opened
      const before = session.getState()

      rawTab.post({ type: 'refreshFailed', kind: 'server', status: 503 })
      await settle()
      expect(session.getState()).toBe(before)

      rawTab.post({ type: 'ended', reason })
      await settle()

      expect(session.getState()).toEqual(expected)
    },
  )
})
