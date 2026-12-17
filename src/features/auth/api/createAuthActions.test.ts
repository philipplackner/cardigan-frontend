import { describe, expect, it } from 'vitest'
import { DataError } from '@/core/api/DataError'
import type { Session } from '@/core/auth/createSession'
import { createAuthActions } from './createAuthActions'

type AuthSessionCalls = Pick<Session, 'logIn' | 'register'>

function recordingSession(answer: () => Promise<void>) {
  const calls: { name: keyof AuthSessionCalls; credentials: unknown }[] = []
  const session: AuthSessionCalls = {
    logIn: (credentials) => {
      calls.push({ name: 'logIn', credentials })
      return answer()
    },
    register: (credentials) => {
      calls.push({ name: 'register', credentials })
      return answer()
    },
  }
  return { session, calls }
}

const input = { email: 'Ann@Example.com', password: ' pass word ' }

describe('createAuthActions', () => {
  // tests.md: web-auth-connect C11
  it.each(['logIn', 'register'] as const)(
    '%s passes the values on and reports success',
    async (name) => {
      const { session, calls } = recordingSession(() => Promise.resolve())

      const result = await createAuthActions(session)[name](input)

      expect(result).toEqual({ ok: true })
      expect(calls).toEqual([{ name, credentials: input }])
    },
  )

  // tests.md: web-auth-connect C11
  it.each([
    { name: 'logIn', kind: 'invalidCredentials' },
    { name: 'register', kind: 'other' },
  ] as const)(
    '$name reports a rejection as $kind instead of rejecting',
    async ({ name, kind }) => {
      const { session, calls } = recordingSession(() =>
        Promise.reject(
          new DataError('unauthorized', {
            status: 401,
            code: 'INVALID_CREDENTIALS',
          }),
        ),
      )

      const result = await createAuthActions(session)[name](input)

      expect(result).toEqual({ ok: false, error: { kind } })
      expect(calls).toEqual([{ name, credentials: input }])
    },
  )
})
