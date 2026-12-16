import type { FetchFn } from '@/core/api/requests'
import type { Session } from './createSession'

let installed: Session | null = null

/** Makes `session` the one that `fetchWithAuth` uses. */
export function installSession(session: Session): void {
  installed = session
}

/**
 * Sends a request with the installed session, looked up on every call.
 * Without one it calls the global `fetch`.
 */
export const fetchWithAuth: FetchFn = (url, init) =>
  installed ? installed.fetchWithAuth(url, init) : fetch(url, init)
