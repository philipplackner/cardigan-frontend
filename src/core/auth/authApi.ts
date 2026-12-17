import {
  authSessionDtoSchema,
  authTokensDtoSchema,
} from '@/core/api/generated/zod.gen'
import type {
  AuthSessionDto,
  LoginRequest,
  LogoutRequest,
  RefreshRequest,
  RegisterRequest,
} from '@/core/api/generated/types.gen'
import { createRequests } from '@/core/api/requests'

export type Credentials = { email: string; password: string }

export type SessionUser = { id: string; email: string }

export type StartedSession = { accessToken: string; user: SessionUser }

// keepalive, so a closed tab doesn't drop the response and its new refresh cookie.
const { requestJson, requestVoid } = createRequests((url, init) =>
  fetch(url, { ...init, keepalive: true }),
)

const cookieTransport = { refreshTokenTransport: 'COOKIE' } as const

function toStartedSession(dto: AuthSessionDto): StartedSession {
  return {
    accessToken: dto.accessToken,
    user: { id: dto.user.id, email: dto.user.email },
  }
}

/** Logs in. The response also sets the refresh cookie. Rejects with `DataError`. */
export async function logIn({
  email,
  password,
}: Credentials): Promise<StartedSession> {
  const body: LoginRequest = { email, password, ...cookieTransport }
  return toStartedSession(
    await requestJson('POST', '/auth/login', authSessionDtoSchema, { body }),
  )
}

/** Creates an account and logs in. The response also sets the refresh cookie. Rejects with `DataError`. */
export async function register({
  email,
  password,
}: Credentials): Promise<StartedSession> {
  const body: RegisterRequest = { email, password, ...cookieTransport }
  return toStartedSession(
    await requestJson('POST', '/auth/register', authSessionDtoSchema, { body }),
  )
}

/** Resolves with the new access token. Rejects with `DataError`. */
export async function refresh(): Promise<string> {
  const body: RefreshRequest = cookieTransport
  const dto = await requestJson('POST', '/auth/refresh', authTokensDtoSchema, {
    body,
  })
  return dto.accessToken
}

/** Revokes the session of the refresh cookie. Rejects with `DataError`. */
export function logOut(): Promise<void> {
  const body: LogoutRequest = cookieTransport
  return requestVoid('POST', '/auth/logout', { body })
}
