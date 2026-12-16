import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { requestJson } from '@/core/api/httpClient'
import {
  expectDataError,
  rejectionOf,
} from '@/core/api/testing/dataErrorAssertions'
import { refresh } from './authApi'
import type { Session } from './createSession'
import { installSession } from './currentSession'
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
  signedInSession,
  signedInStateOf,
  signedOutSession,
  track,
} from './testing/sessionTestUtils'

const backend = setupFakeBackend()

afterEach(() => {
  vi.useRealTimers()
})

const SLOW = 'GET /labels'

async function logInAsBob(session: Session) {
  backend.next(LOG_OUT, answers.noContent())
  backend.next(LOG_IN, answers.loggedIn('bob-1', bob))
  session.logOut()
  await session.logIn({ email: bob.email, password: 'Correct horse 7' })
}

describe('auth calls', () => {
  // tests.md: web-auth-connect C15
  it('carry no token and never refresh', async () => {
    const session = await signedInSession(backend)
    installSession(session)
    backend.next(REFRESH, answers.rejectedRefresh())

    const error = await rejectionOf(refresh())

    expectDataError(error, {
      kind: 'unauthorized',
      code: 'INVALID_REFRESH_TOKEN',
    })
    expect(backend.requests()).toHaveLength(1)
    expect(backend.tokensOf(REFRESH)).toEqual([null])
  })
})

describe('after a 401', () => {
  // tests.md: web-auth-connect C24
  it('fails with the kind of a refresh that has no status', async () => {
    const session = await signedInSession(backend)
    const { sessionId } = signedInStateOf(session)
    backend.next(BOARDS, answers.unauthenticated())
    backend.next(REFRESH, answers.json({ unexpected: true }))

    const error = await rejectionOf(probe(session))

    expectDataError(error, { kind: 'serialization' })
    expect(signedInStateOf(session).sessionId).toBe(sessionId)
  })

  // tests.md: web-auth-connect C28
  it('finishes the refresh when its only request is cancelled', async () => {
    const session = await signedInSession(backend)
    const heldRefresh = heldAnswer()
    backend.always(BOARDS, answers.onlyFor(['access-2']))
    backend.next(REFRESH, heldRefresh.answer)
    const controller = new AbortController()
    const cancelled = track(
      probe(session, '/boards', { signal: controller.signal }),
    )
    await backend.arrived(REFRESH)

    controller.abort()
    await cancelled.error()
    heldRefresh.release(answers.tokens('access-2'))
    await settle()
    const response = await probe(session)

    expect(response.status).toBe(200)
    expect(backend.tokensOf(BOARDS)).toEqual([
      'Bearer access-1',
      'Bearer access-2',
    ])
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
  })

  // tests.md: web-auth-connect C31
  it.each([404, 500])(
    'returns a retry that answers %i as it is',
    async (status) => {
      const session = await signedInSession(backend)
      const before = session.getState()
      backend.next(BOARDS, answers.unauthenticated(), answers.problem(status))
      backend.next(REFRESH, answers.tokens('access-2'))

      const response = await probe(session)

      expect(response.status).toBe(status)
      expect(backend.requestsTo(BOARDS)).toHaveLength(2)
      expect(session.getState()).toEqual(before)
    },
  )

  // tests.md: web-auth-connect C32
  it.each<{ name: string; answer: Answer }>([
    { name: 'an HTML body', answer: answers.html(401) },
    {
      name: 'an empty body',
      answer: () => new Response(null, { status: 401 }),
    },
    { name: 'an unknown code', answer: answers.problem(401, 'SOMETHING_NEW') },
  ])('refreshes when it has $name', async ({ answer }) => {
    const session = await signedInSession(backend)
    backend.next(BOARDS, answer, answers.json([]))
    backend.next(REFRESH, answers.tokens('access-2'))

    const response = await probe(session)

    expect(response.status).toBe(200)
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
  })

  // tests.md: web-auth-connect C52
  it('refreshes again for every expiry', async () => {
    const session = await signedInSession(backend)
    backend.next(
      REFRESH,
      answers.tokens('access-2'),
      answers.tokens('access-3'),
    )

    backend.always(BOARDS, answers.onlyFor(['access-2']))
    const first = await probe(session)
    expect(first.status).toBe(200)
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)

    backend.always(BOARDS, answers.onlyFor(['access-3']))
    const second = await probe(session)

    expect(second.status).toBe(200)
    expect(backend.requestsTo(REFRESH)).toHaveLength(2)
    expect(backend.tokensOf(BOARDS).at(-1)).toBe('Bearer access-3')
  })
})

describe('without an access token', () => {
  // tests.md: web-auth-connect C25
  it('ends the session when the request answers 401 after its refresh', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const session = await sessionWithoutToken(backend, openTab())
    const messages = recordMessages(openTab())
    backend.next(REFRESH, answers.tokens('access-2'))
    backend.always(CURRENT_USER, answers.json(ann))
    backend.always(BOARDS, answers.unauthenticated())

    const response = await probe(session)
    await settle()

    expect(response.status).toBe(401)
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer access-2'])
    expect(session.getState()).toEqual({
      status: 'signedOut',
      reason: 'expired',
    })
    expect(messages.filter(({ type }) => type === 'ended')).toEqual([
      { type: 'ended', reason: 'expired' },
    ])
  })

  // tests.md: web-auth-connect C26
  it('fails the request unsent when the refresh is rejected', async () => {
    const session = await sessionWithoutToken(backend)
    backend.next(REFRESH, answers.rejectedRefresh())

    const error = await rejectionOf(probe(session))

    expectDataError(error, { kind: 'unauthorized', status: 401 })
    expect(backend.requestsTo(BOARDS)).toHaveLength(0)
    expect(session.getState()).toEqual({
      status: 'signedOut',
      reason: 'expired',
    })
  })

  // tests.md: web-auth-connect C27
  it('fails the request unsent when the refresh fails again', async () => {
    const session = await sessionWithoutToken(backend)
    backend.next(REFRESH, answers.problem(502))

    const error = await rejectionOf(probe(session))

    expectDataError(error, { kind: 'server', status: 502 })
    expect(backend.requestsTo(BOARDS)).toHaveLength(0)
    expect(session.getState()).toMatchObject({
      status: 'signedIn',
      hasToken: false,
    })
  })
})

describe('when the session changes during a request', () => {
  // tests.md: web-auth-connect C29
  it('returns a late 401 after a logout and starts nothing', async () => {
    const session = await signedInSession(backend)
    const heldProbe = heldAnswer()
    backend.next(BOARDS, heldProbe.answer)
    backend.next(LOG_OUT, answers.noContent())
    const call = track(probe(session))
    await backend.arrived(BOARDS)
    session.logOut()

    heldProbe.release(answers.unauthenticated())
    const response = await call.value()
    await settle()

    expect(response.status).toBe(401)
    expect(backend.requestsTo(REFRESH)).toHaveLength(0)
    expect(backend.requestsTo(BOARDS)).toHaveLength(1)
    expect(session.getState()).toEqual({ status: 'signedOut', reason: 'none' })
  })

  // tests.md: web-auth-connect C29
  it("returns a late 401 in the next user's session and starts nothing", async () => {
    const session = await signedInSession(backend)
    const heldProbe = heldAnswer()
    backend.next(BOARDS, heldProbe.answer)
    const call = track(probe(session))
    await backend.arrived(BOARDS)
    await logInAsBob(session)

    heldProbe.release(answers.unauthenticated())
    const response = await call.value()
    await settle()

    expect(response.status).toBe(401)
    expect(backend.requestsTo(REFRESH)).toHaveLength(0)
    expect(backend.requestsTo(BOARDS)).toHaveLength(1)
    expect(signedInStateOf(session).email).toBe('bob@example.com')
  })

  // tests.md: web-auth-connect C30
  it("doesn't end the next user's session when an old retry answers 401", async () => {
    const { openTab } = createInMemoryAuthTabs()
    const session = await signedInSession(backend, { tabs: openTab() })
    const messages = recordMessages(openTab())
    const heldRetry = heldAnswer()
    backend.next(BOARDS, answers.unauthenticated(), heldRetry.answer)
    backend.next(REFRESH, answers.tokens('access-2'))
    const call = track(probe(session))
    await backend.arrived(BOARDS, 2)
    await logInAsBob(session)
    const bobsState = session.getState()

    heldRetry.release(answers.unauthenticated())
    await call.value()
    await settle()

    expect(session.getState()).toBe(bobsState)
    expect(messages.at(-1)?.type).toBe('signedIn')
  })
})

describe('without a session', () => {
  // tests.md: web-auth-connect C33
  it.each<{ state: string; open: () => Session | Promise<Session> }>([
    { state: 'unknown', open: () => openSession() },
    { state: 'signed out', open: () => signedOutSession(backend) },
  ])('sends a plain request while $state', async ({ open }) => {
    const session = await open()
    const before = session.getState()
    backend.always(BOARDS, answers.unauthenticated())

    const response = await probe(session)
    await settle()

    expect(response.status).toBe(401)
    expect(backend.tokensOf(BOARDS)).toEqual([null])
    expect(backend.requestsTo(REFRESH)).toHaveLength(0)
    expect(session.getState()).toBe(before)
  })
})

describe('a late 401 with a replaced token', () => {
  const outcomes = [
    { outcome: 'fails with 503', answer: answers.problem(503) },
    { outcome: 'is rejected', answer: answers.rejectedRefresh() },
  ]
  const places = [
    { place: 'the same tab', inOtherTab: false },
    { place: 'another tab', inOtherTab: true },
  ]

  // tests.md: web-auth-connect C63
  it.each(
    outcomes.flatMap((outcome) =>
      places.map((place) => ({ ...outcome, ...place })),
    ),
  )(
    'shares the newer refresh of $place when it $outcome',
    async ({ outcome, answer, inOtherTab }) => {
      const { openTab } = createInMemoryAuthTabs()
      const otherSession = await signedInSession(backend, { tabs: openTab() })
      const session = await signedInSession(backend, { tabs: openTab() })
      const heldSlow = heldAnswer()
      const heldRefresh = heldAnswer()
      backend.next(SLOW, heldSlow.answer)
      const slowCall = track(probe(session, '/labels'))
      await backend.arrived(SLOW)
      backend.always(BOARDS, answers.onlyFor(['access-2']))
      backend.next(REFRESH, answers.tokens('access-2'), heldRefresh.answer)
      await probe(session)
      await settle()
      backend.always(BOARDS, answers.unauthenticated())
      const newerCall = track(probe(inOtherTab ? otherSession : session))
      await backend.arrived(REFRESH, 2)
      heldSlow.release(answers.unauthenticated())
      await settle()

      heldRefresh.release(answer)
      await newerCall.value().catch(() => {})

      if (outcome === 'is rejected') {
        expect((await slowCall.value()).status).toBe(401)
        expect(session.getState()).toEqual({
          status: 'signedOut',
          reason: 'expired',
        })
      } else {
        expectDataError(await slowCall.error(), { kind: 'server', status: 503 })
        expect(session.getState()).toMatchObject({ status: 'signedIn' })
      }
      await settle()
      expect(backend.requestsTo(SLOW)).toHaveLength(1)
      expect(backend.requestsTo(REFRESH)).toHaveLength(2)
    },
  )

  // tests.md: web-auth-connect C64
  it('uses the current token when the other tab is gone', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const session = await signedInSession(backend, { tabs: openTab() })
    const heldSlow = heldAnswer()
    backend.next(SLOW, heldSlow.answer, answers.onlyFor(['access-2']))
    const call = track(probe(session, '/labels'))
    await backend.arrived(SLOW)
    rawTab.post({ type: 'refreshed', accessToken: 'access-2', user: null })
    await settle()
    const lock = await holdLock(rawTab)
    stopClock()
    heldSlow.release(answers.unauthenticated())
    await settle()

    lock.release()
    await settle()
    await advanceTime(1000)

    expect(call.isSettled()).toBe(true)
    expect((await call.value()).status).toBe(200)
    expect(backend.tokensOf(SLOW)).toEqual([
      'Bearer access-1',
      'Bearer access-2',
    ])
    expect(backend.requestsTo(REFRESH)).toHaveLength(0)
  })

  // tests.md: web-auth-connect C65
  it('still refreshes for a request that joined its pass', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const session = await signedInSession(backend, { tabs: openTab() })
    const heldSlow = heldAnswer()
    backend.next(SLOW, heldSlow.answer)
    backend.always(SLOW, answers.onlyFor(['access-2', 'access-3']))
    backend.always(BOARDS, answers.onlyFor(['access-3']))
    backend.next(REFRESH, answers.tokens('access-3'))
    const request1 = track(probe(session, '/labels'))
    await backend.arrived(SLOW)
    rawTab.post({ type: 'refreshed', accessToken: 'access-2', user: null })
    await settle()
    const lock = await holdLock(rawTab)
    heldSlow.release(answers.unauthenticated())
    await settle()
    const request2 = track(probe(session))
    await backend.arrived(BOARDS)
    await settle()

    lock.release()
    const responses = [await request1.value(), await request2.value()]

    expect(responses.map(({ status }) => status)).toEqual([200, 200])
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
    expect(backend.tokensOf(BOARDS)).toEqual([
      'Bearer access-2',
      'Bearer access-3',
    ])
    expect(session.getState()).toMatchObject({ status: 'signedIn' })
  })
})

describe('timeout and cancelling during the retry', () => {
  async function sendWithHangingRetry(signal?: AbortSignal) {
    const session = await signedInSession(backend)
    installSession(session)
    stopClock()
    backend.next(
      BOARDS,
      answers.after(10_000, answers.unauthenticated()),
      answers.never(),
    )
    backend.next(REFRESH, answers.tokens('access-2'))
    const call = track(requestJson('GET', '/boards', z.unknown(), { signal }))
    await settle()
    return { session, call }
  }

  // tests.md: web-auth-connect C70
  it('times out 30 seconds after the start of the call', async () => {
    const { session, call } = await sendWithHangingRetry()

    await advanceTime(10_000)
    expect(backend.requestsTo(BOARDS)).toHaveLength(2)
    await advanceTime(19_999)
    expect(call.isSettled()).toBe(false)

    await advanceTime(1)

    expect(call.isSettled()).toBe(true)
    expectDataError(await call.error(), { kind: 'timeout' })
    expect(session.getState()).toMatchObject({ status: 'signedIn' })
  })

  // tests.md: web-auth-connect C70
  it("rejects with the caller's reason when cancelled during the retry", async () => {
    const controller = new AbortController()
    const reason = { cancelledBy: 'the test' }
    const { session, call } = await sendWithHangingRetry(controller.signal)
    await advanceTime(10_000)
    expect(backend.requestsTo(BOARDS)).toHaveLength(2)

    controller.abort(reason)
    await settle()

    expect(call.isSettled()).toBe(true)
    expect(await call.error()).toBe(reason)
    expect(session.getState()).toMatchObject({ status: 'signedIn' })
  })
})
