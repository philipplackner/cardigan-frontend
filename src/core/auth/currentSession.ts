import type { FetchFn } from '@/core/api/requests'
import type { Session } from './createSession'

/** Makes `session` the one that `fetchWithAuth` uses. */
export function installSession(_session: Session): void {
  throw new Error('not implemented')
}

/**
 * Sends a request with the installed session, looked up on every call.
 * Without one it calls the global `fetch`.
 */
export const fetchWithAuth: FetchFn = () => {
  throw new Error('not implemented')
}
