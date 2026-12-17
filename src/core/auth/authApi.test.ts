import { afterEach, describe, expect, it, vi } from 'vitest'
import { logIn, logOut, refresh, register } from './authApi'
import {
  ann,
  anAuthSessionDto,
  anAuthTokensDto,
  answers,
  bob,
  LOG_IN,
  LOG_OUT,
  REFRESH,
  REGISTER,
  setupFakeBackend,
} from './testing/authHandlers'

const backend = setupFakeBackend()

afterEach(() => {
  vi.restoreAllMocks()
})

const credentials = {
  email: 'Ann@Example.com',
  password: ' pässwörd👍🏽 ',
}

describe('auth requests', () => {
  // tests.md: web-auth-connect C13
  it.each([
    {
      name: 'logIn',
      call: () => logIn(credentials),
      endpoint: LOG_IN,
      answer: answers.loggedIn('access-1'),
      body: { ...credentials, refreshTokenTransport: 'COOKIE' },
    },
    {
      name: 'register',
      call: () => register(credentials),
      endpoint: REGISTER,
      answer: answers.registered('access-1'),
      body: { ...credentials, refreshTokenTransport: 'COOKIE' },
    },
    {
      name: 'refresh',
      call: () => refresh(),
      endpoint: REFRESH,
      answer: answers.tokens('access-1'),
      body: { refreshTokenTransport: 'COOKIE' },
    },
    {
      name: 'logOut',
      call: () => logOut(),
      endpoint: LOG_OUT,
      answer: answers.noContent(),
      body: { refreshTokenTransport: 'COOKIE' },
    },
  ] as const)(
    '$name sends the documented request and survives a closed tab',
    async ({ call, endpoint, answer, body }) => {
      backend.next(endpoint, answer)
      const fetchSpy = vi.spyOn(globalThis, 'fetch')

      await call()

      expect(backend.requests()).toHaveLength(1)
      expect(backend.requestsTo(endpoint)).toHaveLength(1)
      expect(backend.requestsTo(endpoint)[0]?.body).toStrictEqual(body)
      expect(fetchSpy).toHaveBeenCalledOnce()
      const init = fetchSpy.mock.calls[0]?.[1]
      expect(init?.keepalive).toBe(true)
      expect([undefined, 'same-origin']).toContain(init?.credentials)
    },
  )
})

describe('auth responses', () => {
  // tests.md: web-auth-connect C14
  it('reduces a log in response to the token and the user', async () => {
    backend.next(
      LOG_IN,
      answers.json(
        anAuthSessionDto({
          accessToken: 'access-9',
          user: ann,
          refreshToken: 'refresh-9',
        }),
      ),
    )

    const started = await logIn(credentials)

    expect(started).toStrictEqual({
      accessToken: 'access-9',
      user: { id: ann.id, email: 'ann@example.com' },
    })
  })

  // tests.md: web-auth-connect C14
  it('reduces a register response to the token and the user', async () => {
    backend.next(
      REGISTER,
      answers.json(
        anAuthSessionDto({
          accessToken: 'access-8',
          user: bob,
          refreshToken: 'refresh-8',
        }),
        201,
      ),
    )

    const started = await register(credentials)

    expect(started).toStrictEqual({
      accessToken: 'access-8',
      user: { id: bob.id, email: 'bob@example.com' },
    })
  })

  // tests.md: web-auth-connect C14
  it('reduces a refresh response to the access token', async () => {
    backend.next(
      REFRESH,
      answers.json(
        anAuthTokensDto({ accessToken: 'access-7', refreshToken: 'refresh-7' }),
      ),
    )

    const accessToken = await refresh()

    expect(accessToken).toBe('access-7')
  })
})
