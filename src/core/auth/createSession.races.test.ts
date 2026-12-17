import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { requestJson } from '@/core/api/httpClient'
import { expectDataError } from '@/core/api/testing/dataErrorAssertions'
import type { AuthMessage, AuthTabs } from './authTabs'
import { SHARED_RESULT_WAIT_MS, type Session } from './createSession'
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
} from './testing/authHandlers'
import {
  createInMemoryAuthTabs,
  holdLock,
  recordMessages,
} from './testing/createInMemoryAuthTabs'
import {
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

const MESSAGE_DELAY_MS = 10

function withDelayedMessages(
  tab: AuthTabs,
  onPost: (message: AuthMessage) => void = () => {},
): AuthTabs {
  return {
    ...tab,
    post(message) {
      const copy = structuredClone(message)
      setTimeout(() => tab.post(copy), MESSAGE_DELAY_MS)
      onPost(message)
    },
  }
}

describe('a log in that crosses with a log out', () => {
  // tests.md: web-auth-connect C76
  it.each([
    { name: 'another user', user: bob },
    { name: 'the same user', user: ann },
  ])('wins in both tabs for $name', async ({ user }) => {
    const { openTab } = createInMemoryAuthTabs()
    const tabA = await signedInSession(backend, {
      tabs: withDelayedMessages(openTab()),
    })
    await settle()
    let logOutInTabA: (() => void) | null = () => tabA.logOut()
    const tabB = await sessionWithoutToken(
      backend,
      withDelayedMessages(openTab(), (message) => {
        if (message.type !== 'signedIn') return
        // Right after the post, while tab B still holds the lock.
        logOutInTabA?.()
        logOutInTabA = null
      }),
    )
    await settle()
    expect(tabB.getState()).toMatchObject({
      status: 'signedIn',
      hasToken: false,
    })
    const heldLogIn = heldAnswer()
    backend.next(LOG_IN, heldLogIn.answer)
    backend.always(BOARDS, answers.json([]))
    const logIn = track(
      tabB.logIn({ email: user.email, password: 'Correct horse 7' }),
    )
    await backend.arrived(LOG_IN)
    stopClock()

    heldLogIn.release(answers.loggedIn('access-7', user))
    await settle()
    expect(tabA.getState()).toEqual({ status: 'signedOut', reason: 'none' })
    await advanceTime(MESSAGE_DELAY_MS)
    await advanceTime(MESSAGE_DELAY_MS)
    await advanceTime(SHARED_RESULT_WAIT_MS)
    vi.useRealTimers()
    await logIn.value()

    const signedIn = { status: 'signedIn', hasToken: true, email: user.email }
    expect(tabA.getState()).toMatchObject(signedIn)
    expect(tabB.getState()).toMatchObject(signedIn)
    await probe(tabA)
    await probe(tabB)
    expect(backend.tokensOf(BOARDS)).toEqual([
      'Bearer access-7',
      'Bearer access-7',
    ])
    expect(backend.requestsTo(LOG_OUT)).toHaveLength(0)
  })
})

describe('a 401 for a token that was replaced meanwhile', () => {
  // tests.md: web-auth-connect C77
  it.each<{
    name: string
    open: (tabs: AuthTabs) => Promise<Session>
    sentTokens: string[]
  }>([
    {
      name: 'a retry after a refresh',
      open: (tabs) => {
        backend.next(BOARDS, answers.unauthenticated())
        return signedInSession(backend, { tabs })
      },
      sentTokens: ['Bearer access-1', 'Bearer access-2'],
    },
    {
      name: 'a request that refreshed before it was sent',
      open: (tabs) => {
        backend.always(CURRENT_USER, answers.json(ann))
        return sessionWithoutToken(backend, tabs)
      },
      sentTokens: ['Bearer access-2'],
    },
  ])('keeps the session for $name', async ({ open, sentTokens }) => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const session = await open(openTab())
    installSession(session)
    const messages = recordMessages(rawTab)
    const heldLastSend = heldAnswer()
    backend.next(REFRESH, answers.tokens('access-2'))
    backend.next(BOARDS, heldLastSend.answer)
    const call = track(requestJson('GET', '/boards', z.unknown()))
    await backend.arrived(BOARDS, sentTokens.length)
    await settle()
    const { sessionId } = signedInStateOf(session)

    rawTab.post({ type: 'refreshed', accessToken: 'access-3', user: null })
    await settle()
    heldLastSend.release(answers.unauthenticated())
    const error = await call.error()
    await settle()

    expectDataError(error, { kind: 'unauthorized', status: 401 })
    expect(backend.tokensOf(BOARDS)).toEqual(sentTokens)
    expect(signedInStateOf(session).sessionId).toBe(sessionId)
    expect(messages.map(({ type }) => type)).not.toContain('ended')

    backend.next(BOARDS, answers.json([]))
    await probe(session)
    expect(backend.tokensOf(BOARDS)).toEqual([...sentTokens, 'Bearer access-3'])
  })
})

describe('a new token with the same text', () => {
  // tests.md: web-auth-connect C78
  it('from the own refresh leads to one refresh and one retry', async () => {
    const session = await signedInSession(backend)
    backend.next(BOARDS, answers.unauthenticated(), answers.json([]))
    backend.always(REFRESH, answers.tokens('access-1'))

    const response = await probe(session)
    await settle()

    expect(response.status).toBe(200)
    expect(backend.requestsTo(REFRESH)).toHaveLength(1)
    expect(backend.tokensOf(BOARDS)).toEqual([
      'Bearer access-1',
      'Bearer access-1',
    ])
  })

  // tests.md: web-auth-connect C78
  it('from another tab keeps the session when the retry answers 401', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const session = await signedInSession(backend, { tabs: openTab() })
    installSession(session)
    const messages = recordMessages(rawTab)
    const heldRetry = heldAnswer()
    backend.next(REFRESH, answers.tokens('access-2'))
    backend.next(BOARDS, answers.unauthenticated(), heldRetry.answer)
    const call = track(requestJson('GET', '/boards', z.unknown()))
    await backend.arrived(BOARDS, 2)
    await settle()
    const { sessionId } = signedInStateOf(session)

    rawTab.post({ type: 'refreshed', accessToken: 'access-2', user: null })
    await settle()
    heldRetry.release(answers.unauthenticated())
    const error = await call.error()
    await settle()

    expectDataError(error, { kind: 'unauthorized', status: 401 })
    expect(signedInStateOf(session).sessionId).toBe(sessionId)
    expect(messages.map(({ type }) => type)).not.toContain('ended')
  })
})

describe('a logout that waits for a newer log in', () => {
  // tests.md: web-auth-connect C79
  it('ignores other messages', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const session = await signedInSession(backend, { tabs: openTab() })
    backend.always(LOG_OUT, answers.noContent())
    backend.always(BOARDS, answers.json([]))
    const lock = await holdLock(rawTab)
    stopClock()
    session.logOut()
    lock.release()
    await settle()

    await advanceTime(100)
    rawTab.post({ type: 'refreshed', accessToken: 'access-5', user: null })
    await settle()
    await advanceTime(100)
    rawTab.post({
      type: 'signedIn',
      accessToken: 'access-7',
      user: { id: ann.id, email: ann.email },
    })
    await settle()
    await advanceTime(SHARED_RESULT_WAIT_MS)
    vi.useRealTimers()

    expect(backend.requestsTo(LOG_OUT)).toHaveLength(0)
    expect(session.getState()).toMatchObject({
      status: 'signedIn',
      hasToken: true,
      email: 'ann@example.com',
    })
    await probe(session)
    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer access-7'])
  })
})
