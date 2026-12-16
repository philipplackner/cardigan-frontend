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
  CURRENT_USER,
  heldAnswer,
  LOG_IN,
  LOG_OUT,
  REFRESH,
  settle,
  setupFakeBackend,
  stopClock,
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
  signedInSession,
  signedInStateOf,
  track,
} from './testing/sessionTestUtils'

const backend = setupFakeBackend()

afterEach(() => {
  vi.useRealTimers()
})

const credentials = { email: 'ann@example.com', password: 'Correct horse 7' }
const annUser = { id: ann.id, email: ann.email }
const bobUser = { id: bob.id, email: bob.email }

function openTwoTabs() {
  const { openTab } = createInMemoryAuthTabs()
  return { rawTab: openTab(), tabs: openTab() }
}

// why: between browser processes the lock can be free before the message arrives.
function withSlowMessages(tabs: AuthTabs, ms: number): AuthTabs {
  return {
    ...tabs,
    subscribe: (listener) =>
      tabs.subscribe((message) => {
        setTimeout(() => listener(message), ms)
      }),
  }
}

describe('a logout request that waits for the lock', () => {
  // adversary: web-auth-connect specs/web-session › Log out
  it('is not sent when the newer log in is announced just after the lock is free', async () => {
    const { rawTab, tabs } = openTwoTabs()
    const session = await signedInSession(backend, {
      tabs: withSlowMessages(tabs, 20),
    })
    backend.always(LOG_OUT, answers.noContent())
    const lock = await holdLock(rawTab)
    session.logOut()
    await settle()

    rawTab.post({ type: 'signedIn', accessToken: 'bob-1', user: bobUser })
    lock.release()
    await vi.waitFor(() =>
      expect(session.getState()).toMatchObject({ email: 'bob@example.com' }),
    )
    await settle()

    expect(backend.requestsTo(LOG_OUT)).toHaveLength(0)
  })

  // adversary: web-auth-connect specs/web-session › Log out
  it("is not sent when this tab's own log in has replaced the session", async () => {
    const session = await sessionWithoutToken(backend)
    const heldLogIn = heldAnswer()
    backend.next(LOG_IN, heldLogIn.answer)
    backend.always(LOG_OUT, answers.noContent())
    const logIn = session.logIn(credentials)
    await backend.arrived(LOG_IN)
    session.logOut()

    heldLogIn.release(answers.loggedIn('access-9'))
    await logIn
    await settle()

    expect(session.getState()).toMatchObject({ status: 'signedIn' })
    expect(backend.requestsTo(LOG_OUT)).toHaveLength(0)
  })
})

describe('a request that waits for the result of another tab', () => {
  async function waitingForResult(open: (tabs: AuthTabs) => Promise<Session>) {
    const { rawTab, tabs } = openTwoTabs()
    const session = await open(tabs)
    const lock = await holdLock(rawTab)
    backend.always(BOARDS, answers.unauthenticated())
    backend.always(LOG_OUT, answers.noContent())
    stopClock()
    const call = track(probe(session))
    await settle()
    return { rawTab, session, lock, call }
  }

  // adversary: web-auth-connect specs/web-session › Nothing of an ended session stays; design.md › fetchWithAuth 5
  it('fails as unauthorized when the session ends before a failed refresh is announced', async () => {
    const { rawTab, session, lock, call } = await waitingForResult((tabs) =>
      signedInSession(backend, { tabs }),
    )
    lock.release()
    await settle()
    session.logOut()

    rawTab.post({ type: 'refreshFailed', kind: 'server', status: 503 })
    await settle()

    expect((await call.value()).status).toBe(401)
  })

  // adversary: web-auth-connect design.md › Shared refresh 1
  it('is answered without a wait when the session ended before the lock was free', async () => {
    const { session, lock, call } = await waitingForResult((tabs) =>
      signedInSession(backend, { tabs }),
    )
    session.logOut()

    lock.release()
    await settle()

    expect(call.isSettled()).toBe(true)
    expect((await call.value()).status).toBe(401)
  })

  // adversary: web-auth-connect specs/web-session › Nothing of an ended session stays; design.md › Shared refresh 2
  it('sends no refresh when a session without a token ends during the wait', async () => {
    const { session, lock, call } = await waitingForResult((tabs) =>
      sessionWithoutToken(backend, tabs),
    )
    lock.release()
    await settle()
    session.logOut()

    await advanceTime(1000)

    expectDataError(await call.error(), { kind: 'unauthorized', status: 401 })
    expect(backend.requestsTo(REFRESH)).toHaveLength(0)
    expect(backend.requestsTo(BOARDS)).toHaveLength(0)
  })
})

describe('a tab that loads', () => {
  // adversary: web-auth-connect specs/web-session › Tabs share one refresh
  it('refreshes itself when the refreshing tab is gone', async () => {
    const { rawTab, tabs } = openTwoTabs()
    const lock = await holdLock(rawTab)
    const session = openSession(tabs)
    backend.next(REFRESH, answers.tokens('access-1'))
    backend.next(CURRENT_USER, answers.json(ann))
    stopClock()
    const restored = track(session.ensureSession())
    await settle()
    lock.release()
    await settle()

    await advanceTime(1000)

    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
    expect(await restored.value()).toMatchObject({
      status: 'signedIn',
      hasToken: true,
    })
  })
})

describe("another user's session that starts during a refresh", () => {
  // adversary: web-auth-connect specs/web-session › Nothing of an ended session stays; design.md › Shared refresh 5
  it.each([
    { name: 'succeeds', answer: answers.tokens('ann-2') },
    { name: 'is rejected', answer: answers.rejectedRefresh() },
  ])('is untouched when that refresh $name', async ({ answer }) => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const session = await signedInSession(backend, { tabs: openTab() })
    const heldRefresh = heldAnswer()
    backend.next(BOARDS, answers.unauthenticated(), answers.json([]))
    backend.next(REFRESH, heldRefresh.answer)
    const annsCall = track(probe(session))
    await backend.arrived(REFRESH)
    rawTab.post({ type: 'signedIn', accessToken: 'bob-1', user: bobUser })
    await settle()
    const bobsState = session.getState()
    const messages = recordMessages(openTab())

    heldRefresh.release(answer)
    expect((await annsCall.value()).status).toBe(401)
    await settle()

    expect(session.getState()).toBe(bobsState)
    expect(messages).toEqual([])
    await probe(session)
    expect(backend.tokensOf(BOARDS)).toEqual([
      'Bearer access-1',
      'Bearer bob-1',
    ])
  })
})

describe('cancelling', () => {
  // adversary: web-auth-connect specs/web-session › Cancelling and timeouts with a refresh
  it('rejects at once when the request was cancelled before it waits', async () => {
    const session = await sessionWithoutToken(backend)
    const heldRefresh = heldAnswer()
    backend.always(REFRESH, heldRefresh.answer)
    const reason = new Error('Cancelled by the test')
    const call = track(
      probe(session, '/boards', { signal: AbortSignal.abort(reason) }),
    )

    await settle()

    expect(call.isSettled()).toBe(true)
    expect(await call.error()).toBe(reason)
    backend.always(CURRENT_USER, answers.json(ann))
    heldRefresh.release(answers.tokens('access-2'))
    await settle()
  })
})

describe('state', () => {
  // adversary: web-auth-connect design.md › Session, getState and subscribe
  it.each([
    {
      name: 'a refreshed token',
      message: { type: 'refreshed', accessToken: 'access-2', user: null },
    },
    {
      name: 'a log in of the same user',
      message: { type: 'signedIn', accessToken: 'access-2', user: annUser },
    },
  ] as const)('does not change with $name', async ({ message }) => {
    const { rawTab, tabs } = openTwoTabs()
    const session = await signedInSession(backend, { tabs })
    const before = session.getState()
    const listener = vi.fn()
    session.subscribe(listener)
    backend.next(BOARDS, answers.json([]))

    rawTab.post(message)
    await settle()

    await probe(session)
    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer access-2'])
    expect(session.getState()).toBe(before)
    expect(listener).not.toHaveBeenCalled()
  })

  // adversary: web-auth-connect design.md › Session, sessionId
  it('has a new session id for another user with the same email', async () => {
    const { rawTab, tabs } = openTwoTabs()
    const session = await signedInSession(backend, { tabs })
    const { sessionId } = signedInStateOf(session)

    rawTab.post({
      type: 'signedIn',
      accessToken: 'new-1',
      user: { id: bob.id, email: ann.email },
    })
    await settle()

    expect(signedInStateOf(session).sessionId).not.toBe(sessionId)
  })
})
