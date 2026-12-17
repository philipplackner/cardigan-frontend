import { afterEach, expect, vi } from 'vitest'
import { testApiBaseUrl } from '@/core/api/testing/currentUserHandlers'
import type { CurrentUserDto } from '@/core/api/generated/types.gen'
import type { AuthTabs } from '../authTabs'
import {
  createSession,
  type Session,
  type SessionState,
} from '../createSession'
import {
  ann,
  answers,
  CURRENT_USER,
  REFRESH,
  settle,
  type FakeBackend,
} from './authHandlers'
import { createInMemoryAuthTabs } from './createInMemoryAuthTabs'

const openSessions: Session[] = []

afterEach(() => {
  openSessions.splice(0).forEach((session) => session.dispose())
})

/** A new session, disposed after the test. */
export function openSession(
  tabs: AuthTabs = createInMemoryAuthTabs().openTab(),
): Session {
  const session = createSession({ tabs })
  openSessions.push(session)
  return session
}

type SignedInOptions = {
  tabs?: AuthTabs
  accessToken?: string
  user?: CurrentUserDto
}

/** A session restored from the refresh cookie, with its email loaded. Request counts start after that. */
export async function signedInSession(
  backend: FakeBackend,
  { tabs, accessToken = 'access-1', user = ann }: SignedInOptions = {},
): Promise<Session> {
  backend.next(REFRESH, answers.tokens(accessToken))
  backend.next(CURRENT_USER, answers.json(user))
  const session = openSession(tabs)
  await session.ensureSession()
  await vi.waitFor(() =>
    expect(session.getState()).toMatchObject({ email: user.email }),
  )
  backend.forgetRequests()
  return session
}

/** Signed in without an access token, after the page load's refresh failed with 503. */
export async function sessionWithoutToken(
  backend: FakeBackend,
  tabs?: AuthTabs,
): Promise<Session> {
  backend.next(REFRESH, answers.problem(503))
  const session = openSession(tabs)
  await session.ensureSession()
  backend.forgetRequests()
  return session
}

/** Signed in with `access-1`, but the request for the email answered 500. */
export async function sessionWithoutUser(
  backend: FakeBackend,
  tabs?: AuthTabs,
): Promise<Session> {
  backend.next(REFRESH, answers.tokens('access-1'))
  backend.next(CURRENT_USER, answers.problem(500))
  const session = openSession(tabs)
  await session.ensureSession()
  await backend.arrived(CURRENT_USER)
  await settle()
  backend.forgetRequests()
  return session
}

/** Signed out, after the page load's refresh was rejected. */
export async function signedOutSession(
  backend: FakeBackend,
  tabs?: AuthTabs,
): Promise<Session> {
  backend.next(REFRESH, answers.rejectedRefresh())
  const session = openSession(tabs)
  await session.ensureSession()
  backend.forgetRequests()
  return session
}

/** Sends a protected request through `session`, by default `GET /boards`. */
export function probe(
  session: Session,
  path = '/boards',
  init: RequestInit = {},
): Promise<Response> {
  return session.fetchWithAuth(`${testApiBaseUrl}${path}`, {
    method: 'GET',
    ...init,
  })
}

/** The state of a session that must be signed in. */
export function signedInStateOf(
  session: Session,
): Extract<SessionState, { status: 'signedIn' }> {
  const state = session.getState()
  if (state.status !== 'signedIn')
    throw new Error(`Expected a signed-in session, got ${state.status}`)
  return state
}

/** Watches a call without leaving its rejection unhandled. */
export function track<T>(promise: Promise<T>) {
  let settled = false
  const outcome = promise.then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  )
  void outcome.then(() => {
    settled = true
  })
  return {
    isSettled: () => settled,
    value: async (): Promise<T> => {
      const result = await outcome
      if (!result.ok) throw result.error
      return result.value
    },
    error: async (): Promise<unknown> => {
      const result = await outcome
      if (result.ok) throw new Error('Expected a rejection')
      return result.error
    },
  }
}
