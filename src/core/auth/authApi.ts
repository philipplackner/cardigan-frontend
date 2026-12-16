export type Credentials = { email: string; password: string }

export type SessionUser = { id: string; email: string }

export type StartedSession = { accessToken: string; user: SessionUser }

/** Logs in. The response also sets the refresh cookie. Rejects with `DataError`. */
export function logIn(_credentials: Credentials): Promise<StartedSession> {
  throw new Error('not implemented')
}

/** Creates an account and logs in. The response also sets the refresh cookie. Rejects with `DataError`. */
export function register(_credentials: Credentials): Promise<StartedSession> {
  throw new Error('not implemented')
}

/** Resolves with the new access token. Rejects with `DataError`. */
export function refresh(): Promise<string> {
  throw new Error('not implemented')
}

/** Revokes the session of the refresh cookie. Rejects with `DataError`. */
export function logOut(): Promise<void> {
  throw new Error('not implemented')
}
